import type { JsonObject } from "./types";
import { evaluateWebLayoutCondition, isWebLayoutConditionGroup, type WebLayoutConditionGroup, type WebLayoutVariableValues } from "./web-layout-component-conditions";

export const WEB_LAYOUT_IMAGE_STATE_LIMIT = 8;
export interface WebLayoutImageState extends JsonObject {
  readonly id: string; readonly name: string; readonly when: WebLayoutConditionGroup;
  readonly assetId: string; readonly text: string;
}
export interface WebLayoutImageStates extends JsonObject {
  readonly rules: readonly WebLayoutImageState[];
  readonly effect: "none" | "fade";
  readonly durationMs: number;
}
export function isWebLayoutImageStates(value: unknown): value is WebLayoutImageStates {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  return Object.keys(row).sort().join(",") === "durationMs,effect,rules" && ["none", "fade"].includes(String(row.effect)) && typeof row.durationMs === "number" && Number.isInteger(row.durationMs) && row.durationMs >= 0 && row.durationMs <= 2000 &&
    Array.isArray(row.rules) && row.rules.length >= 1 && row.rules.length <= WEB_LAYOUT_IMAGE_STATE_LIMIT && row.rules.every(rule => {
      if (!rule || typeof rule !== "object" || Array.isArray(rule)) return false;
      const r = rule as Record<string, unknown>;
      return Object.keys(r).sort().join(",") === "assetId,id,name,text,when" && typeof r.id === "string" && /^image_[A-Za-z0-9_-]{1,48}$/u.test(r.id) && typeof r.name === "string" && !!r.name.trim() && r.name.length <= 60 &&
        typeof r.text === "string" && !!r.text.trim() && r.text.length <= 200 && typeof r.assetId === "string" && (r.assetId === "" || /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/u.test(r.assetId)) && isWebLayoutConditionGroup(r.when);
    }) && new Set(row.rules.map(rule => rule.id)).size === row.rules.length;
}
export function webLayoutImageStateVariableIds(states: WebLayoutImageStates | undefined): readonly string[] {
  return [...new Set(states?.rules.flatMap(row => row.when.rules.map(rule => rule.variableId)) ?? [])];
}
/** Ordered first match. An unavailable condition before a match falls back rather than guessing a state. */
export function resolveWebLayoutImage(component: { readonly assetId: string; readonly text: string; readonly imageStates?: WebLayoutImageStates }, values: WebLayoutVariableValues) {
  const fallback = { assetId: component.assetId, text: component.text, stateId: "", name: "回退图片", invalid: false };
  for (const rule of component.imageStates?.rules ?? []) {
    const result = evaluateWebLayoutCondition(rule.when, values);
    if (result === null) return { ...fallback, invalid: true };
    if (result) return { assetId: rule.assetId, text: rule.text, stateId: rule.id, name: rule.name, invalid: false };
  }
  return fallback;
}
