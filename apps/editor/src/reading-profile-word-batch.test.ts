import { expect, it } from "vitest";
import { webReadingSegmentWeight } from "@world-studio/project-domain";
import { planReadingProfileWordBatch as plan, readingProfileWordSelection as select } from "./reading-profile-word-batch";
const flat = [{ at: 0, weight: 100 }, { at: 1000, weight: 100 }], segment = { from: 1, to: 6, speed: 125, profile: flat };
it("sets continuous words with adjacent protection and reports interpolation outside the selection honestly", () => {
  const original = structuredClone(segment), protectedPlan = plan(segment, 6, "forward", 2, 3, { mode: "set", value: 180, protect: true });
  expect(protectedPlan.profile).toEqual([{ at: 0, weight: 100 }, { at: 250, weight: 180 }, { at: 500, weight: 180 }, { at: 750, weight: 100 }, { at: 1000, weight: 100 }]); expect(protectedPlan.selection.indices).toEqual([2, 3]); expect(protectedPlan.affectedOutside).toBe(0); expect(protectedPlan.rows.map(row => row.after)).toEqual([100, 180, 180, 100, 100]); expect(segment).toEqual(original);
  const linked = plan(segment, 6, "forward", 2, 3, { mode: "set", value: 180, protect: false }); expect(linked.affectedOutside).toBe(1); expect(linked.rows.find(row => row.index === 4)).toMatchObject({ selected: false, before: 100, after: 140 });
  expect(plan({ ...segment, profile: flat.map(point => ({ weight: point.weight, at: point.at })) }, 6, "forward", 1, 5, { mode: "set", value: 100, protect: false }).changed).toBe(false);
});
it("scales the selected shape while retaining outside nodes, reverse order and paired steps", () => {
  const shaped = { ...segment, profile: [{ at: 0, weight: 80 }, { at: 250, weight: 100 }, { at: 375, weight: 120 }, { at: 500, weight: 140 }, { at: 1000, weight: 90 }] }, result = plan(shaped, 6, "reverse", 2, 3, { mode: "scale", value: 125, protect: true });
  expect(result.selection.indices).toEqual([2, 3]); expect(result.profile).toEqual([{ at: 0, weight: 80 }, { at: 250, weight: 125 }, { at: 375, weight: 150 }, { at: 500, weight: 175 }, { at: 750, weight: 115 }, { at: 1000, weight: 90 }]);
  const paired = select({ from: 1, to: 3, speed: 100 }, 5, "center", 0, 1); expect(paired.chosen).toEqual([1, 2]); expect(paired.indices).toEqual([0, 1, 3, 4]); expect(select({ from: 1, to: 3, speed: 100 }, 5, "edges", 1, 3).indices).toEqual([1, 2, 3]);
});
it("refuses overflow and invalid selections without clipping or dropping existing points", () => {
  const full = { ...segment, profile: [{ at: 0, weight: 80 }, { at: 100, weight: 90 }, { at: 200, weight: 100 }, { at: 350, weight: 110 }, { at: 450, weight: 120 }, { at: 550, weight: 130 }, { at: 900, weight: 140 }, { at: 1000, weight: 100 }] }, original = structuredClone(full);
  expect(() => plan(full, 6, "forward", 2, 3, { mode: "set", value: 150, protect: true })).toThrow(/需要11个/u); expect(full).toEqual(original); expect(() => plan({ ...segment, profile: [{ at: 0, weight: 160 }, { at: 1000, weight: 180 }] }, 6, "forward", 2, 3, { mode: "scale", value: 150, protect: false })).toThrow(/超出50～200/u);
  for (const endpoint of [-1, 0, 6, 1.5]) expect(() => select(segment, 6, "forward", endpoint, 2)).toThrow(); for (const value of [49, 201, 100.5, NaN]) expect(() => plan(segment, 6, "forward", 2, 3, { mode: "set", value, protect: true })).toThrow(/整数/u);
});
it("preserves exact selected weights at quantized boundaries and supports one-gap and future ranges", () => {
  const quantized = plan({ from: 1, to: 5, speed: 100 }, 5, "forward", 2, 2, { mode: "set", value: 175, protect: true }); expect(quantized.profile).toContainEqual({ at: 333, weight: 175 }); expect(quantized.profile).toContainEqual({ at: 334, weight: 175 }); expect(webReadingSegmentWeight({ from: 1, to: 5, speed: 100, profile: quantized.profile }, 2)).toBe(175);
  const one = plan({ from: 1, to: 2, speed: 100 }, 2, "reverse", 0, 0, { mode: "set", value: 150, protect: true }); expect(one.profile).toEqual([{ at: 0, weight: 100 }, { at: 500, weight: 150 }, { at: 1000, weight: 100 }]); expect(one.rows[0]!.after).toBe(150); expect(() => select({ from: 7, to: 10, speed: 100 }, 5, "forward", 2, 3)).toThrow(/端点/u);
});
