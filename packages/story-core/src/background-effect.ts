import { BACKGROUND_APPEARANCE_PARAMETERS, backgroundAppearanceError, backgroundAppearanceParameters, readBackgroundAppearance, validBackgroundAppearance, type BackgroundAppearance } from "./background-appearance";
import { backgroundAppearanceMotionError, backgroundAppearanceMotionParameters, readBackgroundAppearanceMotion, validBackgroundAppearanceMotion, type BackgroundAppearanceMotion } from "./background-appearance-motion";
export const BACKGROUND_TRANSITIONS = ["fade", "dissolve", "slide", "wipe", "iris", "mask"] as const;
export type BackgroundTransition = "none" | typeof BACKGROUND_TRANSITIONS[number];
export type BackgroundDirection = "left" | "right" | "up" | "down";
export interface BackgroundEffect {
  readonly kind: BackgroundTransition; readonly duration: number;
  readonly easing: "linear" | "ease-in" | "ease-out" | "ease-in-out";
  readonly direction: BackgroundDirection; readonly color: string; readonly distance: number;
  readonly maskAssetId?: string; readonly maskSoftness?: number; readonly maskInverted?: boolean;
  readonly appearance?: BackgroundAppearance;
  readonly appearanceMotion?: BackgroundAppearanceMotion;
}
export const DEFAULT_BACKGROUND_EFFECT: BackgroundEffect = { kind: "none", duration: 600, easing: "ease-in-out", direction: "right", color: "#101827", distance: 100 };
export function isBackgroundTransition(value: unknown): value is Exclude<BackgroundTransition, "none"> {
  return typeof value === "string" && (BACKGROUND_TRANSITIONS as readonly string[]).includes(value);
}
export function backgroundEffectError(p: Readonly<Record<string, unknown>>): string | undefined {
  if (p.transition !== undefined && !isBackgroundTransition(p.transition)) return "背景转场类型无效";
  if (p.transition === "mask" && (typeof p.transitionAsset !== "string" || !/^[A-Za-z][A-Za-z0-9._:-]{0,127}$/u.test(p.transitionAsset))) return "遮罩转场需要选择遮罩图片";
  if (p.transitionMaskSoftness !== undefined && (typeof p.transitionMaskSoftness !== "number" && typeof p.transitionMaskSoftness !== "string" || !/^\d+(?:\.\d+)?$/u.test(String(p.transitionMaskSoftness)) || Number(p.transitionMaskSoftness) > 100)) return "遮罩边缘柔和度需为0–100%";
  if (p.transitionMaskInvert !== undefined && !["true", "false", true, false].includes(p.transitionMaskInvert as string | boolean)) return "遮罩明暗顺序无效";
  if (p.easing !== undefined && !["linear", "ease-in", "ease-out", "ease-in-out"].includes(String(p.easing))) return "背景缓动无效";
  if (p.transitionDirection !== undefined && !["left", "right", "up", "down"].includes(String(p.transitionDirection))) return "背景转场方向无效";
  if (p.transitionColor !== undefined && (typeof p.transitionColor !== "string" || !/^#[0-9a-fA-F]{6}$/u.test(p.transitionColor))) return "背景过渡色需为六位十六进制颜色";
  if (p.transitionDistance !== undefined && (typeof p.transitionDistance !== "number" && typeof p.transitionDistance !== "string" || !/^\d+(?:\.\d+)?$/u.test(String(p.transitionDistance)) || Number(p.transitionDistance) > 100)) return "背景滑动距离需为0–100%";
  if (p.duration !== undefined && (typeof p.duration !== "string" || !/^\d+(?:\.\d+)?(?:ms|s)$/u.test(p.duration))) return "背景转场时长需明确ms或s单位";
  return backgroundAppearanceError(p) ?? backgroundAppearanceMotionError(p);
}
export function readBackgroundEffect(p: Readonly<Record<string, unknown>>, defaults: Partial<BackgroundEffect> = {}): BackgroundEffect {
  const base = { ...DEFAULT_BACKGROUND_EFFECT, ...defaults };
  if (backgroundEffectError(p)) return base;
  const duration = typeof p.duration === "string" ? /^(\d+(?:\.\d+)?)(ms|s)$/u.exec(p.duration) : null;
  return { kind: isBackgroundTransition(p.transition) ? p.transition : "none", duration: duration ? Math.min(10_000, Number(duration[1]) * (duration[2] === "s" ? 1000 : 1)) : base.duration,
    easing: p.easing === undefined ? base.easing : p.easing as BackgroundEffect["easing"], direction: p.transitionDirection === undefined ? base.direction : p.transitionDirection as BackgroundDirection,
    color: p.transitionColor === undefined ? base.color : String(p.transitionColor).toLowerCase(), distance: p.transitionDistance === undefined ? base.distance : Number(p.transitionDistance),
    ...(typeof p.transitionAsset === "string" ? { maskAssetId: p.transitionAsset } : {}),
    ...(p.transitionMaskSoftness !== undefined ? { maskSoftness: Number(p.transitionMaskSoftness) } : {}),
    ...(p.transitionMaskInvert !== undefined ? { maskInverted: p.transitionMaskInvert === true || p.transitionMaskInvert === "true" } : {}),
    ...(Object.values(BACKGROUND_APPEARANCE_PARAMETERS).some(key => p[key] !== undefined) ? { appearance: readBackgroundAppearance(p) } : {}),
    ...(readBackgroundAppearanceMotion(p) ? { appearanceMotion: readBackgroundAppearanceMotion(p)! } : {}) };
}
export function backgroundEffectParameters(effect: BackgroundEffect): Record<string, string> {
  return { ...(effect.kind !== "none" ? { transition: effect.kind } : {}), duration: `${effect.duration}ms`, easing: effect.easing,
    transitionDirection: effect.direction, transitionDistance: String(effect.distance), transitionColor: effect.color,
    ...(effect.maskAssetId !== undefined ? { transitionAsset: effect.maskAssetId } : {}),
    ...(effect.maskSoftness !== undefined ? { transitionMaskSoftness: String(effect.maskSoftness) } : {}),
    ...(effect.maskInverted !== undefined ? { transitionMaskInvert: String(effect.maskInverted) } : {}),
    ...(effect.appearance ? backgroundAppearanceParameters(effect.appearance) : {}),
    ...(effect.appearanceMotion ? backgroundAppearanceMotionParameters(effect.appearanceMotion) : {}) };
}
export function validBackgroundEffect(value: unknown): value is BackgroundEffect {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const p = value as BackgroundEffect;
  const required = ["color", "direction", "distance", "duration", "easing", "kind"], optional = ["maskAssetId", "maskSoftness", "maskInverted", "appearance", "appearanceMotion"];
  return required.every(key => Object.hasOwn(p, key)) && Object.keys(p).every(key => required.includes(key) || optional.includes(key)) && (p.kind === "none" || isBackgroundTransition(p.kind))
    && (p.maskAssetId === undefined || typeof p.maskAssetId === "string" && /^[A-Za-z][A-Za-z0-9._:-]{0,127}$/u.test(p.maskAssetId))
    && (p.maskSoftness === undefined || typeof p.maskSoftness === "number" && Number.isFinite(p.maskSoftness))
    && (p.maskInverted === undefined || typeof p.maskInverted === "boolean")
    && (p.appearance === undefined || validBackgroundAppearance(p.appearance))
    && (p.appearanceMotion === undefined || validBackgroundAppearanceMotion(p.appearanceMotion))
    && typeof p.duration === "number" && Number.isFinite(p.duration) && p.duration >= 0 && p.duration <= 10_000
    && typeof p.distance === "number" && Number.isFinite(p.distance) && p.distance >= 0 && p.distance <= 100
    && typeof p.easing === "string" && typeof p.direction === "string" && typeof p.color === "string"
    && !backgroundEffectError(backgroundEffectParameters(p));
}
