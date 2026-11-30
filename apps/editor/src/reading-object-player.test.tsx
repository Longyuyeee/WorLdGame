import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, defaultWebPlayerSkin, DEFAULT_WEB_PLAYER_APPEARANCE, DEFAULT_WEB_READING_NUMBER, DEFAULT_WEB_READING_INDICATOR } from "@world-studio/project-domain";
import { compileProject } from "@world-studio/project-compiler";
import { PlayerShell } from "../../player-shell/src/PlayerShell";
import { skinPreviewProject } from "./player-skin-preview";
const fresh = () => createProjectTemplate("原生阅读对象", "018f08d8-71a1-7bc2-a627-2f4a843ee458");
it("renders independently styled numbering and a hidden but accessible prompt without changing actual branch behavior", () => {
  const project = applyWebPlayerAppearance(skinPreviewProject(fresh(), "choice", "numbered_choice")!, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), readingObjects: { choicePrompt: { prompt: { visible: false } }, choiceNumber: { number: { ...DEFAULT_WEB_READING_NUMBER, display: "show", format: "letters", side: "end", size: 44 }, appearance: { normal: { color: "#ffeedd", font: "serif" } } } } } });
  const { container } = render(<PlayerShell project={project} editorPreview={{ autoStart: true }} />);
  expect(screen.getByRole("group", { name: "这封来信，你想怎样回应？" })).toBeInTheDocument(); expect(container.querySelector("#player-choice-prompt")).not.toBeVisible();
  const numbers = container.querySelectorAll<HTMLElement>("[data-reading-object=choiceNumber]"); expect([...numbers].map(row => row.textContent)).toEqual(["A", "B"]); expect(numbers[0]?.style.width).toBe("44px"); expect(numbers[0]?.style.getPropertyValue("--reading-color")).toBe("#ffeedd");
  fireEvent.keyDown(window, { key: "2" }); expect(screen.getByText("外观片段预览完成")).toBeVisible();
});
it("uses state-aware authored hints on the actual reader and preserves its advance action", async () => {
  const { readingIndicatorLabel, readingChoiceNumber } = await import("../../player-shell/src/PlayerReadingIndicator");
  const skin = { ...defaultWebPlayerSkin(), readingObjects: { indicator: { indicator: { ...DEFAULT_WEB_READING_INDICATOR, label: "翻开下一页", symbol: "◆", motion: "bounce" as const, period: 900 } } } };
  expect(readingIndicatorLabel(skin, false, false, false)).toBe(DEFAULT_WEB_READING_INDICATOR.revealingLabel); expect(readingIndicatorLabel(skin, true, true, true)).toBe(DEFAULT_WEB_READING_INDICATOR.unreadLabel); expect(readingIndicatorLabel(skin, true, false, true)).toBe(DEFAULT_WEB_READING_INDICATOR.autoLabel);
  expect([25, 26, 27].map(index => readingChoiceNumber(index, "letters"))).toEqual(["Z", "AA", "AB"]);
  const project = applyWebPlayerAppearance(skinPreviewProject(fresh(), "reading", "hint_reader")!, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin });
  const { container } = render(<PlayerShell project={project} editorPreview={{ autoStart: true }} />);
  const hint = container.querySelector<HTMLElement>("i[data-reading-object=indicator]")!; expect(hint).toHaveTextContent("翻开下一页"); expect(hint).toHaveAttribute("data-indicator-motion", "bounce"); expect(hint.style.getPropertyValue("--reading-indicator-period")).toBe("900ms"); expect(screen.getByRole("button", { name: "继续下一句" })).toHaveAttribute("aria-description", "翻开下一页");
  fireEvent.click(screen.getByRole("button", { name: "继续下一句" })); expect(screen.getByText("外观片段预览完成")).toBeVisible();
});
it("keeps a speaker identity during consecutive lines and replays its entrance when the speaker changes", () => {
  const base = fresh(), scene = base.scenes[0]!;
  const project = { ...base, characters: { ...base.characters, characters: [{ id: "first", displayName: "小雨" }, { id: "second", displayName: "小晴" }] }, scripts: { [scene.id]: { ...base.scripts[scene.id]!, statements: [{ id: "one", kind: "dialogue", speakerId: "first", textId: "text_one", text: "第一句" }, { id: "two", kind: "dialogue", speakerId: "first", textId: "text_two", text: "第二句" }, { id: "three", kind: "dialogue", speakerId: "second", textId: "text_three", text: "换一个人说话" }, { id: "end", kind: "end", endingName: "结束" }] } } };
  const styled = applyWebPlayerAppearance(project, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), readingObjects: { name: { entrance: "rise" } } } });
  const { container } = render(<PlayerShell project={styled} editorPreview={{ autoStart: true }} />);
  const identity = container.querySelector('[data-reading-object="name"]'); fireEvent.click(screen.getByRole("button", { name: "继续下一句" })); expect(container.querySelector('[data-reading-object="name"]')).toBe(identity);
  fireEvent.click(screen.getByRole("button", { name: "继续下一句" })); expect(screen.getByText("小晴")).toBeVisible(); expect(container.querySelector('[data-reading-object="name"]')).not.toBe(identity);
});
it("renders a compileable name example without adding characters or dialogue to the authored project", () => {
  const original = fresh(), preview = skinPreviewProject(original, "reading", "preview_name", "name")!;
  expect(compileProject(preview, "release").ok).toBe(true); expect(original.characters.characters).toHaveLength(0); expect(preview.characters.characters).toHaveLength(1);
  const project = applyWebPlayerAppearance(preview, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), readingObjects: { dialogue: { appearance: { normal: { color: "#bbddff", font: "sans" } } }, name: { appearance: { normal: { color: "#ffeecc", font: "inherit" } }, entrance: "scale", duration: 600 } } } });
  const { container } = render(<PlayerShell project={project} editorPreview={{ autoStart: true, readingObject: { target: "name", state: "normal" } }} />);
  expect(screen.getByText("来信者")).toBeVisible(); const name = container.querySelector<HTMLElement>('[data-reading-object="name"]')!;
  expect(name.style.getPropertyValue("--reading-color")).toBe("#ffeecc"); expect(name.style.getPropertyValue("--reading-font")).toBe("var(--skin-font-name)"); expect(name).toHaveAttribute("data-reading-entrance", "scale"); expect(name.style.getPropertyValue("--reading-duration")).toBe("600ms");
  expect(container.querySelector("main")).toHaveAttribute("data-player-muted", "true");
});
it("previews every choice state without firing branches and allows actual choices in ordinary play", () => {
  const original = fresh(), preview = skinPreviewProject(original, "choice", "preview_choice")!;
  expect(compileProject(preview, "release").ok).toBe(true); expect(original.scripts).not.toEqual(preview.scripts);
  const project = applyWebPlayerAppearance(preview, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), readingObjects: { choice: { appearance: { normal: { font: "serif", background: "#123456" }, selected: { borderWidth: 3 }, hover: { background: "#345678" }, disabled: { opacity: 35 } }, entrance: "rise", stagger: { enabled: true, delay: 180, order: "reverse" } } } } });
  for (const state of ["selected", "hover", "pressed", "disabled"] as const) {
    const { unmount, container } = render(<PlayerShell project={project} editorPreview={{ autoStart: true, readingObject: { target: "choice", state } }} />);
    const option = screen.getByRole("button", { name: /现在就去约定的站台/u }); expect(option).toHaveAttribute("data-reading-preview-state", state); fireEvent.click(option); fireEvent.keyDown(window, { key: "Enter" }); fireEvent.keyDown(window, { key: "2" }); expect(container.querySelector(".player-choice")).toBeInTheDocument(); unmount();
  }
  const { container } = render(<PlayerShell project={project} editorPreview={{ autoStart: true }} />);
  const option = screen.getByRole("button", { name: /现在就去约定的站台/u }); expect(option).not.toBeDisabled(); fireEvent.keyDown(option, { key: "ArrowDown" }); expect(container.querySelector(".player-choice")).toHaveAttribute("data-reading-sequence-ready", "true"); expect(screen.getByRole("button", { name: /把心意写进下一封信/u })).toHaveFocus(); fireEvent.click(option); expect(container.querySelector(".player-choice")).toBeNull(); expect(screen.getByText("外观片段预览完成")).toBeVisible();
});
