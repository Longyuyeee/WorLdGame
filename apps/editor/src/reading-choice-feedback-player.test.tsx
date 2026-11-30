import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { applyWebPlayerAppearance, createProjectTemplate, defaultWebPlayerSkin, DEFAULT_WEB_PLAYER_APPEARANCE, defaultWebLayoutMotionCue, type WebLayoutComponentMotion } from "@world-studio/project-domain";
import { withProjectSettings } from "@world-studio/gal-settings";
import { PlayerShell } from "../../player-shell/src/PlayerShell";
import { skinPreviewProject } from "./player-skin-preview";

const originalAnimate = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "animate");
afterEach(() => { vi.restoreAllMocks(); if (originalAnimate) Object.defineProperty(HTMLElement.prototype, "animate", originalAnimate); else Reflect.deleteProperty(HTMLElement.prototype, "animate"); });
function animationHost() {
  vi.spyOn(document, "hidden", "get").mockReturnValue(false); vi.spyOn(document, "hasFocus").mockReturnValue(false);
  const animations: { target: HTMLElement; options: KeyframeAnimationOptions; cancel: ReturnType<typeof vi.fn>; finish: () => void }[] = [];
  Object.defineProperty(HTMLElement.prototype, "animate", { configurable: true, value: vi.fn(function(this: HTMLElement, _frames: Keyframe[], options: KeyframeAnimationOptions) {
    let finish!: () => void, reject!: (error: Error) => void; const finished = new Promise<void>((yes, no) => { finish = yes; reject = no; });
    const cancel = vi.fn(() => reject(Error("cancelled"))); animations.push({ target: this, options, cancel, finish }); return { finished, cancel } as unknown as Animation;
  }) }); return animations;
}
const feedback: WebLayoutComponentMotion = { hover: { ...defaultWebLayoutMotionCue("hover", "custom"), finish: "hold" }, click: defaultWebLayoutMotionCue("click", "press"), exit: defaultWebLayoutMotionCue("exit", "sink") };
function project(motion = feedback, reduce = false) {
  const original = skinPreviewProject(createProjectTemplate("选项反馈", "018f08d8-71a1-7bc2-a627-2f4a843ee461"), "choice", "feedback_player")!;
  return applyWebPlayerAppearance({ ...original, settings: withProjectSettings(original.settings, { accessibility: { reduceMotion: reduce } }) }, { ...DEFAULT_WEB_PLAYER_APPEARANCE, skin: { ...defaultWebPlayerSkin(), readingObjects: { choice: { feedback: motion } } } });
}
const normal = { autoStart: true, readingObject: { target: "choice" as const, state: "normal" as const } };
function pointer(target: Element, type: string, pointerType = "mouse", relatedTarget: Element | null = null) { const event = new Event(type, { bubbles: true }); Object.defineProperties(event, { pointerType: { value: pointerType }, relatedTarget: { value: relatedTarget } }); fireEvent(target, event); }
it("shares hover ownership between pointer and keyboard focus and skips touch hover", async () => {
  const animations = animationHost(), view = render(<PlayerShell project={project()} editorPreview={normal} />), option = screen.getByRole("button", { name: /现在就去/u });
  pointer(option, "pointerover"); expect(animations).toHaveLength(1); fireEvent.focusIn(option); expect(animations).toHaveLength(1); await act(async () => animations[0]!.finish());
  pointer(option, "pointerout"); expect(animations[0]!.cancel).not.toHaveBeenCalled(); fireEvent.focusOut(option); expect(animations[0]!.cancel).toHaveBeenCalledOnce();
  pointer(option, "pointerdown", "touch"); pointer(option, "pointerover", "touch"); fireEvent.focusIn(option); expect(animations).toHaveLength(1); view.unmount();
});
it.each(["pointer", "keyboard"])("commits the %s branch immediately while its noninteractive confirmation and exit continue visually", async source => {
  const animations = animationHost(), view = render(<PlayerShell project={project()} editorPreview={normal} />);
  if (source === "pointer") fireEvent.click(screen.getByRole("button", { name: /现在就去/u })); else fireEvent.keyDown(window, { key: "2" });
  expect(screen.getByText("外观片段预览完成")).toBeVisible(); expect(screen.queryByRole("button", { name: /现在就去/u })).toBeNull();
  const layer = view.container.querySelector<HTMLElement>(".player-choice-exit-layer")!; expect(layer).toHaveAttribute("aria-hidden", "true"); expect(layer.inert).toBe(true); expect(layer.querySelector("[id]")).toBeNull();
  const confirmation = animations.find(row => row.target.closest(".player-choice-exit-layer") && row.options.id === "layout-click")!; expect(confirmation).toBeDefined();
  await act(async () => confirmation.finish()); const exit = animations.find(row => row.target.closest(".player-choice-exit-layer") && row.options.id === "layout-exit")!; expect(exit).toBeDefined();
  await act(async () => exit.finish()); expect(view.container.querySelector(".player-choice-exit-layer")).toBeNull();
});
it("isolates composed exit previews from pointer and keyboard and restores ordinary choice operation", () => {
  animationHost(); const value = project(), view = render(<PlayerShell project={value} editorPreview={{ ...normal, readingObject: { ...normal.readingObject, motionPreview: { phase: "exit", serial: 1 } } }} />);
  fireEvent.click(screen.getByRole("button", { name: /现在就去/u, hidden: true })); fireEvent.keyDown(window, { key: "2" }); expect(view.container.querySelector(".player-choice-exit-layer")).toBeNull(); expect(view.container.querySelector(".player-choice")).toHaveAttribute("inert"); expect(screen.queryByText("外观片段预览完成")).toBeNull();
  view.rerender(<PlayerShell project={value} editorPreview={normal} />); fireEvent.keyDown(window, { key: "1" }); expect(screen.getByText("外观片段预览完成")).toBeVisible();
});
it("honors reduced motion, input permissions and animation failure without delaying gameplay", async () => {
  const animations = animationHost(), value = project(feedback, true), reduced = render(<PlayerShell project={value} editorPreview={normal} />); fireEvent.click(screen.getByRole("button", { name: /现在就去/u })); expect(animations).toHaveLength(0); expect(reduced.container.querySelector(".player-choice-exit-layer")).toBeNull(); expect(screen.getByText("外观片段预览完成")).toBeVisible(); reduced.unmount();
  const base = project(), blocked = { ...base, settings: withProjectSettings(base.settings, { input: { pointerAdvance: false } }) }, view = render(<PlayerShell project={blocked} editorPreview={normal} />);
  fireEvent.click(screen.getByRole("button", { name: /现在就去/u })); expect(view.container.querySelector(".player-choice-exit-layer")).toBeNull(); expect(screen.queryByText("外观片段预览完成")).toBeNull();
  vi.mocked(HTMLElement.prototype.animate).mockImplementation(() => { throw Error("unsupported animation"); }); await act(async () => fireEvent.keyDown(window, { key: "1" })); expect(screen.getByText("外观片段预览完成")).toBeVisible(); expect(view.container.querySelector(".player-choice-exit-layer")).toBeNull();
});
it("cancels visual layers when the host is suspended", () => {
  const animations = animationHost(), value = project(), view = render(<PlayerShell project={value} editorPreview={normal} />); fireEvent.keyDown(window, { key: "1" }); expect(view.container.querySelector(".player-choice-exit-layer")).not.toBeNull();
  const visual = animations.filter(row => row.target.closest(".player-choice-exit-layer")); expect(visual.length).toBeGreaterThan(0);
  view.rerender(<PlayerShell project={value} hostActivity="suspended" editorPreview={normal} />); expect(view.container.querySelector(".player-choice-exit-layer")).toBeNull(); expect(visual.every(row => row.cancel.mock.calls.length > 0)).toBe(true);
});
it("ignores repeated confirmation only while it is running and can restart a held result", async () => {
  const animations = animationHost(), base = project({ click: { ...feedback.click!, finish: "hold", retrigger: "ignore" } }), blocked = { ...base, settings: withProjectSettings(base.settings, { input: { pointerAdvance: false } }) };
  render(<PlayerShell project={blocked} editorPreview={normal} />); const option = screen.getByRole("button", { name: /现在就去/u });
  fireEvent.click(option); fireEvent.click(option); expect(animations).toHaveLength(1); await act(async () => animations[0]!.finish()); fireEvent.click(option); expect(animations).toHaveLength(2); expect(animations[0]!.cancel).toHaveBeenCalledOnce(); expect(screen.queryByText("外观片段预览完成")).toBeNull();
});
