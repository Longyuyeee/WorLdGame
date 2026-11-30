import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { createGalSettingsApplicationV1, withProjectSettings } from "@world-studio/gal-settings";
import { applyWebPlayerAppearance, createProjectTemplate, defaultWebPlayerSkin, DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebReadingTextMotion, type WebReadingEmphasisRule } from "@world-studio/project-domain";
import { readingGlyphs, readingRevealPlan, ReadingTextGlyphs } from "./reading-text-reveal";
import { PlayerShell } from "./PlayerShell";
const base = () => createProjectTemplate("文字表现", "018f08d8-71a1-7bc2-a627-2f4a843ee462");
const rule = (phrase: string, id = "emphasis_1"): WebReadingEmphasisRule => ({ id, phrase, enabled: true, match: "all", bold: true, underline: true, color: "#ffeedd" });
it("times punctuation clusters, closing quotes, line breaks and decimal points without a trailing wait", () => {
  const text = '甲，乙？！』丙\n丁3.14末。', glyphs = readingGlyphs(text, "zh-CN")!, config = { effect: "fade" as const, interval: 20, duration: 100, rhythm: { comma: 100, sentence: 300, newline: 400 } }, app = createGalSettingsApplicationV1(base().settings, "web"), plan = readingRevealPlan(text, glyphs, config, app, "project");
  const before = (unit: string) => { const index = glyphs.findIndex(row => row.text === unit); return plan.offsets![index]! - plan.offsets![index - 1]!; };
  expect(before("乙")).toBe(120); expect(before("丙")).toBe(320); expect(before("丁")).toBe(420); expect(before("1")).toBe(20); expect(plan.duration).toBe(plan.offsets!.at(-1)! + 100);
  expect(readingRevealPlan(text, glyphs, config, app, "project", false, 2).duration).toBe(plan.duration / 2); expect(readingRevealPlan(text, glyphs, config, app, "instant").duration).toBe(0);
  const long = "雨，".repeat(300), bounded = readingRevealPlan(long, readingGlyphs(long, "zh-CN"), { ...config, interval: 160, rhythm: { comma: 1500, sentence: 1500, newline: 1500 } }, app, "project", false, .5); expect(bounded.duration).toBeLessThanOrEqual(30000);
});
it("highlights complete ruby and only the first matching word, preserves accessible text and instant advance", () => {
  const original = base(), scene = original.scenes[0]!, text = "雨和｜月光《げっこう》来了。雨？", wave = defaultWebReadingTextMotion("wave");
  const project = applyWebPlayerAppearance({ ...original, scripts: { [scene.id]: { ...original.scripts[scene.id]!, statements: [{ id: "line", kind: "narration", textId: "words", text }, { id: "end", kind: "end", endingName: "结束" }] } } }, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), readingObjects: { text: { reveal: { effect: "instant", interval: 40, duration: 220 }, textMotion: wave, emphasis: [{ ...rule("雨"), match: "first" }, { ...rule("月光", "emphasis_ruby"), motion: defaultWebReadingTextMotion("none") }] } } } });
  const { container } = render(<PlayerShell project={project} editorPreview={{ autoStart: true, readingObject: { target: "text", state: "normal" } }} />);
  expect(screen.getByRole("button", { name: "继续下一句" })).toHaveAttribute("data-text-ready", "true"); expect(container.querySelectorAll('[data-reading-emphasis="emphasis_1"]')).toHaveLength(1); expect(container.querySelector('[data-reading-emphasis="emphasis_1"]')).toHaveStyle({ color: "#ffeedd", fontWeight: "bold", textDecoration: "underline" });
  expect(container.querySelector('[data-reading-emphasis="emphasis_ruby"] ruby rt')).toHaveTextContent("げっこう"); expect(container.querySelector('[data-reading-emphasis="emphasis_ruby"]')).not.toHaveAttribute("data-reading-text-motion"); expect(container.querySelector('[data-reading-text-motion="wave"]')).not.toBeNull(); expect(container.querySelector(".player-reading-accessible")).toHaveTextContent("雨和月光（げっこう）来了。雨？");
  fireEvent.click(screen.getByRole("button", { name: "打开阅读菜单" })); expect(container.querySelector("main")).toHaveAttribute("data-reading-motion-paused", "true"); fireEvent.click(screen.getByRole("button", { name: "返回故事" })); fireEvent.click(screen.getByRole("button", { name: "继续下一句" })); expect(screen.getByText("结束")).toBeVisible();
});
it("bounds simultaneous glyph motion and retains static emphasis when animation is disabled", () => {
  const motion = defaultWebReadingTextMotion("wave"), plan = { effect: "legacy" as const, duration: 0, interval: 0, glyphDuration: 0 }, glyphs = readingGlyphs("雨".repeat(241), "zh-CN")!;
  const view = render(<ReadingTextGlyphs glyphs={glyphs} plan={plan} offset={0} locale="zh-CN" motion={motion} emphasis={[{ ...rule("雨"), match: "first" }]} />); expect(view.container.querySelector("[data-reading-text-motion]")).toBeNull(); expect(view.container.querySelector("[data-reading-emphasis]")).toHaveTextContent("雨");
  view.rerender(<ReadingTextGlyphs glyphs={glyphs.slice(0, 240)} plan={plan} offset={0} locale="zh-CN" motion={motion} />); expect(view.container.querySelectorAll("[data-reading-text-motion]")).toHaveLength(240);
  view.rerender(<ReadingTextGlyphs glyphs={glyphs.slice(0, 20)} plan={plan} offset={0} locale="zh-CN" motion={motion} motionEnabled={false} emphasis={[rule("雨")]} />); expect(view.container.querySelector("[data-reading-text-motion]")).toBeNull(); expect(view.container.querySelectorAll("[data-reading-emphasis]")).toHaveLength(20);
});
it("completes rhythmic text before advancing and keeps keyword motion independent of reveal", () => {
  const original = base(), scene = original.scenes[0]!, project = applyWebPlayerAppearance({ ...original, scripts: { [scene.id]: { ...original.scripts[scene.id]!, statements: [{ id: "line", kind: "narration", textId: "words", text: "雨停了，信来了。" }, { id: "end", kind: "end", endingName: "读完来信" }] } } }, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), readingObjects: { text: { reveal: { effect: "rise", interval: 80, duration: 300, rhythm: { comma: 180, sentence: 420, newline: 600 } }, emphasis: [{ ...rule("雨"), motion: defaultWebReadingTextMotion("glow") }] } } } });
  const { container } = render(<PlayerShell project={project} editorPreview={{ autoStart: true, readingObject: { target: "text", state: "normal" } }} />);
  const reader = screen.getByRole("button", { name: "继续下一句" }); expect(reader).toHaveAttribute("data-text-ready", "false"); expect(container.querySelector("main")).toHaveAttribute("data-player-muted", "true");
  const letter = container.querySelectorAll<HTMLElement>(".player-reading-glyph")[4]!; expect(letter.style.getPropertyValue("--reading-glyph-delay")).toBe("500ms");
  fireEvent.click(reader); expect(reader).toHaveAttribute("data-text-ready", "true"); expect(screen.queryByText("读完来信")).toBeNull(); expect(container.querySelector('[data-reading-emphasis="emphasis_1"]')).toHaveAttribute("data-reading-text-motion", "glow");
  fireEvent.click(reader); expect(screen.getByText("读完来信")).toBeVisible();
});
it("honors reduced flashing while keeping static keyword styling and complete text", () => {
  const original = base(), scene = original.scenes[0]!, project = applyWebPlayerAppearance({ ...original, settings: withProjectSettings(original.settings, { accessibility: { reduceFlashing: true } }), scripts: { [scene.id]: { ...original.scripts[scene.id]!, statements: [{ id: "line", kind: "narration", textId: "words", text: "月光里的雨" }, { id: "end", kind: "end", endingName: "结束" }] } } }, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), readingObjects: { text: { emphasis: [rule("雨")], textMotion: defaultWebReadingTextMotion("glow") } } } });
  const { container } = render(<PlayerShell project={project} editorPreview={{ autoStart: true }} />); expect(container.querySelector("[data-reading-text-motion]")).toBeNull(); expect(container.querySelector("[data-reading-emphasis]")).toHaveStyle({ fontWeight: "bold" }); expect(container.querySelector(".player-reading-accessible")).toHaveTextContent("月光里的雨");
});
