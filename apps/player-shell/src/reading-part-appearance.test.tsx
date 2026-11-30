import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, defaultWebPlayerSkin, DEFAULT_WEB_PLAYER_APPEARANCE, type WebReadingRevealPartStyle } from "@world-studio/project-domain";
import { withProjectSettings } from "@world-studio/gal-settings";
import { PlayerShell } from "./PlayerShell";
import { readingGlyphs, ReadingTextGlyphs } from "./reading-text-reveal";
const style: WebReadingRevealPartStyle = { font: "serif", fontScale: 125, background: "#334455", stroke: null, shadow: { x: 0, y: 1, blur: 8, color: "#ffd58a", opacity: 65 }, textMotion: { effect: "float", amplitude: 4, period: 2000, stagger: 35 } };
const phrase = (text: string, value: WebReadingRevealPartStyle) => ({ id: "revealphrase_local", enabled: true, match: "all" as const, parts: [{ text, value }] });
const plan = { effect: "legacy" as const, duration: 0, interval: 0, glyphDuration: 0 };
it("keeps local typography and continuous motion with instant text, complete ruby and muted preview", () => {
  const original = createProjectTemplate("局部字体", "018f08d8-71a1-7bc2-a627-2f4a843ee544"), scene = original.scenes[0]!, text = "看｜月光《げっこう》月光来了";
  const project = applyWebPlayerAppearance({ ...original, scripts: { [scene.id]: { ...original.scripts[scene.id]!, statements: [{ id: "line", kind: "narration", textId: "text", text }, { id: "end", kind: "end", endingName: "结束" }] } } }, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), readingObjects: { text: { reveal: { effect: "instant", interval: 40, duration: 200, phrases: [phrase("月光", style)] } } } } });
  const view = render(<PlayerShell project={project} editorPreview={{ autoStart: true, readingObject: { target: "text", state: "normal" } }} />);
  expect(view.container.querySelector("main")).toHaveAttribute("data-player-muted", "true"); expect(screen.getByRole("button", { name: "继续下一句" })).toHaveAttribute("data-text-ready", "true");
  const inks = [...view.container.querySelectorAll<HTMLElement>('[data-reading-reveal-phrase="revealphrase_local"] .player-reading-ink')]; expect(inks).toHaveLength(3); expect(inks[0]).toHaveAttribute("data-reading-text-motion", "float"); expect(inks[0]!.style.fontSize).toBe("1.25em"); expect(inks[0]!.style.fontFamily).toContain("--layout-font-serif"); expect(inks[0]!.style.getPropertyValue("--reading-text-shadow")).toContain("0.65"); expect(inks.map(row => row.style.getPropertyValue("--reading-ink-phase"))).toEqual(["0ms", "0ms", "-35ms"]); expect(inks[0]!.querySelector("ruby rt")).toHaveTextContent("げっこう"); expect(view.container.querySelector(".player-reading-accessible")).toHaveTextContent("看月光（げっこう）月光来了");
  fireEvent.click(screen.getByRole("button", { name: "打开阅读菜单" })); expect(view.container.querySelector("main")).toHaveAttribute("data-reading-motion-paused", "true"); view.unmount();
  const reduced = { ...project, settings: withProjectSettings(project.settings, { accessibility: { reduceMotion: true } }) }, second = render(<PlayerShell project={reduced} editorPreview={{ autoStart: true, readingObject: { target: "text", state: "normal" } }} />); expect(second.container.querySelector("[data-reading-text-motion]")).toBeNull(); expect(second.container.querySelector(".player-reading-ink")).toHaveStyle({ fontSize: "1.25em", backgroundColor: "#334455" });
});
it("lets explicit stillness override the paragraph and more specific emphasis override local decoration and motion", () => {
  const glyphs = readingGlyphs("甲乙丙丁", "zh-CN")!, motion = { effect: "wave" as const, amplitude: 3, period: 600, stagger: 80 };
  const view = render(<ReadingTextGlyphs glyphs={glyphs} plan={plan} offset={0} locale="zh-CN" motion={motion} phrases={[phrase("甲乙丙", { ...style, bold: true, underline: true, textMotion: { ...motion, effect: "none" } })]} emphasis={[{ id: "emphasis_specific", enabled: true, phrase: "乙", match: "all", bold: false, underline: false, color: "#88ccff", background: "transparent", motion: { ...motion, effect: "shake" } }]} />);
  const inks = view.container.querySelectorAll<HTMLElement>(".player-reading-ink"); expect(inks[0]).not.toHaveAttribute("data-reading-text-motion"); expect(inks[1]).toHaveAttribute("data-reading-text-motion", "shake"); expect(inks[1]).toHaveStyle({ color: "#88ccff" }); expect(inks[1]!.style.backgroundColor).toBe("transparent"); expect(inks[1]!.style.fontWeight).toBe("normal"); expect(inks[1]!.style.textDecoration).toBe("none"); expect(inks[2]).not.toHaveAttribute("data-reading-text-motion"); expect(inks[3]).toHaveAttribute("data-reading-text-motion", "wave");
});
it("counts local continuous effects toward the shared motion limit and retains static looks", () => {
  const text = "甲".repeat(241), view = render(<ReadingTextGlyphs glyphs={readingGlyphs(text, "zh-CN")!} plan={plan} offset={0} locale="zh-CN" phrases={[phrase(text, style)]} />);
  expect(view.container.querySelector("[data-reading-text-motion]")).toBeNull(); expect(view.container.querySelector(".player-reading-ink")).toHaveStyle({ fontSize: "1.25em" });
});
