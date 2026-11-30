import { expect, it } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebPlayerLayout, defaultWebPlayerSkin, type WebLayoutInteractionPreset, type JsonObject } from "@world-studio/project-domain";
import { BUILTIN_LAYOUT_TEMPLATES } from "./layout-component-templates";
import { applyInteractionPreset, captureInteractionPreset, interactionPresetError, interactionPresetStarters, interactionPresetUsages, saveInteractionPreset } from "./layout-interaction-presets";
const variables: readonly JsonObject[] = [{ id: "score", name: "分数", type: "number", defaultValue: 10, scope: "story" }, { id: "flag", name: "开关", type: "boolean", defaultValue: false, scope: "story" }, { id: "route", name: "路线", type: "string", defaultValue: "月光", scope: "story" }];
const condition: WebLayoutInteractionPreset = { id: "interaction_1", name: "好感门槛", kind: "condition", group: { match: "all", rules: [{ variableId: "score", operator: "gte", value: 80 }] } };
const actions: WebLayoutInteractionPreset = { id: "interaction_2", name: "加分并解锁", kind: "actions", interaction: { then: "none", operations: [{ variableId: "score", operation: "add", value: 10 }, { variableId: "flag", operation: "toggle" }] } };
const target = { ...BUILTIN_LAYOUT_TEMPLATES[0]!.component, id: "layout_1", conditions: { visible: { match: "all" as const, rules: [{ variableId: "flag", operator: "eq" as const, value: true }] } }, interaction: { then: "action" as const, operations: [{ variableId: "score", operation: "subtract" as const, value: 1 }] } };
it("captures only an independent group, saves a copy and preserves identity on explicit edit and rename", () => {
  const captured = captureInteractionPreset(target, "condition", "visible"); expect(Object.keys(captured).sort()).toEqual(["group", "id", "kind", "name"]);
  const saved = saveInteractionPreset([], captured, " 开关组 ", "copy"), copy = saveInteractionPreset(saved.library, captured, "开关组", "copy"), renamed = saveInteractionPreset(copy.library, captured, "新的组名", "replace", saved.preset.id);
  expect(copy.preset.name).toBe("开关组 · 副本"); expect(renamed.library).toHaveLength(2); expect(renamed.preset.id).toBe(saved.preset.id); expect(saved.library[0]!.name).toBe("开关组");
  expect(() => saveInteractionPreset(copy.library, captured, copy.preset.name, "replace", saved.preset.id)).toThrow("另一组");
  expect(() => captureInteractionPreset(target, "condition", "selected")).toThrow("没有这一用途");
});
it("enforces capacity, kind and variable validity before saving or using", () => {
  const full = Array.from({ length: 32 }, (_, n) => ({ ...condition, id: `interaction_${n}`, name: `组${n}` }));
  expect(() => saveInteractionPreset(full, condition, "新增", "copy")).toThrow("最多保存32"); expect(saveInteractionPreset(full, condition, "组0", "replace").library).toHaveLength(32);
  expect(() => saveInteractionPreset([condition], actions, condition.name, "replace")).toThrow("另一种");
  expect(interactionPresetError(condition, variables)).toBe(""); expect(interactionPresetError(condition, variables.filter(row => row.id !== "score"))).toContain("数值变量");
});
it("applies a purpose-agnostic condition to a chosen target purpose and maps types without changing other content", () => {
  const destinationVariables = [{ id: "newScore", name: "分数", type: "number", defaultValue: 3 }];
  const next = applyInteractionPreset(condition, target, "title", destinationVariables, { score: "newScore" }, "selected", "replace", "none");
  expect(next).toEqual({ ...target, conditions: { ...target.conditions, selected: { match: "all", rules: [{ variableId: "newScore", operator: "gte", value: 80 }] } } });
  expect(() => applyInteractionPreset(condition, { ...target, kind: "text" }, "title", variables, { score: "score" }, "enabled", "replace", "none")).toThrow("功能按钮");
});
it("appends ordered operations, keeps original page action and blocks oversized groups atomically", () => {
  const next = applyInteractionPreset(actions, target, "title", variables, { score: "score", flag: "flag" }, "visible", "append", "action");
  expect(next.interaction).toEqual({ then: "action", operations: [...target.interaction.operations, ...actions.interaction.operations] }); expect(next.action).toBe(target.action); expect(next.conditions).toEqual(target.conditions);
  const full = { ...target, interaction: { then: "none" as const, operations: Array.from({ length: 8 }, () => target.interaction.operations[0]!) } };
  expect(() => applyInteractionPreset(actions, full, "title", variables, { score: "score", flag: "flag" }, "visible", "append", "none")).toThrow("超过 8"); expect(full.interaction.operations).toHaveLength(8);
});
it("offers seven typed editable starts using only existing variables", () => {
  const starters = interactionPresetStarters(variables); expect(starters).toHaveLength(7); expect(starters.every(row => interactionPresetError(row, variables) === "")).toBe(true); expect(interactionPresetStarters([])).toEqual([]);
  expect(interactionPresetStarters(variables.filter(row => row.type === "boolean")).map(row => row.kind)).toEqual(["condition", "actions", "actions"]);
});
it("finds full content matches across page purposes and templates, independent of key order", () => {
  const base = createProjectTemplate("使用位置", "018f08d8-71a1-7bc2-a627-2f4a843ee453"), layout = defaultWebPlayerLayout(), button = { ...target, conditions: { visible: condition.group, selected: { rules: condition.group.rules, match: condition.group.match } } };
  const p = applyWebPlayerAppearance({ ...base, variables: { ...base.variables, variables } }, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), layout: { ...layout, title: { ...layout.title, enabled: true, components: [button] } }, componentTemplates: [{ id: "component_1", name: "库中组件", surface: "title", component: button }] } });
  const usages = interactionPresetUsages(p, condition); expect(usages).toHaveLength(4); expect(usages.filter(row => row.componentId)).toHaveLength(2); expect(usages.filter(row => row.templateId)).toHaveLength(2);
  expect(interactionPresetUsages(p, { ...condition, group: { ...condition.group, match: "any" } })).toEqual([]);
});
