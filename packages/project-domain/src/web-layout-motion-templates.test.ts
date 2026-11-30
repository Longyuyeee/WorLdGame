import { expect, it } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebLayoutMotionCue, defaultWebPlayerSkin, isWebLayoutMotionTemplates, isWebPlayerSkin, loadProject, readWebPlayerAppearance, saveProject, webLayoutMotionSchedule, type WebLayoutMotionTemplate } from "./index";
const preset: WebLayoutMotionTemplate = { id: "motion_1", name: "柔光", phase: "emphasis", cue: defaultWebLayoutMotionCue("emphasis", "glow") };
it("validates visual-only named presets strictly without enabling policies or invalid phases", () => {
  expect(isWebLayoutMotionTemplates([preset])).toBe(true);
  for (const patch of [{ id: "component_1" }, { name: " " }, { phase: "click" }, { cue: { ...preset.cue, loop: false } }, { cue: { ...preset.cue, trigger: "appear" } }, { extra: true }]) expect(isWebLayoutMotionTemplates([{ ...preset, ...patch }])).toBe(false);
  expect(isWebLayoutMotionTemplates([preset, { ...preset, id: "motion_2", name: " 柔光 " }])).toBe(false);
  expect(isWebLayoutMotionTemplates(Array.from({ length: 33 }, (_, n) => ({ ...preset, id: `motion_${n + 1}`, name: `柔光 ${n}` })))).toBe(false);
  expect(isWebPlayerSkin({ ...defaultWebPlayerSkin(), motionPresets: null })).toBe(false);
});
it("round trips a motion library without activating native appearance or changing story content", () => {
  const base = createProjectTemplate("动效库", "018f08d8-71a1-7bc2-a627-2f4a843ee490"), skin = { ...defaultWebPlayerSkin(), libraryOnly: "native" as const, motionPresets: [preset] };
  expect(isWebPlayerSkin(skin)).toBe(true);
  const restored = loadProject(saveProject(applyWebPlayerAppearance(base, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin })));
  expect(readWebPlayerAppearance(restored)!.skin).toEqual(skin); expect(restored.scripts).toEqual(base.scripts);
});
it("schedules exact per-effect ranges with disabled rows excluded and legacy loop timing preserved", () => {
  const cue = { ...preset.cue, duration: 800, delay: 100, repeats: 2, mode: "sequence" as const, effectId: "effect_1", effectName: "光", effectEnabled: true, effects: [{ id: "effect_2", name: "停用", enabled: false, ...preset.cue }, { id: "effect_3", name: "呼吸", enabled: true, ...defaultWebLayoutMotionCue("emphasis", "pulse"), delay: 200, duration: 500, repeats: 1 }] };
  expect(webLayoutMotionSchedule(cue, "emphasis").map(({ waitingFrom, start, end }) => [waitingFrom, start, end])).toEqual([[0, 100, 1700], [null, null, null], [1700, 1900, 2400]]);
  expect(webLayoutMotionSchedule({ ...cue, mode: "parallel" }, "emphasis").map(row => row.start)).toEqual([100, null, 200]);
  expect(webLayoutMotionSchedule({ ...preset.cue, loop: true }, "emphasis")[0]!.end).toBe(1100);
});
