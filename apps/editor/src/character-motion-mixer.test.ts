import { expect, it } from "vitest";
import { createProjectTemplate, loadProject, saveProject } from "@world-studio/project-domain";
import { readStoryMotion, resolveStoryMotionHandoff, storyMotionParameters, type StoryMotionPhase } from "@world-studio/story-language";
import { composeCharacterMix, newCharacterMix, type CharacterMixPhase, type CharacterMixSettings } from "./character-motion-mixer";
import { BUILTIN_MOTION_PRESETS, exportMotionPreset, importMotionPreset, readMotionPresets, writeMotionPresets, validateMotionPreset } from "./motion-presets";
import { extractCharacterMotionFragment } from "./character-motion-fragments";
const source = (name: string) => BUILTIN_MOTION_PRESETS.find(p => p.name === name)!.motion;
const change = (settings: CharacterMixSettings, phase: StoryMotionPhase, row: Partial<CharacterMixPhase>): CharacterMixSettings => ({ ...settings, phases: { ...settings.phases, [phase]: { ...settings.phases[phase], ...row } } });
it("combines independent phase donors and preserves unrelated settings and raw sources", () => {
  const base = source("犹豫后轻声回应"), exit = extractCharacterMotionFragment(source("郑重点头后鞠躬离场"), "exit", "告别"), saved = JSON.stringify([base, exit]);
  let settings = change(newCharacterMix(), "entrance", { mode: "keep", speed: 200, amount: 150 });
  settings = change(settings, "exit", { mode: "source", fragment: exit });
  settings = change(settings, "reaction", { speed: 125, amount: 60, mirrorX: true });
  const m = composeCharacterMix(base, source("俏皮探身打招呼"), settings);
  expect(m.phaseModes).toEqual({ entrance: "keep", idle: "replace", reaction: "replace", exit: "replace" });
  expect(m.duration).toBe(3200); expect(m.shape).toEqual(base.shape);
  expect(m.composition?.reaction).toMatchObject({ duration: 304, shape: { x: 1.2, rotation: .36 } });
  expect(m.composition?.reactionTail?.[0]).toMatchObject({ delay: 360, clip: { duration: 720, shape: { y: 1.2, rotation: -.72 } } });
  expect(m.composition?.reactionDelay).toBe(200); expect(m.composition?.exitAfter).toBe("after-reaction");
  expect(resolveStoryMotionHandoff(source("俏皮探身打招呼"), m).composition?.entrance).toEqual(source("俏皮探身打招呼").composition?.entrance);
  expect(composeCharacterMix(base, undefined, settings)).toEqual(m); expect(JSON.stringify([base, exit])).toBe(saved);
});
it("scales and horizontally mirrors multi-leg paths without changing pivots, units or leg timing", () => {
  const base = source("对称弧线漂浮"), settings = change(newCharacterMix(), "idle", { amount: 50, mirrorX: true }), m = composeCharacterMix(base, undefined, settings);
  expect(m.shape).toMatchObject({ x: -3, y: -1, rotation: -.5, scale: 1.005, unit: "stage", path: { control1X: -2, control1Y: -2, via: [{ x: -1.5, y: -2, time: 1, hold: 0, tangent: "symmetric" }] } });
  const exit = composeCharacterMix(source("沿S形缩小离开"), undefined, change(newCharacterMix(), "exit", { amount: 50, mirrorX: true }));
  expect(exit.composition?.exit).toMatchObject({ direction: "left", distance: 9, scale: .7, pivotX: 50, pivotY: 100, unit: "stage", path: { x: -9, y: -3, control2X: -9, control2Y: 4 } });
  expect(readStoryMotion("show", "show", storyMotionParameters(exit))).toMatchObject({ composition: { exit: exit.composition!.exit } });
});
it("borrows only rhythm into an existing stage and rejects mismatched or out of range candidates atomically", () => {
  const base = source("点头后侧身回应"), incoming = extractCharacterMotionFragment(source("惊讶后安心微动"), "reaction", "节奏"), saved = JSON.stringify(base);
  const m = composeCharacterMix(base, undefined, change(newCharacterMix(), "reaction", { mode: "source", fragment: incoming, content: "rhythm" }));
  expect(m.composition?.reaction).toMatchObject({ kind: "nod", duration: 420 });
  expect(m.composition?.reactionTail?.[0]).toMatchObject({ delay: 350, clip: { kind: "nod", duration: 1100, shape: base.composition!.reactionTail![0]!.clip.shape } });
  expect(() => composeCharacterMix(base, undefined, change(newCharacterMix(), "reaction", { amount: NaN }))).toThrow("幅度");
  let cancelled = change(newCharacterMix(), "reaction", { mode: "cancel", amount: NaN, speed: NaN });
  cancelled = change(cancelled, "idle", { speed: 125 });
  expect(composeCharacterMix(base, undefined, cancelled)).toMatchObject({ duration: 1920, phaseModes: { reaction: "cancel" } });
  expect(() => composeCharacterMix(source("柔和入场"), undefined, change(newCharacterMix(), "entrance", { speed: 25 }))).not.toThrow();
  expect(() => composeCharacterMix(source("持续呼吸"), undefined, change(newCharacterMix(), "idle", { speed: 25 }))).toThrow("时长");
  expect(() => composeCharacterMix(source("沿S形缩小离开"), undefined, change(newCharacterMix(), "exit", { amount: 200 }))).toThrow("范围");
  expect(() => composeCharacterMix(base, undefined, change(newCharacterMix(), "entrance", { mode: "source", fragment: incoming }))).toThrow("来源");
  expect(JSON.stringify(base)).toBe(saved);
});
it("uses the existing editable preset format for file exchange and project persistence", () => {
  const preset = { name: "我的轻声回应", target: "character" as const, motion: composeCharacterMix(source("犹豫后轻声回应"), undefined, change(newCharacterMix(), "reaction", { amount: 70, speed: 125 })) };
  expect(importMotionPreset(exportMotionPreset(preset))).toEqual(preset);
  const p = createProjectTemplate("试配", "018f08d8-71a1-7bc2-a627-2f4a843ee155"), updated = writeMotionPresets(p, [preset]);
  expect(readMotionPresets(loadProject(saveProject(updated)))).toEqual([preset]); expect(updated.scripts).toEqual(p.scripts);
  expect(BUILTIN_MOTION_PRESETS.every(validateMotionPreset)).toBe(true);
});
it("rounds decimal curve variants to the native precision for each field", () => {
  const base = source("点头后侧身回应"), motion = { ...base, composition: { ...base.composition!, reaction: { ...base.composition!.reaction!, shape: { x: 74.34, y: -34.2, rotation: 15.123, scale: 1.135, pivotX: 43.51, pivotY: 58.08, path: { control1X: 19.67, control1Y: -18.33, control2X: 39.33, control2Y: -16.67 } } } } };
  const m = composeCharacterMix(motion, undefined, change(newCharacterMix(), "reaction", { speed: 80, amount: 60 }));
  expect(m.composition?.reaction).toMatchObject({ duration: 625, shape: { x: 44.6, y: -20.52, rotation: 9.074, scale: 1.081, pivotX: 43.51, pivotY: 58.08, path: { control1X: 11.8, control1Y: -11, control2X: 23.6, control2Y: -10 } } });
  expect(readStoryMotion("show", "show", storyMotionParameters(m))).toEqual(m);
});
