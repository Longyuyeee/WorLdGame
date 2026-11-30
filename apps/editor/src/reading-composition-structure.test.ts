import { expect, it } from "vitest";
import { DEFAULT_WEB_READING_PART_EXIT, type WebReadingComposition, type WebReadingReveal } from "@world-studio/project-domain";
import { readingGlyphs, readingRevealSchedule } from "@world-studio/player-shell/reading";
import { readingCompositionPreview } from "./reading-composition-edit";
import { captureReadingComposition } from "./reading-timing-composition";
import { editReadingCompositionStructure as edit, readingCompositionStructure } from "./reading-composition-structure";

const basis: WebReadingReveal = { effect: "custom", interval: 100, duration: 500, group: "word", order: "center", groupInterval: 900 };
const source: WebReadingComposition = { version: 1, groups: [{ offset: 900, style: { duration: 800, stagger: 40, delay: 1200, color: "#123456", font: "serif", letterSpacing: .09, textMotion: { effect: "float", amplitude: 4, period: 1600, stagger: 35 }, exit: { ...DEFAULT_WEB_READING_PART_EXIT, hold: 600, duration: 400, stagger: 60, order: "edges" } } }, { offset: 0, style: { duration: 600, stagger: 0, fontScale: 125 } }] };
const open = () => readingCompositionPreview(source, basis, [readingGlyphs("｜月光《げっこう》照耀👩‍🚀 ", "zh-CN")!, readingGlyphs("cue ", "en")!]);
it("splits whole ruby and emoji units while preserving entrance offsets, all stage settings and independent snapshots", () => {
  const original = open(), before = structuredClone(original.value), old = readingRevealSchedule(original.glyphs, original.value);
  const next = edit(original.value, original.text, { kind: "split", index: 0, after: 1, continueEntrance: true }), units = readingGlyphs(next.text, "und")!, schedule = readingRevealSchedule(units, next.value);
  expect(next.text).toBe(original.text); expect(units).toEqual(original.glyphs); expect(schedule.offsets).toEqual(old.offsets); expect(next.selection).toEqual(["revealphrase_composition:0", "revealphrase_composition:1"]);
  const parts = next.value.phrases![0]!.parts; expect(parts.map(part => part.text)).toEqual(["月光", "照耀👩‍🚀 ", "cue "]); expect(parts[1]!.value).toEqual({ ...parts[0]!.value, at: 940 }); expect(parts[1]!.value!.exit).not.toBe(parts[0]!.value!.exit);
  expect(schedule.groups[0]!.exitAt).toBeLessThan(schedule.groups[1]!.exitAt!); expect(original.value).toEqual(before);
  const together = edit(original.value, original.text, { kind: "split", index: 0, after: 1, continueEntrance: false }); expect(together.value.phrases![0]!.parts[1]!.value!.at).toBe(900);
});
it("moves multiple groups in stable reading order with fixed times and carries complete reference annotations and selections", () => {
  const original = open(), split = edit(original.value, original.text, { kind: "split", index: 0, after: 1, continueEntrance: true });
  const moved = edit(split.value, split.text, { kind: "move", indices: [0, 1], direction: 1 });
  expect(moved.value.phrases![0]!.parts.map(part => part.text)).toEqual(["cue ", "月光", "照耀👩‍🚀 "]); expect(moved.value.phrases![0]!.parts.map(part => part.value!.at)).toEqual([0, 900, 940]); expect(moved.text).toBe("cue ｜月光《げっこう》照耀👩‍🚀 "); expect(moved.selection).toEqual(["revealphrase_composition:1", "revealphrase_composition:2"]);
  const restored = edit(moved.value, moved.text, { kind: "move", indices: [1, 2], direction: -1 }); expect(restored.value).toEqual(split.value); expect(restored.text).toBe(split.text);
  expect(() => edit(split.value, split.text, { kind: "move", indices: [0, 1], direction: -1 })).toThrow("边界");
});
it("adds a clean group, duplicates complete stage settings and deletes groups without shifting survivors or binding reference text", () => {
  const original = open(), row = readingCompositionStructure(original.value, original.text)[0]!;
  const copy = edit(original.value, original.text, { kind: "duplicate", index: 0, placement: "complete" }), copied = copy.value.phrases![0]!.parts[1]!;
  expect(copied.value).toEqual({ ...original.value.phrases![0]!.parts[0]!.value, at: row.endAt }); expect(copied.value!.exit).not.toBe(original.value.phrases![0]!.parts[0]!.value!.exit);
  const added = edit(copy.value, copy.text, { kind: "add", index: 1, text: "新的表达 ", placement: "entrance" }); expect(added.value.phrases![0]!.parts[2]!.value).toEqual({ duration: 500, stagger: 0, at: readingCompositionStructure(copy.value, copy.text)[1]!.arrivedAt });
  const removed = edit(added.value, added.text, { kind: "remove", indices: [0, 1] }); expect(removed.value.phrases![0]!.parts).toEqual(added.value.phrases![0]!.parts.slice(2)); expect(removed.selection).toEqual(["revealphrase_composition:0"]);
  const snapshot = captureReadingComposition(removed.value, readingGlyphs(removed.text, "und")!, removed.value.phrases![0]!.parts.map((_, i) => `revealphrase_composition:${i}`)); expect(JSON.stringify(snapshot)).not.toMatch(/新的表达|revealphrase/u); expect(snapshot.groups).toHaveLength(2); expect(snapshot.groups[1]!.offset).toBe(0);
  const append = edit(original.value, original.text, { kind: "add", index: null, text: "末组", placement: "same" }); expect(append.value.phrases![0]!.parts.at(-1)!.value!.at).toBe(0);
});
it("edits temporary reference words without changing a reusable composition and rejects unsafe structure changes atomically", () => {
  const original = open(), before = structuredClone(original);
  const changed = edit(original.value, original.text, { kind: "reference", index: 0, text: "新的｜星光《ほし》" }); expect(changed.value.phrases![0]!.parts[0]!.value).toEqual(original.value.phrases![0]!.parts[0]!.value); expect(captureReadingComposition(changed.value, readingGlyphs(changed.text, "und")!, original.keys)).toEqual(source);
  expect(() => edit(original.value, original.text, { kind: "reference", index: 0, text: " " })).toThrow("不能为空"); expect(() => edit(original.value, original.text, { kind: "reference", index: 0, text: "字".repeat(240) })).toThrow("240字");
  expect(() => edit(original.value, original.text, { kind: "remove", indices: [0, 1] })).toThrow("至少保留"); expect(() => edit(original.value, original.text, { kind: "remove", indices: [9] })).toThrow("有效"); expect(() => edit(original.value, original.text, { kind: "move", indices: [0, 0], direction: 1 })).toThrow("不重复"); expect(() => edit(original.value, original.text, { kind: "split", index: 0, after: 0, continueEntrance: true })).toThrow("显示单元");
  const max = readingCompositionPreview({ version: 1, groups: Array.from({ length: 24 }, () => ({ offset: 0, style: {} })) }, basis); expect(() => edit(max.value, max.text, { kind: "duplicate", index: 0, placement: "same" })).toThrow("最多24组");
  const simple = readingCompositionPreview(source, basis, [readingGlyphs("A", "und")!, readingGlyphs("B", "und")!]); expect(() => edit(simple.value, simple.text, { kind: "reference", index: 1, text: "\u0301B" })).toThrow("合并显示单元");
  const late = readingCompositionPreview({ version: 1, groups: [{ offset: 0, style: {} }, { offset: 24000, style: { duration: 500, stagger: 240, exit: { ...DEFAULT_WEB_READING_PART_EXIT, hold: 4000, duration: 1000, stagger: 0 } } }] }, basis, [readingGlyphs("A", "und")!, readingGlyphs("B", "und")!]); expect(() => edit(late.value, late.text, { kind: "reference", index: 1, text: "abcdefghij" })).toThrow("30秒"); expect(() => edit(late.value, late.text, { kind: "duplicate", index: 1, placement: "complete" })).toThrow("24000");
  expect(original).toEqual(before);
});
