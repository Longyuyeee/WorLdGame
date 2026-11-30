import type { JsonObject } from "./types";

export interface WebReadingRhythm extends JsonObject { readonly comma: number; readonly sentence: number; readonly newline: number; }
export interface WebReadingTextMotion extends JsonObject {
  readonly effect: "none" | "wave" | "float" | "shake" | "glow";
  readonly amplitude: number; readonly period: number; readonly stagger: number;
  readonly start?: "line-start" | "after-glyph" | "after-line";
  readonly delay?: number;
  readonly repeat?: number;
}
export interface WebReadingEmphasisRule extends JsonObject {
  readonly id: string; readonly phrase: string; readonly enabled: boolean; readonly match: "all" | "first";
  readonly bold: boolean; readonly underline: boolean; readonly color?: string; readonly background?: string;
  readonly motion?: WebReadingTextMotion;
}
export const WEB_READING_TEXT_MOTION_LABELS = { none: "静止", wave: "波浪文字", float: "轻轻浮动", shake: "轻颤强调", glow: "柔光呼吸" } as const;
export const WEB_READING_TEXT_MOTION_STARTS = { "line-start": "本句开始时", "after-glyph": "每字出现后", "after-line": "全文显示后" } as const;
const motionCore = ["effect", "amplitude", "period", "stagger"] as const;
const motionTiming = ["start", "delay", "repeat"] as const;
export type WebReadingTextMotionField = typeof motionCore[number] | typeof motionTiming[number];
export const DEFAULT_WEB_READING_RHYTHM: WebReadingRhythm = { comma: 140, sentence: 320, newline: 420 };
export function defaultWebReadingTextMotion(effect: WebReadingTextMotion["effect"]): WebReadingTextMotion {
  return { effect, amplitude: effect === "shake" ? 1 : effect === "glow" ? 6 : 2, period: effect === "shake" ? 600 : effect === "float" ? 2000 : 1600, stagger: effect === "float" ? 0 : 80 };
}
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const integer = (value: unknown, min: number, max: number) => typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
const exact = (value: unknown, keys: readonly string[]): value is Record<string, unknown> => record(value) && Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
const color = (value: unknown) => typeof value === "string" && /^#[a-f\d]{6}$/iu.test(value);
export const isWebReadingRhythm = (value: unknown): value is WebReadingRhythm => exact(value, ["comma", "sentence", "newline"]) && [value.comma, value.sentence, value.newline].every(field => integer(field, 0, 1500));
export const isWebReadingTextMotion = (value: unknown): value is WebReadingTextMotion => record(value) &&
  motionCore.every(key => Object.hasOwn(value, key)) &&
  Object.keys(value).every(key => [...motionCore, ...motionTiming].some(field => field === key)) &&
  typeof value.effect === "string" && Object.hasOwn(WEB_READING_TEXT_MOTION_LABELS, value.effect) &&
  integer(value.amplitude, 0, 12) && integer(value.period, 400, 4000) && integer(value.stagger, 0, 240) &&
  (!Object.hasOwn(value, "start") || typeof value.start === "string" && Object.hasOwn(WEB_READING_TEXT_MOTION_STARTS, value.start)) &&
  (!Object.hasOwn(value, "delay") || integer(value.delay, 0, 3000)) &&
  (!Object.hasOwn(value, "repeat") || integer(value.repeat, 1, 12));

export function applyWebReadingTextMotionFields(
  current: WebReadingTextMotion | undefined, source: WebReadingTextMotion | undefined,
  fields: readonly WebReadingTextMotionField[], keepUnset = false,
): WebReadingTextMotion | undefined {
  if (!fields.length) return current;
  if (!source) {
    if (keepUnset) return current;
    if (motionCore.every(key => fields.includes(key)) && motionTiming.every(key => current?.[key] === undefined || fields.includes(key))) return undefined;
    if (motionCore.some(key => fields.includes(key))) throw Error("来源未设置文字动效。可勾选整组恢复继承，或只叠加已设置的参数。");
    if (!current) return undefined;
  }
  const next = { ...(current ?? defaultWebReadingTextMotion("none")) };
  for (const key of fields) {
    if (source?.[key] !== undefined) Object.assign(next, { [key]: source[key] });
    else if (!keepUnset) Reflect.deleteProperty(next, key);
  }
  return next;
}
export function isWebReadingEmphasis(value: unknown): value is readonly WebReadingEmphasisRule[] {
  return Array.isArray(value) && value.length <= 12 && new Set(value.map(row => row?.id)).size === value.length && value.every(row => record(row) && ["id", "phrase", "enabled", "match", "bold", "underline"].every(key => Object.hasOwn(row, key)) && Object.keys(row).every(key => ["id", "phrase", "enabled", "match", "bold", "underline", "color", "background", "motion"].includes(key)) && typeof row.id === "string" && /^emphasis_[a-zA-Z0-9_-]{1,80}$/u.test(row.id) && typeof row.phrase === "string" && row.phrase.trim().length > 0 && row.phrase.length <= 48 && !/[\r\n]/u.test(row.phrase) && typeof row.enabled === "boolean" && ["all", "first"].includes(String(row.match)) && typeof row.bold === "boolean" && typeof row.underline === "boolean" && (!Object.hasOwn(row, "color") || color(row.color)) && (!Object.hasOwn(row, "background") || row.background === "transparent" || color(row.background)) && (!Object.hasOwn(row, "motion") || isWebReadingTextMotion(row.motion)));
}
/** Literal matches must align to whole graphemes/ruby units; earlier rules own overlaps. */
export function webReadingEmphasisMatches(units: readonly { readonly text: string }[], rules: readonly WebReadingEmphasisRule[]): readonly (WebReadingEmphasisRule | undefined)[] {
  const result: (WebReadingEmphasisRule | undefined)[] = new Array(units.length), boundaries = new Map<number, number>();
  let text = ""; units.forEach((unit, index) => { boundaries.set(text.length, index); text += unit.text; }); boundaries.set(text.length, units.length);
  for (const rule of rules) {
    if (!rule.enabled || !rule.phrase) continue;
    let position = 0;
    while (position <= text.length - rule.phrase.length) {
      const found = text.indexOf(rule.phrase, position); if (found < 0) break;
      const first = boundaries.get(found), end = boundaries.get(found + rule.phrase.length); position = found + 1;
      if (first === undefined || end === undefined || first >= end || result.slice(first, end).some(row => !!row)) continue;
      for (let index = first; index < end; index++) result[index] = rule;
      if (rule.match === "first") break;
      position = found + rule.phrase.length;
    }
  }
  return result;
}
