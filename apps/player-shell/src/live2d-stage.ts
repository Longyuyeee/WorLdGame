import type { ExternalPortraitPerformance } from "@world-studio/project-domain";
import { live2dMappingError, type Live2dPackage } from "./live2d-package";
import { loadPinnedModelRuntime } from "./load-pinned-model-runtime";

// Versions and hashes are paired. A replaced upstream script must not be executed.
const dependencies = [
  [["https://cubism.live2d.com/sdk-web/core/05/live2dcubismcore.min.js"], "MeKqhuhBpq1ZqqshjOzqDOQJ/00BuDVdnNeYgPKul9hmgROzmT17WkmUeFJ9Jlrb"],
  [["https://unpkg.com/pixi.js@6.5.10/dist/browser/pixi.min.js", "https://cdn.jsdelivr.net/npm/pixi.js@6.5.10/dist/browser/pixi.min.js"],
    "98eYPI3XO3wKMBW5IUYk3WpffOsMLc+0WSK+ZMutD8S5R6e4E7hKIqFKcdHBLOMB"],
  [["https://unpkg.com/pixi-live2d-display@0.4.0/dist/cubism4.min.js", "https://cdn.jsdelivr.net/npm/pixi-live2d-display@0.4.0/dist/cubism4.min.js"],
    "x73Ez+8Lf2UpkuWDPMvQ/T8scXzifx3geDffp4EdBI2/r/z+NlTxlHA5xySHOP7n"],
] as const;

export interface Live2dParameter { readonly id: string; readonly min: number; readonly max: number; readonly initial: number }
interface CubismModel {
  getParameterIndex(id: string): number;
  getParameterCount(): number;
  getParameterMaximumValue(index: number): number;
  getParameterMinimumValue(index: number): number;
  getParameterDefaultValue(index: number): number;
  setParameterValueByIndex(index: number, value: number): void;
  readonly _parameterIds: readonly string[];
}
interface DisplayModel {
  readonly width: number;
  readonly height: number;
  readonly scale: { set(value: number): void };
  readonly position: { set(x: number, y: number): void };
  readonly internalModel?: { readonly coreModel: CubismModel; on(event: string, callback: () => void): void };
  emit(event: "destroy"): void;
  update(delta: number): void;
  motion(group: string, index: number, priority: number): Promise<boolean>;
  expression(id: string): Promise<boolean>;
  destroy(options: { texture: boolean; baseTexture: boolean }): void;
}
interface PixiRuntime {
  Renderer: new (options: Record<string, unknown>) => { render(model: DisplayModel): void; destroy(removeView: boolean): void };
  utils: { TextureCache: Record<string, { destroy(baseTexture: boolean): void } | undefined> };
  live2d: {
    config: { sound: boolean; preserveExpressionOnMotion: boolean };
    Cubism4ModelSettings: new (settings: Record<string, unknown>) => { resolveURL(path: string): string };
    Live2DModel: { fromSync(settings: unknown, options: Record<string, unknown>): DisplayModel };
  };
}
interface CoreRuntime { Moc: { prototype: { hasMocConsistency(buffer: ArrayBuffer): number } } }
const globals = () => window as Window & { readonly PIXI?: PixiRuntime; readonly Live2DCubismCore?: CoreRuntime };

let enabled: Promise<{ pixi: PixiRuntime; core: CoreRuntime }> | undefined;
let dependenciesLoaded = 0;

function loadRuntime() {
  enabled ??= (async () => {
    for (const [urls, hash] of dependencies.slice(dependenciesLoaded)) {
      await loadPinnedModelRuntime(urls, hash, "Live2D");
      dependenciesLoaded++;
    }
    const { PIXI: pixi, Live2DCubismCore: core } = globals();
    if (!pixi?.live2d || !core?.Moc) throw Error("当前浏览器无法初始化 Live2D，暂用静态替代图。");
    pixi.live2d.config.sound = false;
    pixi.live2d.config.preserveExpressionOnMotion = true;
    return { pixi, core };
  })().catch(error => {
    enabled = undefined;
    throw error;
  });
  return enabled;
}

export interface Live2dStage {
  readonly parameters: readonly Live2dParameter[];
  paint(delta: number): void;
  dispose(): void;
}

export async function openLive2dStage(
  target: HTMLCanvasElement, source: Live2dPackage, performance: ExternalPortraitPerformance,
  size: { width: number; height: number }, signal: AbortSignal, onFailure: (message: string) => void,
): Promise<Live2dStage> {
  const mapping = live2dMappingError(source, performance);
  if (mapping) throw Error(mapping);
  const { pixi, core } = await loadRuntime();
  signal.throwIfAborted();
  const references = source.settings.FileReferences as Record<string, unknown>;
  const folder = source.path.slice(0, source.path.lastIndexOf("/") + 1);
  const moc = source.files.get(folder + String(references.Moc))!;
  if (!core.Moc.prototype.hasMocConsistency(new Uint8Array(moc).buffer)) throw Error(`无法校验「${references.Moc}」，请用受支持的 Cubism 版本重新导出。`);
  const surface = document.createElement("canvas");
  const output = target.getContext("2d");
  if (!output) throw Error("Canvas 不可用，暂用静态替代图。");
  const renderer = new pixi.Renderer({
    view: surface, width: size.width, height: size.height, resolution: 1, backgroundAlpha: 0,
    antialias: false, clearBeforeRender: true, powerPreference: "low-power",
  });
  const urls = new Map<string, string>();
  let model: DisplayModel | undefined;
  let disposed = false;
  const releaseModel = () => {
    if (!model?.internalModel) return;
    const instance = model;
    model = undefined;
    instance.destroy({ texture: true, baseTexture: true });
  };
  const onContextLost = (event: Event) => { event.preventDefault(); onFailure("WebGL 渲染已中断，暂用静态替代图。"); };
  surface.addEventListener("webglcontextlost", onContextLost);
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    signal.removeEventListener("abort", dispose);
    surface.removeEventListener("webglcontextlost", onContextLost);
    try {
      // Cubism's destroy() requires the internal model. Its event also cancels pending XHRs.
      if (model?.internalModel) releaseModel();
      else model?.emit("destroy");
    }
    finally {
      try { renderer.destroy(true); }
      finally { urls.forEach(url => { pixi.utils.TextureCache[url]?.destroy(true); URL.revokeObjectURL(url); }); }
    }
  };
  signal.addEventListener("abort", dispose, { once: true });
  try {
    const idle = source.motions.find(row => row.id === performance.idle)?.definition;
    const entry = source.motions.find(row => row.id === performance.entry)?.definition;
    const settings = new pixi.live2d.Cubism4ModelSettings({
      ...source.settings, url: new URL("world-model.model3.json", document.baseURI).href,
      FileReferences: { ...references, Motions: { ...(idle ? { WorldIdle: [idle] } : {}), ...(entry ? { WorldEntry: [entry] } : {}) } },
    });
    settings.resolveURL = relative => {
      const cached = urls.get(relative);
      if (cached) return cached;
      signal.throwIfAborted();
      const bytes = source.files.get(folder + relative);
      if (!bytes) throw Error(`缺少模型依赖「${relative}」。`);
      const type = relative.endsWith(".json") ? "application/json" : relative.toLowerCase().endsWith(".png") ? "image/png" : "application/octet-stream";
      const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type }));
      urls.set(relative, url);
      return url;
    };
    const loaded = await new Promise<DisplayModel>((resolve, reject) => {
      const abort = () => finish(signal.reason ?? new DOMException("Aborted", "AbortError"));
      const timer = setTimeout(() => finish(Error("模型加载超时，暂用静态替代图。")), 8000);
      const finish = (error?: unknown) => {
        clearTimeout(timer);
        signal.removeEventListener("abort", abort);
        error ? reject(error) : resolve(model!);
      };
      const settled = (error?: unknown) => { if (disposed) releaseModel(); else finish(error); };
      signal.addEventListener("abort", abort, { once: true });
      try {
        model = pixi.live2d.Live2DModel.fromSync(settings, {
          autoUpdate: false, autoInteract: false, motionPreload: "NONE", idleMotionGroup: "WorldIdle",
          onLoad: () => settled(), onError: (error: unknown) => settled(error ?? Error("模型解码失败。")),
        });
      } catch (error) { finish(error); }
    });
    signal.throwIfAborted();
    const internalModel = loaded.internalModel;
    if (!internalModel) throw Error("模型解码失败。");
    const modelCore = internalModel.coreModel;
    const parameters = modelCore._parameterIds.slice(0, modelCore.getParameterCount()).map((id, index) => ({
      id, min: modelCore.getParameterMinimumValue(index), max: modelCore.getParameterMaximumValue(index),
      initial: modelCore.getParameterDefaultValue(index),
    })).filter(row => /^[A-Za-z][A-Za-z0-9._-]{0,127}$/u.test(row.id) && [row.min, row.max, row.initial].every(Number.isFinite));
    if (performance.parameter) {
      const index = modelCore.getParameterIndex(performance.parameter);
      if (index >= modelCore.getParameterCount()) throw Error(`模型中没有参数「${performance.parameter}」。`);
      internalModel.on("beforeModelUpdate", () => modelCore.setParameterValueByIndex(index, performance.parameterValue));
    }
    if (performance.expression && !await loaded.expression(performance.expression)) throw Error(`无法播放表情「${performance.expression}」。`);
    if (entry && !await loaded.motion("WorldEntry", 0, 3)) throw Error(`无法播放动作「${performance.entry}」。`);
    signal.throwIfAborted();
    if (!loaded.width || !loaded.height) throw Error("模型画幅无效，暂用静态替代图。");
    const scale = Math.min(size.width / loaded.width, size.height / loaded.height);
    loaded.position.set((size.width - loaded.width * scale) / 2, size.height - loaded.height * scale);
    loaded.scale.set(scale);
    target.width = size.width;
    target.height = size.height;
    return { parameters, dispose, paint(delta) {
      if (disposed) return;
      loaded.update(delta);
      renderer.render(loaded);
      output.clearRect(0, 0, size.width, size.height);
      output.drawImage(surface, 0, 0);
    } };
  } catch (error) {
    dispose();
    throw error;
  }
}
