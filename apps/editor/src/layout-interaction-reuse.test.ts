import { expect, it } from "vitest";
import { defaultWebLayoutMotionCue, type JsonObject } from "@world-studio/project-domain";
import { BUILTIN_LAYOUT_TEMPLATES } from "./layout-component-templates";
import { layoutVariableReferences, prepareLayoutInteractionReuse, remapLayoutInteraction, suggestLayoutVariableMapping, withoutLayoutInteraction, type LayoutInteractionReuseOptions } from "./layout-interaction-reuse";
const source = { ...BUILTIN_LAYOUT_TEMPLATES[0]!.component, conditions: { visible: { match: "any" as const, rules: [{ variableId: "route", operator: "eq" as const, value: "月光" }] }, selected: { match: "all" as const, rules: [{ variableId: "score", operator: "gte" as const, value: 80 }] } }, interaction: { then: "none" as const, operations: [{ variableId: "score", operation: "add" as const, value: 5 }, { variableId: "flag", operation: "toggle" as const }] } };
const target = { ...BUILTIN_LAYOUT_TEMPLATES[1]!.component, id: "layout_2", action: "menu" as const, text: "自己的按钮", conditions: { enabled: { match: "all" as const, rules: [{ variableId: "ready", operator: "eq" as const, value: true }] } }, interaction: { then: "action" as const, operations: [{ variableId: "actualScore", operation: "subtract" as const, value: 1 }] } };
const variables: readonly JsonObject[] = [{ id: "actualScore", name: "好感度", type: "number", defaultValue: 20, scope: "story" }, { id: "actualFlag", name: "已解锁", type: "boolean", defaultValue: false, scope: "story" }, { id: "actualRoute", name: "路线", type: "string", defaultValue: "月光", scope: "story" }];
const mapping = { score: "actualScore", flag: "actualFlag", route: "actualRoute" };
const options: LayoutInteractionReuseOptions = { conditions: ["selected"], actions: false, actionMode: "replace", then: "action" };
it("reuses only the chosen purpose and preserves the target content, layout, style, motion and actions", () => {
  const before = structuredClone({ source, target, variables });
  expect(prepareLayoutInteractionReuse(source, target, "reading", variables, options, mapping)).toEqual({ ...target, conditions: { ...target.conditions, selected: { match: "all", rules: [{ variableId: "actualScore", operator: "gte", value: 80 }] } } });
  expect({ source, target, variables }).toEqual(before);
});
it("allows visible rules across component kinds, while rejecting button-only conditions", () => {
  const text = BUILTIN_LAYOUT_TEMPLATES[2]!.component;
  expect(prepareLayoutInteractionReuse(source, text, "reading", variables, { ...options, conditions: ["visible"] }, mapping)).toMatchObject({ kind: "text", conditions: { visible: { match: "any", rules: [{ variableId: "actualRoute" }] } } });
  expect(() => prepareLayoutInteractionReuse(source, text, "reading", variables, options, mapping)).toThrow("功能按钮");
});
it("appends in order and keeps the target original action with explicitly chosen follow-up behavior", () => {
  const next = prepareLayoutInteractionReuse(source, target, "reading", variables, { ...options, conditions: [], actions: true, actionMode: "append", then: "none" }, mapping);
  expect(next.action).toBe("menu"); expect(next.conditions).toEqual(target.conditions); expect(next.interaction).toEqual({ then: "none", operations: [target.interaction.operations[0], { variableId: "actualScore", operation: "add", value: 5 }, { variableId: "actualFlag", operation: "toggle" }] });
});
it("replaces only variable operations and can continue the target original action", () => {
  const next = prepareLayoutInteractionReuse(source, target, "reading", variables, { ...options, actions: true }, mapping);
  expect(next.interaction?.operations).toHaveLength(2); expect(next.interaction?.then).toBe("action"); expect(next.action).toBe(target.action);
});
it("rejects oversized append groups and missing or mistyped mappings atomically", () => {
  const full = { ...target, interaction: { ...target.interaction, operations: Array.from({ length: 8 }, () => target.interaction.operations[0]!) } }, before = structuredClone(full);
  expect(() => prepareLayoutInteractionReuse(source, full, "reading", variables, { ...options, actions: true, actionMode: "append" }, mapping)).toThrow("超过 8"); expect(full).toEqual(before);
  expect(() => prepareLayoutInteractionReuse(source, target, "reading", variables, options, {})).toThrow("数值变量");
  expect(() => prepareLayoutInteractionReuse(source, target, "reading", variables, options, { score: "actualFlag" })).toThrow("数值变量");
});
it("requires a selection and rejects unsupported or missing source groups", () => {
  expect(() => prepareLayoutInteractionReuse(source, target, "reading", variables, { ...options, conditions: [] }, mapping)).toThrow("请选择要复用");
  expect(() => prepareLayoutInteractionReuse(source, target, "reading", variables, { ...options, conditions: ["enabled"] }, mapping)).toThrow("来源模板");
});
it("suggests by typed identity then unique typed name, never silently merges distinct references", () => {
  const refs = [{ id: "old", name: "好感度", type: "number" as const }, { id: "actualScore", name: "另一分数", type: "number" as const }];
  const suggestion = suggestLayoutVariableMapping(refs, variables); expect(suggestion).toEqual({ old: "actualScore", actualScore: "actualScore" });
  expect(() => remapLayoutInteraction(source, refs, variables, suggestion)).toThrow("不能合并");
  expect(suggestLayoutVariableMapping([refs[0]!], [...variables, { ...variables[0], id: "another" }])).toEqual({ old: "" });
});
it("infers reference types without shipping defaults, and rejects contradictory uses", () => {
  expect(layoutVariableReferences(source, [{ id: "score", name: "好感度", type: "number", defaultValue: 999 }])).toEqual([{ id: "route", name: "route", type: "string" }, { id: "score", name: "好感度", type: "number" }, { id: "flag", name: "flag", type: "boolean" }]);
  expect(() => layoutVariableReferences({ ...source, interaction: { then: "none", operations: [{ variableId: "score", operation: "toggle" }] } })).toThrow("不同类型");
});
it("maps both branches and comparison values when taking a whole button event into another project", () => {
  const guarded = { ...source, interaction: { ...source.interaction, event: {
    match: "all" as const, groups: [{ match: "all" as const, rules: [{ variableId: "flag", operator: "eq" as const, value: false }] }],
    otherwise: { then: "none" as const, operations: [{ variableId: "route", operation: "set" as const, value: "返程" }] },
  } } };
  const take = { ...options, conditions: [], actions: true };
  const next = prepareLayoutInteractionReuse(guarded, target, "reading", variables, take, mapping);
  expect(next.interaction).toMatchObject({
    then: "action", operations: [{ variableId: "actualScore" }, { variableId: "actualFlag" }],
    event: { groups: [{ rules: [{ variableId: "actualFlag", value: false }] }],
      otherwise: { then: "none", operations: [{ variableId: "actualRoute", value: "返程" }] } },
  });
  expect(() => prepareLayoutInteractionReuse(guarded, target, "reading", variables, { ...take, actionMode: "append" }, mapping)).toThrow("整条替换");
});
it("explicit static import removes dependent condition motion and keeps all other visuals and original action", () => {
  const component = { ...source, motion: { entrance: defaultWebLayoutMotionCue("entrance", "rise"), emphasis: { ...defaultWebLayoutMotionCue("emphasis", "pulse"), trigger: "condition" as const, condition: { target: "selected" as const, mode: "once" as const, initial: false } } } };
  const next = withoutLayoutInteraction(component); expect(next.conditions).toBeUndefined(); expect(next.interaction).toBeUndefined(); expect(next.motion).toEqual({ entrance: component.motion.entrance }); expect(next.action).toBe(component.action); expect(component.motion.emphasis).toBeDefined();
});
