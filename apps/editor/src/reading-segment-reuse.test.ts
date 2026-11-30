import { expect, it } from "vitest";
import { DEFAULT_WEB_READING_PART_EXIT, type WebReadingReveal } from "@world-studio/project-domain";
import { relocateReadingSequenceSegment, prepareReadingSegmentReuse } from "./reading-sequence-segments";
import { captureReadingSegmentMethod, prepareReadingSegmentMethod } from "./reading-segment-methods";
import { prepareReadingPauseReuse } from "./reading-sequence-pauses";
import { editReadingTiming } from "./reading-timing-edit";
import { readingCompositionReference } from "./reading-composition-structure";
const sequence = { curve: "linear" as const, batchSize: 1, batchPause: 0 };
const source = { sequence: { ...sequence, pauses: [{ after: 1, duration: 500 }], segments: [{ from: 1, to: 2, speed: 200 }, { from: 5, to: 7, speed: 75 }] }, exit: { ...DEFAULT_WEB_READING_PART_EXIT, sequence: { ...sequence, segments: [{ from: 1, to: 3, speed: 50 }] } } };
const style = { color: "#abcdef", stagger: 100, sequence: { ...sequence, curve: "decelerate" as const, pauses: [{ after: 3, duration: 200 }], segments: [{ from: 3, to: 4, speed: 125 }] }, exit: { ...DEFAULT_WEB_READING_PART_EXIT, y: -40 } }, value: WebReadingReveal = { effect: "fade", interval: 50, duration: 500, phrases: [{ id: "revealphrase_test", enabled: true, match: "first", parts: [{ text: "甲乙丙丁戊己庚辛", value: style }] }] }, glyphs = readingCompositionReference("甲乙丙丁戊己庚辛"), keys = ["revealphrase_test:0"];
it("copies or moves a fixed-length range and rejects overlap, capacity and boundary failures without modifying its source", () => {
  const ranges = [{ from: 1, to: 3, speed: 200 }, { from: 8, to: 10, speed: 75 }], baseline = structuredClone(ranges);
  expect(relocateReadingSequenceSegment(ranges, 1, 3, true)).toEqual([ranges[0], { from: 3, to: 5, speed: 200 }, ranges[1]]); expect(relocateReadingSequenceSegment(ranges, 1, 5, false)).toEqual([{ from: 5, to: 7, speed: 200 }, ranges[1]]);
  for (const destination of [2, 7, 9, 239, 0, 2.5]) expect(() => relocateReadingSequenceSegment(ranges, 1, destination, true)).toThrow();
  expect(() => relocateReadingSequenceSegment(Array.from({ length: 8 }, (_, i) => ({ from: i * 2 + 1, to: i * 2 + 2, speed: 100 })), 1, 20, true)).toThrow(/8段/u); expect(ranges).toEqual(baseline);
});
it("combines selected pauses and speed ranges while preserving target curve, unselected ranges and typography", () => {
  const pause = prepareReadingPauseReuse(source, ["sequencePauses", "sequenceSegments"], { entrance: [1], exit: [] }, "merge"), speed = prepareReadingSegmentReuse(pause.value, pause.fields, { entrance: [1], exit: [] }, "merge");
  const next = editReadingTiming(value, glyphs, keys, { kind: "reuse", value: speed.value, fields: speed.fields, keep: false, pauses: pause.patches, segments: speed.patches }).phrases![0]!.parts[0]!.value!;
  expect(next).toEqual({ ...style, sequence: { ...style.sequence, pauses: [{ after: 1, duration: 500 }, { after: 3, duration: 200 }], segments: [source.sequence.segments[0], ...style.sequence.segments] } }); expect(source.sequence.segments).toHaveLength(2);
  expect(prepareReadingSegmentReuse(source, ["sequenceSegments"], { entrance: [], exit: [] }, "replace").active).toBe(false);
  const full = prepareReadingSegmentReuse(source, ["sequence"], { entrance: [], exit: [] }, "merge"); expect(full.fields).toEqual(["sequence"]); expect(full.value.sequence).toEqual(source.sequence);
});
it("saves independent segment methods and applies their saved strategy to only chosen stages", () => {
  const mutable = structuredClone(source), method = captureReadingSegmentMethod(mutable, ["sequenceSegments", "exitSequenceSegments"], { entrance: [1], exit: [1] }, "replace", "readingspeed_test", "开头加速"); mutable.sequence.segments[0]!.speed = 50;
  expect(method.entrance).toEqual([{ from: 1, to: 2, speed: 200 }]); const prepared = prepareReadingSegmentMethod(method, ["entrance"]), next = editReadingTiming(value, glyphs, keys, { kind: "reuse", value: prepared.value, fields: prepared.fields, segments: prepared.patches, keep: false });
  expect(next.phrases![0]!.parts[0]!.value).toEqual({ ...style, sequence: { ...style.sequence, segments: method.entrance } }); expect(() => prepareReadingSegmentMethod(method, [])).toThrow(/阶段/u);
  const conflict = { ...method, mode: "merge" as const, entrance: [{ from: 2, to: 5, speed: 150 }] }, reuse = prepareReadingSegmentMethod(conflict, ["entrance"]), baseline = structuredClone(value); expect(() => editReadingTiming(value, glyphs, keys, { kind: "reuse", value: reuse.value, fields: reuse.fields, segments: reuse.patches, keep: false })).toThrow(/重叠/u); expect(value).toEqual(baseline);
});
