import type { JsonObject } from "./types";

export type WebLayoutVariableValue = string | number | boolean;
export type WebLayoutVariableValues = Readonly<Record<string, WebLayoutVariableValue>>;
export const WEB_LAYOUT_CONDITION_OPERATORS = { eq: "等于", ne: "不等于", gt: "大于", gte: "大于或等于", lt: "小于", lte: "小于或等于" } as const;
export const WEB_LAYOUT_CONDITION_LABELS = { visible: "何时显示", enabled: "何时可用", selected: "何时选中" } as const;
export type WebLayoutConditionTarget = keyof typeof WEB_LAYOUT_CONDITION_LABELS;
export interface WebLayoutConditionRule extends JsonObject {
  readonly variableId: string;
  readonly operator: keyof typeof WEB_LAYOUT_CONDITION_OPERATORS;
  readonly value: WebLayoutVariableValue;
}
export interface WebLayoutConditionGroup extends JsonObject {
  readonly match: "all" | "any";
  readonly rules: readonly WebLayoutConditionRule[];
}
export interface WebLayoutComponentConditions extends JsonObject {
  readonly visible?: WebLayoutConditionGroup;
  readonly enabled?: WebLayoutConditionGroup;
  readonly selected?: WebLayoutConditionGroup;
}
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const scalar = (value: unknown): value is WebLayoutVariableValue => typeof value === "boolean" || typeof value === "string" && value.length <= 200 || typeof value === "number" && Number.isFinite(value);
export function isWebLayoutConditionGroup(value: unknown): value is WebLayoutConditionGroup {
  return object(value) && Object.keys(value).sort().join(",") === "match,rules" && typeof value.match === "string" && ["all", "any"].includes(value.match) && Array.isArray(value.rules) && value.rules.length >= 1 && value.rules.length <= 8 && value.rules.every(rule =>
    object(rule) && Object.keys(rule).sort().join(",") === "operator,value,variableId" && typeof rule.variableId === "string" && /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/u.test(rule.variableId) && typeof rule.operator === "string" && Object.hasOwn(WEB_LAYOUT_CONDITION_OPERATORS, rule.operator) && scalar(rule.value) && (["eq", "ne"].includes(rule.operator) || typeof rule.value === "number"));
}
export function isWebLayoutComponentConditions(value: unknown, button: boolean): value is WebLayoutComponentConditions {
  return object(value) && Object.entries(value).every(([target, group]) => (target === "visible" || button && ["enabled", "selected"].includes(target)) && isWebLayoutConditionGroup(group));
}
export function webLayoutConditionVariableIds(conditions: WebLayoutComponentConditions | undefined): readonly string[] {
  return [...new Set(Object.values(conditions ?? {}).flatMap(group => (group as WebLayoutConditionGroup).rules.map(rule => rule.variableId)))];
}
export function webLayoutVariableValues(variables: readonly JsonObject[], current?: Readonly<Record<string, unknown>>): WebLayoutVariableValues {
  return Object.fromEntries(variables.flatMap(variable => {
    if (typeof variable.id !== "string") return [];
    const value = current === undefined ? variable.defaultValue : Object.hasOwn(current, variable.id) ? current[variable.id] : undefined;
    const valid = typeof value === "string" || typeof value === "boolean" || typeof value === "number" && Number.isFinite(value);
    return valid && typeof value === variable.type ? [[variable.id, value as WebLayoutVariableValue]] : [];
  }));
}
/** null means an invalid or unavailable variable; even an `any` group must be repaired. */
export function evaluateWebLayoutCondition(group: WebLayoutConditionGroup | undefined, values: WebLayoutVariableValues): boolean | null {
  if (!group) return true;
  return summarizeWebLayoutConditions(group.match, group.rules.map(rule => checkWebLayoutCondition(rule, values).result));
}

export function checkWebLayoutCondition(rule: WebLayoutConditionRule, values: WebLayoutVariableValues): {
  actual: WebLayoutVariableValue | null;
  result: boolean | null;
} {
  const raw = Object.hasOwn(values, rule.variableId) ? values[rule.variableId] : undefined;
  const actual = typeof raw === "number" && !Number.isFinite(raw) ? null : raw ?? null;
  if (actual === null || typeof actual !== typeof rule.value) return { actual, result: null };
  switch (rule.operator) {
    case "eq": return { actual, result: actual === rule.value };
    case "ne": return { actual, result: actual !== rule.value };
    case "gt": return { actual, result: typeof actual === "number" && actual > (rule.value as number) };
    case "gte": return { actual, result: typeof actual === "number" && actual >= (rule.value as number) };
    case "lt": return { actual, result: typeof actual === "number" && actual < (rule.value as number) };
    case "lte": return { actual, result: typeof actual === "number" && actual <= (rule.value as number) };
  }
}

export function summarizeWebLayoutConditions(match: WebLayoutConditionGroup["match"], results: readonly (boolean | null)[]): boolean | null {
  return results.includes(null) ? null : match === "all" ? results.every(Boolean) : results.some(Boolean);
}
export function resolveWebLayoutConditions(conditions: WebLayoutComponentConditions | undefined, values: WebLayoutVariableValues) {
  return { visible: evaluateWebLayoutCondition(conditions?.visible, values) === true, enabled: evaluateWebLayoutCondition(conditions?.enabled, values) === true, selected: !!conditions?.selected && evaluateWebLayoutCondition(conditions.selected, values) === true };
}
