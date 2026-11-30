import { expect, it } from "vitest";
import { isWebReadingPauseMethods } from "./web-reading-pause-methods";
import { isWebReadingEffectPresets } from "./web-reading-effect-presets";
import { isWebReadingSequence, isWebReadingSequenceSegments } from "./web-player-reading-objects";
import { applyWebReadingPartFields, webReadingPartChangedFields } from "./web-reading-part-reuse";
import { applyWebPlayerAppearance, createProjectTemplate, defaultWebPlayerSkin, DEFAULT_WEB_PLAYER_APPEARANCE, readWebPlayerAppearance, saveProject, loadProject } from "./index";
const sequence = { curve: "linear" as const, batchSize: 1, batchPause: 0 }, method = { id: "readingpause_test", name: "开头停顿", version: 1 as const, mode: "merge" as const, entrance: [{ after: 1, duration: 500 }] };
it("strictly accepts sorted adjacent speed segments and rejects overlaps, sparse arrays and invalid boundaries", () => {
  const segments = [{ from: 1, to: 3, speed: 50 }, { from: 3, to: 240, speed: 200 }]; expect(isWebReadingSequence({ ...sequence, segments })).toBe(true); expect(isWebReadingSequence({ ...sequence, segments: [] })).toBe(true);
  for (const value of [[{ from: 0, to: 2, speed: 100 }], [{ from: 2, to: 2, speed: 100 }], [{ from: 1, to: 241, speed: 100 }], [{ from: 1, to: 2, speed: 201 }], [{ from: 1, to: 2, speed: 49 }], [{ from: 1, to: 2, speed: NaN }], [{ from: 1, to: 2, speed: 99.5 }], [{ from: 1, to: 2, speed: 100, extra: true }], [{ from: 1, to: 3, speed: 100 }, { from: 2, to: 4, speed: 100 }], [...segments].reverse(), new Array(1), Array.from({ length: 9 }, (_, i) => ({ from: i + 1, to: i + 2, speed: 100 }))]) expect(isWebReadingSequenceSegments(value)).toBe(false);
  expect(isWebReadingSequence({ ...sequence, segments: undefined })).toBe(false);
});
it("copies and clears just speed segments without changing pauses or the curve", () => {
  const target = { text: "目标", value: { color: "#abcdef", sequence: { ...sequence, pauses: [{ after: 1, duration: 500 }] } } }, source = { sequence: { ...sequence, curve: "accelerate" as const, segments: [{ from: 1, to: 3, speed: 150 }] } };
  const next = applyWebReadingPartFields(target, source, ["sequenceSegments"]); expect(next.value).toEqual({ ...target.value, sequence: { ...target.value.sequence, segments: source.sequence.segments } }); expect(next.value!.sequence!.segments).not.toBe(source.sequence.segments); expect(webReadingPartChangedFields(target.value, next.value)).toEqual(["sequenceSegments"]);
  expect(applyWebReadingPartFields(next, { sequence }, ["sequenceSegments"], true)).toEqual(next); expect(applyWebReadingPartFields(next, { sequence }, ["sequenceSegments"])).toEqual(target);
});
it("validates independent pause snapshots and limits metadata to part presets", () => {
  expect(isWebReadingPauseMethods([method])).toBe(true); expect(isWebReadingPauseMethods([])).toBe(true);
  for (const value of [[{ ...method, version: 2 }], [{ ...method, mode: "unknown" }], [{ ...method, entrance: [] }], [{ ...method, exit: undefined }], [{ ...method, name: " " }], [{ ...method, extra: 1 }], [{ ...method, entrance: [{ after: 0, duration: 1 }] }], [method, method], new Array(1), Array.from({ length: 13 }, (_, i) => ({ ...method, id: `readingpause_${i}` }))]) expect(isWebReadingPauseMethods(value)).toBe(false);
  const preset = { id: "readingfx_test", name: "独立片段", kind: "part", value: { sequence }, pauseMethods: [method] }; expect(isWebReadingEffectPresets([preset])).toBe(true); expect(isWebReadingEffectPresets([{ ...preset, pauseMethods: undefined }])).toBe(false); expect(isWebReadingEffectPresets([{ ...preset, kind: "text" }])).toBe(false);
});
it("round trips segment settings and saved methods through an ordinary project", () => {
  const preset = { id: "readingfx_test", name: "独立片段", kind: "part" as const, value: { sequence: { ...sequence, segments: [{ from: 1, to: 3, speed: 150 }] } }, pauseMethods: [method] }, project = applyWebPlayerAppearance(createProjectTemplate("节奏", "018f08d8-71a1-7bc2-a627-2f4a843ee561"), { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), readingEffectPresets: [preset] } });
  expect(readWebPlayerAppearance(loadProject(saveProject(project)))!.skin!.readingEffectPresets).toEqual([preset]);
});
