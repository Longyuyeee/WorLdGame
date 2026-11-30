import { expect, it } from "vitest";
import { readingGlyphSegmentRange, planReadingSegmentTime } from "./reading-segment-planning";
const sequence = { curve: "linear" as const, batchSize: 2, batchPause: 500, pauses: [{ after: 1, duration: 700 }], segments: [{ from: 1, to: 3, speed: 200 }] };
it("converts visual endpoints into ordered steps and rejects identical symmetric steps", () => {
  expect(readingGlyphSegmentRange(4, "reverse", 0, 2)).toEqual({ from: 2, to: 4 }); expect(readingGlyphSegmentRange(5, "center", 0, 2)).toEqual({ from: 1, to: 3 }); expect(readingGlyphSegmentRange(6, "edges", 1, 2)).toEqual({ from: 2, to: 3 });
  expect(() => readingGlyphSegmentRange(5, "center", 0, 4)).toThrow(/同一步/u); expect(() => readingGlyphSegmentRange(3, "together", 0, 2)).toThrow(/同一步/u); expect(() => readingGlyphSegmentRange(4, "forward", -1, 2)).toThrow(/完整/u); expect(() => readingGlyphSegmentRange(242, "forward", 0, 241)).toThrow(/240/u);
});
it("fits base gap duration and ratios without including explicit waits, with integer rounding and symmetric ranks", () => {
  const range = { from: 1, to: 3, speed: 100 }, ratio = planReadingSegmentTime(sequence, 60, "reverse", 6, range, { kind: "ratio", value: 150 }); expect(ratio).toMatchObject({ before: 120, requested: 180, speed: 67, after: 180, minimum: 60, maximum: 240 });
  expect(planReadingSegmentTime({ ...sequence, batchPause: 0, pauses: [] }, 60, "reverse", 6, range, { kind: "ratio", value: 150 })).toEqual(ratio);
  expect(planReadingSegmentTime(sequence, 60, "center", 5, { from: 1, to: 5, speed: 100 }, { kind: "milliseconds", value: 180 })).toMatchObject({ speed: 67, after: 180, coveredTo: 3 });
  const quantized = planReadingSegmentTime({ ...sequence, curve: "accelerate" }, 60, "reverse", 4, { from: 2, to: 5, speed: 200 }, { kind: "ratio", value: 125 }); expect(quantized.before).toBe(40); expect(quantized.requested).toBe(50); expect(Math.abs(quantized.after - 50)).toBe(1);
});
it("refuses unreachable, inactive and zero-gap requests while preserving the sequence", () => {
  const before = structuredClone(sequence), range = { from: 1, to: 3, speed: 100 };
  expect(() => planReadingSegmentTime(sequence, 60, "forward", 4, range, { kind: "milliseconds", value: 1000 })).toThrow(/可达到60～240/u); expect(() => planReadingSegmentTime(sequence, 0, "forward", 4, range, { kind: "ratio", value: 125 })).toThrow(/错开为0/u); expect(() => planReadingSegmentTime(sequence, 60, "forward", 4, { ...range, from: 8, to: 10 }, { kind: "ratio", value: 125 })).toThrow(/尚未作用/u);
  for (const n of [NaN, 49, 201, 100.5]) expect(() => planReadingSegmentTime(sequence, 60, "forward", 4, range, { kind: "ratio", value: n })).toThrow(/有效整数/u); expect(sequence).toEqual(before);
});
