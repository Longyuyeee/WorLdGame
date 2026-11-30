import { expect, it } from "vitest";
import { render } from "@testing-library/react";
import { createGalSettingsApplicationV1 } from "@world-studio/gal-settings";
import { applyWebPlayerAppearance, createProjectTemplate, defaultWebPlayerSkin, DEFAULT_WEB_PLAYER_APPEARANCE, DEFAULT_WEB_READING_PART_EXIT, type WebReadingReveal } from "@world-studio/project-domain";
import { readingSequenceOffsets, readingRevealSchedule } from "./reading-reveal-sequence";
import { readingGlyphs, readingRevealPlan } from "./reading-text-reveal";
import { PlayerShell } from "./PlayerShell";
const sequence = { curve: "decelerate" as const, batchSize: 2, batchPause: 300 };
const reference = "｜庭院《ていえん》👨‍👩‍👧‍👦ABC", glyphs = readingGlyphs(reference, "zh-CN")!;
const config: WebReadingReveal = { effect: "fade", interval: 70, duration: 500, group: "word", order: "reverse", groupInterval: 400, phrases: [{ id: "revealphrase_test", enabled: true, match: "first", parts: [{ text: glyphs.map(glyph => glyph.text).join(""), value: { at: 500, stagger: 100, glyphOrder: "reverse", sequence, exit: { ...DEFAULT_WEB_READING_PART_EXIT, hold: 1000, duration: 600, stagger: 100, order: "center", sequence: { curve: "accelerate", batchSize: 1, batchPause: 200 } } } }] }] };
it("scales selected curved gaps while leaving explicit waits intact, including reversed and symmetric steps", () => {
  const seq = { curve: "linear" as const, batchSize: 2, batchPause: 300, pauses: [{ after: 1, duration: 500 }], segments: [{ from: 1, to: 3, speed: 200 }, { from: 3, to: 5, speed: 50 }, { from: 100, to: 102, speed: 50 }] };
  expect(readingSequenceOffsets(5, 100, "forward", seq)).toEqual([0, 550, 900, 1100, 1600]); expect(readingSequenceOffsets(5, 100, "reverse", seq)).toEqual([1600, 1100, 900, 550, 0]); expect(readingSequenceOffsets(5, 100, "center", seq)).toEqual([900, 550, 0, 550, 900]); expect(readingSequenceOffsets(5, 100, "together", seq)).toEqual([0, 0, 0, 0, 0]);
  expect(readingSequenceOffsets(5, 100, "forward", { curve: "accelerate", batchSize: 1, batchPause: 0, segments: [{ from: 1, to: 3, speed: 200 }] })).toEqual([0, 88, 151, 226, 251]);
  const changed: WebReadingReveal = { ...config, phrases: [{ ...config.phrases![0]!, parts: [{ ...config.phrases![0]!.parts[0]!, value: { ...config.phrases![0]!.parts[0]!.value, sequence: seq, exit: { ...DEFAULT_WEB_READING_PART_EXIT, stagger: 100, sequence: seq } } }] }] };
  const plan = readingRevealSchedule(glyphs, changed), faster = readingRevealSchedule(glyphs, changed, "zh-CN", 2); expect(plan.offsets).toEqual([2100, 1600, 1400, 1050, 500]); expect(faster.offsets).toEqual(plan.offsets.map(time => time / 2)); expect(faster.exitOffsets).toEqual(plan.exitOffsets.map(time => time! / 2)); expect(faster.duration).toBe(plan.duration / 2);
  const long = Array.from({ length: 40 }, () => ({ text: "甲" })), late: WebReadingReveal = { effect: "fade", duration: 500, interval: 50, phrases: [{ id: "revealphrase_test", enabled: true, match: "first", parts: [{ text: "甲".repeat(40), value: { at: 16000, stagger: 240, sequence: { curve: "linear", batchSize: 1, batchPause: 0, segments: [{ from: 1, to: 40, speed: 50 }] } } }] }] }; expect(readingRevealSchedule(long, late).timeScale).toBeLessThan(1); expect(readingRevealSchedule(long, late).duration).toBe(30000);
});
it("accumulates independent pauses at ordered steps, ignores future positions and keeps symmetric pairs together", () => {
  const seq = { curve: "linear" as const, batchSize: 2, batchPause: 300, pauses: [{ after: 1, duration: 500 }, { after: 3, duration: 700 }, { after: 100, duration: 8000 }] };
  expect(readingSequenceOffsets(5, 100, "forward", seq)).toEqual([0, 600, 1000, 1800, 2200]); expect(readingSequenceOffsets(5, 100, "reverse", seq)).toEqual([2200, 1800, 1000, 600, 0]); expect(readingSequenceOffsets(5, 100, "center", seq)).toEqual([1000, 600, 0, 600, 1000]); expect(readingSequenceOffsets(5, 100, "together", seq)).toEqual([0, 0, 0, 0, 0]);
  const part = config.phrases![0]!.parts[0]!, style = part.value!, changed: WebReadingReveal = { ...config, phrases: [{ ...config.phrases![0]!, parts: [{ ...part, value: { ...style, sequence: { ...sequence, pauses: [{ after: 1, duration: 200 }, { after: 3, duration: 400 }] }, exit: { ...style.exit!, sequence: { ...style.exit!.sequence!, pauses: [{ after: 1, duration: 500 }] } } } }] }] };
  const plan = readingRevealSchedule(glyphs, changed); expect(plan.offsets).toEqual([2100, 1625, 1100, 725, 500]); expect(plan.groups[0]).toMatchObject({ at: 500, arrivedAt: 2600, exitAt: 3600, endAt: 5300 }); expect(plan.exitOffsets).toEqual([4700, 4450, 3600, 4450, 4700]); expect(readingRevealSchedule(glyphs, changed, "zh-CN", 2).duration).toBe(2650);
  const late = { ...changed, phrases: [{ ...changed.phrases![0]!, parts: [{ ...part, value: { ...style, at: 24000, sequence: { ...sequence, pauses: [{ after: 1, duration: 8000 }, { after: 2, duration: 8000 }] } } }] }] }; const capped = readingRevealSchedule(glyphs, late); expect(capped.timeScale).toBeLessThan(1); expect(capped.duration).toBe(30000);
});
it("redistributes stagger monotonically, batches steps and keeps symmetric pairs simultaneous", () => {
  expect(readingSequenceOffsets(5, 100, "forward", { curve: "accelerate", batchSize: 1, batchPause: 0 })).toEqual([0, 175, 300, 375, 400]);
  expect(readingSequenceOffsets(5, 100, "reverse", sequence)).toEqual([1000, 525, 400, 25, 0]);
  expect(readingSequenceOffsets(5, 100, "center", sequence)).toEqual([500, 50, 0, 50, 500]);
  expect(readingSequenceOffsets(6, 0, "forward", { curve: "linear", batchSize: 2, batchPause: 300 })).toEqual([0, 0, 300, 300, 600, 600]);
  expect(readingSequenceOffsets(5, 100, "together", sequence)).toEqual([0, 0, 0, 0, 0]);
  expect(readingSequenceOffsets(1, 100, "reverse", sequence)).toEqual([0]); expect(readingSequenceOffsets(0, 100)).toEqual([]);
});
it("measures the earliest start and last arrival for reversed ruby groups, scales playback and caps both phases", () => {
  expect(glyphs).toHaveLength(5); const plan = readingRevealSchedule(glyphs, config);
  expect(plan.offsets).toEqual([1500, 1025, 900, 525, 500]); expect(plan.groups[0]).toMatchObject({ at: 500, arrivedAt: 2000, exitAt: 3000, endAt: 4200 }); expect(plan.exitOffsets).toEqual([3600, 3350, 3000, 3350, 3600]);
  const faster = readingRevealSchedule(glyphs, config, "zh-CN", 2); expect(faster.offsets).toEqual(plan.offsets.map(time => time / 2)); expect(faster.exitOffsets).toEqual(plan.exitOffsets.map(time => time! / 2)); expect(faster.duration).toBe(2100);
  const late = { ...config, phrases: [{ ...config.phrases![0]!, parts: [{ ...config.phrases![0]!.parts[0]!, value: { ...config.phrases![0]!.parts[0]!.value, at: 24000, sequence: { ...sequence, batchPause: 4000 } } }] }] };
  const capped = readingRevealSchedule(glyphs, late); expect(capped.timeScale).toBeLessThan(1); expect(Math.max(...capped.exitOffsets.map((time, i) => time! + capped.exitDurations[i]!))).toBeLessThanOrEqual(30000); expect(capped.duration).toBe(30000);
});
it("renders new per-glyph timing in a muted real player without changing source order or skipping accessibility overrides", () => {
  const base = createProjectTemplate("分批逐字", "018f08d8-71a1-7bc2-a627-2f4a843ee559"), scene = base.scenes[0]!;
  const project = applyWebPlayerAppearance({ ...base, scripts: { [scene.id]: { ...base.scripts[scene.id]!, statements: [{ id: "line", kind: "narration", textId: "text", text: reference }, { id: "end", kind: "end", endingName: "完" }] } } }, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), readingObjects: { text: { reveal: config } } } });
  const { container } = render(<PlayerShell project={project} editorPreview={{ autoStart: true, readingObject: { target: "text", state: "normal" } }} />);
  expect(container.querySelector('[data-player-muted]')).toHaveAttribute("data-player-muted", "true"); const units = [...container.querySelectorAll<HTMLElement>(".player-reading-glyph")];
  expect(units.map(glyph => glyph.style.getPropertyValue("--reading-glyph-delay"))).toEqual(["1500ms", "1025ms", "900ms", "525ms", "500ms"]); expect(units.map(glyph => glyph.textContent).join("")).toContain("ABC"); expect(container.querySelector(".player-reading-accessible")).toHaveTextContent("庭院（ていえん）👨‍👩‍👧‍👦ABC");
  const app = createGalSettingsApplicationV1(base.settings, "web"); expect(readingRevealPlan(reference, glyphs, config, app, "instant").duration).toBe(0); expect(readingRevealPlan(reference, glyphs, config, app, "project", true).duration).toBe(0);
});
