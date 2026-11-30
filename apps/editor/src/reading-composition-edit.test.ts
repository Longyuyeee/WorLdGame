import { expect, it } from "vitest";
import { DEFAULT_WEB_READING_PART_EXIT, type WebReadingReveal, type WebReadingComposition } from "@world-studio/project-domain";
import { readingGlyphs } from "@world-studio/player-shell/reading";
import { captureReadingComposition } from "./reading-timing-composition";
import { captureReadingPartScope, readingCompositionPreview, scaleReadingTiming } from "./reading-composition-edit";

const exit = { ...DEFAULT_WEB_READING_PART_EXIT, hold: 600, duration: 400, stagger: 50, order: "reverse" as const };
const value: WebReadingReveal = { effect: "custom", interval: 100, duration: 500, group: "word", phrases: [{ id: "revealphrase_test", enabled: true, match: "all", parts: [{ text: "Every ", value: { at: 3000, duration: 800, stagger: 40, delay: 1200, color: "#123456", exit, textMotion: { effect: "float", amplitude: 4, period: 1600, stagger: 35 } } }, { text: "cue", value: { at: 2100, duration: 600, stagger: 30, delay: 800, fontScale: 125, exit: { ...exit, hold: 900, duration: 500, stagger: 40, y: -20 } } }] }] };
const glyphs = readingGlyphs("Every cue", "en")!, keys = ["revealphrase_test:0", "revealphrase_test:1"];
it("opens a text-free composition with whole ruby references or up to 24 numbered groups and preserves source snapshots", () => {
  const source = captureReadingComposition(value, glyphs, keys), before = structuredClone(source), preview = readingCompositionPreview(source, value, [readingGlyphs("｜月光《げっこう》", "zh-CN")!, readingGlyphs("来了", "zh-CN")!]);
  expect(preview.text).toBe("｜月光《げっこう》来了"); expect(preview.glyphs[0]!.annotation).toBe("げっこう"); expect(captureReadingComposition(preview.value, preview.glyphs, preview.keys)).toEqual(source); expect(source).toEqual(before);
  const many: WebReadingComposition = { version: 1, groups: Array.from({ length: 24 }, (_, i) => ({ offset: i * 100, style: { duration: 500, stagger: 0 } })) }, numbered = readingCompositionPreview(many, value);
  expect(numbered.keys).toHaveLength(24); expect(numbered.value.phrases).toHaveLength(1); expect(numbered.value.phrases![0]!.parts).toHaveLength(24); expect(JSON.stringify(captureReadingComposition(numbered.value, numbered.glyphs, numbered.keys))).not.toMatch(/第1组|revealphrase/u);
});
it("scales selected dimensions around the earliest selected start without changing ink, cycles, source or other groups", () => {
  const before = structuredClone(value), next = scaleReadingTiming(value, glyphs, keys, 150, ["offsets", "entrance", "hold", "exit"]), parts = next.phrases![0]!.parts;
  expect(parts[0]!.value).toMatchObject({ at: 3450, duration: 1200, stagger: 60, delay: 1800, color: "#123456", exit: { hold: 900, duration: 600, stagger: 75, order: "reverse" }, textMotion: { period: 1600, stagger: 35 } });
  expect(parts[1]!.value).toMatchObject({ at: 2100, duration: 900, stagger: 45, delay: 1200, fontScale: 125, exit: { hold: 1350, duration: 750, stagger: 60, y: -20 } });
  const onlyExit = scaleReadingTiming(value, glyphs, [keys[0]!], 50, ["exit"]); expect(onlyExit.phrases![0]!.parts[0]!.value).toEqual({ ...value.phrases![0]!.parts[0]!.value, exit: { ...exit, duration: 200, stagger: 25 } }); expect(onlyExit.phrases![0]!.parts[1]).toEqual(value.phrases![0]!.parts[1]); expect(value).toEqual(before);
});
it("rejects invalid, out-of-range or compressed scale operations without silent clamping", () => {
  for (const percent of [49, 201, NaN, 100.5]) expect(() => scaleReadingTiming(value, glyphs, keys, percent, ["exit"])).toThrow("比例");
  expect(() => scaleReadingTiming(value, glyphs, [], 100, ["hold"])).toThrow("请选择"); expect(() => scaleReadingTiming(value, glyphs, keys, 100, [])).toThrow("范围"); expect(() => scaleReadingTiming({ ...value, phrases: [{ ...value.phrases![0]!, parts: [{ ...value.phrases![0]!.parts[0]!, value: { duration: 100 } }, value.phrases![0]!.parts[1]!] }] }, glyphs, [keys[0]!], 50, ["entrance"])).toThrow("范围");
  const late: WebReadingReveal = { ...value, phrases: [{ ...value.phrases![0]!, parts: [{ text: "Every cue", value: { at: 24000, duration: 500, exit: { ...exit, hold: 4000, duration: 1000, stagger: 0 } } }] }] };
  expect(() => scaleReadingTiming(late, glyphs, [keys[0]!], 200, ["hold"])).toThrow("30秒");
});
it("captures only the requested phase and never binds a phase fragment to absolute time or unrelated styles", () => {
  const style = value.phrases![0]!.parts[0]!.value!;
  expect(captureReadingPartScope(style, "exit")).toEqual({ exit }); expect(captureReadingPartScope(style, "entrance")).toEqual({ duration: 800, stagger: 40, delay: 1200 });
  expect(captureReadingPartScope(style, "appearance")).toEqual({ color: "#123456" }); expect(captureReadingPartScope(style, "continuous")).toEqual({ textMotion: style.textMotion }); expect(captureReadingPartScope(style, "all")).toEqual(style); expect(captureReadingPartScope(undefined, "exit")).toEqual({}); expect(captureReadingPartScope(style, "exit").exit).not.toBe(exit);
});
