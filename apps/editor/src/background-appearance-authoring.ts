import { DEFAULT_BACKGROUND_APPEARANCE, type BackgroundAppearance } from "@world-studio/story-core";
export type BackgroundAppearanceForm = { [K in keyof BackgroundAppearance]-?: string };
export const backgroundAppearanceForm = (value: BackgroundAppearance = DEFAULT_BACKGROUND_APPEARANCE): BackgroundAppearanceForm => Object.fromEntries(Object.entries({ ...DEFAULT_BACKGROUND_APPEARANCE, ...value, focusX: value.focusX ?? 50 }).map(([key, v]) => [key, String(v)])) as BackgroundAppearanceForm;
export const backgroundAppearanceValue = (value: BackgroundAppearanceForm): BackgroundAppearance => Object.fromEntries(Object.entries(value).map(([key, v]) => [key, key === "fit" ? v : v.trim() ? Number(v) : NaN])) as unknown as BackgroundAppearance;
export const BACKGROUND_LOOK_STARTERS: readonly { name: string; description: string; value: Partial<BackgroundAppearance> }[] = [
  { name: "原始色彩", description: "恢复图片本来的色彩", value: { brightness: 100, contrast: 100, saturation: 100, sepia: 0, hue: 0, blur: 0 } },
  { name: "暖色回忆", description: "淡淡暖色与柔和对比", value: { brightness: 108, contrast: 90, saturation: 80, sepia: 35, hue: -10, blur: 0 } },
  { name: "冷调夜色", description: "压低亮度，保留冷色氛围", value: { brightness: 65, contrast: 115, saturation: 75, sepia: 0, hue: 15, blur: 0 } },
  { name: "褪色旧照", description: "低饱和与旧照片色调", value: { brightness: 105, contrast: 85, saturation: 15, sepia: 60, hue: 0, blur: 0 } },
  { name: "柔焦梦境", description: "提高亮度，轻柔模糊远景", value: { brightness: 115, contrast: 85, saturation: 90, sepia: 10, hue: 0, blur: 4 } }
];
export const BACKGROUND_COMPOSITION_STARTERS: readonly { name: string; value: Partial<BackgroundAppearance> }[] = [
  { name: "铺满画面", value: { fit: "cover", x: 0, y: 0, scale: 1, rotation: 0 } },
  { name: "完整显示", value: { fit: "contain", x: 0, y: 0, scale: 1, rotation: 0 } },
  { name: "背景左侧特写", value: { fit: "cover", x: 18, y: 0, scale: 1.4, rotation: 0 } },
  { name: "背景右侧特写", value: { fit: "cover", x: -18, y: 0, scale: 1.4, rotation: 0 } },
  { name: "倾斜近景", value: { fit: "cover", x: 0, y: 0, scale: 1.25, rotation: -4 } }
];
/** Pointer movement is converted back through the actual camera and editor viewport. */
export function backgroundPan(value: BackgroundAppearance, delta: { x: number; y: number }, stage: { width: number; height: number; a: number; b: number; c: number; d: number; viewScale: number }, snap = true, lock = false): BackgroundAppearance {
  const det = stage.a * stage.d - stage.b * stage.c;
  if (![delta.x,delta.y,...Object.values(stage)].every(Number.isFinite) || Math.abs(det) < 1e-8 || Math.min(stage.width,stage.height,stage.viewScale) <= 0) return value;
  let dx = (stage.d * delta.x - stage.c * delta.y) / det / stage.viewScale / stage.width * 100;
  let dy = (-stage.b * delta.x + stage.a * delta.y) / det / stage.viewScale / stage.height * 100;
  if (lock) { if (Math.abs(dx) >= Math.abs(dy)) dy = 0; else dx = 0; }
  const clamp = (n: number) => Number(Math.min(100, Math.max(-100, snap ? Math.round(n * 2) / 2 : n)).toFixed(4));
  return { ...value, x: dx === 0 ? value.x : clamp(value.x + dx), y: dy === 0 ? value.y : clamp(value.y + dy) };
}
