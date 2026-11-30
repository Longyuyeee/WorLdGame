import { expect, it } from "vitest";
import { applyWebPlayerAppearance, applyWebReadingGroup, captureWebReadingGroup, createProjectTemplate, defaultWebChoiceStateMotion, defaultWebLayoutMotionCue as cue, defaultWebPlayerSkin, DEFAULT_WEB_PLAYER_APPEARANCE, isWebReadingObject, loadProject, readWebPlayerAppearance, resolveWebChoiceStateMotion, saveProject, type WebChoiceStateMotion } from "./index";
const row = { enabled: true, replay: "each" as const, retrigger: "restart" as const, cue: cue("emphasis", "glow") };
const profile: WebChoiceStateMotion = { ...defaultWebChoiceStateMotion(), states: { hover: row, focus: { ...row, cue: cue("emphasis", "float") }, current: { ...row, cue: cue("emphasis", "pulse") } } };
it("resolves one configurable winning state per number or prompt and preserves explicit static and disabled semantics", () => {
  const valid = { ...profile, states: { ...profile.states, idle: { enabled: true, replay: "each" as const, retrigger: "restart" as const } } }, state = { hovered: 1, focused: 0, current: 0 };
  expect(resolveWebChoiceStateMotion(valid, state)?.state).toBe("hover");
  expect(resolveWebChoiceStateMotion(valid, state, 0)?.state).toBe("focus");
  expect(resolveWebChoiceStateMotion(valid, state, 1)?.state).toBe("hover");
  expect(resolveWebChoiceStateMotion({ ...valid, priority: ["focus", "hover", "current"] }, state)?.state).toBe("focus");
  expect(resolveWebChoiceStateMotion(valid, state, 2)?.state).toBe("idle");
  expect(resolveWebChoiceStateMotion({ ...valid, states: { ...valid.states, hover: { enabled: true, replay: "each", retrigger: "restart" } } }, state)?.row.cue).toBeUndefined();
  expect(resolveWebChoiceStateMotion({ ...valid, states: { focus: row } }, state)?.state).toBe("focus");
  expect(resolveWebChoiceStateMotion({ ...valid, enabled: false }, state)).toBeNull();
});
it("persists state cues, order and dormant common rules in ordinary projects, styles and partial dialogue groups", () => {
  const { cue: _cue, ...staticRow } = row, value = { ...profile, states: { ...profile.states, idle: staticRow } };
  const object = { motion: { entrance: cue("entrance", "rise"), emphasis: cue("emphasis", "sway") }, choiceStateMotion: value };
  const skin = { ...defaultWebPlayerSkin(), readingObjects: { choiceNumber: object }, readingObjectPresets: [{ id: "reading_states", name: "交互编号", target: "choiceNumber" as const, object }] };
  const group = captureWebReadingGroup(skin, "readinggroup_states", "状态组合"), saved = { ...skin, readingGroupPresets: [group] };
  const project = applyWebPlayerAppearance(createProjectTemplate("独立状态", "018f08d8-71a1-7bc2-a627-2f4a843ee594"), { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: saved });
  expect(readWebPlayerAppearance(loadProject(saveProject(project)))!.skin).toEqual(saved);
  const applied = applyWebReadingGroup(defaultWebPlayerSkin(), group, ["choiceNumber"], ["motion"]);
  expect(applied.readingObjects!.choiceNumber!.choiceStateMotion).toEqual(value);
  expect(isWebReadingObject({ choiceStateMotion: { ...value, enabled: false } }, "choicePrompt")).toBe(true);
});
it("rejects unknown states, duplicate or incomplete order, mixed trigger data and invalid nested visual effects", () => {
  const value = { ...defaultWebChoiceStateMotion(), states: { hover: row } };
  expect(isWebReadingObject({ choiceStateMotion: value }, "choiceNumber")).toBe(true);
  for (const target of ["dialogue", "name", "indicator", "text", "choice"] as const) expect(isWebReadingObject({ choiceStateMotion: value }, target)).toBe(false);
  for (const invalid of [{ ...value, extra: true }, { ...value, priority: ["hover", "hover", "focus"] }, { ...value, priority: ["hover", "focus"] }, { ...value, states: { pressed: row } }, { ...value, states: { hover: { ...row, replay: "line" } } }, { ...value, states: { hover: { ...row, stop: "keep" } } }, { ...value, states: { hover: { ...row, cue: { ...row.cue, trigger: "condition", condition: { target: "visible", mode: "each", initial: true } } } } }, { ...value, states: { hover: { ...row, cue: { ...row.cue, duration: 4000, repeats: 5 } } } }]) expect(isWebReadingObject({ choiceStateMotion: invalid }, "choiceNumber")).toBe(false);
});
