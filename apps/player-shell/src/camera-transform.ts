export interface CameraGeometry { readonly x: number; readonly y: number; readonly zoom: number; readonly rotation: number }
export function cameraTransform(value: CameraGeometry): string {
  return `translate(${value.x}%, ${value.y}%) scale(${value.zoom}) rotate(${value.rotation}deg)`;
}
