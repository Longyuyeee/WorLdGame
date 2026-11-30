import { expect, it } from "vitest";
import { DEFAULT_WEB_READING_PART_EXIT, type WebReadingReveal } from "@world-studio/project-domain";
import { readingSequenceOffsets, readingRevealSchedule } from "./reading-reveal-sequence";
const profile = [{ at: 0, weight: 50 }, { at: 500, weight: 200 }, { at: 1000, weight: 50 }], seq = { curve: "linear" as const, batchSize: 2, batchPause: 300, pauses: [{ after: 1, duration: 500 }], segments: [{ from: 1, to: 5, speed: 100, profile }] };
it("interpolates weighted gaps, preserves waits and paired ranks and samples one-gap profiles at the midpoint", () => {
  expect(readingSequenceOffsets(5, 100, "forward", seq)).toEqual([0, 550, 1000, 1150, 1500]); expect(readingSequenceOffsets(5, 100, "reverse", seq)).toEqual([1500, 1150, 1000, 550, 0]); expect(readingSequenceOffsets(5, 100, "center", seq)).toEqual([1000, 550, 0, 550, 1000]); expect(readingSequenceOffsets(5, 100, "together", seq)).toEqual([0, 0, 0, 0, 0]);
  expect(readingSequenceOffsets(2, 100, "forward", { ...seq, batchPause: 0, pauses: [], segments: [{ from: 1, to: 2, speed: 100, profile }] })).toEqual([0, 200]);
});
it("uses the same curve in both phases, scales reading speed and preserves the 30-second guard", () => {
  const glyphs = Array.from("甲乙丙丁戊", text => ({ text })), config: WebReadingReveal = { effect: "fade", interval: 50, duration: 500, phrases: [{ id: "revealphrase_curve", enabled: true, match: "first", parts: [{ text: "甲乙丙丁戊", value: { at: 500, stagger: 100, sequence: seq, exit: { ...DEFAULT_WEB_READING_PART_EXIT, hold: 1000, duration: 600, stagger: 100, sequence: seq, order: "reverse" } } }] }] }, plan = readingRevealSchedule(glyphs, config), fast = readingRevealSchedule(glyphs, config, "und", 2);
  expect(plan.offsets).toEqual([500, 1050, 1500, 1650, 2000]); expect(plan.exitOffsets).toEqual([5000, 4650, 4500, 4050, 3500]); expect(fast.offsets).toEqual(plan.offsets.map(n => n / 2)); expect(fast.exitOffsets).toEqual(plan.exitOffsets.map(n => n! / 2)); expect(plan.duration).toBe(5600);
  const text = "甲".repeat(40), long = Array.from(text, text => ({ text })), late: WebReadingReveal = { effect: "fade", duration: 500, interval: 50, phrases: [{ id: "revealphrase_late", enabled: true, match: "first", parts: [{ text, value: { at: 24000, stagger: 240, sequence: { ...seq, segments: [{ from: 1, to: 40, speed: 50, profile }] } } }] }] }; expect(readingRevealSchedule(long, late).timeScale).toBeLessThan(1); expect(readingRevealSchedule(long, late).duration).toBe(30000);
});
