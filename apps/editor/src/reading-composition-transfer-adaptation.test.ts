import { expect, it } from "vitest";
import { fillReadingCompositionMapping as fill, readingCompositionEffectiveTime as effective, fitReadingCompositionTime as fit } from "./reading-composition-transfer-adaptation";

it("merges per-stage overrides without mutating common settings and reports exact, rounded, zero and out-of-range millisecond fits", () => {
  const common = { offsets: 50, entrance: 75, hold: 125, exit: 100 }, override = { entrance: 100, exit: 50 }; expect(effective(common, override)).toEqual({ offsets: 50, entrance: 100, hold: 125, exit: 50 }); expect(effective(common, null)).toEqual(common); expect(common.entrance).toBe(75); expect(override.exit).toBe(50);
  expect(fit(700, 630)).toEqual({ percent: 90, value: 630, difference: 0 }); expect(fit(850, 640)).toEqual({ percent: 75, value: 638, difference: -2 }); expect(fit(0, 0)).toEqual({ percent: 100, value: 0, difference: 0 }); expect(() => fit(0, 10)).toThrow("无法通过比例"); expect(() => fit(700, 100)).toThrow("50～200"); expect(() => fit(700, 2000)).toThrow("50～200"); for (const value of [-1, .5, NaN, Infinity, 24001]) expect(() => fit(700, value)).toThrow("整数"); expect(() => effective(common, { hold: 201 })).toThrow("50～200");
});

it("fills sparse source subsets in order, reversed or cycling while kept targets do not consume sequence positions", () => {
  const source = [4, 0, 2]; expect(fill(source, 5, "ordered")).toEqual([0, 2, 4, null, null]); expect(fill(source, 5, "reverse")).toEqual([4, 2, 0, null, null]); expect(fill(source, 5, "cycle")).toEqual([0, 2, 4, 0, 2]); expect(fill(source, 5, "reverse-cycle")).toEqual([4, 2, 0, 4, 2]); expect(fill([2], 3, "ordered")).toEqual([2, 2, 2]);
  expect(fill(source, 6, "reverse-cycle", [0, null, 0, null, 0, 0], true)).toEqual([4, null, 2, null, 0, 4]); expect(fill(source, 3, "cycle", [null, null, null], true)).toEqual([null, null, null]); expect(source).toEqual([4, 0, 2]);
  for (const indices of [[], [0, 0], [24], [-1], [.5], new Array(1)]) expect(() => fill(indices, 2, "cycle")).toThrow("有效来源"); expect(() => fill([0], 25, "cycle")).toThrow(); expect(() => fill([0], 0, "cycle")).toThrow();
});
