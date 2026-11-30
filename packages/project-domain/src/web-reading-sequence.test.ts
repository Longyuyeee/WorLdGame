import { expect, it } from "vitest";
import { DEFAULT_WEB_READING_PART_EXIT, isWebReadingSequence, isWebReadingSequencePauses, isWebReadingRevealPartStyle, isWebReadingPartExit } from "./web-player-reading-objects";
import { applyWebReadingPartFields, webReadingPartChangedFields } from "./web-reading-part-reuse";
const sequence = { curve: "accelerate" as const, batchSize: 2, batchPause: 350 };
it("validates sorted optional pauses, keeps old sequences and copies only the selected pause list", () => {
  const pauses = [{ after: 1, duration: 0 }, { after: 239, duration: 8000 }]; expect(isWebReadingSequence({ ...sequence, pauses })).toBe(true); expect(isWebReadingSequence({ ...sequence, pauses: [] })).toBe(true);
  for (const rows of [[{ after: 0, duration: 1 }], [{ after: 240, duration: 1 }], [{ after: 1, duration: NaN }], [{ after: 1, duration: .5 }], [{ after: 1, duration: 8001 }], [{ after: 1, duration: 1, extra: true }], [{ after: 2, duration: 1 }, { after: 1, duration: 1 }], [{ after: 1, duration: 1 }, { after: 1, duration: 2 }], new Array(1), Array.from({ length: 13 }, (_, i) => ({ after: i + 1, duration: 1 }))]) expect(isWebReadingSequencePauses(rows)).toBe(false);
  expect(isWebReadingSequence({ ...sequence, pauses: undefined })).toBe(false);
  const target = { text: "目标", value: { sequence, exit: { ...DEFAULT_WEB_READING_PART_EXIT, sequence: { ...sequence, curve: "decelerate" as const } } } }, source = { sequence: { ...sequence, pauses }, exit: { ...DEFAULT_WEB_READING_PART_EXIT, sequence: { ...sequence, pauses } } };
  const changed = applyWebReadingPartFields(target, source, ["sequencePauses", "exitSequencePauses"]); expect(changed.value!.exit!.sequence).toEqual({ ...target.value.exit.sequence, pauses }); expect(changed.value!.sequence!.pauses).not.toBe(pauses); expect(webReadingPartChangedFields(target.value, changed.value)).toEqual(["sequencePauses", "exitSequencePauses"]);
  expect(applyWebReadingPartFields(changed, { sequence, exit: { ...DEFAULT_WEB_READING_PART_EXIT, sequence } }, ["sequencePauses", "exitSequencePauses"], true)).toEqual(changed);
  const cleared = applyWebReadingPartFields(changed, { sequence, exit: { ...DEFAULT_WEB_READING_PART_EXIT, sequence } }, ["sequencePauses", "exitSequencePauses"], false); expect(cleared.value!.sequence).not.toHaveProperty("pauses"); expect(cleared.value!.exit!.sequence).not.toHaveProperty("pauses"); expect(cleared.value!.exit!.sequence!.curve).toBe("decelerate");
});
it("strictly validates optional entrance and exit sequences and preserves old files", () => {
  expect(isWebReadingRevealPartStyle({ stagger: 55 })).toBe(true); expect(isWebReadingPartExit(DEFAULT_WEB_READING_PART_EXIT)).toBe(true);
  expect(isWebReadingRevealPartStyle({ glyphOrder: "center", sequence, exit: { ...DEFAULT_WEB_READING_PART_EXIT, sequence } })).toBe(true);
  for (const value of [{}, { ...sequence, extra: true }, { ...sequence, curve: "unknown" }, { ...sequence, batchSize: 0 }, { ...sequence, batchSize: 25 }, { ...sequence, batchPause: NaN }, { ...sequence, batchPause: 4001 }, { ...sequence, batchPause: .5 }]) expect(isWebReadingSequence(value)).toBe(false);
  expect(isWebReadingPartExit({ ...DEFAULT_WEB_READING_PART_EXIT, sequence: undefined })).toBe(false); expect(isWebReadingRevealPartStyle({ glyphOrder: "random" })).toBe(false);
});
it("copies or clears only selected sequence methods and clones nested values without touching poses", () => {
  const target = { text: "目标", value: { duration: 700, glyphOrder: "reverse" as const, sequence, exit: { ...DEFAULT_WEB_READING_PART_EXIT, y: -25, order: "center" as const, sequence } } }, source = { sequence: { ...sequence, curve: "decelerate" as const }, exit: { ...DEFAULT_WEB_READING_PART_EXIT, sequence: { ...sequence, batchPause: 700 } } };
  const changed = applyWebReadingPartFields(target, source, ["sequence", "exitSequence"]);
  expect(changed.value).toEqual({ ...target.value, sequence: source.sequence, exit: { ...target.value.exit, sequence: source.exit.sequence } }); expect(changed.value!.sequence).not.toBe(source.sequence); expect(changed.value!.exit!.sequence).not.toBe(source.exit.sequence); expect(webReadingPartChangedFields(target.value, changed.value)).toEqual(["sequenceCurve", "exitSequenceBatchPause"]);
  expect(applyWebReadingPartFields(target, { exit: DEFAULT_WEB_READING_PART_EXIT }, ["sequence", "exitSequence"], true)).toEqual(target);
  const cleared = applyWebReadingPartFields(target, { exit: DEFAULT_WEB_READING_PART_EXIT }, ["sequence", "exitSequence"], false); expect(cleared.value).not.toHaveProperty("sequence"); expect(cleared.value!.exit).not.toHaveProperty("sequence"); expect(cleared.value!.exit!.y).toBe(-25); expect(cleared.value!.glyphOrder).toBe("reverse");
  const partial = applyWebReadingPartFields(target, source, ["sequenceCurve", "exitSequenceBatchPause"]); expect(partial).toEqual(changed);
  const defaults = applyWebReadingPartFields(target, { exit: DEFAULT_WEB_READING_PART_EXIT }, ["sequenceBatchPause", "exitSequenceCurve"]); expect(defaults.value!.sequence).toEqual({ ...sequence, batchPause: 0 }); expect(defaults.value!.exit!.sequence).toEqual({ ...sequence, curve: "linear" });
  const enabled = applyWebReadingPartFields({ text: "新组", value: { exit: DEFAULT_WEB_READING_PART_EXIT } }, source, ["sequenceCurve", "exitSequenceBatchPause"]); expect(enabled.value!.sequence).toEqual({ curve: "decelerate", batchSize: 1, batchPause: 0 }); expect(enabled.value!.exit!.sequence).toEqual({ curve: "linear", batchSize: 1, batchPause: 700 });
});
