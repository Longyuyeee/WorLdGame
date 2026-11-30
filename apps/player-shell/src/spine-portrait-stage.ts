import type { ExternalPortraitPerformance } from "@world-studio/project-domain";
import { loadPinnedModelRuntime } from "./load-pinned-model-runtime";
import { spineMappingError, type SpineInventory, type SpinePackage } from "./spine-package";

const version = "4.2.120";
const runtimePath = `@esotericsoftware/spine-webgl@${version}/dist/iife/spine-webgl.js`;
const runtimeUrls = [`https://unpkg.com/${runtimePath}`, `https://cdn.jsdelivr.net/npm/${runtimePath}`] as const;
const integrity = "+C1zyC6Bh26VK+FG5PH5ZRtokJ42xSUPS2RFva8MZw0OTco1fI8L49wipm4UWNoq";

interface SpineAtlas {
  readonly pages: readonly { name: string; pma: boolean; setTexture(texture: SpineTexture): void }[];
  dispose(): void;
}
interface SpineTexture { dispose(): void }
interface SpineData {
  readonly animations: readonly { name: string }[];
  readonly skins: readonly { name: string }[];
  readonly defaultSkin: { name: string } | null;
}
interface SpineSkeleton {
  setSkinByName(name: string): void;
  setToSetupPose(): void;
  update(delta: number): void;
  updateWorldTransform(physics: number): void;
  getBoundsRect(): { x: number; y: number; width: number; height: number };
}
interface SpineAnimationState {
  setAnimation(track: number, name: string, loop: boolean): void;
  addAnimation(track: number, name: string, loop: boolean, delay: number): void;
  update(delta: number): void;
  apply(skeleton: SpineSkeleton): boolean;
}
type WebGl = WebGLRenderingContext | WebGL2RenderingContext;
interface SpineRenderer {
  readonly camera: { setViewport(w: number, h: number): void; position: { set(x: number, y: number, z: number): void } };
  begin(): void;
  drawSkeleton(skeleton: SpineSkeleton, pma: boolean): void;
  end(): void;
  dispose(): void;
}
interface SpineRuntime {
  TextureAtlas: new (text: string) => SpineAtlas;
  GLTexture: new (gl: WebGl, image: ImageBitmap) => SpineTexture;
  AtlasAttachmentLoader: new (atlas: SpineAtlas) => object;
  SkeletonJson: new (loader: object) => { readSkeletonData(value: string): SpineData };
  SkeletonBinary: new (loader: object) => { readSkeletonData(value: Uint8Array): SpineData };
  Skeleton: new (data: SpineData) => SpineSkeleton;
  AnimationStateData: new (data: SpineData) => { defaultMix: number };
  AnimationState: new (data: { defaultMix: number }) => SpineAnimationState;
  SceneRenderer: new (canvas: HTMLCanvasElement, gl: WebGl) => SpineRenderer;
  Physics: { reset: number; update: number };
}

let pending: Promise<SpineRuntime> | undefined;
function runtime() {
  pending ??= loadPinnedModelRuntime(runtimeUrls, integrity, "Spine").then(() => {
    const spine = (window as Window & { spine?: SpineRuntime }).spine;
    if (!spine?.SkeletonBinary || !spine.SceneRenderer) throw Error("当前浏览器无法初始化 Spine，暂用静态替代图。");
    return spine;
  }).catch(error => { pending = undefined; throw error; });
  return pending;
}

export async function openSpinePortraitStage(
  target: HTMLCanvasElement, source: SpinePackage, performance: ExternalPortraitPerformance,
  size: { width: number; height: number }, signal: AbortSignal, onFailure: (message: string) => void,
  onInventory: (inventory: SpineInventory) => void,
): Promise<{ paint(delta: number): void }> {
  const spine = await runtime();
  signal.throwIfAborted();
  const output = target.getContext("2d");
  if (!output) throw Error("Canvas 不可用，暂用静态替代图。");
  const surface = document.createElement("canvas");
  surface.width = size.width; surface.height = size.height;
  const gl = surface.getContext("webgl2", { alpha: true }) ?? surface.getContext("webgl", { alpha: true });
  if (!gl) throw Error("WebGL 不可用，暂用静态替代图。");
  let atlas: SpineAtlas | undefined, renderer: SpineRenderer | undefined;
  const images: ImageBitmap[] = [];
  let disposed = false;
  const contextLost = (event: Event) => { event.preventDefault(); onFailure("Spine 渲染已中断，暂用静态替代图。"); };
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    surface.removeEventListener("webglcontextlost", contextLost);
    signal.removeEventListener("abort", dispose);
    atlas?.dispose();
    renderer?.dispose();
    images.forEach(image => image.close());
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  };
  surface.addEventListener("webglcontextlost", contextLost);
  signal.addEventListener("abort", dispose, { once: true });
  try {
    try { atlas = new spine.TextureAtlas(source.atlasText); }
    catch { throw Error(`无法读取 Spine 图集「${source.atlas}」。`); }
    if (atlas.pages.length !== source.textures.size || atlas.pages.some(page => !source.textures.has(page.name))) {
      throw Error(`Spine 图集中贴图引用无效「${source.atlas}」。`);
    }
    const pma = atlas.pages[0]?.pma ?? false;
    if (atlas.pages.some(page => page.pma !== pma)) throw Error("请按同一种 Alpha 设置重新打包所有 Spine 贴图。");
    for (const page of atlas.pages) {
      const path = source.textures.get(page.name)!;
      const image = await createImageBitmap(new Blob([new Uint8Array(source.files.get(path)!)], { type: "image/png" }),
        { premultiplyAlpha: "none", colorSpaceConversion: "none" }).catch(() => { throw Error(`无法解码 Spine 贴图「${path}」。`); });
      if (signal.aborted) { image.close(); signal.throwIfAborted(); }
      images.push(image);
      const texture = new spine.GLTexture(gl, image);
      try { page.setTexture(texture); }
      catch (error) { texture.dispose(); throw error; }
    }
    const loader = new spine.AtlasAttachmentLoader(atlas);
    const bytes = source.files.get(source.skeleton)!;
    let data: SpineData;
    try {
      data = /\.skel$/iu.test(source.skeleton) ? new spine.SkeletonBinary(loader).readSkeletonData(bytes)
        : new spine.SkeletonJson(loader).readSkeletonData(new TextDecoder().decode(bytes));
    } catch (error) {
      const detail = error instanceof Error ? error.message.slice(0, 150) : "";
      throw Error(`无法装配「${source.skeleton}」。请确认骨架与图集来自同一套导出。${detail ? " " + detail : ""}`);
    }
    const inventory = { motions: data.animations.map(row => row.name), skins: data.skins.map(row => row.name) };
    onInventory(inventory);
    const issue = spineMappingError(inventory, performance);
    if (issue) throw Error(issue);
    const skeleton = new spine.Skeleton(data);
    const skin = performance.skin || data.defaultSkin?.name || inventory.skins[0];
    if (skin) skeleton.setSkinByName(skin);
    skeleton.setToSetupPose();
    skeleton.updateWorldTransform(spine.Physics.reset);
    const animationData = new spine.AnimationStateData(data);
    animationData.defaultMix = (performance.mixMilliseconds ?? 0) / 1000;
    const animation = new spine.AnimationState(animationData);
    if (performance.entry) {
      animation.setAnimation(0, performance.entry, false);
      if (performance.idle) animation.addAnimation(0, performance.idle, true, 0);
    } else if (performance.idle) animation.setAnimation(0, performance.idle, true);
    const usable = (box: { x: number; y: number; width: number; height: number }) =>
      [box.x, box.y, box.width, box.height].every(Number.isFinite) && box.width > 0 && box.height > 0;
    let bounds = skeleton.getBoundsRect();
    if (!usable(bounds)) {
      animation.apply(skeleton);
      skeleton.updateWorldTransform(spine.Physics.reset);
      bounds = skeleton.getBoundsRect();
    }
    if (!usable(bounds)) throw Error("当前皮肤没有可显示的立绘。请选择包含角色图形的皮肤。");
    renderer = new spine.SceneRenderer(surface, gl);
    const display = renderer;
    const unitsPerPixel = Math.max(bounds.width / (size.width * .88), bounds.height / (size.height * .86));
    const viewWidth = size.width * unitsPerPixel, viewHeight = size.height * unitsPerPixel;
    display.camera.setViewport(viewWidth, viewHeight);
    display.camera.position.set(bounds.x + bounds.width / 2, bounds.y + viewHeight * .45, 0);
    target.width = size.width; target.height = size.height;
    gl.viewport(0, 0, size.width, size.height);
    gl.clearColor(0, 0, 0, 0);
    return { paint(milliseconds) {
      if (disposed) return;
      const delta = milliseconds / 1000;
      animation.update(delta);
      animation.apply(skeleton);
      skeleton.update(delta);
      skeleton.updateWorldTransform(spine.Physics.update);
      gl.clear(gl.COLOR_BUFFER_BIT);
      display.begin();
      display.drawSkeleton(skeleton, pma);
      display.end();
      output.clearRect(0, 0, size.width, size.height);
      output.drawImage(surface, 0, 0);
    } };
  } catch (error) { dispose(); throw error; }
}
