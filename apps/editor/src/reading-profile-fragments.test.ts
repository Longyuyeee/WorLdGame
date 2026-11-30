import { expect, it } from "vitest";
import { captureReadingCurveFragment as capture, pasteReadingCurveFragment as paste, readingCurveFragmentWordRange as wordRange, type ReadingCurveFragmentPaste } from "./reading-profile-fragments";
const segment = { from: 1, to: 6, speed: 85, profileInterpolation: "ease-in" as const, profile: [{ at: 0, weight: 84 }, { at: 100, weight: 139 }, { at: 425, weight: 145 }, { at: 500, weight: 180 }, { at: 750, weight: 150 }, { at: 1000, weight: 84 }] }, fragment = { version: 1 as const, profile: [{ at: 0, weight: 145 }, { at: 231, weight: 180 }, { at: 1000, weight: 150 }], profileInterpolation: "ease-in" as const }, options: ReadingCurveFragmentPaste = { from: 200, to: 800, mode: "replace", protect: true, strength: 100, reverse: false, interpolation: "target" };
it("captures contiguous or selected-only spans into independent normalized snapshots", () => {
  const before = structuredClone(segment); expect(capture(segment, [425, 750])).toEqual(fragment); expect(capture(segment, [425, 750], false).profile).toEqual([{ at: 0, weight: 145 }, { at: 1000, weight: 150 }]); expect(capture(segment, [750, 500, 425])).toEqual(fragment); expect(capture(segment, [0, 1000]).profile).toEqual(segment.profile); expect(segment).toEqual(before);
  for (const selected of [[], [425], [425, 425], [425, 751]]) expect(() => capture(segment, selected)).toThrow(/至少两个/u);
});
it("replaces only the chosen span, protects sampled boundaries and reports remapped selection and counts", () => {
  const result = paste(segment, fragment, options); expect(result.profile).toEqual([{ at: 0, weight: 84 }, { at: 100, weight: 139 }, { at: 200, weight: 140 }, { at: 339, weight: 180 }, { at: 800, weight: 147 }, { at: 1000, weight: 84 }]); expect(result.selected).toEqual([200, 339, 800]); expect(result.removed).toBe(3); expect(result.added).toBe(3); expect(result.segment).toMatchObject({ from: 1, to: 6, speed: 85, profileInterpolation: "ease-in" }); expect(result.changed).toBe(true);
  expect(paste(segment, fragment, { ...options, protect: false }).mapped.map(point => point.weight)).toEqual([145, 180, 150]);
});
it("inserts without overwriting conflicts and preserves identical boundary points", () => {
  const target = { from: 1, to: 4, speed: 125, profile: [{ at: 0, weight: 100 }, { at: 1000, weight: 100 }] }, flat = { version: 1 as const, profile: [{ at: 0, weight: 100 }, { at: 500, weight: 150 }, { at: 1000, weight: 100 }] };
  const result = paste(target, flat, { ...options, from: 0, to: 1000, mode: "insert" }); expect(result.profile).toEqual(flat.profile); expect(result.added).toBe(1); expect(result.removed).toBe(0); expect(paste(result.segment, flat, { ...options, from: 0, to: 1000, mode: "insert" }).changed).toBe(false);
  expect(paste(segment, fragment, { ...options, from: 425, to: 750, mode: "insert", protect: false }).changed).toBe(false);
  expect(() => paste(segment, { ...fragment, profile: fragment.profile.map(point => point.at === 231 ? { ...point, weight: 179 } : point) }, { ...options, from: 425, to: 750, mode: "insert", protect: false })).toThrow(/已有不同权重/u);
});
it("blends against target samples and reverses source easing and step semantics when requested", () => {
  const target = { from: 1, to: 4, speed: 100, profile: [{ at: 0, weight: 100 }, { at: 1000, weight: 100 }] }, base = { ...options, from: 0, to: 1000, protect: false, interpolation: "source" as const };
  expect(paste(target, fragment, { ...base, strength: 50 }).profile.map(point => point.weight)).toEqual([123, 140, 125]); expect(paste(target, fragment, { ...base, strength: 0 }).segment).toEqual(target);
  for (const [source, mirrored] of [["ease-in", "ease-out"], ["ease-out", "ease-in"], ["step-end", "step-start"], ["step-start", "step-end"], ["smooth", "smooth"], ["linear", undefined]] as const) { const next = paste(target, { ...fragment, profileInterpolation: source }, { ...base, reverse: true }); expect(next.profile).toEqual([{ at: 0, weight: 150 }, { at: 769, weight: 180 }, { at: 1000, weight: 145 }]); expect(next.segment.profileInterpolation).toBe(mirrored); }
  expect(paste(segment, { ...fragment, profileInterpolation: "step-end" }, options).segment.profileInterpolation).toBe("ease-in");
});
it("refuses collapsed maps, overflow, invalid ranges and weights without trimming or mutating sources", () => {
  const before = structuredClone(segment), original = structuredClone(fragment); expect(() => paste(segment, fragment, { ...options, from: 200, to: 201 })).toThrow(/重合/u); expect(() => paste(segment, fragment, { ...options, mode: "insert", from: 210, to: 810 })).toThrow(/最多8/u);
  for (const invalid of [{ from: -.1 }, { to: 1001 }, { from: 800, to: 200 }, { strength: 101 }, { strength: 50.5 }]) expect(() => paste(segment, fragment, { ...options, ...invalid })).toThrow(/范围/u); expect(segment).toEqual(before); expect(fragment).toEqual(original);
});
it("maps actual words through reverse, paired and single-gap orders and refuses same-position endpoints", () => {
  expect(wordRange(segment, 6, "forward", 1, 3)).toEqual({ from: 0, to: 500 }); expect(wordRange(segment, 6, "reverse", 2, 4)).toEqual({ from: 0, to: 500 }); expect(wordRange({ ...segment, to: 3 }, 6, "center", 0, 1)).toEqual({ from: 0, to: 1000 }); expect(() => wordRange({ ...segment, to: 3 }, 6, "center", 0, 5)).toThrow(/不同间隔/u); expect(() => wordRange(segment, 6, "forward", 0, 2)).toThrow(/不同间隔/u); expect(() => wordRange({ ...segment, to: 2 }, 4, "forward", 1, 1)).toThrow(/不同间隔/u);
});
