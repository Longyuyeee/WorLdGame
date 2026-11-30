import { expect, it } from "vitest";
import { DEFAULT_WEB_READING_PART_EXIT, isWebReadingRevealPartStyle, isWebReadingEffectPresets, type WebReadingReveal } from "@world-studio/project-domain";
import { readingGlyphs, readingRevealSchedule } from "@world-studio/player-shell/reading";
import { editReadingTiming, readingTimingKey } from "./reading-timing-edit";
const glyphs = readingGlyphs("Every cue must remain ordered.", "en")!, one = readingTimingKey("revealphrase_local", 0), two = readingTimingKey("revealphrase_local", 1);
const value: WebReadingReveal = { effect: "custom", interval: 100, duration: 500, group: "word", groupInterval: 900, order: "center", phrases: [{ id: "revealphrase_local", enabled: true, match: "all", parts: [{ text: "Every ", value: { delay: 1200, duration: 650, color: "#123456" } }, { text: "cue ", value: { delay: 1200, duration: 650, stagger: 55, fontScale: 125 } }] }] };
it("adds common phase deltas while preserving individual hold, duration, order, pose and entrance timing", () => {
  const styled: WebReadingReveal = { ...value, phrases: [{ ...value.phrases![0]!, parts: value.phrases![0]!.parts.map((part, i) => ({ ...part, value: { ...part.value, exit: { ...DEFAULT_WEB_READING_PART_EXIT, hold: i ? 900 : 600, duration: i ? 700 : 300, order: i ? "reverse" : "center", x: i ? -20 : 15 } } })) }] }, before = structuredClone(styled);
  const held = editReadingTiming(styled, glyphs, [one, two], { kind: "hold", milliseconds: 200 }), changed = editReadingTiming(held, glyphs, [one, two], { kind: "exitDuration", milliseconds: -100 });
  expect(changed.phrases![0]!.parts.map(part => part.value!.exit)).toEqual([{ ...before.phrases![0]!.parts[0]!.value!.exit, hold: 800, duration: 200 }, { ...before.phrases![0]!.parts[1]!.value!.exit, hold: 1100, duration: 600 }]); expect(styled).toEqual(before);
  expect(readingRevealSchedule(glyphs, changed).groups.slice(0, 2).map(row => row.at)).toEqual([3000, 2100]);
});
it("rejects disabled or instant selections, out-of-range phase deltas and lifecycle compression before writing", () => {
  expect(() => editReadingTiming(value, glyphs, [one], { kind: "hold", milliseconds: 100 })).toThrow("未启用");
  const enabled = editReadingTiming(value, glyphs, [one, two], { kind: "reuse", value: { exit: DEFAULT_WEB_READING_PART_EXIT }, fields: ["exit"], keep: false });
  expect(() => editReadingTiming(enabled, glyphs, [one], { kind: "hold", milliseconds: -1201 })).toThrow("停留"); expect(() => editReadingTiming(enabled, glyphs, [one], { kind: "exitDuration", milliseconds: .5 })).toThrow("整数");
  const instant = editReadingTiming(enabled, glyphs, [two], { kind: "reuse", value: { exit: { ...DEFAULT_WEB_READING_PART_EXIT, effect: "instant" } }, fields: ["exitEffect"], keep: false }); expect(() => editReadingTiming(instant, glyphs, [one, two], { kind: "exitDuration", milliseconds: 100 })).toThrow("立即隐藏");
  const late = editReadingTiming(editReadingTiming(value, glyphs, [two], { kind: "fields", at: 24000 }), glyphs, [two], { kind: "reuse", value: { exit: { ...DEFAULT_WEB_READING_PART_EXIT, hold: 4000, duration: 900 } }, fields: ["exit"], keep: false }); expect(() => editReadingTiming(late, glyphs, [two], { kind: "hold", milliseconds: 1000 })).toThrow("超过30秒");
});
it("rejects an otherwise valid entrance when adding its hold and exit would compress the authored timeline", () => {
  const late = editReadingTiming(value, glyphs, [two], { kind: "fields", at: 24000 }), before = structuredClone(late);
  expect(() => editReadingTiming(late, glyphs, [two], { kind: "reuse", value: { exit: { ...DEFAULT_WEB_READING_PART_EXIT, hold: 8000 } }, fields: ["exit"], keep: false })).toThrow("超过30秒"); expect(late).toEqual(before);
});
it("sets absolute starts without changing other groups, preserves delayed automatic timing and scales player speed", () => {
  const before = readingRevealSchedule(glyphs, value), next = editReadingTiming(value, glyphs, [two], { kind: "fields", at: 500, duration: 800, stagger: 40 }), after = readingRevealSchedule(glyphs, next);
  expect(after.groups.map(row => row.at)).toEqual([3000, 500, 0, 900, 1800]); expect(next.phrases![0]!.parts[0]).toEqual(value.phrases![0]!.parts[0]); expect(next.phrases![0]!.parts[1]!.value).toEqual({ at: 500, delay: 1200, duration: 800, stagger: 40, fontScale: 125 }); expect(before.groups[1]!.at).toBe(2100);
  expect(readingRevealSchedule(glyphs, next, "en", 2).groups[1]!.at).toBe(250);
  const automatic = editReadingTiming(next, glyphs, [two], { kind: "automatic" }); expect(readingRevealSchedule(glyphs, automatic).groups[1]!.at).toBe(2100); expect(automatic.phrases![0]!.parts[1]!.value).not.toHaveProperty("at");
  expect(isWebReadingRevealPartStyle({ at: 24000 })).toBe(true); expect(isWebReadingRevealPartStyle({ at: 24001 })).toBe(false); expect(isWebReadingEffectPresets([{ id: "readingfx_at", name: "定时", kind: "part", value: { at: 500 } }])).toBe(true);
});
it("shifts and spaces selected groups as one candidate and borrows only selected fields from independent fragments", () => {
  const shifted = editReadingTiming(value, glyphs, [one, two], { kind: "shift", milliseconds: 300 }); expect(readingRevealSchedule(glyphs, shifted).groups.map(row => row.at)).toEqual([3300, 2400, 0, 900, 1800]);
  const spaced = editReadingTiming(shifted, glyphs, [one, two], { kind: "spacing", milliseconds: 250 }); expect(readingRevealSchedule(glyphs, spaced).groups.slice(0, 2).map(row => row.at)).toEqual([2400, 2650]);
  const source = { color: "#ffd58a", duration: 900, textMotion: { effect: "float" as const, amplitude: 4, period: 2000, stagger: 35 } }, reused = editReadingTiming(spaced, glyphs, [one, two], { kind: "reuse", value: source, fields: ["textMotionPeriod"], keep: false, inheritedMotion: { effect: "wave", amplitude: 3, period: 600, stagger: 110 } });
  for (const part of reused.phrases![0]!.parts) expect(part.value!.textMotion).toEqual({ effect: "wave", amplitude: 3, period: 2000, stagger: 110 }); expect(reused.phrases![0]!.parts[0]!.value!.color).toBe("#123456"); expect(reused.phrases![0]!.parts[1]!.value!.fontScale).toBe(125); expect(value.phrases![0]!.parts[0]!.value).not.toHaveProperty("at"); expect(source.textMotion.effect).toBe("float");
});
it("rejects invalid selections, common boundary violations and compressed results before mutation", () => {
  expect(() => editReadingTiming(value, glyphs, [], { kind: "shift", milliseconds: 100 })).toThrow(); expect(() => editReadingTiming(value, glyphs, ["missing"], { kind: "automatic" })).toThrow(); expect(() => editReadingTiming(value, glyphs, [one, two], { kind: "shift", milliseconds: -2200 })).toThrow(); expect(() => editReadingTiming(value, glyphs, [one], { kind: "fields", duration: 1601 })).toThrow();
  const text = "字".repeat(100), long: WebReadingReveal = { ...value, phrases: [{ id: "revealphrase_long", enabled: true, match: "all", parts: [{ text, value: { stagger: 240 } }] }] }; expect(() => editReadingTiming(long, readingGlyphs(text, "zh-CN")!, [readingTimingKey("revealphrase_long", 0)], { kind: "fields", at: 10000 })).toThrow("超过30秒");
});
