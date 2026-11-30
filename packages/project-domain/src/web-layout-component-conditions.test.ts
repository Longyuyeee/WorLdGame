import { expect, it } from "vitest";
import { evaluateWebLayoutCondition, isWebLayoutComponentConditions, isWebLayoutConditionGroup, resolveWebLayoutConditions, webLayoutVariableValues, type WebLayoutConditionGroup } from "./web-layout-component-conditions";

const group: WebLayoutConditionGroup = { match: "all", rules: [{ variableId: "affection", operator: "gte", value: 50 }, { variableId: "unlocked", operator: "eq", value: true }, { variableId: "route", operator: "ne", value: "结束" }] };
it("evaluates typed combinations without coercion and keeps missing or changed variables closed", () => {
  const values = { affection: 60, unlocked: true, route: "月光" };
  expect(resolveWebLayoutConditions({ visible: group, enabled: group, selected: group }, values)).toEqual({ visible: true, enabled: true, selected: true });
  expect(evaluateWebLayoutCondition(group, { ...values, affection: 49 })).toBe(false);
  expect(evaluateWebLayoutCondition({ ...group, match: "any" }, { ...values, affection: 49, unlocked: false })).toBe(true);
  expect(evaluateWebLayoutCondition({ ...group, match: "any" }, { affection: 60, unlocked: true })).toBeNull();
  expect(evaluateWebLayoutCondition(group, { ...values, affection: "60" })).toBeNull();
  expect(evaluateWebLayoutCondition(group, { ...values, affection: Infinity })).toBeNull();
  expect(resolveWebLayoutConditions(undefined, {})).toEqual({ visible: true, enabled: true, selected: false });
});
it("validates shape, operators, finite values and limits for each component kind while accepting old components", () => {
  expect(isWebLayoutComponentConditions({ visible: group, enabled: group, selected: group }, true)).toBe(true);
  expect(isWebLayoutComponentConditions({ visible: group }, false)).toBe(true);
  expect(isWebLayoutComponentConditions({ selected: group }, false)).toBe(false);
  expect(isWebLayoutComponentConditions({ arbitrary: group }, true)).toBe(false);
  for (const invalid of [{ ...group, match: ["all"] }, { ...group, rules: [] }, { ...group, rules: Array(9).fill(group.rules[0]) }, { ...group, extra: true }, { ...group, rules: [{ ...group.rules[0], value: NaN }] }, { ...group, rules: [{ ...group.rules[0], value: "5" }] }, { ...group, rules: [{ ...group.rules[0], operator: "css" }] }, { ...group, rules: [{ ...group.rules[0], extra: true }] }]) expect(isWebLayoutConditionGroup(invalid)).toBe(false);
});
it("reads defaults before a run and actual typed values during a run without silently replacing missing runtime data", () => {
  const variables = [{ id: "affection", type: "number", defaultValue: 10 }, { id: "unlocked", type: "boolean", defaultValue: false }, { id: "route", type: "string", defaultValue: "初始" }];
  expect(webLayoutVariableValues(variables)).toEqual({ affection: 10, unlocked: false, route: "初始" });
  expect(webLayoutVariableValues(variables, { affection: 80, unlocked: true, route: "长".repeat(300), extra: 9 })).toEqual({ affection: 80, unlocked: true, route: "长".repeat(300) });
  expect(webLayoutVariableValues(variables, { affection: null, unlocked: "true" })).toEqual({});
});
