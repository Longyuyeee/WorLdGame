import type { JsonObject } from "./types";
import { isWebLayoutMotionCustom, WEB_LAYOUT_MOTION_EASINGS, WEB_LAYOUT_MOTION_TRACKS, type WebLayoutMotionCustom } from "./web-layout-motion-custom";

export const WEB_LAYOUT_MOTION_PRESETS = {
  entrance: { fade: "柔和淡入", rise: "轻盈上浮", "slide-left": "从左滑入", "slide-right": "从右滑入", pop: "轻弹出现", custom: "自定属性" },
  emphasis: { pulse: "轻轻呼吸", float: "上下浮动", sway: "轻微摇摆", glow: "柔光强调", custom: "自定属性" },
  hover: { lift: "轻提反馈", pulse: "缩放反馈", glow: "柔光反馈", custom: "自定属性" },
  click: { press: "按压回弹", pulse: "轻弹确认", glow: "柔光闪过", custom: "自定属性" },
  exit: { "fade-out": "柔和淡出", sink: "下沉离场", "exit-left": "向左滑出", "exit-right": "向右滑出", shrink: "缩小收起", custom: "自定属性" }
} as const;
export type WebLayoutMotionPhase = keyof typeof WEB_LAYOUT_MOTION_PRESETS;
export type WebLayoutMotionPreset = keyof typeof WEB_LAYOUT_MOTION_PRESETS.entrance | keyof typeof WEB_LAYOUT_MOTION_PRESETS.emphasis | keyof typeof WEB_LAYOUT_MOTION_PRESETS.hover | keyof typeof WEB_LAYOUT_MOTION_PRESETS.click | keyof typeof WEB_LAYOUT_MOTION_PRESETS.exit;
export const WEB_LAYOUT_EMPHASIS_TRIGGERS = { appear: "出现后自动", hover: "悬停或键盘聚焦", click: "点击或键盘激活", condition: "组件条件满足时" } as const;
export const WEB_LAYOUT_EMPHASIS_STOPS = { none: "阶段结束或离开页面", leave: "移出且失去焦点", click: "点击或键盘激活后停止", unmatch: "条件不再满足时停止" } as const;
export const WEB_LAYOUT_CONDITION_MOTION_MODES = { once: "本页首次满足时", each: "每次变为满足时", while: "满足期间持续循环" } as const;
export interface WebLayoutMotionCondition extends JsonObject {
  readonly target: "visible" | "enabled" | "selected";
  readonly mode: keyof typeof WEB_LAYOUT_CONDITION_MOTION_MODES;
  readonly initial: boolean;
}
export const WEB_LAYOUT_MOTION_RETRIGGERS = { restart: "从头重播", ignore: "播放期间忽略新触发", toggle: "再次触发停止，再次触发重播" } as const;
export const WEB_LAYOUT_MOTION_EFFECT_LIMIT = 8;
export interface WebLayoutMotionEffect extends JsonObject {
  readonly id: string; readonly name: string; readonly enabled: boolean;
  readonly preset: WebLayoutMotionPreset; readonly duration: number; readonly delay: number; readonly strength: number;
  readonly easing: keyof typeof WEB_LAYOUT_MOTION_EASINGS; readonly repeats: number;
  readonly custom?: WebLayoutMotionCustom;
  readonly finish?: "restore" | "hold";
}
export interface WebLayoutMotionCue extends JsonObject {
  readonly preset: WebLayoutMotionPreset;
  readonly duration: number;
  readonly delay: number;
  readonly strength: number;
  readonly easing: keyof typeof WEB_LAYOUT_MOTION_EASINGS;
  readonly repeats: number;
  readonly loop?: boolean;
  readonly trigger?: keyof typeof WEB_LAYOUT_EMPHASIS_TRIGGERS;
  readonly condition?: WebLayoutMotionCondition;
  readonly stopOn?: keyof typeof WEB_LAYOUT_EMPHASIS_STOPS;
  readonly retrigger?: keyof typeof WEB_LAYOUT_MOTION_RETRIGGERS;
  readonly mode?: "sequence" | "parallel";
  readonly effectId?: string;
  readonly effectName?: string;
  readonly effectEnabled?: boolean;
  readonly effects?: readonly WebLayoutMotionEffect[];
  readonly custom?: WebLayoutMotionCustom;
  readonly finish?: "restore" | "hold";
}
export interface WebLayoutComponentMotion extends JsonObject {
  readonly entrance?: WebLayoutMotionCue;
  readonly emphasis?: WebLayoutMotionCue;
  readonly hover?: WebLayoutMotionCue;
  readonly click?: WebLayoutMotionCue;
  readonly exit?: WebLayoutMotionCue;
}
export const WEB_LAYOUT_MOTION_PHASE_LABELS = { entrance: "进入", emphasis: "强调", hover: "悬停／聚焦", click: "点击", exit: "退出" } as const;
export function defaultWebLayoutMotionCue(phase: WebLayoutMotionPhase, preset: WebLayoutMotionPreset): WebLayoutMotionCue {
  const custom: WebLayoutMotionCustom = phase === "entrance" || phase === "exit" ? { path: "once", tracks: { opacity: { from: phase === "entrance" ? 0 : 100, to: phase === "entrance" ? 100 : 0 } } } : phase === "hover" ? { path: "roundtrip", tracks: { y: { from: 0, to: -8 } } } : { path: "roundtrip", tracks: { scale: { from: 100, to: phase === "click" ? 94 : 108 } } };
  return { preset, duration: phase === "entrance" ? 550 : phase === "emphasis" ? 900 : phase === "exit" ? 350 : 250, delay: phase === "emphasis" ? 200 : 0, strength: preset === "fade" || preset === "fade-out" ? 100 : 40, easing: phase === "emphasis" ? "ease-in-out" : "ease-out", repeats: phase === "emphasis" ? 2 : 1, ...(preset === "custom" ? { custom } : {}) };
}
export function withWebLayoutMotionPreset<T extends WebLayoutMotionCue | WebLayoutMotionEffect>(value: T, phase: WebLayoutMotionPhase, preset: WebLayoutMotionPreset): T {
  const { custom: previous, ...rest } = value;
  return { ...rest, preset, ...(preset === "custom" ? { custom: previous ?? defaultWebLayoutMotionCue(phase, preset).custom! } : {}) } as T;
}
export function webLayoutEmphasisPolicy(cue: WebLayoutMotionCue | undefined) {
  return { trigger: cue?.trigger ?? "appear", stopOn: cue?.stopOn ?? (cue?.trigger === "hover" ? "leave" : cue?.trigger === "condition" ? "unmatch" : "none"), retrigger: cue?.retrigger ?? "restart" } as const;
}
export function webLayoutMotionEffects(cue: WebLayoutMotionCue, phase: WebLayoutMotionPhase): readonly WebLayoutMotionEffect[] {
  return [{ id: cue.effectId ?? "effect_1", name: cue.effectName ?? (WEB_LAYOUT_MOTION_PRESETS[phase] as Record<string, string>)[cue.preset] ?? cue.preset, enabled: cue.effectEnabled ?? true,
    preset: cue.preset, duration: cue.duration, delay: cue.delay, strength: cue.strength, easing: cue.easing, repeats: cue.repeats, ...(cue.custom ? { custom: cue.custom } : {}), ...(cue.finish ? { finish: cue.finish } : {}) }, ...(cue.effects ?? [])];
}
export function webLayoutMotionCycleDuration(cue: WebLayoutMotionCue, phase: WebLayoutMotionPhase): number {
  return Math.max(0, ...webLayoutMotionSchedule(cue, phase).map(row => row.end ?? 0));
}
export function webLayoutMotionSchedule(cue: WebLayoutMotionCue, phase: WebLayoutMotionPhase) {
  let cursor = 0;
  return webLayoutMotionEffects(cue, phase).map(effect => {
    if (!effect.enabled) return { effect, waitingFrom: null, start: null, end: null };
    const waitingFrom = cue.mode === "sequence" ? cursor : 0, start = waitingFrom + effect.delay;
    const end = start + effect.duration * (!cue.mode && cue.loop ? 1 : effect.repeats);
    cursor = end; return { effect, waitingFrom, start, end };
  });
}
export function webLayoutMotionWithEffects(cue: WebLayoutMotionCue, rows: readonly WebLayoutMotionEffect[]): WebLayoutMotionCue | undefined {
  const first = rows[0]; if (!first) return undefined;
  const { id, name, enabled, ...parameters } = first;
  const { custom: _custom, finish: _finish, ...policy } = cue;
  return { ...policy, ...parameters, mode: cue.mode ?? "parallel", effectId: id, effectName: name, effectEnabled: enabled, effects: rows.slice(1) };
}
/** Offset an entire entrance without changing the spacing between its effects. */
export function offsetWebLayoutEntrance(cue: WebLayoutMotionCue, offset: number): WebLayoutMotionCue {
  if (!offset) return cue;
  if (!cue.mode) return { ...cue, delay: cue.delay + offset };
  let shifted = false;
  const rows = webLayoutMotionEffects(cue, "entrance").map(effect => {
    if (!effect.enabled || (cue.mode === "sequence" && shifted)) return effect;
    shifted = true;
    return { ...effect, delay: effect.delay + offset };
  });
  return webLayoutMotionWithEffects(cue, rows)!;
}
export function webLayoutMotionProperties(preset: WebLayoutMotionPreset, custom?: WebLayoutMotionCustom): readonly string[] {
  if (preset === "custom") return [...(custom?.tracks.rotate || custom?.tracks.scale?["动作中心"]:[]),...new Set(Object.keys(custom?.tracks ?? {}).map(key => key === "x" || key === "y" ? "位移" : key === "scale" ? "缩放" : key === "rotate" ? "旋转" : WEB_LAYOUT_MOTION_TRACKS[key as keyof typeof WEB_LAYOUT_MOTION_TRACKS].label))];
  if (preset === "glow") return ["亮度"];
  if (["press", "pulse", "pop", "shrink"].includes(preset)) return preset === "shrink" ? ["缩放", "透明度", "动作中心"] : ["缩放", "动作中心"];
  if (preset === "sway") return ["旋转", "动作中心"];
  if (["fade", "fade-out"].includes(preset)) return ["透明度"];
  return ["位移", ...(["float", "lift"].includes(preset) ? [] : ["透明度"])];
}
export function isWebLayoutComponentMotion(value: unknown, button: boolean): value is WebLayoutComponentMotion {
  const object = (row: unknown): row is Record<string, unknown> => !!row && typeof row === "object" && !Array.isArray(row);
  const integer = (row: unknown, min: number, max: number) => typeof row === "number" && Number.isInteger(row) && row >= min && row <= max;
  const required = ["preset", "duration", "delay", "strength", "easing", "repeats"];
  const groupKeys = ["mode", "effectId", "effectName", "effectEnabled", "effects"];
  const visual = [...required, "custom", "finish"];
  const allowed = new Set([...visual, "loop", "trigger", "stopOn", "retrigger", "condition", ...groupKeys]);
  const condition = (cue: Record<string, unknown>) => cue.trigger === "condition" ? object(cue.condition) && Object.keys(cue.condition).sort().join(",") === "initial,mode,target" && typeof cue.condition.initial === "boolean" && typeof cue.condition.mode === "string" && Object.hasOwn(WEB_LAYOUT_CONDITION_MOTION_MODES, cue.condition.mode) && typeof cue.condition.target === "string" && (cue.condition.target === "visible" || button && ["enabled", "selected"].includes(cue.condition.target)) && (cue.condition.mode !== "while" || !Object.hasOwn(cue, "stopOn") || cue.stopOn === "unmatch") : !Object.hasOwn(cue, "condition");
  const core = (cue: Record<string, unknown>, phase: WebLayoutMotionPhase) => typeof cue.preset === "string" && Object.hasOwn(WEB_LAYOUT_MOTION_PRESETS[phase], cue.preset) && integer(cue.duration, 100, 4000) && integer(cue.delay, 0, 5000) && integer(cue.strength, 0, 100) && integer(cue.repeats, 1, phase === "emphasis" ? 5 : 1) && typeof cue.easing === "string" && Object.hasOwn(WEB_LAYOUT_MOTION_EASINGS, cue.easing) && (!Object.hasOwn(cue, "finish") || cue.finish === "restore" || cue.finish === "hold") && (cue.preset === "custom" ? isWebLayoutMotionCustom(cue.custom) : !Object.hasOwn(cue, "custom"));
  const id = (row: unknown): row is string => typeof row === "string" && /^effect_[1-9][0-9]{0,2}$/u.test(row);
  const name = (row: unknown) => typeof row === "string" && row.trim().length > 0 && row.length <= 60;
  const group = (cue: Record<string, unknown>, phase: WebLayoutMotionPhase) => !groupKeys.some(key => Object.hasOwn(cue, key)) ||
    groupKeys.every(key => Object.hasOwn(cue, key)) && ["sequence", "parallel"].includes(String(cue.mode)) && typeof cue.mode === "string" && id(cue.effectId) && name(cue.effectName) && typeof cue.effectEnabled === "boolean" && Array.isArray(cue.effects) && cue.effects.length < WEB_LAYOUT_MOTION_EFFECT_LIMIT &&
    cue.effects.every(row => object(row) && [...required, "id", "name", "enabled"].every(key => Object.hasOwn(row, key)) && Object.keys(row).every(key => [...visual, "id", "name", "enabled"].includes(key)) && id(row.id) && name(row.name) && typeof row.enabled === "boolean" && core(row, phase)) && new Set([cue.effectId, ...cue.effects.map(row => row.id)]).size === cue.effects.length + 1;
  return object(value) && Object.entries(value).every(([phase, cue]) => Object.hasOwn(WEB_LAYOUT_MOTION_PRESETS, phase) && (!["hover", "click"].includes(phase) || button) && object(cue) &&
    required.every(key => Object.hasOwn(cue, key)) && Object.keys(cue).every(key => allowed.has(key)) && group(cue, phase as WebLayoutMotionPhase) &&
    (!Object.hasOwn(cue, "loop") || phase === "emphasis" && typeof cue.loop === "boolean") &&
    condition(cue) &&
    (!Object.hasOwn(cue, "trigger") || phase === "emphasis" && typeof cue.trigger === "string" && Object.hasOwn(WEB_LAYOUT_EMPHASIS_TRIGGERS, cue.trigger) && (button || ["appear", "condition"].includes(cue.trigger))) &&
    (!Object.hasOwn(cue, "stopOn") || phase === "emphasis" && typeof cue.stopOn === "string" && Object.hasOwn(WEB_LAYOUT_EMPHASIS_STOPS, cue.stopOn) && (cue.trigger === "condition" ? ["none", "unmatch"].includes(cue.stopOn) : button && cue.stopOn !== "unmatch")) &&
    !(cue.trigger === "click" && cue.stopOn === "click") &&
    (!Object.hasOwn(cue, "retrigger") || typeof cue.retrigger === "string" && (button && phase === "click" && ["restart", "ignore"].includes(cue.retrigger) || phase === "emphasis" && (button && cue.trigger === "click" && Object.hasOwn(WEB_LAYOUT_MOTION_RETRIGGERS, cue.retrigger) || cue.trigger === "condition" && object(cue.condition) && cue.condition.mode === "each" && ["restart", "ignore"].includes(cue.retrigger)))) &&
    typeof cue.preset === "string" && Object.hasOwn(WEB_LAYOUT_MOTION_PRESETS[phase as WebLayoutMotionPhase], cue.preset) &&
    integer(cue.duration, 100, 4000) && integer(cue.delay, 0, 5000) && integer(cue.strength, 0, 100) && integer(cue.repeats, 1, phase === "emphasis" ? 5 : 1) &&
    typeof cue.easing === "string" && Object.hasOwn(WEB_LAYOUT_MOTION_EASINGS, cue.easing) && (!Object.hasOwn(cue, "finish") || cue.finish === "restore" || cue.finish === "hold") && (cue.preset === "custom" ? isWebLayoutMotionCustom(cue.custom) : !Object.hasOwn(cue, "custom")));
}
