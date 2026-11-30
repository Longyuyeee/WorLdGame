import { act, fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { DEFAULT_WEB_READING_PART_EXIT, applyWebPlayerAppearance, createProjectTemplate, defaultWebPlayerSkin, DEFAULT_WEB_PLAYER_APPEARANCE, type WebReadingReveal } from "@world-studio/project-domain";
import { createGalSettingsApplicationV1 } from "@world-studio/gal-settings";
import { readingGlyphs, readingRevealPlan, readingRevealSchedule } from "./reading-text-reveal";
import { PlayerShell } from "./PlayerShell";
const exit = { ...DEFAULT_WEB_READING_PART_EXIT, effect: "custom" as const, hold: 600, duration: 400, stagger: 50, x: 12, y: -20, blur: 6 };
const reveal: WebReadingReveal = { effect: "custom", interval: 100, duration: 500, phrases: [{ id: "revealphrase_moon", enabled: true, match: "all", parts: [{ text: "月光", value: { at: 1000, duration: 800, stagger: 40, exit, fontScale: 125 } }] }] };
const base = createProjectTemplate("停留与退出", "018f08d8-71a1-7bc2-a627-2f4a843ee549"), scene = base.scenes[0]!, project = applyWebPlayerAppearance({ ...base, scripts: { [scene.id]: { ...base.scripts[scene.id]!, statements: [{ id: "line", kind: "narration", textId: "text", text: "月光来了" }, { id: "end", kind: "end", endingName: "结束" }] } } }, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), readingObjects: { text: { reveal } } } });
it("orders whole exit units in five directions and computes completion and caps from the actual last batch", () => {
  const text = "甲乙丙丁戊", glyphs = readingGlyphs(text, "zh-CN")!, expected = { forward: [0, 1, 2, 3, 4], reverse: [4, 3, 2, 1, 0], center: [2, 1, 0, 1, 2], edges: [0, 1, 2, 1, 0], together: [0, 0, 0, 0, 0] } as const;
  for (const order of Object.keys(expected) as (keyof typeof expected)[]) {
    const config: WebReadingReveal = { ...reveal, phrases: [{ ...reveal.phrases![0]!, parts: [{ text, value: { at: 1000, duration: 500, exit: { ...exit, order } } }] }] }, schedule = readingRevealSchedule(glyphs, config), times = expected[order].map(rank => 2100 + rank * 50);
    expect(schedule.exitOffsets).toEqual(times); expect(schedule.groups[0]!.endAt).toBe(Math.max(...times) + 400); expect(schedule.duration).toBe(Math.max(...times) + 400); expect(readingRevealSchedule(glyphs, config, "zh-CN", 2).duration).toBe(schedule.duration / 2);
  }
  const long = "字".repeat(240), config: WebReadingReveal = { ...reveal, phrases: [{ ...reveal.phrases![0]!, parts: [{ text: long, value: { at: 24000, duration: 1600, exit: { ...exit, hold: 8000, duration: 1600, stagger: 240, order: "reverse" } } }] }] }, capped = readingRevealSchedule(readingGlyphs(long, "zh-CN")!, config);
  expect(capped.timeScale).toBeLessThan(1); expect(capped.duration).toBe(30000); expect(capped.exitOffsets[0]!).toBeGreaterThan(capped.exitOffsets.at(-1)!); expect(capped.groups[0]!.endAt).toBeCloseTo(30000);
});
it("starts hold after the last whole glyph arrives, then staggers exit, and scales all phases with reading speed", () => {
  const glyphs = readingGlyphs("月光来了", "zh-CN")!, schedule = readingRevealSchedule(glyphs, reveal);
  expect(schedule.groups[0]).toMatchObject({ at: 1000, arrivedAt: 1840, exitAt: 2440, endAt: 2890 }); expect(schedule.exitOffsets.slice(0, 2)).toEqual([2440, 2490]); expect(schedule.duration).toBe(2890);
  const faster = readingRevealSchedule(glyphs, reveal, "zh-CN", 2); expect(faster.groups[0]).toMatchObject({ at: 500, arrivedAt: 920, exitAt: 1220, endAt: 1445 }); expect(faster.duration).toBe(1445);
});
it("keeps repeated matches and ruby intact, caps the complete lifecycle and leaves exit out of instant or reduced reading", () => {
  const glyphs = readingGlyphs("｜月光《げっこう》月光", "zh-CN")!, repeated = { ...reveal, phrases: [{ ...reveal.phrases![0]!, parts: [{ text: "月光", value: { exit } }] }] }, schedule = readingRevealSchedule(glyphs, repeated);
  expect(schedule.groups.filter(row => row.phraseId).map(row => [row.start, row.end])).toEqual([[0, 1], [1, 3]]); expect(glyphs[0]!.annotation).toBe("げっこう");
  const long = readingGlyphs("月光".repeat(120), "zh-CN")!, over: WebReadingReveal = { ...reveal, phrases: [{ ...reveal.phrases![0]!, parts: [{ text: "月光".repeat(120), value: { at: 24000, stagger: 240, duration: 1600, exit: { ...exit, hold: 8000, duration: 1600, stagger: 240 } } }] }] };
  const capped = readingRevealSchedule(long, over); expect(capped.timeScale).toBeLessThan(1); expect(capped.duration).toBeLessThanOrEqual(30000); expect(capped.groups[0]!.endAt).toBeCloseTo(30000);
  const app = createGalSettingsApplicationV1(base.settings, "web"); expect(readingRevealPlan("月光", glyphs, reveal, app, "instant").exitOffsets).toBeUndefined(); expect(readingRevealPlan("月光", glyphs, reveal, app, "project", true).exitOffsets).toBeUndefined();
});
it("samples real local exits with original layout slots and accessible text in a muted player", () => {
  const view = render(<PlayerShell project={project} editorPreview={{ autoStart: true, readingObject: { target: "text", state: "normal", revealSample: 2640 } }} />), reader = screen.getByRole("button", { name: "继续下一句" });
  const glyphs = view.container.querySelectorAll<HTMLElement>('[data-reading-reveal-phrase="revealphrase_moon"]'); expect(glyphs).toHaveLength(2); const first = glyphs[0]!.querySelector<HTMLElement>(".player-reading-departure")!, second = glyphs[1]!.querySelector<HTMLElement>(".player-reading-departure")!;
  expect(first).toHaveAttribute("data-reading-exit", "custom"); expect(first.style.getPropertyValue("--reading-exit-delay")).toBe("-200ms"); expect(second.style.getPropertyValue("--reading-exit-delay")).toBe("-150ms"); expect(first.style.getPropertyValue("--reading-exit-duration")).toBe("400ms"); expect(first.style.getPropertyValue("--reading-exit-y")).toBe("-20px"); expect(first.querySelector(".player-reading-ink")).toHaveStyle({ fontSize: "1.25em" });
  expect(view.container.querySelector("main")).toHaveAttribute("data-player-muted", "true"); expect(view.container.querySelector(".player-reading-accessible")).toHaveTextContent("月光来了"); expect(reader).not.toHaveAttribute("data-reading-exit-disabled"); fireEvent.click(reader); expect(screen.queryByText("结束")).toBeNull();
});
it("lets natural completion retain exits, while show-full-text bypasses exits until the next line", async () => {
  vi.useFakeTimers();
  try {
    const view = render(<PlayerShell project={project} editorPreview={{ autoStart: true, readingObject: { target: "text", state: "normal" } }} />), reader = screen.getByRole("button", { name: "继续下一句" });
    expect(reader).toHaveAttribute("data-text-ready", "false"); await act(async () => { await vi.advanceTimersByTimeAsync(3000); }); expect(reader).toHaveAttribute("data-text-ready", "true"); expect(reader).not.toHaveAttribute("data-reading-exit-disabled"); view.unmount();
    render(<PlayerShell project={project} editorPreview={{ autoStart: true, readingObject: { target: "text", state: "normal" } }} />); const next = screen.getByRole("button", { name: "继续下一句" }); fireEvent.click(next); expect(next).toHaveAttribute("data-text-ready", "true"); expect(next).toHaveAttribute("data-reading-exit-disabled", "true"); await act(async () => { await vi.advanceTimersByTimeAsync(3000); }); expect(next).toHaveAttribute("data-reading-exit-disabled", "true"); fireEvent.click(next); expect(screen.getByText("结束")).toBeVisible();
  } finally { vi.useRealTimers(); }
});
