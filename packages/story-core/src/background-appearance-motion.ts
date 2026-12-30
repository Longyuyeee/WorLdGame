import { BACKGROUND_APPEARANCE_PARAMETERS, BACKGROUND_COLOR_FIELDS, BACKGROUND_COMPOSITION_FIELDS, DEFAULT_BACKGROUND_APPEARANCE, backgroundAppearanceEqual, backgroundAppearanceError, backgroundAppearanceParameters, readBackgroundAppearance, validBackgroundAppearance, type BackgroundAppearance } from "./background-appearance";
export interface BackgroundMotionTiming { readonly enabled: boolean; readonly duration: number; readonly delay: number; readonly easing: "linear" | "ease-in" | "ease-out" | "ease-in-out" }
export interface BackgroundAppearanceMotion { readonly enabled: boolean; readonly source: "current" | "custom"; readonly from: BackgroundAppearance; readonly composition: BackgroundMotionTiming; readonly color: BackgroundMotionTiming }
export const DEFAULT_BACKGROUND_APPEARANCE_MOTION: BackgroundAppearanceMotion = { enabled: false, source: "current", from: { ...DEFAULT_BACKGROUND_APPEARANCE }, composition: { enabled: true, duration: 3000, delay: 0, easing: "ease-in-out" }, color: { enabled: true, duration: 2000, delay: 0, easing: "ease-in-out" } };
export const BACKGROUND_FROM_PARAMETERS = Object.fromEntries(Object.entries(BACKGROUND_APPEARANCE_PARAMETERS).map(([key, value]) => [key, value.replace("background", "backgroundFrom")])) as Record<keyof BackgroundAppearance, string>;
export const BACKGROUND_MOTION_PARAMETERS = ["backgroundMotionEnabled", "backgroundMotionFrom", ...Object.values(BACKGROUND_FROM_PARAMETERS), ...["Composition", "Color"].flatMap(channel => ["Enabled", "Duration", "Delay", "Easing"].map(key => `background${channel}${key}`))] as readonly string[];
const time = (value: unknown) => { const m = typeof value === "string" ? /^(\d+(?:\.\d+)?)(ms|s)$/u.exec(value) : null; return m ? Number(m[1]) * (m[2] === "s" ? 1000 : 1) : NaN; };
const bool = (value: unknown) => value === true || value === "true";
export function backgroundAppearanceMotionError(p: Readonly<Record<string, unknown>>): string | undefined {
  for (const name of ["backgroundMotionEnabled", "backgroundCompositionEnabled", "backgroundColorEnabled"]) if (p[name] !== undefined && ![true,false,"true","false"].includes(p[name] as boolean | string)) return `${name}需为true或false`;
  if (p.backgroundMotionFrom !== undefined && !["current","custom"].includes(String(p.backgroundMotionFrom))) return "背景变化起点来源无效";
  for (const channel of ["Composition", "Color"]) {
    for (const field of ["Duration", "Delay"]) { const key = `background${channel}${field}`; if (p[key] !== undefined && (!Number.isFinite(time(p[key])) || time(p[key]) > 30_000)) return `${key}需为0–30000ms，明确ms或s单位`; }
    const key = `background${channel}Easing`; if (p[key] !== undefined && !["linear","ease-in","ease-out","ease-in-out"].includes(String(p[key]))) return `${key}缓动无效`;
  }
  const start = Object.fromEntries((Object.keys(BACKGROUND_FROM_PARAMETERS) as (keyof BackgroundAppearance)[]).filter(key => p[BACKGROUND_FROM_PARAMETERS[key]] !== undefined).map(key => [BACKGROUND_APPEARANCE_PARAMETERS[key], p[BACKGROUND_FROM_PARAMETERS[key]]]));
  const error = backgroundAppearanceError(start); if (error) return `起点${error}`;
  if (bool(p.backgroundMotionEnabled) && p.backgroundCompositionEnabled !== undefined && !bool(p.backgroundCompositionEnabled) && p.backgroundColorEnabled !== undefined && !bool(p.backgroundColorEnabled)) return "请至少启用构图或色调变化";
  return undefined;
}
export function readBackgroundAppearanceMotion(p: Readonly<Record<string, unknown>>): BackgroundAppearanceMotion | undefined {
  if (!BACKGROUND_MOTION_PARAMETERS.some(key => p[key] !== undefined) || backgroundAppearanceMotionError(p)) return undefined;
  const start = Object.fromEntries((Object.keys(BACKGROUND_FROM_PARAMETERS) as (keyof BackgroundAppearance)[]).filter(key => p[BACKGROUND_FROM_PARAMETERS[key]] !== undefined).map(key => [BACKGROUND_APPEARANCE_PARAMETERS[key], p[BACKGROUND_FROM_PARAMETERS[key]]]));
  const channel = (name: "Composition" | "Color", fallback: BackgroundMotionTiming): BackgroundMotionTiming => ({ enabled: p[`background${name}Enabled`] === undefined ? fallback.enabled : bool(p[`background${name}Enabled`]), duration: p[`background${name}Duration`] === undefined ? fallback.duration : time(p[`background${name}Duration`]), delay: p[`background${name}Delay`] === undefined ? 0 : time(p[`background${name}Delay`]), easing: (p[`background${name}Easing`] ?? fallback.easing) as BackgroundMotionTiming["easing"] });
  return { enabled: bool(p.backgroundMotionEnabled), source: p.backgroundMotionFrom === "custom" ? "custom" : "current", from: readBackgroundAppearance(start), composition: channel("Composition", DEFAULT_BACKGROUND_APPEARANCE_MOTION.composition), color: channel("Color", DEFAULT_BACKGROUND_APPEARANCE_MOTION.color) };
}
export function backgroundAppearanceMotionParameters(motion: BackgroundAppearanceMotion): Record<string,string> {
  const start = backgroundAppearanceParameters(motion.from);
  return { backgroundMotionEnabled: String(motion.enabled), backgroundMotionFrom: motion.source, ...Object.fromEntries((Object.keys(BACKGROUND_FROM_PARAMETERS) as (keyof BackgroundAppearance)[]).map(key => [BACKGROUND_FROM_PARAMETERS[key], start[BACKGROUND_APPEARANCE_PARAMETERS[key]]!])), ...Object.fromEntries((["composition", "color"] as const).flatMap(key => { const p = motion[key], name = key === "composition" ? "Composition" : "Color"; return [[`background${name}Enabled`,String(p.enabled)],[`background${name}Duration`,`${p.duration}ms`],[`background${name}Delay`,`${p.delay}ms`],[`background${name}Easing`,p.easing]]; })) };
}
export function validBackgroundAppearanceMotion(value: unknown): value is BackgroundAppearanceMotion {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const m = value as BackgroundAppearanceMotion;
  const timing = (p: BackgroundMotionTiming) => !!p && typeof p === "object" && Object.keys(p).sort().join() === "delay,duration,easing,enabled" && typeof p.enabled === "boolean" && typeof p.duration === "number" && Number.isFinite(p.duration) && p.duration >= 0 && p.duration <= 30_000 && typeof p.delay === "number" && Number.isFinite(p.delay) && p.delay >= 0 && p.delay <= 30_000 && ["linear","ease-in","ease-out","ease-in-out"].includes(p.easing);
  return Object.keys(m).sort().join() === "color,composition,enabled,from,source" && typeof m.enabled === "boolean" && ["current","custom"].includes(m.source) && validBackgroundAppearance(m.from) && timing(m.composition) && timing(m.color) && (!m.enabled || m.composition.enabled || m.color.enabled);
}
export function backgroundAppearanceMotionDuration(motion: BackgroundAppearanceMotion | undefined | null) { return !motion?.enabled ? 0 : Math.max(0, ...[motion.composition,motion.color].filter(p => p.enabled).map(p => p.delay + p.duration)); }
export function backgroundAppearanceMotionEqual(a:BackgroundAppearanceMotion|undefined,b:BackgroundAppearanceMotion|undefined) { return !a||!b?a===b:a.enabled===b.enabled&&a.source===b.source&&backgroundAppearanceEqual(a.from,b.from)&&(["composition","color"] as const).every(key=>(["enabled","duration","delay","easing"] as const).every(field=>a[key][field]===b[key][field])); }
export function backgroundMotionEasing(easing: BackgroundMotionTiming["easing"], progress: number) {
  const p = Math.max(0, Math.min(1, progress)); if (easing === "linear" || p === 0 || p === 1) return p;
  const [x1,x2] = easing === "ease-in" ? [.42,1] : easing === "ease-out" ? [0,.58] : [.42,.58], cubic = (t:number,a:number,b:number) => 3*(1-t)**2*t*a+3*(1-t)*t**2*b+t**3;
  let lo=0,hi=1;for(let i=0;i<24;i++){const t=(lo+hi)/2;if(cubic(t,x1!,x2!)<p)lo=t;else hi=t;}return cubic((lo+hi)/2,0,1);
}
export function backgroundAppearanceAt(motion: BackgroundAppearanceMotion | undefined | null, current: BackgroundAppearance, target: BackgroundAppearance, elapsed: number): BackgroundAppearance {
  if (!motion?.enabled) return target;
  const from = motion.source === "custom" ? motion.from : current, result = { ...target };
  for (const key of ["composition","color"] as const) {
    const timing = motion[key]; if (!timing.enabled) continue;
    const p = elapsed < timing.delay ? 0 : timing.duration === 0 ? 1 : backgroundMotionEasing(timing.easing,(elapsed-timing.delay)/timing.duration);
    for (const field of key === "composition" ? BACKGROUND_COMPOSITION_FIELDS : BACKGROUND_COLOR_FIELDS) if (field !== "fit") {
      const start = from[field] ?? 50, end = target[field] ?? 50;
      result[field] = start + (end - start) * p;
    }
  }
  return result;
}
