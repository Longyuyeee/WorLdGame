import { expect, it } from "vitest";
import { DEFAULT_WEB_READING_PART_EXIT, type WebReadingReveal } from "@world-studio/project-domain";
import { readingGlyphs } from "@world-studio/player-shell/reading";
import { captureReadingComposition, applyReadingComposition, restoreReadingTiming } from "./reading-timing-composition";
const glyphs = readingGlyphs("Every cue must remain.", "en")!;
const value: WebReadingReveal = { effect: "custom", interval: 40, duration: 500, group: "word", phrases: [{ id: "revealphrase_test", enabled: true, match: "all", parts: [{ text: "Every ", value: { at: 3000, duration: 900, delay: 1200, color: "#123456", shadow: null } }, { text: "cue ", value: { at: 2100, stagger: 40, font: "serif", textMotion: { effect: "float", amplitude: 4, period: 1600, stagger: 35 } } }, { text: "must ", value: { at: 6000, color: "#ffffff" } }] }] };
const keys = ["revealphrase_test:0", "revealphrase_test:1"];
it("captures independent lifecycle snapshots, takes only hold and restores that subfield without changing poses or start times", () => {
  const styled: WebReadingReveal = { ...value, phrases: [{ ...value.phrases![0]!, parts: value.phrases![0]!.parts.map((part, i) => ({ ...part, value: { ...part.value, exit: { ...DEFAULT_WEB_READING_PART_EXIT, hold: i ? 1800 : 600, y: i ? 20 : -12 } } })) }] };
  const source = captureReadingComposition(styled, glyphs, keys); expect(source.groups[0]!.style.exit).toEqual(styled.phrases![0]!.parts[0]!.value!.exit); expect(source.groups[0]!.style.exit).not.toBe(styled.phrases![0]!.parts[0]!.value!.exit);
  const next = applyReadingComposition(styled, glyphs, [keys[0]!], source, [1], ["exitHold"], false, false); expect(next.phrases![0]!.parts[0]!.value).toEqual({ ...styled.phrases![0]!.parts[0]!.value, exit: { ...DEFAULT_WEB_READING_PART_EXIT, hold: 1800 } });
  const restored = restoreReadingTiming(next, styled, glyphs, [keys[0]!], ["exitHold"]); expect(restored).toEqual(styled);
});
it("captures story order with relative reversed starts, timing and independent local styles without literal identities", () => {
  const source = captureReadingComposition(value, glyphs, [...keys].reverse());
  expect(source.groups.map(row => row.offset)).toEqual([900, 0]);
  expect(source.groups[0]!.style).toEqual({ duration: 900, delay: 1200, stagger: 0, color: "#123456", shadow: null });
  expect(source.groups[1]!.style.duration).toBe(500); expect(JSON.stringify(source)).not.toMatch(/Every|cue|revealphrase/u);
  expect(source.groups[1]!.style.textMotion).not.toBe(value.phrases![0]!.parts[1]!.value!.textMotion);
});
it("maps source subsets by story order, anchors their earliest offset and changes only chosen target fields", () => {
  const source = captureReadingComposition(value, glyphs, keys), next = applyReadingComposition(value, glyphs, ["revealphrase_test:2"], source, [0], ["duration", "shadow"], true, false);
  expect(next.phrases![0]!.parts[2]).toEqual({ text: "must ", value: { at: 6000, color: "#ffffff", duration: 900, shadow: null } });
  expect(next.phrases![0]!.parts.slice(0, 2)).toEqual(value.phrases![0]!.parts.slice(0, 2));
  const swapped = applyReadingComposition(value, glyphs, [keys[0]!, "revealphrase_test:2"], source, [1, 0], [], true, false);
  expect(swapped.phrases![0]!.parts.map(part => part.value!.at)).toEqual([3900, 2100, 3000]);
  expect(swapped.phrases![0]!.parts[0]!.value!.color).toBe("#123456");
  const period = applyReadingComposition(value, glyphs, [keys[0]!], source, [1], ["textMotionPeriod"], false, false, { effect: "wave", amplitude: 3, period: 600, stagger: 110 });
  expect(period.phrases![0]!.parts[0]!.value!.textMotion).toEqual({ effect: "wave", amplitude: 3, period: 1600, stagger: 110 });
});
it("restores exact selected opening overrides while keeping other fields and new literal group identities", () => {
  const modified = applyReadingComposition(value, glyphs, keys, captureReadingComposition(value, glyphs, keys), [0, 1], ["duration"], true, false);
  const restored = restoreReadingTiming(modified, { ...value, phrases: [{ ...value.phrases![0]!, parts: [{ text: "Every ", value: { duration: 650 } }, value.phrases![0]!.parts[1]!, value.phrases![0]!.parts[2]!] }] }, glyphs, [keys[0]!], ["at", "duration"]);
  expect(restored.phrases![0]!.parts[0]!.value).toMatchObject({ duration: 650, color: "#123456", delay: 1200 }); expect(restored.phrases![0]!.parts[0]!.value).not.toHaveProperty("at");
  expect(restored.phrases![0]!.parts[1]).toEqual(modified.phrases![0]!.parts[1]);
  const empty = restoreReadingTiming(value, { ...value, phrases: [] }, glyphs, [keys[1]!], ["textMotionEffect", "textMotionAmplitude", "textMotionPeriod", "textMotionStagger", "font"]);
  expect(empty.phrases![0]!.parts[1]).toEqual({ text: "cue ", value: { at: 2100, stagger: 40 } });
  expect(() => restoreReadingTiming(value, { ...value, phrases: [] }, glyphs, [keys[1]!], ["textMotionPeriod"])).toThrow("全部四项");
});
it("rejects stale selection, mismatched mappings, invalid ranges and compressed timelines before writing", () => {
  const source = captureReadingComposition(value, glyphs, keys);
  expect(() => captureReadingComposition(value, glyphs, ["missing:0"])).toThrow("生效");
  expect(() => applyReadingComposition(value, glyphs, keys, source, [0], [], true, false)).toThrow("数量不同");
  expect(() => applyReadingComposition(value, glyphs, keys, source, [0, 0], [], true, false)).toThrow("来源组");
  expect(() => applyReadingComposition(value, glyphs, keys, source, [0, 1], [], false, false)).toThrow("至少一项");
  const tooLate = { ...value, phrases: [{ ...value.phrases![0]!, parts: value.phrases![0]!.parts.map(part => ({ ...part, value: { ...part.value, at: 24000 } })) }] };
  expect(() => applyReadingComposition(tooLate, glyphs, keys, source, [0, 1], [], true, false)).toThrow("范围");
  expect(value.phrases![0]!.parts[0]!.value!.at).toBe(3000);
});
