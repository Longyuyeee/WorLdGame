import type { JsonObject } from "./types";
import {
  evaluateWebLayoutCondition, isWebLayoutConditionGroup, webLayoutVariableValues,
  type WebLayoutConditionGroup, type WebLayoutConditionRule, type WebLayoutVariableValue, type WebLayoutVariableValues,
} from "./web-layout-component-conditions";

export const WEB_LAYOUT_VARIABLE_ACTION_LABELS = { set: "设置为", add: "增加", subtract: "减少", toggle: "切换开关" } as const;
export type WebLayoutVariableAction =
  | (JsonObject & { readonly variableId: string; readonly operation: "set"; readonly value: WebLayoutVariableValue })
  | (JsonObject & { readonly variableId: string; readonly operation: "add" | "subtract"; readonly value: number })
  | (JsonObject & { readonly variableId: string; readonly operation: "toggle" });
export interface WebLayoutActionSequence extends JsonObject {
  readonly operations: readonly WebLayoutVariableAction[];
  readonly then: "none" | "action";
}
export interface WebLayoutInteraction extends WebLayoutActionSequence {
  readonly event?: WebLayoutButtonEvent;
}
export interface WebLayoutButtonEvent extends JsonObject {
  readonly match: "all" | "any";
  readonly groups: readonly WebLayoutConditionGroup[];
  readonly otherwise: WebLayoutActionSequence;
}
export const WEB_LAYOUT_EVENT_GROUP_LIMIT = 4;
export const WEB_LAYOUT_ACTION_LIMIT = 8;
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const value = (item: unknown): item is WebLayoutVariableValue => typeof item === "boolean" || typeof item === "string" && item.length <= 200 || typeof item === "number" && Number.isSafeInteger(item);
function validActionSequence(input: Record<string, unknown>, minimum: number): boolean {
  return (input.then === "none" || input.then === "action") && Array.isArray(input.operations)
    && input.operations.length >= minimum && input.operations.length <= WEB_LAYOUT_ACTION_LIMIT && input.operations.every(row =>
      object(row) && typeof row.variableId === "string" && /^[A-Za-z][A-Za-z0-9_-]{0,127}$/u.test(row.variableId) && typeof row.operation === "string" &&
      (row.operation === "toggle" ? Object.keys(row).sort().join(",") === "operation,variableId" : Object.keys(row).sort().join(",") === "operation,value,variableId" &&
        (row.operation === "set" ? value(row.value) : ["add", "subtract"].includes(String(row.operation)) && typeof row.value === "number" && Number.isSafeInteger(row.value) && row.value >= 0)));
}
export function isWebLayoutInteraction(input: unknown): input is WebLayoutInteraction {
  if (!object(input)) return false;
  const keys = Object.keys(input).sort().join(",");
  if (keys === "operations,then") return validActionSequence(input, 1);
  const event = input.event;
  return keys === "event,operations,then" && validActionSequence(input, 0) && object(event)
    && Object.keys(event).sort().join(",") === "groups,match,otherwise" && (event.match === "all" || event.match === "any")
    && Array.isArray(event.groups) && event.groups.length >= 1 && event.groups.length <= WEB_LAYOUT_EVENT_GROUP_LIMIT
    && event.groups.every(isWebLayoutConditionGroup) && object(event.otherwise)
    && Object.keys(event.otherwise).sort().join(",") === "operations,then" && validActionSequence(event.otherwise, 0);
}
export const webLayoutInteractionOperations = (interaction: WebLayoutInteraction | undefined) =>
  [...(interaction?.operations ?? []), ...(interaction?.event?.otherwise.operations ?? [])];
export const webLayoutInteractionConditions = (interaction: WebLayoutInteraction | undefined) =>
  interaction?.event?.groups.flatMap(group => group.rules) ?? [];
export const webLayoutVariableActionIds = (interaction: WebLayoutInteraction | undefined): readonly string[] => [...new Set(
  [...webLayoutInteractionOperations(interaction), ...webLayoutInteractionConditions(interaction)].map(row => row.variableId)
)];

export interface WebLayoutEventConditionStep {
  readonly result: boolean | null;
  readonly checks: readonly { readonly rule: WebLayoutConditionRule; readonly actual: WebLayoutVariableValue | undefined; readonly result: boolean | null }[];
}
export interface WebLayoutEventActionStep {
  readonly operation: WebLayoutVariableAction;
  readonly before: WebLayoutVariableValue;
  readonly after: WebLayoutVariableValue;
}
type ActionError = { readonly ok: false; readonly message: string };
export type WebLayoutVariableActionResult = {
  readonly ok: true; readonly values: WebLayoutVariableValues;
  readonly updates: readonly { readonly variableId: string; readonly value: WebLayoutVariableValue }[];
  readonly summary: string;
} | ActionError;
export type WebLayoutInteractionPlan = (Extract<WebLayoutVariableActionResult, { ok: true }> & {
  readonly branch: "matched" | "otherwise";
  readonly sequence: WebLayoutActionSequence;
  readonly conditions: readonly WebLayoutEventConditionStep[];
  readonly actions: readonly WebLayoutEventActionStep[];
}) | ActionError;

export function webLayoutInteractionBranch(interaction: WebLayoutInteraction, values: WebLayoutVariableValues) {
  if (!interaction.event) return "matched";
  const { groups, match } = interaction.event;
  const results = groups.map(group => evaluateWebLayoutCondition(group, values));
  if (results.includes(null)) return null;
  return (match === "all" ? results.every(Boolean) : results.some(Boolean)) ? "matched" : "otherwise";
}

export function webLayoutInteractionContinues(interaction: WebLayoutInteraction | undefined, values: WebLayoutVariableValues) {
  if (!interaction) return true;
  const branch = webLayoutInteractionBranch(interaction, values);
  return branch !== null && (branch === "otherwise" ? interaction.event?.otherwise.then : interaction.then) === "action";
}

/** Plan the selected branch on a private draft before submitting any mutation. */
export function planWebLayoutInteraction(interaction: WebLayoutInteraction, variables: readonly JsonObject[], current: Readonly<Record<string, unknown>>): WebLayoutInteractionPlan {
  if (!isWebLayoutInteraction(interaction)) return { ok: false, message: "变量动作参数无效，请先修正。" };
  const original = webLayoutVariableValues(variables, current);
  const branch = webLayoutInteractionBranch(interaction, original);
  if (!branch) return { ok: false, message: "判断条件中的变量缺失或类型已改变。" };
  const sequence = branch === "otherwise" && interaction.event ? interaction.event.otherwise
    : { operations: interaction.operations, then: interaction.then };
  const draft: Record<string, WebLayoutVariableValue> = { ...original };
  const actions: WebLayoutEventActionStep[] = [];
  for (const operation of sequence.operations) {
    const variable = variables.find(row => row.id === operation.variableId), actual = draft[operation.variableId], name = String(variable?.name ?? operation.variableId);
    if (!variable || !Object.hasOwn(draft, operation.variableId) || variable.type !== typeof actual) return { ok: false, message: "变量“" + name + "”缺失或类型已改变，请重新选择。" };
    if (operation.operation === "toggle") {
      if (typeof actual !== "boolean") return { ok: false, message: "“" + name + "”需要开关变量。" };
      draft[operation.variableId] = !actual;
    } else if (operation.operation === "set") {
      if (typeof operation.value !== typeof actual) return { ok: false, message: "“" + name + "”的设置值与变量类型不符。" };
      draft[operation.variableId] = operation.value;
    } else {
      if (typeof actual !== "number") return { ok: false, message: "“" + name + "”需要数值变量。" };
      const next = actual + (operation.operation === "add" ? operation.value : -operation.value);
      if (!Number.isSafeInteger(next)) return { ok: false, message: "“" + name + "”的结果超出整数范围，本组未执行。" };
      draft[operation.variableId] = next;
    }
    actions.push({ operation, before: actual!, after: draft[operation.variableId]! });
  }
  const ids = [...new Set(sequence.operations.map(row => row.variableId))];
  const updates = ids.map(variableId => ({ variableId, value: draft[variableId]! }));
  const summary = updates.map(row => String(variables.find(variable => variable.id === row.variableId)?.name ?? row.variableId) + "：" + String(current[row.variableId]) + " → " + String(row.value)).join("；");
  const conditions = interaction.event?.groups.map(group => ({
    result: evaluateWebLayoutCondition(group, original),
    checks: group.rules.map(rule => ({ rule, actual: original[rule.variableId], result: evaluateWebLayoutCondition({ match: "all", rules: [rule] }, original) })),
  })) ?? [];
  return { ok: true, values: draft, updates, summary, branch, sequence, conditions, actions };
}

export function applyWebLayoutVariableActions(interaction: WebLayoutInteraction, variables: readonly JsonObject[], current: Readonly<Record<string, unknown>>): WebLayoutVariableActionResult {
  const plan = planWebLayoutInteraction(interaction, variables, current);
  if (!plan.ok) return plan;
  const { values, updates, summary } = plan;
  return { ok: true, values, updates, summary };
}

