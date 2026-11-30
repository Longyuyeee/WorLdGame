import { expect, it } from "vitest";
import { DEFAULT_WEB_READING_PART_EXIT, type WebReadingReveal } from "@world-studio/project-domain";
import { patchReadingSequencePauses as patch, prepareReadingPauseReuse as prepare } from "./reading-sequence-pauses";
import { editReadingTiming } from "./reading-timing-edit";
import { readingCompositionReference } from "./reading-composition-structure";
import { scaleReadingTiming } from "./reading-composition-edit";
import { adaptReadingCompositionStyle } from "./reading-composition-transfer-adaptation";
import { fitReadingCompositionCompletion, measureReadingCompositionGroup } from "./reading-composition-time-planning";
const sequence = { curve: "decelerate" as const, batchSize: 2, batchPause: 300, pauses: [{ after: 1, duration: 400 }, { after: 3, duration: 200 }] }, source = { duration: 600, sequence, exit: { ...DEFAULT_WEB_READING_PART_EXIT, sequence } };
const glyphs = readingCompositionReference("甲乙丙丁戊己庚辛"), keys = ["revealphrase_test:0", "revealphrase_test:1"];
const value: WebReadingReveal = { effect: "fade", interval: 70, duration: 500, phrases: [{ id: "revealphrase_test", enabled: true, match: "first", parts: [{ text: "甲乙丙丁", value: { duration: 600, stagger: 40, sequence, exit: { ...DEFAULT_WEB_READING_PART_EXIT, sequence } } }, { text: "戊己庚辛", value: { at: 500, fontScale: 125, sequence: { ...sequence, curve: "accelerate", pauses: [{ after: 1, duration: 700 }, { after: 2, duration: 350 }] }, exit: { ...DEFAULT_WEB_READING_PART_EXIT, y: -25, sequence: { ...sequence, pauses: [{ after: 2, duration: 600 }] } } } }] }] };
it("patches only changed positions, clones values and refuses capacity overflow", () => {
  const current = [{ after: 1, duration: 700 }, { after: 2, duration: 350 }], changed = patch(current, { before: sequence.pauses, after: [{ after: 1, duration: 500 }, { after: 3, duration: 200 }] }); expect(changed).toEqual([{ after: 1, duration: 500 }, { after: 2, duration: 350 }]); expect(current[0]!.duration).toBe(700); expect(changed[1]).not.toBe(current[1]);
  expect(patch(current, { before: [{ after: 1, duration: 400 }], after: [] })).toEqual([{ after: 2, duration: 350 }]); expect(() => patch(Array.from({ length: 12 }, (_, i) => ({ after: i + 1, duration: 100 })), { before: [], after: [{ after: 20, duration: 200 }] })).toThrow("12");
});
it("filters merge and replace methods without editing source snapshots or clearing an empty selection", () => {
  const selection = { entrance: [3], exit: [1] }, merged = prepare(source, ["sequencePauses", "exitSequencePauses", "fontScale"], selection, "merge"); expect(merged.fields).toEqual(["fontScale"]); expect(merged.patches).toEqual({ entrance: { before: [], after: [{ after: 3, duration: 200 }] }, exit: { before: [], after: [{ after: 1, duration: 400 }] } });
  const replaced = prepare(source, ["sequencePauses"], selection, "replace"); expect(replaced.value.sequence!.pauses).toEqual([{ after: 3, duration: 200 }]); expect(source.sequence.pauses).toHaveLength(2); expect(prepare(source, ["sequencePauses"], { entrance: [], exit: [] }, "merge").active).toBe(false); expect(prepare(source, ["sequence", "sequencePauses"], { entrance: [], exit: [] }, "merge").value).toEqual(source);
});
it("merges both phases atomically into multiple groups, preserves other positions and rejects overflow before mutation", () => {
  const before = structuredClone(value), plan = prepare(source, ["sequencePauses", "exitSequencePauses"], { entrance: [3], exit: [1] }, "merge"), changed = editReadingTiming(value, glyphs, keys, { kind: "reuse", value: plan.value, fields: plan.fields, keep: false, pauses: plan.patches });
  expect(changed.phrases![0]!.parts[1]!.value).toMatchObject({ at: 500, fontScale: 125, sequence: { curve: "accelerate", pauses: [{ after: 1, duration: 700 }, { after: 2, duration: 350 }, { after: 3, duration: 200 }] }, exit: { y: -25, sequence: { pauses: [{ after: 1, duration: 400 }, { after: 2, duration: 600 }] } } }); expect(value).toEqual(before);
  const late = editReadingTiming(value, glyphs, [keys[1]!], { kind: "fields", at: 24000 }); expect(() => editReadingTiming(late, glyphs, [keys[1]!], { kind: "pauses", patches: { entrance: { before: [], after: [{ after: 1, duration: 8000 }] } } })).toThrow("30秒");
});
it("scales only selected pause durations and includes pause-only fields in whole-group fitting", () => {
  const adapted = adaptReadingCompositionStyle(source, ["sequencePauses"], { offsets: 100, entrance: 150, hold: 100, exit: 50 }); expect(adapted.sequence).toEqual({ ...sequence, pauses: [{ after: 1, duration: 600 }, { after: 3, duration: 300 }] }); expect(adapted.exit).toEqual(source.exit);
  const scaled = scaleReadingTiming(value, glyphs, [keys[0]!], 150, ["entrance"]); expect(scaled.phrases![0]!.parts[0]!.value!.sequence!.pauses![0]!.duration).toBe(600);
  const measure = (timing: { offsets: number; entrance: number; hold: number; exit: number }) => measureReadingCompositionGroup({ reveal: value, base: { text: "甲乙丙丁", value: { duration: 600 } }, glyphs: glyphs.slice(0, 4), source, fields: ["sequencePauses"], keepUnset: true, relative: false, at: 0, anchor: 0, offset: 0 }, timing); expect(fitReadingCompositionCompletion(measure, { offsets: 100, entrance: 100, hold: 100, exit: 100 }, "entrance", "entrance", 1500)).toMatchObject({ percent: 150, value: 1500 });
});
