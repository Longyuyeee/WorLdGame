import { expect, it } from "vitest";
import { applyWebPlayerAppearance, captureWebReadingGroup, createProjectTemplate, defaultWebChoiceStateMotion, defaultWebLayoutMotionCue as cue, defaultWebPlayerSkin, DEFAULT_WEB_PLAYER_APPEARANCE, isWebReadingObject, loadProject, readWebPlayerAppearance, resolveWebChoiceOptionStateMotion, saveProject, WEB_CHOICE_OPTION_OVERRIDE_LIMIT, type WebChoiceOptionStateOverride } from "./index";
const row = { enabled: true, replay: "each" as const, retrigger: "restart" as const, cue: cue("emphasis", "glow") }, scope = { sceneId: "garden", choiceId: "letter", optionId: "accept" };
const base = { ...defaultWebChoiceStateMotion(), states: { hover: row, focus: { ...row, cue: cue("emphasis", "float") } } };
const override: WebChoiceOptionStateOverride = { ...scope, states: { hover: { ...row, cue: cue("emphasis", "pulse") } } };
it("inherits live unselected states, mode and priority while matching all three stable identities instead of positions or labels", () => {
  const resolved = resolveWebChoiceOptionStateMotion(base, [override], scope)!;
  expect(resolved.states.hover).toEqual(override.states.hover); expect(resolved.states.focus).toEqual(base.states.focus); expect(resolved.priority).toEqual(base.priority);
  const updated = { ...base, priority: ["focus", "hover", "current"] as const, states: { ...base.states, focus: { ...row, cue: cue("emphasis", "sway") } } };
  expect(resolveWebChoiceOptionStateMotion(updated, [override], scope)!.states.focus).toEqual(updated.states.focus);
  for (const different of [{ ...scope, sceneId: "elsewhere" }, { ...scope, choiceId: "another" }, { ...scope, optionId: "refuse" }]) expect(resolveWebChoiceOptionStateMotion(updated, [override], different)).toBe(updated);
  expect(resolveWebChoiceOptionStateMotion(base, undefined, scope)).toBe(base);
});
it("supports explicit static, disabled states, local mode and order without changing global configuration", () => {
  const value = { ...override, enabled: false, priority: ["current", "focus", "hover"] as const, states: { hover: { enabled: true, replay: "once" as const, retrigger: "ignore" as const }, focus: { ...row, enabled: false } } };
  const resolved = resolveWebChoiceOptionStateMotion(base, [value], scope)!;
  expect(resolved.enabled).toBe(false); expect(resolved.states.hover!.cue).toBeUndefined(); expect(resolved.states.focus!.enabled).toBe(false); expect(base.enabled).toBe(true);
  expect(resolveWebChoiceOptionStateMotion(undefined, [{ ...override, enabled: true }], scope)!.enabled).toBe(true);
});
it("saves local state bindings in projects, named objects and dialogue groups and leaves legacy objects valid", () => {
  const object = { motion: {}, choiceStateMotion: base, choiceOptionStates: [override] }, skin = { ...defaultWebPlayerSkin(), readingObjects: { choiceNumber: object }, readingObjectPresets: [{ id: "reading_options", name: "局部编号", target: "choiceNumber" as const, object }] };
  const saved = { ...skin, readingGroupPresets: [captureWebReadingGroup(skin, "readinggroup_options", "编号组")] }, project = applyWebPlayerAppearance(createProjectTemplate("选项覆盖", "018f08d8-71a1-7bc2-a627-2f4a843ee598"), { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: saved });
  expect(readWebPlayerAppearance(loadProject(saveProject(project)))!.skin).toEqual(saved); expect(isWebReadingObject({ motion: {} }, "choiceNumber")).toBe(true);
});
it("rejects duplicate, empty, excessive, misplaced or malformed bindings and invalid nested motion", () => {
  expect(isWebReadingObject({ choiceOptionStates: [override] }, "choiceNumber")).toBe(true);
  for (const target of ["choicePrompt", "choice", "dialogue", "text"] as const) expect(isWebReadingObject({ choiceOptionStates: [override] }, target)).toBe(false);
  for (const invalid of [[override, override], [{ ...scope, states: {} }], [{ ...override, optionId: "" }], [{ ...override, other: true }], [{ ...override, priority: ["focus", "focus", "hover"] }], [{ ...override, states: { hover: { ...row, cue: { ...row.cue, duration: 8000 } } } }], Array.from({ length: WEB_CHOICE_OPTION_OVERRIDE_LIMIT + 1 }, (_, i) => ({ ...override, optionId: `option_${i}` }))]) expect(isWebReadingObject({ choiceOptionStates: invalid }, "choiceNumber")).toBe(false);
});
