export interface BackgroundAppearance {
  readonly fit: "auto" | "cover" | "contain";
  /** Horizontal position within the part of a wide image cropped by cover. */
  readonly focusX?: number;
  readonly x: number; readonly y: number; readonly scale: number; readonly rotation: number;
  readonly brightness: number; readonly contrast: number; readonly saturation: number;
  readonly hue: number; readonly sepia: number; readonly blur: number;
}
export const DEFAULT_BACKGROUND_APPEARANCE: BackgroundAppearance = { fit: "auto", focusX: 50, x: 0, y: 0, scale: 1, rotation: 0, brightness: 100, contrast: 100, saturation: 100, hue: 0, sepia: 0, blur: 0 };
export const BACKGROUND_APPEARANCE_PARAMETERS = { fit: "backgroundFit", focusX: "backgroundFocusX", x: "backgroundX", y: "backgroundY", scale: "backgroundScale", rotation: "backgroundRotation", brightness: "backgroundBrightness", contrast: "backgroundContrast", saturation: "backgroundSaturation", hue: "backgroundHue", sepia: "backgroundSepia", blur: "backgroundBlur" } as const;
export const BACKGROUND_APPEARANCE_RANGES = { focusX: [0, 100], x: [-100, 100], y: [-100, 100], scale: [.5, 3], rotation: [-180, 180], brightness: [0, 200], contrast: [0, 200], saturation: [0, 200], hue: [-180, 180], sepia: [0, 100], blur: [0, 24] } as const;
export const BACKGROUND_COMPOSITION_FIELDS = ["fit", "focusX", "x", "y", "scale", "rotation"] as const;
export const BACKGROUND_COLOR_FIELDS = ["brightness", "contrast", "saturation", "hue", "sepia", "blur"] as const;
export function backgroundAppearanceError(parameters: Readonly<Record<string, unknown>>): string | undefined {
  if (parameters.backgroundFit !== undefined && !["auto", "cover", "contain"].includes(String(parameters.backgroundFit))) return "背景填充方式无效";
  for (const key of Object.keys(BACKGROUND_APPEARANCE_RANGES) as (keyof typeof BACKGROUND_APPEARANCE_RANGES)[]) {
    const name = BACKGROUND_APPEARANCE_PARAMETERS[key], value = parameters[name], [min, max] = BACKGROUND_APPEARANCE_RANGES[key];
    if (value !== undefined && (typeof value !== "number" && typeof value !== "string" || !/^-?\d+(?:\.\d+)?$/u.test(String(value)) || Number(value) < min || Number(value) > max)) return `${name}需为${min}–${max}之间的数值`;
  }
  return undefined;
}
export function readBackgroundAppearance(parameters: Readonly<Record<string, unknown>>): BackgroundAppearance {
  if (backgroundAppearanceError(parameters)) return { ...DEFAULT_BACKGROUND_APPEARANCE };
  const result = { ...DEFAULT_BACKGROUND_APPEARANCE };
  for (const key of Object.keys(BACKGROUND_APPEARANCE_PARAMETERS) as (keyof BackgroundAppearance)[]) {
    const value = parameters[BACKGROUND_APPEARANCE_PARAMETERS[key]];
    if (value !== undefined) Object.assign(result, { [key]: key === "fit" ? value : Number(value) });
  }
  return result;
}
export function backgroundAppearanceParameters(value: BackgroundAppearance): Record<string, string> {
  return Object.fromEntries((Object.keys(BACKGROUND_APPEARANCE_PARAMETERS) as (keyof BackgroundAppearance)[]).map(key => [BACKGROUND_APPEARANCE_PARAMETERS[key], String(value[key] ?? DEFAULT_BACKGROUND_APPEARANCE[key])]));
}
export function validBackgroundAppearance(value: unknown): value is BackgroundAppearance {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const p = value as BackgroundAppearance;
  return Object.keys(p).every(key => Object.hasOwn(DEFAULT_BACKGROUND_APPEARANCE, key))
    && typeof p.fit === "string" && Object.keys(BACKGROUND_APPEARANCE_RANGES).every(key => (key === "focusX" && p.focusX === undefined) || (typeof p[key as keyof BackgroundAppearance] === "number" && Number.isFinite(p[key as keyof BackgroundAppearance])))
    && !backgroundAppearanceError(backgroundAppearanceParameters(p));
}
export function backgroundAppearanceEqual(a: BackgroundAppearance | undefined, b: BackgroundAppearance | undefined) {
  const first = a ?? DEFAULT_BACKGROUND_APPEARANCE, second = b ?? DEFAULT_BACKGROUND_APPEARANCE;
  return (Object.keys(DEFAULT_BACKGROUND_APPEARANCE) as (keyof BackgroundAppearance)[]).every(key => (first[key] ?? DEFAULT_BACKGROUND_APPEARANCE[key]) === (second[key] ?? DEFAULT_BACKGROUND_APPEARANCE[key]));
}
export function backgroundArtworkStyle(value: BackgroundAppearance = DEFAULT_BACKGROUND_APPEARANCE) {
  return { objectPosition: `${value.fit === "contain" ? 50 : value.focusX ?? 50}% 50%`, transform: `translate(${value.x}%, ${value.y}%) scale(${value.scale}) rotate(${value.rotation}deg)`, filter: `brightness(${value.brightness}%) contrast(${value.contrast}%) saturate(${value.saturation}%) sepia(${value.sepia}%) hue-rotate(${value.hue}deg) blur(${value.blur}px)` };
}
export function backgroundImageFit(value: BackgroundAppearance | undefined): "cover" | "contain" | undefined {
  return value?.fit === "auto" ? undefined : value?.fit;
}
