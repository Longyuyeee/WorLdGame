import { expect, it } from "vitest";
import { webReadingProfileWeight, type WebReadingProfileInterpolation as Mode, type WebReadingSequenceSegment as Segment } from "@world-studio/project-domain";
import { readingSequenceOffsets } from "@world-studio/player-shell/reading";
import { DEFAULT_READING_PROFILE_SNAP as defaults, readingProfileSnapTargets as targets, snapReadingProfileDrag as drag, snapReadingProfileSelection as snap, readingProfileMaximumError as error, simplifyReadingProfile as simplify } from "./reading-profile-cleanup";
const profile = [{ at: 0, weight: 84 }, { at: 100, weight: 139 }, { at: 200, weight: 140 }, { at: 350, weight: 180 }, { at: 800, weight: 147 }, { at: 1000, weight: 84 }], segment = { from: 1, to: 4, speed: 85, profile, profileInterpolation: "ease-in" as const };
it("creates precise grid and real glyph guides for reverse, paired and single-gap orders", () => {
  expect(targets(segment, 4, "forward", { ...defaults, grid: 300 })).toEqual([0, 300, 600, 900, 1000]); expect(targets(segment, 4, "reverse", { ...defaults, target: "glyphs" })).toEqual([0, 500, 1000]); expect(targets({ ...segment, to: 2 }, 4, "center", { ...defaults, target: "glyphs" })).toEqual([500]); expect(targets({ ...segment, from: 10, to: 12 }, 4, "forward", { ...defaults, target: "glyphs" })).toEqual([]);
  for (const grid of [0, 1.5, NaN, 501]) expect(() => targets(segment, 4, "forward", { ...defaults, grid })).toThrow(/吸附/u);
});
it("snaps a drag anchor with shared deltas, deterministic ties and no attraction to unreachable guides", () => {
  const before = structuredClone(profile); expect(drag(profile, [200, 350], 350, 11, [360, 370], 15)).toEqual({ position: 10, guide: 360 }); expect(drag(profile, [200, 350], 350, 15, [360, 370], 15).guide).toBe(360); expect(drag(profile, [200], 200, 0, [350], 200)).toEqual({ position: 0, guide: undefined }); expect(drag(profile, [0, 350], 350, 25, [400], 100)).toEqual({ position: 0, guide: undefined }); expect(drag(profile, [350], 350, 10, [500], 20)).toEqual({ position: 10, guide: undefined }); expect(profile).toEqual(before);
});
it("snaps selected points independently and refuses collisions and stale selections atomically", () => {
  const next = snap(segment, [200, 350], [0, 100, 210, 360, 1000], 20); expect(next.selected).toEqual([210, 360]); expect(next.profile.map(point => point.weight)).toEqual(profile.map(point => point.weight)); expect(next.profile.filter(point => ![210, 360].includes(point.at))).toEqual(profile.filter(point => ![200, 350].includes(point.at))); expect(() => snap(segment, [200, 350], [300], 200)).toThrow(/重合/u); expect(() => snap(segment, [200], [350], 200)).toThrow(/重合/u); expect(() => snap(segment, [201], [300], 20)).toThrow(/选择/u); expect(() => snap(segment, [200], [], 20)).toThrow(/参考文字/u);
});
it("bounds continuous error analytically for all six modes, including interior extrema and step sides", () => {
  const before = [{ at: 0, weight: 50 }, { at: 500, weight: 125 }, { at: 1000, weight: 200 }], after = [before[0]!, before[2]!], expected = { linear: 0, "ease-in": 37.5, "ease-out": 37.5, smooth: 50 / 3, "step-end": 75, "step-start": 75 };
  for (const [mode, bound] of Object.entries(expected)) { expect(error(before, after, mode as Mode)).toBeCloseTo(bound, 8); for (let at = 0; at <= 1000; at += .25) expect(Math.abs(webReadingProfileWeight(before, at, mode as Mode) - webReadingProfileWeight(after, at, mode as Mode))).toBeLessThanOrEqual(bound + 1e-8); }
});
it("finds the fewest valid nodes while keeping endpoints, selected pins, unselected scope and source values", () => {
  const flat = { ...segment, profile: profile.map(point => ({ ...point, weight: 100 })) }, before = structuredClone(flat);
  expect(simplify(flat, [], { scope: "all", tolerance: 0 }).profile).toEqual([flat.profile[0], flat.profile.at(-1)]); expect(simplify(flat, [200, 350], { scope: "selected", tolerance: 0 }).removed).toEqual([200, 350]); expect(simplify(flat, [200, 350], { scope: "unselected", tolerance: 0 }).profile.map(point => point.at)).toEqual([0, 200, 350, 1000]); expect(flat).toEqual(before);
  const curved = { from: 1, to: 4, speed: 100, profile: [{ at: 0, weight: 50 }, { at: 500, weight: 125 }, { at: 1000, weight: 200 }], profileInterpolation: "smooth" as const }; expect(simplify(curved, [], { scope: "all", tolerance: 16.6 }).removed).toEqual([]); expect(simplify(curved, [], { scope: "all", tolerance: 16.7 }).profile).toHaveLength(2);
});
it("constrains actual cumulative word timing separately from full curve error", () => {
  const peak = { from: 1, to: 6, speed: 100, profile: [{ at: 0, weight: 100 }, { at: 250, weight: 110 }, { at: 500, weight: 150 }, { at: 750, weight: 110 }, { at: 1000, weight: 100 }] }, preview = (next: Segment) => readingSequenceOffsets(6, 100, "forward", { curve: "linear", batchSize: 1, batchPause: 300, pauses: [{ after: 2, duration: 500 }], segments: [next] });
  expect(simplify(peak, [], { scope: "all", tolerance: 50 }, preview).profile).toHaveLength(2); expect(simplify(peak, [], { scope: "all", tolerance: 50, timeLimit: 0 }, preview).profile).toEqual(peak.profile);
});
it("removes an unused local detail within shape tolerance and preserves all actual short-reference times", () => {
  const preview = (next: Segment) => readingSequenceOffsets(4, 50, "forward", { curve: "linear", batchSize: 1, batchPause: 0, segments: [next] }), result = simplify(segment, [200], { scope: "all", tolerance: 10, timeLimit: 0 }, preview); expect(result.removed).toEqual([200]); expect(result.error).toBeGreaterThan(9); expect(result.error).toBeLessThan(10); expect(result.timeError).toBe(0); expect(result.selected).toEqual([]); expect(preview({ ...segment, profile: result.profile })).toEqual(preview(segment)); expect(simplify(segment, [], { scope: "all", tolerance: 0 }, preview).removed).toEqual([]);
});
it("rejects invalid tolerances and unavailable timing, and keeps original when candidate timing is unavailable", () => {
  for (const tolerance of [NaN, -1, 151, .01]) expect(() => simplify(segment, [], { scope: "all", tolerance })).toThrow(/误差/u); expect(() => simplify(segment, [201], { scope: "all", tolerance: 5 })).toThrow(/选点/u); expect(() => simplify(segment, [], { scope: "all", tolerance: 5, timeLimit: 0 })).toThrow(/计时/u); expect(simplify(segment, [], { scope: "all", tolerance: 150, timeLimit: 0 }, next => next.profile!.length === 6 ? [0, 100] : undefined).profile).toEqual(profile);
});
