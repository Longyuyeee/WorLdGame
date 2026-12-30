import { useEffect, useRef, useState, type CSSProperties } from "react";
import { acquireNativeAtlasImage, type NativeAtlasSource } from "@world-studio/player-shell/native-atlas";
import {
  resolvePreviewCameraGeometry,
  resolvePreviewCharacterGeometry,
  type PreviewCameraGeometry,
  type LoadedPreviewMedia,
  type PreviewCharacterGeometry
} from "./preview-media-runtime";
import type { PreviewMediaRole } from "./preview-media-host";
import type { StageEasing } from "@world-studio/story-language";
import { PREVIEW_RENDER_HOST_CAPABILITIES, type PreviewRenderFrame } from "./preview-render-host";
import { PreviewVisualHost } from "./preview-visual-host";
import { mapClientPointToStage, type StageDesignPoint } from "./stage-surface";
import { backgroundArtworkStyle, type BackgroundAppearance } from "@world-studio/story-core";

type LoadedPreviewCharacter = LoadedPreviewMedia["characters"][number];

export interface PreviewCanvasImage {
  readonly source: CanvasImageSource;
  readonly width: number;
  readonly height: number;
}

export interface PreviewCanvasImageSet {
  readonly background?: PreviewCanvasImage;
  readonly previousBackground?: PreviewCanvasImage;
  readonly characters: ReadonlyMap<string, PreviewCanvasImage>;
}

export interface PreviewCanvasCharacterRect {
  readonly width: number;
  readonly height: number;
  readonly offsetX: number;
  readonly offsetY: number;
}

export function resolvePreviewCanvasCharacterRect(
  character: LoadedPreviewCharacter,
  imageWidth: number,
  imageHeight: number,
  designWidth: number,
  designHeight: number
): PreviewCanvasCharacterRect {
  const geometry = resolvePreviewCharacterGeometry(character);
  return resolveCanvasCharacterRect(geometry, imageWidth, imageHeight, designWidth, designHeight);
}

function resolveCanvasCharacterRect(
  geometry: PreviewCharacterGeometry,
  imageWidth: number,
  imageHeight: number,
  designWidth: number,
  designHeight: number
): PreviewCanvasCharacterRect {
  const safeWidth = Math.max(1, imageWidth);
  const safeHeight = Math.max(1, imageHeight);
  const fit = Math.min(designWidth * 0.46 / safeWidth, designHeight * 0.9 / safeHeight);
  const width = safeWidth * fit * geometry.scale;
  const height = safeHeight * fit * geometry.scale;
  return {
    width,
    height,
    offsetX: -geometry.anchorX * width,
    offsetY: -geometry.anchorY * height
  };
}

function interpolateGeometry(
  from: PreviewCharacterGeometry,
  to: PreviewCharacterGeometry,
  progress: number
): PreviewCharacterGeometry {
  const value = Math.min(1, Math.max(0, progress));
  const interpolate = (start: number, end: number) => start + (end - start) * value;
  return {
    x: interpolate(from.x, to.x),
    y: interpolate(from.y, to.y),
    scale: interpolate(from.scale, to.scale),
    rotation: interpolate(from.rotation, to.rotation),
    anchorX: interpolate(from.anchorX, to.anchorX),
    anchorY: interpolate(from.anchorY, to.anchorY)
  };
}

function cubicStageCoordinate(start: number, control1: number, control2: number, end: number, progress: number): number {
  const inverse = 1 - progress;
  return inverse ** 3 * start + 3 * inverse ** 2 * progress * control1 + 3 * inverse * progress ** 2 * control2 + progress ** 3 * end;
}

export function resolvePreviewCharacterGeometryAtProgress(
  character: LoadedPreviewCharacter,
  progress: number,
  defaultEasing: StageEasing = "linear"
): PreviewCharacterGeometry {
  const target = resolvePreviewCharacterGeometry(character);
  if (character.movementFrom === undefined) return target;
  const temporalProgress = previewStageEasingProgress(character.easing ?? defaultEasing, progress);
  const geometry = interpolateGeometry(character.movementFrom, target, temporalProgress);
  if (character.curve !== "bezier" || character.control1X === undefined || character.control1Y === undefined ||
      character.control2X === undefined || character.control2Y === undefined) return geometry;
  return {
    ...geometry,
    x: cubicStageCoordinate(character.movementFrom.x, character.control1X, character.control2X, target.x, temporalProgress),
    y: cubicStageCoordinate(character.movementFrom.y, character.control1Y, character.control2Y, target.y, temporalProgress)
  };
}

function interpolateCameraGeometry(from: PreviewCameraGeometry, to: PreviewCameraGeometry, progress: number): PreviewCameraGeometry {
  const value = Math.min(1, Math.max(0, progress));
  const interpolate = (start: number, end: number) => start + (end - start) * value;
  return { x: interpolate(from.x, to.x), y: interpolate(from.y, to.y), zoom: interpolate(from.zoom, to.zoom), rotation: interpolate(from.rotation, to.rotation) };
}

const CSS_EASING_CONTROL_POINTS: Readonly<Record<Exclude<StageEasing, "linear">, readonly [number, number, number, number]>> = {
  "ease-in": [0.42, 0, 1, 1],
  "ease-out": [0, 0, 0.58, 1],
  "ease-in-out": [0.42, 0, 0.58, 1]
};

function cubicBezierCoordinate(t: number, first: number, second: number): number {
  const inverse = 1 - t;
  return 3 * inverse * inverse * t * first + 3 * inverse * t * t * second + t * t * t;
}

export function previewStageEasingProgress(easing: StageEasing | undefined, progress: number): number {
  const bounded = Math.min(1, Math.max(0, progress));
  if (easing === undefined || easing === "linear" || bounded === 0 || bounded === 1) return bounded;
  const [x1, y1, x2, y2] = CSS_EASING_CONTROL_POINTS[easing];
  let lower = 0;
  let upper = 1;
  for (let iteration = 0; iteration < 24; iteration += 1) {
    const midpoint = (lower + upper) / 2;
    if (cubicBezierCoordinate(midpoint, x1, x2) < bounded) lower = midpoint;
    else upper = midpoint;
  }
  return cubicBezierCoordinate((lower + upper) / 2, y1, y2);
}

export function previewCanvasDurationMs(source: string | undefined, defaultDurationMilliseconds = 360): number {
  if (source === undefined) return defaultDurationMilliseconds;
  const match = /^(\d+(?:\.\d+)?)(ms|s)$/u.exec(source);
  if (match === null) return defaultDurationMilliseconds;
  const milliseconds = Number(match[1]) * (match[2] === "s" ? 1000 : 1);
  return Math.min(10_000, Math.max(0, milliseconds));
}

function drawCover(
  context: CanvasRenderingContext2D,
  image: PreviewCanvasImage,
  designWidth: number,
  designHeight: number,
  focusX = 50
): void {
  const scale = Math.max(designWidth / image.width, designHeight / image.height);
  const sourceWidth = designWidth / scale;
  const sourceHeight = designHeight / scale;
  context.drawImage(
    image.source,
    (image.width - sourceWidth) * focusX / 100,
    (image.height - sourceHeight) / 2,
    sourceWidth,
    sourceHeight,
    0,
    0,
    designWidth,
    designHeight
  );
}

function drawFallbackBackground(context: CanvasRenderingContext2D, designWidth: number, designHeight: number): void {
  const gradient = context.createLinearGradient(0, 0, 0, designHeight);
  gradient.addColorStop(0, "#715fae");
  gradient.addColorStop(0.66, "#efb26e");
  gradient.addColorStop(0.67, "#253149");
  context.fillStyle = gradient;
  context.fillRect(0, 0, designWidth, designHeight);
}

function drawBackgroundArtwork(context: CanvasRenderingContext2D, image: PreviewCanvasImage, width: number, height: number, look: BackgroundAppearance | undefined) {
  if (!look) { drawCover(context, image, width, height); return; }
  context.save();
  context.translate(width * (.5 + look.x / 100), height * (.5 + look.y / 100)); context.scale(look.scale, look.scale); context.rotate(look.rotation * Math.PI / 180); context.translate(-width / 2, -height / 2);
  const matrix = context.getTransform?.(), filterScale = matrix ? Math.hypot(matrix.a, matrix.b) : 1;
  context.filter = backgroundArtworkStyle(look).filter.replace(`blur(${look.blur}px)`, `blur(${look.blur * filterScale}px)`);
  if (look.fit !== "contain") drawCover(context, image, width, height, look.focusX);
  else { const fit = Math.min(width / image.width, height / image.height), w = image.width * fit, h = image.height * fit; context.drawImage(image.source, (width-w)/2, (height-h)/2, w, h); }
  context.restore();
}

function drawTransitionBackgrounds(
  context: CanvasRenderingContext2D,
  frame: PreviewRenderFrame,
  images: PreviewCanvasImageSet,
  designWidth: number,
  designHeight: number,
  selectedStatementId: string,
  progress: number,
  defaultEasing: StageEasing
): void {
  const transitionLayer = frame.background?.statementId === selectedStatementId
    ? frame.background
    : frame.previousBackground?.statementId === selectedStatementId
      ? frame.previousBackground
      : undefined;
  const effect = transitionLayer?.backgroundEffect;
  const transition = effect?.kind ?? transitionLayer?.transition;
  const bounded = previewStageEasingProgress(effect?.easing ?? transitionLayer?.easing ?? defaultEasing, progress);
  const previous = images.previousBackground;
  const current = images.background;
  const offset = (value: number) => { const distance = (effect?.distance ?? 100) / 100; const direction = effect?.direction ?? "right"; context.translate((direction === "right" ? 1 : direction === "left" ? -1 : 0) * designWidth * value * distance, (direction === "down" ? 1 : direction === "up" ? -1 : 0) * designHeight * value * distance); };
  const clip = (value: number) => {
    const direction = effect?.direction ?? "right"; context.beginPath();
    if (transition === "iris") context.arc(designWidth / 2, designHeight / 2, Math.hypot(designWidth, designHeight) / Math.SQRT2 * 1.5 * value, 0, Math.PI * 2);
    else if (direction === "left" || direction === "right") context.rect(direction === "right" ? designWidth * (1 - value) : 0, 0, designWidth * value, designHeight);
    else context.rect(0, direction === "down" ? designHeight * (1 - value) : 0, designWidth, designHeight * value);
    context.clip();
  };
  if (transition === "fade") {
    context.fillStyle = effect?.color ?? "#101827";
    context.fillRect(0, 0, designWidth, designHeight);
  } else if (previous === undefined) drawFallbackBackground(context, designWidth, designHeight);
  if (previous !== undefined) {
    context.save();
    context.globalAlpha = current !== undefined && transition === "fade"
      ? Math.max(0, 1 - bounded * 2)
      : current === undefined && (transition === "fade" || transition === "dissolve")
        ? 1 - bounded
        : 1;
    if (current === undefined && transition === "slide") { if (effect) offset(bounded); else context.translate(-designWidth * bounded, 0); }
    if (current === undefined && (transition === "wipe" || transition === "iris")) clip(1 - bounded);
    drawBackgroundArtwork(context, previous, designWidth, designHeight, frame.previousBackground?.backgroundEffect?.appearance);
    context.restore();
    context.globalAlpha = 1;
  }
  if (current === undefined) return;
  context.save();
  if (transition === "fade") context.globalAlpha = bounded < 0.5 ? 0 : (bounded - 0.5) * 2;
  else if (transition === "dissolve") context.globalAlpha = bounded;
  else context.globalAlpha = 1;
  if (transition === "slide") offset(1 - bounded);
  if (transition === "wipe" || transition === "iris") clip(bounded);
  drawBackgroundArtwork(context, current, designWidth, designHeight, frame.background?.backgroundEffect?.appearance);
  context.restore();
  context.globalAlpha = 1;
}

export function drawPreviewCanvasFrame(
  context: CanvasRenderingContext2D,
  frame: PreviewRenderFrame,
  images: PreviewCanvasImageSet,
  designWidth: number,
  designHeight: number,
  pixelWidth: number,
  pixelHeight: number,
  selectedStatementId: string,
  movementProgress = 1,
  defaultEasing: StageEasing = "linear"
): void {
  context.setTransform(pixelWidth / designWidth, 0, 0, pixelHeight / designHeight, 0, 0);
  context.clearRect(0, 0, designWidth, designHeight);
  const cameraTarget = resolvePreviewCameraGeometry(frame.camera);
  const camera = frame.camera?.movementFrom === undefined ? cameraTarget : interpolateCameraGeometry(frame.camera.movementFrom, cameraTarget, previewStageEasingProgress(frame.camera.easing ?? defaultEasing, movementProgress));
  context.save();
  context.translate(designWidth * (0.5 + camera.x / 100), designHeight * (0.5 + camera.y / 100));
  context.rotate(camera.rotation * Math.PI / 180);
  context.scale(camera.zoom, camera.zoom);
  context.translate(-designWidth * 0.5, -designHeight * 0.5);
  drawTransitionBackgrounds(context, frame, images, designWidth, designHeight, selectedStatementId, movementProgress, defaultEasing);
  for (const character of frame.characters) {
    const image = images.characters.get(character.statementId);
    if (image === undefined) continue;
    const characterProgress = previewStageEasingProgress(character.easing ?? defaultEasing, movementProgress);
    let geometry = resolvePreviewCharacterGeometryAtProgress(character, movementProgress, defaultEasing);
    if (character.entering === true && character.transition === "slide") {
      geometry = { ...geometry, x: geometry.x + 7 * (1 - characterProgress) };
    }
    const rect = resolveCanvasCharacterRect(geometry, image.width, image.height, designWidth, designHeight);
    context.save();
    context.globalAlpha = character.exiting === true ? 1 - characterProgress : character.entering === true ? characterProgress : 1;
    context.translate(designWidth * geometry.x / 100, designHeight * geometry.y / 100);
    context.rotate(geometry.rotation * Math.PI / 180);
    if (selectedStatementId === character.statementId) {
      context.shadowColor = "rgba(98, 215, 255, 0.85)";
      context.shadowBlur = Math.max(8, designWidth * 0.008);
    } else {
      context.shadowColor = "rgba(0, 0, 0, 0.38)";
      context.shadowBlur = Math.max(8, designWidth * 0.01);
      context.shadowOffsetY = Math.max(4, designHeight * 0.015);
    }
    if (character.mirrored) {
      context.translate(rect.offsetX * 2 + rect.width, 0);
      context.scale(-1, 1);
    }
    context.drawImage(image.source, rect.offsetX, rect.offsetY, rect.width, rect.height);
    context.restore();
  }
  context.restore();
}

interface PreviewCanvasHitProxyProps {
  readonly character: LoadedPreviewCharacter;
  readonly selected: boolean;
  readonly designWidth: number;
  readonly designHeight: number;
  readonly onSelect: (statementId: string) => void;
  readonly onStagePoint: (point: StageDesignPoint) => void;
  readonly defaultDurationMilliseconds?: number;
  readonly defaultEasing?: StageEasing;
}

export function PreviewCanvasHitProxy({
  character,
  selected,
  designWidth,
  designHeight,
  onSelect,
  onStagePoint,
  defaultDurationMilliseconds = 360,
  defaultEasing = "linear"
}: PreviewCanvasHitProxyProps) {
  const geometry = resolvePreviewCharacterGeometry(character);
  const movementFrom = character.movementFrom;
  const bezierPath = movementFrom !== undefined && character.curve === "bezier" && character.control1X !== undefined && character.control1Y !== undefined && character.control2X !== undefined && character.control2Y !== undefined
    ? `path("M ${movementFrom.x * designWidth / 100} ${movementFrom.y * designHeight / 100} C ${character.control1X * designWidth / 100} ${character.control1Y * designHeight / 100}, ${character.control2X * designWidth / 100} ${character.control2Y * designHeight / 100}, ${geometry.x * designWidth / 100} ${geometry.y * designHeight / 100}")`
    : undefined;
  const label = `选择 Stage 角色 ${character.assetId}${character.expression === undefined ? "" : `，表情 ${character.expression}`}`;
  return <button
    type="button"
    className={`stage-canvas-hit-proxy${movementFrom === undefined ? "" : " stage-canvas-hit-proxy--moving"}${bezierPath === undefined ? "" : " stage-canvas-hit-proxy--bezier"}${character.entering === true ? ` stage-canvas-hit-proxy--entering stage-transition--${character.transition ?? "fade"}` : ""}${character.exiting === true ? " stage-canvas-hit-proxy--exiting" : ""}${selected ? " is-selected" : ""}`}
    data-testid={`preview-character-${character.slot}`}
    data-stage-slot={character.slot}
    data-stage-x={geometry.x}
    data-stage-y={geometry.y}
    data-stage-easing={character.easing ?? defaultEasing}
    data-stage-curve={character.curve}
    aria-label={label}
    aria-pressed={selected}
    aria-hidden={character.exiting === true ? true : undefined}
    tabIndex={character.exiting === true ? -1 : undefined}
    disabled={character.exiting === true}
    onPointerDown={(event) => {
      event.stopPropagation();
      const stage = event.currentTarget.closest<HTMLElement>("[data-stage-surface]");
      if (stage === null) return;
      const point = mapClientPointToStage(event.clientX, event.clientY, stage.getBoundingClientRect(), designWidth, designHeight);
      if (point !== null) onStagePoint(point);
    }}
    onClick={() => onSelect(character.statementId)}
    style={{
      zIndex: character.z ?? 0,
      left: bezierPath === undefined ? `${geometry.x}%` : 0,
      top: bezierPath === undefined ? `${geometry.y}%` : 0,
      transform: `translate(${-geometry.anchorX * 100}%, ${-geometry.anchorY * 100}%) rotate(${geometry.rotation}deg)`,
      animationDuration: character.duration ?? `${defaultDurationMilliseconds}ms`,
      animationTimingFunction: character.easing ?? defaultEasing,
      ...(bezierPath === undefined ? {} : { offsetPath: bezierPath, offsetDistance: "100%", offsetRotate: "0deg", offsetAnchor: "0 0" }),
      ...(movementFrom === undefined ? {} : {
        "--stage-move-from-left": `${movementFrom.x}%`,
        "--stage-move-from-top": `${movementFrom.y}%`,
        "--stage-move-from-transform": `translate(${-movementFrom.anchorX * 100}%, ${-movementFrom.anchorY * 100}%) rotate(${movementFrom.rotation}deg)`
      })
    } as CSSProperties}
  />;
}

interface PreviewCanvasHostProps {
  readonly frame: PreviewRenderFrame;
  readonly designWidth: number;
  readonly designHeight: number;
  readonly pixelWidth: number;
  readonly pixelHeight: number;
  readonly selectedStatementId: string;
  readonly pickedCharacterSlots?: readonly string[] | undefined;
  readonly onSelect: (statementId: string) => void;
  readonly onStagePoint: (point: StageDesignPoint) => void;
  readonly onRuntimeError: (
    role: PreviewMediaRole,
    layer: { readonly statementId: string; readonly assetId: string }
  ) => void;
  readonly defaultDurationMilliseconds?: number;
  readonly defaultEasing?: StageEasing;
}

async function loadCanvasImage(url: string, signal: AbortSignal, atlas?: NativeAtlasSource): Promise<PreviewCanvasImage> {
  if (atlas) {
    try {
      const image = await acquireNativeAtlasImage(atlas, undefined, signal);
      if (signal.aborted) { image.release(); throw new DOMException("Cancelled", "AbortError"); }
      signal.addEventListener("abort", image.release, {once:true});
      return image;
    } catch (error) { if (signal.aborted) throw error; }
  }
  return new Promise((resolve, reject) => {
    const image = new Image();
    const finish = () => signal.removeEventListener("abort", abort);
    const abort = () => {
      image.src = "";
      finish();
      reject(new DOMException("Canvas image decode was cancelled", "AbortError"));
    };
    image.onload = () => {
      finish();
      resolve({ source: image, width: image.naturalWidth, height: image.naturalHeight });
    };
    image.onerror = () => {
      finish();
      reject(new Error("Canvas image decode failed"));
    };
    signal.addEventListener("abort", abort, { once: true });
    image.src = url;
  });
}

export function PreviewCanvasHost({
  frame,
  designWidth,
  designHeight,
  pixelWidth,
  pixelHeight,
  selectedStatementId,
  pickedCharacterSlots,
  onSelect,
  onStagePoint,
  onRuntimeError,
  defaultDurationMilliseconds = 360,
  defaultEasing = "linear"
}: PreviewCanvasHostProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const runtimeErrorRef = useRef(onRuntimeError);
  runtimeErrorRef.current = onRuntimeError;
  const [fallback, setFallback] = useState(false);
  const activeTransition = frame.background?.statementId === selectedStatementId
    ? frame.background
    : frame.previousBackground?.statementId === selectedStatementId
      ? frame.previousBackground
      : undefined;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas === null) return;
    let context: CanvasRenderingContext2D | null = null;
    try {
      context = canvas.getContext("2d");
    } catch {
      setFallback(true);
      return;
    }
    if (context === null) {
      setFallback(true);
      return;
    }
    const controller = new AbortController();
    const characterImages = new Map<string, PreviewCanvasImage>();
    const imageTasks: Promise<void>[] = [];
    let animationFrame = 0;
    let movementProgress = activeTransition?.transition !== undefined || frame.camera?.movementFrom !== undefined || frame.characters.some((character) => character.entering === true || character.movementFrom !== undefined || character.exiting === true) ? 0 : 1;
    let backgroundImage: PreviewCanvasImage | undefined;
    let previousBackgroundImage: PreviewCanvasImage | undefined;
    const draw = () => {
      if (controller.signal.aborted) return;
      canvas.dataset.nativeAtlasLayers = String([backgroundImage, previousBackgroundImage, ...characterImages.values()].filter(image => image?.source instanceof HTMLCanvasElement && image.source.dataset.nativeAtlas === "ready").length);
      drawPreviewCanvasFrame(
        context,
        frame,
        {
          ...(backgroundImage === undefined ? {} : { background: backgroundImage }),
          ...(previousBackgroundImage === undefined ? {} : { previousBackground: previousBackgroundImage }),
          characters: characterImages
        },
        designWidth,
        designHeight,
        pixelWidth,
        pixelHeight,
        selectedStatementId,
        movementProgress,
        defaultEasing
      );
    };
    draw();
    if (frame.background !== undefined) {
      const layer = frame.background;
      imageTasks.push(loadCanvasImage(layer.url, controller.signal, layer.atlas).then((image) => {
        backgroundImage = image;
        draw();
      }).catch((error: unknown) => {
        if (!controller.signal.aborted && !(error instanceof DOMException && error.name === "AbortError")) {
          runtimeErrorRef.current("background", layer);
        }
      }));
    }
    if (frame.previousBackground !== undefined) {
      const layer = frame.previousBackground;
      imageTasks.push(loadCanvasImage(layer.url, controller.signal, layer.atlas).then((image) => {
        previousBackgroundImage = image;
        draw();
      }).catch((error: unknown) => {
        if (!controller.signal.aborted && !(error instanceof DOMException && error.name === "AbortError")) {
          runtimeErrorRef.current("background", layer);
        }
      }));
    }
    for (const character of frame.characters) {
      imageTasks.push(loadCanvasImage(character.url, controller.signal, character.atlas).then((image) => {
        characterImages.set(character.statementId, image);
        draw();
      }).catch((error: unknown) => {
        if (!controller.signal.aborted && !(error instanceof DOMException && error.name === "AbortError")) {
          runtimeErrorRef.current("character", character);
        }
      }));
    }
    void Promise.allSettled(imageTasks).then(() => {
      if (controller.signal.aborted || movementProgress === 1) return;
      const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
      const duration = Math.max(0, ...(activeTransition?.backgroundEffect ? activeTransition.backgroundEffect.kind === "none" ? [] : [activeTransition.backgroundEffect.duration] : activeTransition?.transition === undefined ? [] : [previewCanvasDurationMs(activeTransition.duration, defaultDurationMilliseconds)]), ...(frame.camera?.movementFrom === undefined ? [] : [previewCanvasDurationMs(frame.camera.duration, defaultDurationMilliseconds)]), ...frame.characters
        .filter((character) => character.entering === true || character.movementFrom !== undefined || character.exiting === true)
        .map((character) => previewCanvasDurationMs(character.duration, defaultDurationMilliseconds)));
      if (reducedMotion || duration === 0) {
        movementProgress = 1;
        draw();
        return;
      }
      let startedAt: number | undefined;
      const animate = (timestamp: number) => {
        if (controller.signal.aborted) return;
        startedAt ??= timestamp;
        movementProgress = Math.min(1, (timestamp - startedAt) / duration);
        draw();
        if (movementProgress < 1) animationFrame = window.requestAnimationFrame(animate);
      };
      animationFrame = window.requestAnimationFrame(animate);
    });
    return () => {
      controller.abort();
      if (animationFrame !== 0) window.cancelAnimationFrame(animationFrame);
    };
  }, [defaultDurationMilliseconds, defaultEasing, designHeight, designWidth, frame.generation, frame.planKey, frame.status, frame.errorCount, pixelHeight, pixelWidth, selectedStatementId]);

  // SVG luminance masks preserve the imported texture at the full stage resolution.
  if (fallback || frame.stageEffects?.length || frame.background?.backgroundEffect?.appearanceMotion?.enabled || frame.background?.backgroundEffect?.kind === "mask" || frame.previousBackground?.backgroundEffect?.kind === "mask") return <PreviewVisualHost
    frame={{ ...frame, backend: PREVIEW_RENDER_HOST_CAPABILITIES.fallbackBackend }}
    designWidth={designWidth}
    designHeight={designHeight}
    selectedStatementId={selectedStatementId}
    pickedCharacterSlots={pickedCharacterSlots}
    onSelect={onSelect}
    onStagePoint={onStagePoint}
    onRuntimeError={onRuntimeError}
    defaultDurationMilliseconds={defaultDurationMilliseconds}
    defaultEasing={defaultEasing}
  />;

  return <div
    className="stage-visual-host stage-canvas-host"
    data-testid="preview-visual-host"
    data-render-contract={frame.contractVersion}
    data-render-backend={frame.backend}
    data-render-status={frame.status}
    data-render-generation={frame.generation}
  >
    <canvas
      key={frame.planKey}
      ref={canvasRef}
      className="stage-canvas"
      width={pixelWidth}
      height={pixelHeight}
      role="img"
      aria-label="Canvas 2D 舞台画面"
      data-background-transition={activeTransition?.transition}
    />
    <div className="stage-canvas-hit-plane" data-camera-statement={frame.camera?.statementId} style={frame.camera === undefined ? undefined : {
      transformOrigin: "50% 50%",
      transform: `translate(${frame.camera.x}%, ${frame.camera.y}%) scale(${frame.camera.zoom}) rotate(${frame.camera.rotation}deg)`,
      transition: `transform ${frame.camera.duration ?? `${defaultDurationMilliseconds}ms`} ${frame.camera.easing ?? defaultEasing}`
    }}>
      {frame.characters.map((character) => <PreviewCanvasHitProxy
        key={character.slot}
        character={character}
        selected={pickedCharacterSlots ? pickedCharacterSlots.includes(character.slot ?? "primary") : selectedStatementId === character.statementId}
        designWidth={designWidth}
        designHeight={designHeight}
        onSelect={onSelect}
        onStagePoint={onStagePoint}
        defaultDurationMilliseconds={defaultDurationMilliseconds}
        defaultEasing={defaultEasing}
      />)}
    </div>
  </div>;
}
