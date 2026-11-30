import { expect, it } from "vitest";
import { DEFAULT_WEB_READING_PART_EXIT, type WebReadingReveal, type WebReadingSegmentMethod } from "@world-studio/project-domain";
import { readingCompositionReference } from "./reading-composition-structure";
import { applyReadingSegmentMethod as apply, withReadingSegmentAdaptation as adapt } from "./reading-segment-adaptation";
const sequence = { curve: "accelerate" as const, batchSize: 2, batchPause: 300, pauses: [{ after: 1, duration: 600 }], segments: [{ from: 2, to: 4, speed: 100 }, { from: 8, to: 10, speed: 75 }, { from: 12, to: 14, speed: 200 }] };
const method: WebReadingSegmentMethod = { id: "readingspeed_fit", name: "句首句尾", version: 1, mode: "replace", entrance: [{ from: 1, to: 2, speed: 180 }, { from: 5, to: 7, speed: 60 }], exit: [{ from: 1, to: 3, speed: 75 }] };
const style = { color: "#abcdef", stagger: 60, sequence, exit: { ...DEFAULT_WEB_READING_PART_EXIT, stagger: 60, sequence: { ...sequence, curve: "decelerate" as const } } };
const value: WebReadingReveal = { effect: "fade", interval: 50, duration: 500, phrases: [{ id: "revealphrase_fit", enabled: true, match: "first", parts: [{ text: "甲乙丙丁戊己庚辛", value: style }, { text: "壬癸子丑寅卯辰巳", value: { ...style, glyphOrder: "center" } }] }] }, glyphs = readingCompositionReference("甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳"), keys = ["revealphrase_fit:0", "revealphrase_fit:1"];
it("adapts each phase to actual ordered steps per target and retains all unrelated parameters", () => {
  const configured = adapt(method, { entrance: { range: "whole", content: "both", sourceFrom: 1, sourceTo: 7 }, exit: { range: "custom", content: "both", sourceFrom: 1, sourceTo: 3, targetFrom: 4, targetTo: 8 } }), result = apply(value, glyphs, keys, configured, ["entrance", "exit"]);
  expect(result.differences.map(row => row.steps)).toEqual([8, 8, 4, 8]); expect(result.value.phrases![0]!.parts[0]!.value).toEqual({ ...style, sequence: { ...sequence, segments: [{ from: 1, to: 2, speed: 180 }, { from: 6, to: 8, speed: 60 }] }, exit: { ...style.exit, sequence: { ...style.exit.sequence, segments: [{ from: 4, to: 8, speed: 75 }] } } }); expect(result.value.phrases![0]!.parts[1]!.value!.sequence!.segments).toEqual([{ from: 1, to: 2, speed: 180 }, { from: 3, to: 4, speed: 60 }]); expect(method).not.toHaveProperty("adaptation");
});
it("borrows only speeds or only mapped ranges with explicit target pairing and preserves unselected ranges", () => {
  const speeds = adapt(method, { entrance: { range: "original", content: "speeds" } }), selected = { "revealphrase_fit:0/entrance": [8, 12] }, speedResult = apply(value, glyphs, [keys[0]!], speeds, ["entrance"], selected).value.phrases![0]!.parts[0]!.value!;
  expect(speedResult.sequence!.segments).toEqual([sequence.segments[0], { from: 8, to: 10, speed: 180 }, { from: 12, to: 14, speed: 60 }]); expect(speedResult.exit).toEqual(style.exit);
  const ranges = adapt(method, { entrance: { range: "custom", content: "ranges", sourceFrom: 1, sourceTo: 7, targetFrom: 16, targetTo: 22 } }), mapped = apply(value, glyphs, [keys[0]!], ranges, ["entrance"], selected).value.phrases![0]!.parts[0]!.value!;
  expect(mapped.sequence!.segments).toEqual([sequence.segments[0], { from: 16, to: 17, speed: 75 }, { from: 20, to: 22, speed: 200 }]); expect(mapped.sequence!.pauses).toEqual(sequence.pauses);
});
it("rejects collapsed ranges, wrong pair counts and conflicts in any target without changing the original", () => {
  const before = structuredClone(value), tiny = adapt(method, { entrance: { range: "custom", content: "both", sourceFrom: 1, sourceTo: 7, targetFrom: 1, targetTo: 2 } }); expect(() => apply(value, glyphs, keys, tiny, ["entrance"])).toThrow(/零步/u);
  const speeds = adapt(method, { entrance: { range: "original", content: "speeds" } }); expect(() => apply(value, glyphs, keys, speeds, ["entrance"], { "revealphrase_fit:1/entrance": [2] })).toThrow(/一一对应/u);
  const ranges = adapt(method, { entrance: { range: "custom", content: "ranges", sourceFrom: 1, sourceTo: 7, targetFrom: 3, targetTo: 9 } }); expect(() => apply(value, glyphs, keys, ranges, ["entrance"], { "revealphrase_fit:1/entrance": [8, 12] })).toThrow(/未选目标段重叠/u);
  expect(() => adapt(method, { entrance: { range: "whole", content: "both", sourceFrom: 2, sourceTo: 7 } })).toThrow(/包含/u); expect(value).toEqual(before);
});
