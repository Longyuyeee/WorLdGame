import type { JsonObject } from "./types";
import { isWebLayoutComponentAppearance, type WebLayoutComponentAppearance } from "./web-layout-component-appearance";
import { evaluateWebLayoutCondition, isWebLayoutConditionGroup, type WebLayoutConditionGroup, type WebLayoutVariableValues } from "./web-layout-component-conditions";
import { defaultWebLayoutMeter, isWebLayoutMeter, type WebLayoutMeter } from "./web-layout-meter";

export const WEB_LAYOUT_APPEARANCE_STATE_LIMIT = 8;
export type WebLayoutMeterStyle = Partial<Pick<WebLayoutMeter, "fill" | "track" | "borderColor" | "borderWidth" | "radius">>;
export interface WebLayoutAppearanceState extends JsonObject {
  readonly id: string;
  readonly name: string;
  readonly when: WebLayoutConditionGroup;
  readonly appearance: WebLayoutComponentAppearance;
  readonly meterStyle?: WebLayoutMeterStyle;
}
export interface WebLayoutAppearanceStates extends JsonObject { readonly rules: readonly WebLayoutAppearanceState[]; }
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
export function isWebLayoutAppearanceStates(value: unknown, kind: string): value is WebLayoutAppearanceStates {
  if (!object(value) || Object.keys(value).join(",") !== "rules" || !Array.isArray(value.rules) || !value.rules.length || value.rules.length > WEB_LAYOUT_APPEARANCE_STATE_LIMIT) return false;
  return value.rules.every(row => object(row) && Object.keys(row).sort().join(",") === (Object.hasOwn(row, "meterStyle") ? "appearance,id,meterStyle,name,when" : "appearance,id,name,when") &&
    typeof row.id === "string" && /^style_[A-Za-z0-9_-]{1,48}$/u.test(row.id) && typeof row.name === "string" && !!row.name.trim() && row.name.length <= 60 &&
    isWebLayoutConditionGroup(row.when) && isWebLayoutComponentAppearance(row.appearance, kind === "button", kind !== "image") &&
    (!Object.hasOwn(row, "meterStyle") || kind === "meter" && object(row.meterStyle) && Object.keys(row.meterStyle).every(key => ["fill", "track", "borderColor", "borderWidth", "radius"].includes(key)) && isWebLayoutMeter({ ...defaultWebLayoutMeter(""), ...row.meterStyle }))) &&
    new Set(value.rules.map(row => row.id)).size === value.rules.length;
}
export const webLayoutAppearanceStateVariableIds = (states: WebLayoutAppearanceStates | undefined): readonly string[] => [...new Set(states?.rules.flatMap(row => row.when.rules.map(rule => rule.variableId)) ?? [])];
/** First match wins. Unknown inputs restore the base instead of displaying an unverified later state. */
export function resolveWebLayoutAppearanceState(component: { readonly appearanceStates?: WebLayoutAppearanceStates }, values: WebLayoutVariableValues) {
  for (const rule of component.appearanceStates?.rules ?? []) {
    const match = evaluateWebLayoutCondition(rule.when, values);
    if (match === null) return { state: undefined, name: "默认外观", invalid: true };
    if (match) return { state: rule, name: rule.name, invalid: false };
  }
  return { state: undefined, name: "默认外观", invalid: false };
}
/** Conditional overrides merge by visual state; normal/selected/hover/pressed/disabled precedence stays intact. */
export function withWebLayoutAppearanceState<T extends { readonly appearance?: WebLayoutComponentAppearance; readonly appearanceStates?: WebLayoutAppearanceStates; readonly meter?: WebLayoutMeter }>(component: T, values: WebLayoutVariableValues): T {
  const { state } = resolveWebLayoutAppearanceState(component, values);
  return mergeWebLayoutAppearanceState(component, state);
}
export function mergeWebLayoutAppearanceState<T extends { readonly appearance?: WebLayoutComponentAppearance; readonly meter?: WebLayoutMeter }>(component: T, state: WebLayoutAppearanceState | undefined): T {
  if (!state) return component;
  const appearance = { ...component.appearance };
  for (const key of ["normal", "selected", "hover", "pressed", "disabled"] as const) if (state.appearance[key]) appearance[key] = { ...appearance[key], ...state.appearance[key] };
  return { ...component, appearance, ...(component.meter && state.meterStyle ? { meter: { ...component.meter, ...state.meterStyle } } : {}) };
}
