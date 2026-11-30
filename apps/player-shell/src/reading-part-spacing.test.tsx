import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, defaultWebPlayerSkin, DEFAULT_WEB_PLAYER_APPEARANCE } from "@world-studio/project-domain";
import { PlayerShell } from "./PlayerShell";
const base = createProjectTemplate("局部字距", "018f08d8-71a1-7bc2-a627-2f4a843ee548"), scene = base.scenes[0]!, project = applyWebPlayerAppearance({ ...base, scripts: { [scene.id]: { ...base.scripts[scene.id]!, statements: [{ id: "line", kind: "narration", textId: "text", text: "月光来了" }, { id: "end", kind: "end", endingName: "结束" }] } } }, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), readingObjects: { text: { reveal: { effect: "custom", interval: 100, duration: 500, phrases: [{ id: "revealphrase_moon", enabled: true, match: "all", parts: [{ text: "月光", value: { at: 1000, letterSpacing: .12, fontScale: 125, stroke: { width: .6, color: "#243148" }, shadow: { x: 3, y: -2, blur: 18, color: "#ffaa66", opacity: 35 } } }] }] } } } } });
it("renders bounded local em spacing and decoration in the real muted player without changing surrounding text or reveal timing", () => {
  const view = render(<PlayerShell project={project} editorPreview={{ autoStart: true, readingObject: { target: "text", state: "normal", revealSample: 1200 } }} />);
  expect(view.container.querySelector("main")).toHaveAttribute("data-player-muted", "true"); const local = view.container.querySelector<HTMLElement>('[data-reading-reveal-phrase="revealphrase_moon"]')!, ink = local.querySelector(".player-reading-ink")!;
  expect(ink).toHaveStyle({ letterSpacing: "0.12em", fontSize: "1.25em", WebkitTextStroke: "0.6px #243148", textShadow: "3px -2px 18px rgba(255,170,102,0.35)" }); expect(local.style.getPropertyValue("--reading-glyph-delay")).toBe("-200ms"); expect(view.container.querySelector('[data-reading-reveal-group="1"] .player-reading-ink')).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "继续下一句" })); expect(screen.queryByText("结束")).toBeNull();
});
