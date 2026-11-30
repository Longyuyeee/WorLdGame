import { expect, it } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebPlayerSkin, isWebLayoutInteractionPresets, isWebPlayerSkin, loadProject, readWebPlayerAppearance, remapWebPlayerSkinReferences, saveProject, type WebLayoutInteractionPreset } from "./index";
const condition: WebLayoutInteractionPreset = { id: "interaction_1", name: "解锁条件", kind: "condition", group: { match: "all", rules: [{ variableId: "score", operator: "gte", value: 80 }] } };
const actions: WebLayoutInteractionPreset = { id: "interaction_2", name: "收取线索", kind: "actions", interaction: { then: "none", operations: [{ variableId: "score", operation: "add", value: 10 }] } };
it("preserves independent rules and actions through project serialization and resource remapping", () => {
  const base = createProjectTemplate("互动组", "018f08d8-71a1-7bc2-a627-2f4a843ee452"), skin = { ...defaultWebPlayerSkin(), interactionPresets: [condition, actions], libraryOnly: "native" as const };
  expect(defaultWebPlayerSkin()).not.toHaveProperty("interactionPresets"); expect(isWebPlayerSkin(skin)).toBe(true);
  const saved = loadProject(saveProject(applyWebPlayerAppearance(base, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin })));
  expect(readWebPlayerAppearance(saved)?.skin?.interactionPresets).toEqual([condition, actions]); expect(saved.scripts).toEqual(base.scripts); expect(saved.variables).toEqual(base.variables);
  expect(remapWebPlayerSkinReferences(skin, id => `copy_${id}`).interactionPresets).toEqual([condition, actions]);
});
it("rejects invalid, ambiguous, oversized and extra payloads without allowing component appearance in a group", () => {
  for (const bad of [null, {}, [{ ...condition, id: "wrong" }], [{ ...condition, kind: "other" }], [{ ...condition, name: " " }], [{ ...condition, component: {} }], [{ ...condition, group: { ...condition.group, rules: [] } }], [{ ...actions, interaction: { ...actions.interaction, operations: [{ variableId: "score", operation: "toggle", value: true }] } }], [condition, condition], [condition, { ...actions, name: " 解锁条件 " }], Array.from({ length: 33 }, (_, n) => ({ ...condition, id: `interaction_${n}`, name: String(n) }))]) {
    expect(isWebLayoutInteractionPresets(bad)).toBe(false); expect(isWebPlayerSkin({ ...defaultWebPlayerSkin(), interactionPresets: bad })).toBe(false);
  }
  expect(isWebLayoutInteractionPresets([condition, actions])).toBe(true);
});
