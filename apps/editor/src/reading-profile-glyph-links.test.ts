import { expect, it } from "vitest";
import { WEB_READING_PROFILE_INTERPOLATIONS, webReadingSegmentWeight, type WebReadingProfileInterpolation } from "@world-studio/project-domain";
import { readingProfileGlyphLinks as links } from "./reading-profile-glyph-links";
import { planReadingProfileWordBatch } from "./reading-profile-word-batch";
import { readingSequenceOffsets } from "@world-studio/player-shell/reading";
const segment = { from: 1, to: 6, speed: 100, profile: [{ at: 0, weight: 80 }, { at: 1000, weight: 180 }] };
it("traces all six interpolation modes through the playback sampler, with exact boundaries and zero-contribution endpoints excluded", () => {
  const middle: Record<WebReadingProfileInterpolation, number> = { linear: .5, smooth: .5, "ease-in": .25, "ease-out": .75, "step-end": 0, "step-start": 1 };
  for (const mode of Object.keys(WEB_READING_PROFILE_INTERPOLATIONS) as WebReadingProfileInterpolation[]) {
    const source = { ...segment, profileInterpolation: mode }, rows = links(source, 6, "forward");
    expect(rows[0]!.influences).toEqual([]); expect(rows[1]!.influences).toEqual([{ at: 0, amount: 1 }]); expect(rows[5]!.influences).toEqual([{ at: 1000, amount: 1 }]);
    expect(rows[3]!.influences.find(row => row.at === 1000)?.amount ?? 0).toBeCloseTo(middle[mode]);
    for (const row of rows.filter(row => row.position !== null)) { expect(row.influences.reduce((sum, value) => sum + value.amount, 0)).toBeCloseTo(1); expect(row.influences.reduce((sum, value) => sum + source.profile.find(point => point.at === value.at)!.weight * value.amount, 0)).toBeCloseTo(webReadingSegmentWeight(source, row.rank)); }
  }
});
it("maps exact internal nodes and relative spans, including paired orders, reverse and single-gap midpoint sampling", () => {
  const multi = { ...segment, profile: [{ at: 0, weight: 80 }, { at: 250, weight: 160 }, { at: 750, weight: 100 }, { at: 1000, weight: 180 }], profileInterpolation: "ease-in" as const };
  const rows = links(multi, 6, "reverse"); expect(rows[3]!.position).toBe(250); expect(rows[3]!.influences).toEqual([{ at: 250, amount: 1 }]); expect(rows[2]!.influences).toEqual([{ at: 250, amount: .75 }, { at: 750, amount: .25 }]);
  const paired = links({ ...segment, to: 3 }, 6, "center"); expect(paired.map(row => row.rank)).toEqual([2, 1, 0, 0, 1, 2]); expect(paired[0]!.influences).toEqual(paired[5]!.influences); expect(paired[1]!.influences).toEqual(paired[4]!.influences);
  expect(links({ ...segment, to: 2 }, 4, "forward")[1]!.position).toBe(500); expect(links(segment, 6, "together").every(row => row.position === null)).toBe(true);
});
it("keeps shape-only influences separate from waits and measures adopted versus edited glyph timings", () => {
  const sequence = { curve: "linear" as const, batchSize: 2, batchPause: 300, pauses: [{ after: 1, duration: 500 }], segments: [segment] }, before = readingSequenceOffsets(6, 60, "forward", sequence);
  expect(before).toEqual([0, 548, 911, 989, 1382, 1490]);
  const plan = planReadingProfileWordBatch(segment, 6, "forward", 3, 3, { mode: "set", value: 150, protect: true }), next = { ...segment, profile: plan.profile };
  expect(links(next, 6, "forward")[3]!.influences).toEqual([{ at: 500, amount: 1 }]); expect(readingSequenceOffsets(6, 60, "forward", { ...sequence, segments: [next] })).toEqual([0, 548, 911, 1001, 1394, 1502]); expect(sequence.pauses).toEqual([{ after: 1, duration: 500 }]);
});
it("returns no links for invalid drafts or unsupported counts and leaves sources untouched", () => {
  const before = structuredClone(segment); for (const count of [-1, .5, 601, NaN]) expect(links(segment, count, "forward")).toEqual([]); expect(links({ ...segment, from: 6 }, 6, "forward")).toEqual([]); expect(links(segment, 0, "forward")).toEqual([]); expect(segment).toEqual(before);
});
