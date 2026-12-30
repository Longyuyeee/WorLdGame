import { expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { createGalSettingsApplicationV1, withProjectSettings } from "@world-studio/gal-settings";
import { createProjectTemplate, applyWebPlayerAppearance, DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebPlayerSkin } from "@world-studio/project-domain";
import { readingGlyphs, readingRevealPlan, ReadingTextGlyphs } from "./reading-text-reveal";
import { readingObjectProps } from "./player-reading-objects";
import { PlayerShell } from "./PlayerShell";
import { OrderedReadingText } from "./OrderedReadingText";
const base = () => createProjectTemplate("逐字效果", "018f08d8-71a1-7bc2-a627-2f4a843ee459");
const config = { effect: "rise" as const, interval: 80, duration: 300 };
it("reveals one logical prefix across line breaks, ruby and long passages with a bounded DOM", () => {
  const text = "甲👨‍👩‍👧‍👦\n｜乙《yǐ》丙";
  const view = render(<OrderedReadingText text={text} locale="zh" duration={500} offset={300} sample/>);
  const pending = () => view.container.querySelector("[data-reading-pending]")!;
  expect(pending()).toHaveTextContent("乙（yǐ）丙");
  expect(pending().previousSibling?.textContent).toBe("甲👨‍👩‍👧‍👦\n");
  view.rerender(<OrderedReadingText text={"甲".repeat(700)+"\n乙"} locale="zh" duration={702} offset={700} sample/>);
  expect(pending().textContent).toBe("\n乙");
  expect(view.container.querySelectorAll("span").length).toBeLessThan(8);
  view.rerender(<OrderedReadingText text={text} locale="zh" duration={500} offset={500} sample/>);
  expect(pending()).toBeNull();
  expect(view.container.querySelector("rt")).toHaveTextContent("yǐ");
});
it("keeps composed emoji, combining marks and ruby intact, and bounds the extra DOM and duration", () => {
  const text = "A👨‍👩‍👧‍👦e\u0301｜月光《げっこう》", units = readingGlyphs(text, "zh-CN")!;
  expect(units).toEqual([{ text: "A" }, { text: "👨‍👩‍👧‍👦" }, { text: "e\u0301" }, { text: "月光", annotation: "げっこう" }]);
  expect(readingGlyphs("雨".repeat(601), "zh-CN")).toBeNull();
  const app = createGalSettingsApplicationV1(base().settings, "web");
  expect(readingRevealPlan(text, units, config, app, "project").duration).toBe(540);
  expect(readingRevealPlan(text, units, config, app, "instant").duration).toBe(0);
  expect(readingRevealPlan(text, units, config, app, "project", true).duration).toBe(0);
  expect(readingRevealPlan(text, units, config, app, "project", false, 2).duration).toBe(270);
  expect(readingRevealPlan("雨".repeat(600), readingGlyphs("雨".repeat(600), "zh-CN"), { ...config, interval: 160, duration: 800 }, app, "project", false, .5).duration).toBeLessThanOrEqual(30000);
  expect(readingRevealPlan("雨".repeat(601), null, config, app, "project").effect).toBe("legacy");
});
it("maps independent text decoration, legacy dialogue inheritance and bounded forward/reverse choice delays", () => {
  const skin = { ...defaultWebPlayerSkin(), readingObjects: { dialogue: { appearance: { normal: { color: "#abcdef", font: "serif" as const } } }, text: { typography: { stroke: { width: 1.2, color: "#112233" }, shadow: { x: -1, y: 2, blur: 6, color: "#334455", opacity: 50 } } }, choice: { entrance: "rise" as const, stagger: { enabled: true, delay: 120, order: "reverse" as const } } } };
  expect(readingObjectProps("dialogue", skin, []).style).toMatchObject({ "--reading-dialogue-color": "#abcdef" });
  expect(readingObjectProps("text", skin, []).style).toMatchObject({ "--reading-stroke-width": "1.2px", "--reading-stroke-color": "#112233", "--reading-text-shadow": "-1px 2px 6px rgba(51,68,85,0.5)" });
  expect(readingObjectProps("choice", skin, [], undefined, false, 0, 3).style).toMatchObject({ "--reading-entrance-delay": "240ms" });
  expect(readingObjectProps("choice", skin, [], undefined, false, 2, 3).style).toMatchObject({ "--reading-entrance-delay": "0ms" });
  expect(readingObjectProps("choice", skin, [], undefined, false, 0, 24).style).toMatchObject({ "--reading-entrance-delay": "1200ms" });
  expect(readingObjectProps("name", skin, []).style).not.toHaveProperty("--reading-stroke-width");
});
it("applies only the selected option's native state style without activating a font or radius override", () => {
  const scope = { sceneId: "start", choiceId: "branch", optionId: "first" };
  const skin = { ...defaultWebPlayerSkin(), libraryOnly: "native" as const, readingObjects: { choice: { choiceOptionLooks: [{
    ...scope, appearance: { normal: { color: "#abcdef" }, hover: { background: "#794f73" } },
  }] } } };
  const preview = { target: "choice", state: "hover", motionInstance: 0 } as const;
  const hovered = readingObjectProps("choice", skin, [], preview, false, 0, 2, scope);
  const adjacent = readingObjectProps("choice", skin, [], preview, false, 1, 2, { ...scope, optionId: "second" });
  expect(hovered.style).toMatchObject({ "--reading-background": "#794f73", "--reading-color": "#abcdef" });
  expect(hovered["data-reading-look"]).toBe("color background");
  expect(hovered.style).not.toHaveProperty("--reading-radius");
  expect(adjacent.style).not.toHaveProperty("--reading-background");
});
it("shows real glyphs in a silent text preview, preserves ruby, reveals on first click and advances on the next", () => {
  const original = base(), scene = original.scenes[0]!;
  const project = applyWebPlayerAppearance({ ...original, scripts: { [scene.id]: { ...original.scripts[scene.id]!, statements: [{ id: "line", kind: "narration", textId: "text", text: "👨‍👩‍👧‍👦｜月光《げっこう》下的来信" }, { id: "same_again", kind: "narration", textId: "same_text", text: "👨‍👩‍👧‍👦｜月光《げっこう》下的来信" }, { id: "end", kind: "end", endingName: "读完了" }] } } }, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), readingObjects: { text: { reveal: config } } } });
  const { container } = render(<PlayerShell project={project} editorPreview={{ autoStart: true, readingObject: { target: "text", state: "normal" } }} />);
  expect(container.querySelector("main")).toHaveAttribute("data-player-muted", "true");
  const reader = screen.getByRole("button", { name: "继续下一句" }); expect(reader).toHaveAttribute("data-text-ready", "false");
  expect(container.querySelector('[data-reading-object="text"]')).toHaveAttribute("data-reading-reveal", "rise"); expect(container.querySelector(".player-reading-visual ruby rt")).toHaveTextContent("げっこう");
  expect(container.querySelectorAll(".player-reading-glyph")).toHaveLength(6); expect(container.querySelector(".player-reading-visual")).toHaveAttribute("aria-hidden", "true"); expect(container.querySelector(".player-reading-accessible")).toHaveTextContent("👨‍👩‍👧‍👦月光（げっこう）下的来信");
  fireEvent.click(reader); expect(reader).toHaveAttribute("data-text-ready", "true"); expect(screen.queryByText("读完了")).toBeNull();
  fireEvent.click(reader); expect(reader).toHaveAttribute("data-text-ready", "false"); fireEvent.click(reader); expect(reader).toHaveAttribute("data-text-ready", "true"); fireEvent.click(reader); expect(screen.getByText("读完了")).toBeVisible();
});
it("honors reduce motion and keeps ordinary appearance previews instantly readable", () => {
  const original = base(), scene = original.scenes[0]!;
  const styled = applyWebPlayerAppearance({ ...original, settings: withProjectSettings(original.settings, { accessibility: { reduceMotion: true } }), scripts: { [scene.id]: { ...original.scripts[scene.id]!, statements: [{ id: "line", kind: "narration", textId: "text", text: "完整显示" }, { id: "end", kind: "end", endingName: "结束" }] } } }, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), readingObjects: { text: { reveal: config } } } });
  const { container, unmount } = render(<PlayerShell project={styled} editorPreview={{ autoStart: true, readingObject: { target: "text", state: "normal" } }} />);
  expect(screen.getByRole("button", { name: "继续下一句" })).toHaveAttribute("data-text-ready", "true"); expect(container.querySelector(".player-reading-glyph")).toBeNull(); unmount();
  const { container: ordinary } = render(<PlayerShell project={{ ...styled, settings: original.settings }} editorPreview={{ autoStart: true }} />);
  expect(ordinary.querySelector(".player-reading-glyph")).toBeNull();
});
it("starts finite motion at the scheduled glyph or line arrival and samples it on the reveal clock", () => {
  const glyphs = [{ text: "月" }, { text: "光" }];
  const plan = { effect: "rise" as const, duration: 2300, interval: 80, glyphDuration: 300,
    groups: [{ start: 0, end: 2, at: 0, rank: 0, arrivedAt: 380, endAt: 2300 }] };
  const motion = { effect: "wave" as const, amplitude: 3, period: 600, stagger: 25, delay: 140, repeat: 2 };
  const { container, rerender } = render(<ReadingTextGlyphs glyphs={glyphs} plan={plan} offset={100} locale="zh"
    motion={{ ...motion, start: "after-glyph" }}/>);
  const ink = () => [...container.querySelectorAll<HTMLElement>(".player-reading-ink")];
  const phases = () => ink().map(node => node.style.getPropertyValue("--reading-ink-phase"));
  expect(phases()).toEqual(["340ms", "445ms"]);
  expect(ink()[0]!.style.getPropertyValue("--reading-ink-repeats")).toBe("2");
  rerender(<ReadingTextGlyphs glyphs={glyphs} plan={plan} offset={100} locale="zh" motion={{ ...motion, start: "after-line" }}/>);
  expect(phases()).toEqual(["420ms", "445ms"]);
  rerender(<ReadingTextGlyphs glyphs={glyphs} plan={plan} offset={100} locale="zh" motionEnabled={false} motion={motion}/>);
  expect(ink()).toHaveLength(0);
});
it("composes whole text entrance with glyph timing and lets reveal completion skip both", () => {
  const original = base(), scene = original.scenes[0]!;
  const project = applyWebPlayerAppearance({ ...original, scripts: { [scene.id]: {
    ...original.scripts[scene.id]!, statements: [{ id: "line", kind: "narration", textId: "text", text: "月光" },
      { id: "end", kind: "end", endingName: "结束" }],
  } } }, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), readingObjects: { text: {
    reveal: config, textEntrance: { delay: 240, duration: 700, opacity: 20, x: 0, y: 18, scale: 90, rotate: 0, blur: 0, easing: "ease-out" },
  } } } });
  const { container, unmount } = render(<PlayerShell project={project} editorPreview={{ autoStart: true, readingObject: { target: "text", state: "normal" } }} />);
  const reader = screen.getByRole("button", { name: "继续下一句" });
  expect(reader).toHaveAttribute("data-text-reveal-duration", "940");
  expect(container.querySelector("[data-reading-text-entrance]")).toHaveStyle({ "--reading-block-start": "240ms", "--reading-block-opacity": "0.2" });
  expect(container.querySelector(".player-reading-glyph")).toHaveStyle({ "--reading-glyph-delay": "240ms" });
  fireEvent.click(reader);
  expect(reader).toHaveAttribute("data-text-ready", "true");
  expect(screen.queryByText("结束")).not.toBeInTheDocument();
  unmount();
  const reduced = { ...project, settings: withProjectSettings(project.settings, { accessibility: { reduceMotion: true } }) };
  const view = render(<PlayerShell project={reduced} editorPreview={{ autoStart: true, readingObject: { target: "text", state: "normal" } }} />);
  expect(view.container.querySelector("[data-reading-text-entrance]")).toBeNull();
  expect(screen.getByRole("button", { name: "继续下一句" })).toHaveAttribute("data-text-ready", "true");
});
it("renders independent custom arrival geometry alongside ruby and emphasis, with a bounded fallback and speed overrides", () => {
 const text="雨👨‍👩‍👧‍👦｜月光《げっこう》\n光",glyphs=readingGlyphs(text,"zh-CN")!,app=createGalSettingsApplicationV1(base().settings,"web"),custom={effect:"custom" as const,interval:70,duration:400,x:-18,y:12,scale:75,rotate:-24,blur:6,arrivalOpacity:42,arrivalOrigin:"bottom" as const,easing:"ease-out" as const};
 const plan=readingRevealPlan(text,glyphs,custom,app,"project",false,2);expect(plan.effect).toBe("custom");expect(plan.duration).toBe(340);expect(plan.arrival).toEqual(custom);
 const {container}=render(<ReadingTextGlyphs glyphs={glyphs} plan={plan} offset={0} locale="zh-CN" emphasis={[{id:"emphasis_moon",phrase:"月光",enabled:true,match:"all",bold:true,underline:false}]} motion={{effect:"wave",amplitude:3,period:1600,stagger:80}}/>);
 expect(container.querySelectorAll(".player-reading-glyph")).toHaveLength(5);expect(container.querySelectorAll(".player-reading-arrival")).toHaveLength(4);expect(container.querySelector(".player-reading-arrival")).toHaveStyle({"--reading-arrival-x":"-18px","--reading-arrival-scale":"0.75","--reading-arrival-rotate":"-24deg","--reading-arrival-blur":"6px"});
 expect(container.querySelector(".player-reading-arrival")).toHaveStyle({"--reading-arrival-opacity":"0.42","--reading-arrival-origin":"50% 100%"});
 expect(container.querySelectorAll("[data-reading-arrival-gate=true]")).toHaveLength(4);
 expect(container.querySelector('[data-reading-emphasis="emphasis_moon"] ruby rt')).toHaveTextContent("げっこう");expect(container.querySelector('[data-reading-text-motion="wave"] .player-reading-arrival')).not.toBeNull();
 expect(readingRevealPlan(text,glyphs,custom,app,"instant").duration).toBe(0);expect(readingRevealPlan(text,glyphs,custom,app,"project",true).duration).toBe(0);
 const long="字".repeat(241);expect(readingRevealPlan(long,readingGlyphs(long,"zh-CN"),custom,app,"project")).toMatchObject({effect:"fade",glyphDuration:400});expect(readingRevealPlan(long,readingGlyphs(long,"zh-CN"),custom,app,"project").arrival).toBeUndefined();
});
