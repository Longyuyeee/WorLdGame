import { expect, it } from "vitest";
import { DEFAULT_WEB_READING_PART_EXIT, type WebReadingReveal } from "@world-studio/project-domain";
import { readingCompositionReference } from "./reading-composition-structure";
import { patchReadingSequenceSegments } from "./reading-sequence-segments";
import { captureReadingPauseMethod, prepareReadingPauseMethod } from "./reading-pause-methods";
import { editReadingTiming } from "./reading-timing-edit";
import { scaleReadingTiming } from "./reading-composition-edit";
const sequence = { curve: "linear" as const, batchSize: 1, batchPause: 0 };
it("patches only changed speed ranges, preserves independent targets and rejects conflicts atomically", () => {
  const before = [{ from: 1, to: 2, speed: 100 }, { from: 4, to: 5, speed: 150 }], after = [{ from: 1, to: 3, speed: 200 }, before[1]!], target = [{ from: 1, to: 2, speed: 75 }, { from: 3, to: 4, speed: 50 }, { from: 4, to: 5, speed: 180 }];
  expect(patchReadingSequenceSegments(target, { before, after })).toEqual([{ from: 1, to: 3, speed: 200 }, ...target.slice(1)]); expect(target[0]!.speed).toBe(75);
  const value: WebReadingReveal = { effect: "fade", interval: 50, duration: 500, phrases: [{ id: "revealphrase_test", enabled: true, match: "first", parts: [{ text: "甲乙丙丁", value: { sequence: { ...sequence, segments: before } } }, { text: "戊己庚辛", value: { sequence: { ...sequence, segments: [{ from: 2, to: 4, speed: 150 }] } } }] }] };
  const baseline = structuredClone(value); expect(() => editReadingTiming(value, readingCompositionReference("甲乙丙丁戊己庚辛"), ["revealphrase_test:0", "revealphrase_test:1"], { kind: "reuse", value: {}, fields: [], keep: false, segments: { entrance: { before, after } } })).toThrow(/重叠/u); expect(value).toEqual(baseline);
});
it("captures an independent subset and applies only selected saved stages with their saved strategy", () => {
  const source = { sequence: { ...sequence, pauses: [{ after: 1, duration: 500 }, { after: 3, duration: 300 }] }, exit: { ...DEFAULT_WEB_READING_PART_EXIT, sequence: { ...sequence, pauses: [{ after: 2, duration: 700 }] } } };
  const method = captureReadingPauseMethod(source, ["sequencePauses", "exitSequencePauses"], { entrance: [1], exit: [2] }, "merge", "readingpause_test", "开头与退出"); source.sequence.pauses[0]!.duration = 99; expect(method.entrance).toEqual([{ after: 1, duration: 500 }]);
  const style = { color: "#abcdef", sequence: { ...sequence, segments: [{ from: 1, to: 3, speed: 150 }], pauses: [{ after: 3, duration: 200 }] }, exit: { ...DEFAULT_WEB_READING_PART_EXIT, y: -40, sequence: { ...sequence, pauses: [{ after: 1, duration: 400 }] } } }, value: WebReadingReveal = { effect: "fade", interval: 50, duration: 500, phrases: [{ id: "revealphrase_test", enabled: true, match: "first", parts: [{ text: "甲乙丙丁", value: style }] }] };
  const run = (mode: "merge" | "replace", stages: readonly ("entrance" | "exit")[]) => { const prepared = prepareReadingPauseMethod({ ...method, mode }, stages); return editReadingTiming(value, readingCompositionReference("甲乙丙丁"), ["revealphrase_test:0"], { kind: "reuse", value: prepared.value, fields: prepared.fields, keep: false, pauses: prepared.patches }).phrases![0]!.parts[0]!.value!; };
  expect(run("merge", ["entrance"])).toEqual({ ...style, sequence: { ...style.sequence, pauses: [{ after: 1, duration: 500 }, { after: 3, duration: 200 }] } }); expect(run("replace", ["exit"])).toEqual({ ...style, exit: { ...style.exit, sequence: { ...style.exit.sequence, pauses: [{ after: 2, duration: 700 }] } } }); expect(() => captureReadingPauseMethod(source, ["sequence"], { entrance: [1], exit: [] }, "merge", "readingpause_test", "错误范围")).toThrow(/细选/u);
  const scaled = scaleReadingTiming(value, readingCompositionReference("甲乙丙丁"), ["revealphrase_test:0"], 150, ["entrance"]).phrases![0]!.parts[0]!.value!; expect(scaled.sequence!.segments).toEqual(style.sequence.segments); expect(scaled.sequence!.pauses).toEqual([{ after: 3, duration: 300 }]);
});
