import { expect, it } from "vitest";
import { DEFAULT_WEB_READING_PART_EXIT, type WebReadingReveal } from "@world-studio/project-domain";
import { readingCompositionReference } from "./reading-composition-structure";
import { applyReadingSegmentMethod, withReadingSegmentAdaptation } from "./reading-segment-adaptation";
import { captureReadingSegmentMethod } from "./reading-segment-methods";
import { patchReadingSequenceSegments } from "./reading-sequence-segments";
import { transformReadingSegments } from "./reading-segment-batch";
import { planReadingSegmentTime } from "./reading-segment-planning";
const profile = [{ at: 0, weight: 80 }, { at: 500, weight: 160 }, { at: 1000, weight: 80 }], oldProfile = [{ at: 0, weight: 150 }, { at: 1000, weight: 50 }], base = { curve: "linear" as const, batchSize: 1, batchPause: 0 }, row = { from: 1, to: 5, speed: 100, profile };
it("preserves profiles in shape-only patches, range transformations and independent method snapshots", () => {
  const old = { ...row, profile: oldProfile }; expect(patchReadingSequenceSegments([old], { before: [old], after: [row] })).toEqual([row]); expect(transformReadingSegments([row], [1], { kind: "map", from: 3, to: 9, copy: false }).rows).toEqual([{ ...row, from: 3, to: 9 }]); expect(transformReadingSegments([row], [1], { kind: "speed", mode: "scale", value: 125 }).rows).toEqual([{ ...row, speed: 125 }]);
  const source = { sequence: { ...base, segments: [structuredClone(row)] } }, method = captureReadingSegmentMethod(source, ["sequenceSegments"], { entrance: [1], exit: [] }, "replace", "readingspeed_curve", "自由节奏"); source.sequence.segments[0]!.profile[0]!.weight = 120; expect(method.entrance![0]!.profile).toEqual(profile);
});
it("treats the profile as part of speed reuse while range-only reuse preserves the target profile", () => {
  const style = { color: "#abcdef", sequence: { ...base, segments: [{ from: 2, to: 6, speed: 75, profile: oldProfile }, { from: 8, to: 10, speed: 100 }] }, exit: DEFAULT_WEB_READING_PART_EXIT }, value: WebReadingReveal = { effect: "fade", duration: 500, interval: 50, phrases: [{ id: "revealphrase_test", enabled: true, match: "first", parts: [{ text: "甲乙丙丁戊己庚辛", value: style }] }] }, method = { id: "readingspeed_curve", name: "曲线", version: 1 as const, mode: "replace" as const, entrance: [row] }, glyphs = readingCompositionReference("甲乙丙丁戊己庚辛"), keys = ["revealphrase_test:0"];
  const speeds = applyReadingSegmentMethod(value, glyphs, keys, withReadingSegmentAdaptation(method, { entrance: { range: "original", content: "speeds" } }), ["entrance"]); expect(speeds.changed).toBe(true); expect(speeds.value.phrases![0]!.parts[0]!.value).toEqual({ ...style, sequence: { ...style.sequence, segments: [{ ...row, from: 2, to: 6 }, style.sequence.segments[1]] } });
  const ranges = applyReadingSegmentMethod(value, glyphs, keys, withReadingSegmentAdaptation(method, { entrance: { range: "original", content: "ranges" } }), ["entrance"]); expect(ranges.value.phrases![0]!.parts[0]!.value!.sequence!.segments).toEqual([{ from: 1, to: 5, speed: 75, profile: oldProfile }, style.sequence.segments[1]]);
});
it("fits weighted duration against the same runtime gap calculations without including waits", () => {
  const plan = planReadingSegmentTime({ ...base, pauses: [{ after: 1, duration: 600 }], batchPause: 300, batchSize: 2 }, 100, "forward", 5, row, { kind: "ratio", value: 150 }); expect(plan).toMatchObject({ before: 426, requested: 639, speed: 67, after: 636 }); expect(profile).toEqual(row.profile);
});
