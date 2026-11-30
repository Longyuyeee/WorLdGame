import { expect, it } from "vitest";
import { applyWebLayoutVariableActions, isWebLayoutInteraction, planWebLayoutInteraction, webLayoutInteractionContinues, webLayoutVariableActionIds, type WebLayoutInteraction } from "./web-layout-variable-actions";
const variables = [{ id: "score", type: "number", defaultValue: 0 }, { id: "flag", type: "boolean", defaultValue: false }, { id: "route", type: "string", defaultValue: "月光" }], values = { score: 5, flag: false, route: "月光" };
const interaction: WebLayoutInteraction = { then: "none", operations: [{ variableId: "score", operation: "add", value: 3 }, { variableId: "score", operation: "subtract", value: 1 }, { variableId: "flag", operation: "toggle" }, { variableId: "route", operation: "set", value: "晨光" }] };
it("evaluates a sequential group in a private draft with one final update per variable", () => {
  const result = applyWebLayoutVariableActions(interaction, variables, values); expect(result.ok).toBe(true); if (!result.ok) throw Error(result.message);
  expect(result.values).toEqual({ score: 7, flag: true, route: "晨光" }); expect(result.updates).toHaveLength(3); expect(values).toEqual({ score: 5, flag: false, route: "月光" });
  expect(applyWebLayoutVariableActions({ ...interaction, operations: [...interaction.operations, { variableId: "missing", operation: "toggle" }] }, variables, values).ok).toBe(false); expect(values.score).toBe(5);
});
it("rejects unknown shapes, fractional/unsafe numbers, string-to-number coercion and malformed operations", () => {
  expect(isWebLayoutInteraction(interaction)).toBe(true);
  for (const input of [{ ...interaction, extra: true }, { ...interaction, then: ["none"] }, { ...interaction, operations: [] }, { ...interaction, operations: Array(9).fill(interaction.operations[0]) }, ...[{ variableId: "score", operation: ["add"], value: 1 }, { variableId: "score", operation: "add", value: -1 }, { variableId: "score", operation: "add", value: 1.5 }, { variableId: "flag", operation: "toggle", value: true }, { variableId: "route", operation: "set", value: "长".repeat(201) }].map(row => ({ then: "none", operations: [row] }))]) expect(isWebLayoutInteraction(input)).toBe(false);
  expect(applyWebLayoutVariableActions({ then: "none", operations: [{ variableId: "score", operation: "set", value: "7" }] }, variables, values).ok).toBe(false);
});

const buttonEvent: WebLayoutInteraction = {
  then: "action",
  operations: [{ variableId: "score", operation: "add", value: 2 }, { variableId: "flag", operation: "set", value: true }],
  event: { match: "any", groups: [
    { match: "all", rules: [{ variableId: "flag", operator: "eq", value: false }, { variableId: "score", operator: "gte", value: 5 }] },
    { match: "any", rules: [{ variableId: "route", operator: "eq", value: "白露" }] },
  ], otherwise: { then: "none", operations: [{ variableId: "route", operation: "set", value: "返程" }] } },
};
it("selects one branch from the original values, preserves ordered changes and uses that branch's navigation", () => {
  const first = planWebLayoutInteraction(buttonEvent, variables, values);
  expect(first).toMatchObject({ ok: true, branch: "matched", values: { score: 7, flag: true, route: "月光" }, conditions: [{ result: true }, { result: false }],
    actions: [{ before: 5, after: 7 }, { before: false, after: true }] });
  if (!first.ok) throw Error(first.message);
  const second = planWebLayoutInteraction(buttonEvent, variables, first.values);
  expect(second).toMatchObject({ ok: true, branch: "otherwise", values: { score: 7, flag: true, route: "返程" } });
  expect(webLayoutInteractionContinues(buttonEvent, values)).toBe(true);
  expect(webLayoutInteractionContinues(buttonEvent, first.values)).toBe(false);
  expect(webLayoutVariableActionIds(buttonEvent)).toEqual(["score", "flag", "route"]);
});
it("treats missing condition values as errors and accepts a branch containing only navigation", () => {
  expect(planWebLayoutInteraction(buttonEvent, variables, { score: 5, route: "白露" })).toMatchObject({ ok: false });
  const guarded = { ...buttonEvent, operations: [] };
  expect(planWebLayoutInteraction(guarded, variables, values)).toMatchObject({ ok: true, branch: "matched", sequence: { then: "action" }, updates: [] });
  const broken = { ...buttonEvent, event: { ...buttonEvent.event!, otherwise: { ...buttonEvent.event!.otherwise, operations: [{ variableId: "score", operation: "add", value: -1 }] } } };
  expect(isWebLayoutInteraction(broken)).toBe(false);
});
