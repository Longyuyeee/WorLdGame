import { expect, it } from "vitest";
import { transformReadingSegments as transform } from "./reading-segment-batch";
const rows = [{ from: 2, to: 4, speed: 100 }, { from: 8, to: 10, speed: 75 }, { from: 11, to: 14, speed: 200 }];
it("scales independent speeds once, keeps unselected ranges and rejects overflow without mutation", () => {
  const before = structuredClone(rows), result = transform(rows, [2, 8], { kind: "speed", mode: "scale", value: 125 });
  expect(result.rows).toEqual([{ ...rows[0], speed: 125 }, { ...rows[1], speed: 94 }, rows[2]]); expect(result.selection).toEqual([2, 8]);
  expect(transform(rows, [2, 8], { kind: "speed", mode: "set", value: 100 }).rows.map(row => row.speed)).toEqual([100, 100, 200]);
  expect(() => transform(rows, [2, 11], { kind: "speed", mode: "scale", value: 125 })).toThrow(/超出50～200/u); expect(rows).toEqual(before);
  expect(transform(rows, [2], { kind: "speed", mode: "set", value: 100 }).changed).toBe(false);
});
it("maps range endpoints and gaps proportionally, moves together, copies and packs with equal gaps", () => {
  const mapped = transform(rows, [2, 8], { kind: "map", from: 3, to: 9, copy: false }); expect(mapped.rows).toEqual([{ from: 3, to: 5, speed: 100 }, { from: 8, to: 9, speed: 75 }, rows[2]]);
  const copied = transform(mapped.rows, [3, 8], { kind: "map", from: 20, to: 28, copy: true }); expect(copied.rows.slice(-2)).toEqual([{ from: 20, to: 23, speed: 100 }, { from: 27, to: 28, speed: 75 }]);
  const packed = transform(copied.rows, [20, 27], { kind: "space", from: 16, gap: 0, copy: false }); expect(packed.rows.slice(-2)).toEqual([{ from: 16, to: 19, speed: 100 }, { from: 19, to: 20, speed: 75 }]);
  expect(transform(rows, [2, 8], { kind: "shift", offset: 20, copy: true }).rows.slice(-2)).toEqual([{ from: 22, to: 24, speed: 100 }, { from: 28, to: 30, speed: 75 }]);
});
it("refuses overlapping, collapsed, stale, out-of-range and over-capacity transformations atomically", () => {
  const before = structuredClone(rows);
  expect(() => transform(rows, [2, 8], { kind: "shift", offset: 2, copy: false })).toThrow(/重叠/u);
  expect(() => transform(rows, [2, 8], { kind: "map", from: 20, to: 21, copy: false })).toThrow(/零步/u);
  expect(() => transform(rows, [2], { kind: "shift", offset: -2, copy: false })).toThrow(/超出/u);
  expect(() => transform(rows, [2], { kind: "space", from: 239, gap: 0, copy: false })).toThrow(/超出/u);
  for (const keys of [[], [99], [2, 2]]) expect(() => transform(rows, keys, { kind: "speed", mode: "set", value: 100 })).toThrow(/重新选择/u);
  for (const value of [NaN, 49, 201, 50.5]) expect(() => transform(rows, [2], { kind: "speed", mode: "scale", value })).toThrow(/整数/u);
  const many = Array.from({ length: 7 }, (_, i) => ({ from: i * 3 + 1, to: i * 3 + 2, speed: 100 })); expect(() => transform(many, [1, 4], { kind: "shift", offset: 30, copy: true })).toThrow(/超过8段/u); expect(rows).toEqual(before);
});
