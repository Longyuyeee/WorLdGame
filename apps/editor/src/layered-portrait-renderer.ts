import { portraitLayerBox, type LayeredPortrait } from "@world-studio/project-domain";
export { portraitLayerBox };

export function portraitCanvasSize(body: ImageBitmap) {
  const scale = Math.min(1, 2048 / Math.max(body.width, body.height));
  return { width: Math.max(1, Math.round(body.width * scale)), height: Math.max(1, Math.round(body.height * scale)) };
}

export function drawLayeredPortrait(canvas: HTMLCanvasElement, draft: LayeredPortrait, images: ReadonlyMap<string, ImageBitmap>, original: boolean,
  expression?: { blink: boolean; mouth: boolean }) {
  const body = images.get(draft.bodyAssetId), context = canvas.getContext("2d");
  if (!context || !body) return;
  const size = portraitCanvasSize(body);
  if (canvas.width !== size.width || canvas.height !== size.height) {
    canvas.width = size.width;
    canvas.height = size.height;
  }
  context.globalAlpha = 1;
  context.clearRect(0, 0, size.width, size.height);
  if (original) {
    context.drawImage(body, 0, 0, size.width, size.height);
    return;
  }
  for (const layer of draft.layers) {
    const image = images.get(layer.assetId);
    if (!image || !layer.visible || !layer.opacity) continue;
    const box = portraitLayerBox(layer, size, image);
    const blink = expression?.blink ? draft.performance?.blink : undefined;
    const mouth = expression?.mouth ? draft.performance?.mouth : undefined;
    const alternate = blink?.layerId === layer.layerId ? blink.imageAssetId : mouth?.layerId === layer.layerId ? mouth.imageAssetId : "";
    context.globalAlpha = layer.opacity / 100;
    context.drawImage(images.get(alternate) ?? image, box.x, box.y, box.width, box.height);
  }
}
