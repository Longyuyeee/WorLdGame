import { expect, it } from "vitest";
import { DEFAULT_WEB_READING_PART_EXIT, type WebReadingReveal } from "@world-studio/project-domain";
import { fitReadingSegmentMethodTime as fit } from "./reading-segment-time-method";
import { applyReadingSegmentMethod as apply, withReadingSegmentAdaptation as adapt } from "./reading-segment-adaptation";
import { readingCompositionReference } from "./reading-composition-structure";
const sequence = { curve: "linear" as const, batchSize: 2, batchPause: 500, pauses: [{ after: 1, duration: 600 }] }, profile = [{ at: 0, weight: 80 }, { at: 1000, weight: 160 }], targetProfile = [{ at: 0, weight: 150 }, { at: 1000, weight: 50 }];
const rows = [{ from: 1, to: 3, speed: 100, profile }, { from: 4, to: 6, speed: 150 }];
it("finds coupled integer speeds for ratios and milliseconds, retaining curves and excluding waits", () => {
  const ratio = fit(sequence, 60, "forward", 8, rows, { kind: "ratio", value: 125 }); expect(ratio).toMatchObject({ before: 224, requested: 280, after: 280, speeds: [80, 120], minimum: 168, maximum: 448 }); expect(ratio.rows[0]!.profile).toEqual(profile);
  expect(fit({ ...sequence, batchPause: 0, pauses: [] }, 60, "reverse", 8, rows, { kind: "ratio", value: 125 })).toEqual(ratio);
  const exact = fit(sequence, 60, "forward", 8, rows, { kind: "milliseconds", value: 300 }); expect(exact).toMatchObject({ after: 300, speeds: [75, 112] }); expect(rows[0]!.speed).toBe(100);
});
it("rejects unreachable, inactive and zero-stagger goals and reports partially active ranges", () => {
  expect(() => fit(sequence, 60, "forward", 8, rows, { kind: "milliseconds", value: 1000 })).toThrow(/168～448/u); expect(() => fit(sequence, 0, "forward", 8, rows, { kind: "ratio", value: 125 })).toThrow(/为0/u); expect(() => fit(sequence, 60, "forward", 8, [{ from: 12, to: 15, speed: 100 }], { kind: "ratio", value: 125 })).toThrow(/尚未作用/u);
  const partial = fit(sequence, 60, "center", 5, rows, { kind: "ratio", value: 125 }); expect(partial).toMatchObject({ activeRanges: 1, totalRanges: 2, partial: true, steps: 3 }); for (const value of [49, 201, NaN, 100.5]) expect(() => fit(sequence, 60, "forward", 8, rows, { kind: "ratio", value })).toThrow(/参数/u);
});
const style = { color: "#abcdef", stagger: 60, sequence: { ...sequence, segments: [{ from: 2, to: 5, speed: 125, profile: targetProfile }, { from: 8, to: 10, speed: 75 }] }, exit: DEFAULT_WEB_READING_PART_EXIT }, value: WebReadingReveal = { effect: "fade", interval: 50, duration: 500, phrases: [{ id: "revealphrase_goal", enabled: true, match: "first", parts: [{ text: "甲乙丙丁戊己庚辛", value: style }] }] }, glyphs = readingCompositionReference("甲乙丙丁戊己庚辛"), keys = ["revealphrase_goal:0"], method = { id: "readingspeed_goal", name: "可适配用时", version: 1 as const, mode: "replace" as const, entrance: [rows[0]!] };
it("borrows only a curve or base speed and solves a saved goal against the target's retained curve", () => {
  const curve = apply(value, glyphs, keys, adapt(method, { entrance: { range: "original", content: "profiles" } }), ["entrance"]).value.phrases![0]!.parts[0]!.value!; expect(curve).toEqual({ ...style, sequence: { ...style.sequence, segments: [{ from: 2, to: 5, speed: 125, profile }, style.sequence.segments[1]] } });
  const base = apply(value, glyphs, keys, adapt(method, { entrance: { range: "original", content: "base", time: { kind: "milliseconds", value: 240 } } }), ["entrance"]); expect(base.differences[0]!.time).toMatchObject({ before: 180, after: 240, speeds: [75] }); expect(base.value.phrases![0]!.parts[0]!.value).toEqual({ ...style, sequence: { ...style.sequence, segments: [{ from: 2, to: 5, speed: 75, profile: targetProfile }, style.sequence.segments[1]] } });
  const clear = apply(value, glyphs, keys, adapt({ ...method, entrance: [{ from: 1, to: 3, speed: 100 }] }, { entrance: { range: "original", content: "profiles" } }), ["entrance"]); expect(clear.value.phrases![0]!.parts[0]!.value!.sequence!.segments![0]).not.toHaveProperty("profile");
});
it("refuses all targets atomically when one target cannot be timed", () => {
  const two: WebReadingReveal = { ...value, phrases: [{ ...value.phrases![0]!, parts: [...value.phrases![0]!.parts, { text: "壬癸子丑", value: { ...style, stagger: 0 } }] }] }, before = structuredClone(two), configured = adapt(method, { entrance: { range: "original", content: "base", time: { kind: "ratio", value: 125 } } }); expect(() => apply(two, readingCompositionReference("甲乙丙丁戊己庚辛壬癸子丑"), [...keys, "revealphrase_goal:1"], configured, ["entrance"])).toThrow(/为0/u); expect(two).toEqual(before);
});
it("solves only the selected exit phase using its own stagger, order and curve while preserving entrance and waits", () => {
  const exit = { ...DEFAULT_WEB_READING_PART_EXIT, stagger: 60, order: "reverse" as const, sequence }, exitValue: WebReadingReveal = { ...value, phrases: [{ ...value.phrases![0]!, parts: [{ text: "甲乙丙丁戊己庚辛", value: { ...style, stagger: 20, exit } }] }] }, configured = adapt({ ...method, exit: [{ from: 1, to: 4, speed: 100, profile }] }, { entrance: { range: "original", content: "both", time: { kind: "milliseconds", value: 200 } }, exit: { range: "original", content: "both", time: { kind: "milliseconds", value: 240 } } }), result = apply(exitValue, glyphs, keys, configured, ["exit"]);
  expect(result.differences).toHaveLength(1); expect(result.differences[0]).toMatchObject({ phase: "exit", time: { before: 216, requested: 240, after: 240, speeds: [90] } }); expect(result.value.phrases![0]!.parts[0]!.value).toEqual({ ...style, stagger: 20, exit: { ...exit, sequence: { ...sequence, segments: [{ from: 1, to: 4, speed: 90, profile }] } } });
});
