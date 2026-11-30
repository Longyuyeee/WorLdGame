import { expect, it } from "vitest";
import { DEFAULT_WEB_READING_PART_EXIT, type WebReadingReveal, type WebReadingPartField } from "@world-studio/project-domain";
import { readingCompositionReference, editReadingCompositionStructure } from "./reading-composition-structure";
import { scaleReadingTiming } from "./reading-composition-edit";
import { adaptReadingCompositionStyle } from "./reading-composition-transfer-adaptation";
import { measureReadingCompositionGroup, fitReadingCompositionCompletion } from "./reading-composition-time-planning";
const sequence = { curve: "accelerate" as const, batchSize: 2, batchPause: 300 }, glyphs = readingCompositionReference("甲乙丙丁");
const style = { duration: 400, stagger: 40, glyphOrder: "reverse" as const, sequence, color: "#abcdef", exit: { ...DEFAULT_WEB_READING_PART_EXIT, hold: 1000, sequence } };
const value: WebReadingReveal = { effect: "fade", interval: 70, duration: 500, phrases: [{ id: "revealphrase_test", enabled: true, match: "first", parts: [{ text: "甲乙丙丁", value: { ...style, at: 500 } }] }] };
it("scales only selected batch waits and keeps curves, batch sizes, poses and other stages", () => {
  const scaled = scaleReadingTiming(value, glyphs, ["revealphrase_test:0"], 150, ["entrance"]).phrases![0]!.parts[0]!.value!;
  expect(scaled).toMatchObject({ duration: 600, stagger: 60, sequence: { ...sequence, batchPause: 450 }, exit: style.exit, glyphOrder: "reverse", color: "#abcdef" });
  const adapted = adaptReadingCompositionStyle(style, ["sequence", "exitSequence"], { offsets: 100, entrance: 75, hold: 150, exit: 200 }); expect(adapted).toEqual({ ...style, sequence: { ...sequence, batchPause: 225 }, exit: { ...style.exit, sequence: { ...sequence, batchPause: 600 } } }); expect(style.sequence.batchPause).toBe(300);
  expect(adaptReadingCompositionStyle(style, ["sequenceBatchPause", "exitSequenceBatchPause"], { offsets: 100, entrance: 75, hold: 150, exit: 200 })).toEqual(adapted); expect(adaptReadingCompositionStyle(style, ["sequenceCurve"], { offsets: 100, entrance: 200, hold: 100, exit: 100 })).toEqual(style);
});
it("fits a batch-only field through the real scheduler and refuses to promise preserved glyph timing after nonlinear splits", () => {
  const measure = (timing: { offsets: number; entrance: number; hold: number; exit: number }, fields: readonly WebReadingPartField[] = ["sequence"]) => measureReadingCompositionGroup({ reveal: value, base: { text: "甲乙丙丁", value: { duration: 400 } }, glyphs, source: style, fields, keepUnset: true, relative: false, at: 500, anchor: 0, offset: 0 }, timing);
  expect(fitReadingCompositionCompletion(measure, { offsets: 100, entrance: 100, hold: 100, exit: 100 }, "entrance", "entrance", 850)).toMatchObject({ percent: 150, value: 850, time: { at: 500, entrance: 850, hasExit: false } });
  expect(fitReadingCompositionCompletion(timing => measure(timing, ["sequenceBatchPause"]), { offsets: 100, entrance: 100, hold: 100, exit: 100 }, "entrance", "entrance", 1750)).toMatchObject({ percent: 150, value: 1750 });
  expect(() => editReadingCompositionStructure(value, "甲乙丙丁", { kind: "split", index: 0, after: 2, continueEntrance: true })).toThrow("取消"); const split = editReadingCompositionStructure(value, "甲乙丙丁", { kind: "split", index: 0, after: 2, continueEntrance: false }); expect(split.value.phrases![0]!.parts).toHaveLength(2); expect(split.value.phrases![0]!.parts.map(part => part.value!.at)).toEqual([500, 500]); expect(split.value.phrases![0]!.parts[1]!.value!.sequence).toEqual(sequence);
});
