import { act, fireEvent, render } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { defaultWebLayoutMotionCue, defaultWebPageLayout, type WebLayoutComponentMotion, type WebLayoutVisualState, type WebLayoutComponent } from "@world-studio/project-domain";
import { useLayoutComponentMotion } from "./use-layout-component-motion";
import { PlayerLayoutComponents } from "./PlayerLayout";

const originalAnimate = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "animate");
afterEach(() => { vi.restoreAllMocks(); if (originalAnimate) Object.defineProperty(HTMLElement.prototype, "animate", originalAnimate); else Reflect.deleteProperty(HTMLElement.prototype, "animate"); });
function animationHost() {
  vi.spyOn(document, "hidden", "get").mockReturnValue(false);
  const animations: { target: HTMLElement; frames: Keyframe[]; options: KeyframeAnimationOptions; cancel: ReturnType<typeof vi.fn>; finish: () => void }[] = [];
  Object.defineProperty(HTMLElement.prototype, "animate", { configurable: true, writable: true, value: vi.fn(function(this: HTMLElement, frames: Keyframe[], options: KeyframeAnimationOptions) {
    let resolve!: () => void, reject!: (reason: Error) => void;
    const finished = new Promise<void>((yes, no) => { resolve = yes; reject = no; });
    const cancel = vi.fn(() => reject(new Error("cancelled")));
    const entry = { target: this, frames: frames as Keyframe[], options: options as KeyframeAnimationOptions, cancel, finish: resolve }; animations.push(entry);
    return { finished, cancel } as unknown as Animation;
  }) });
  return animations;
}
const motion = { entrance: defaultWebLayoutMotionCue("entrance", "rise"), emphasis: { ...defaultWebLayoutMotionCue("emphasis", "pulse"), repeats: 3 }, hover: defaultWebLayoutMotionCue("hover", "lift") };
it("isolates a selected effect from its looping group, suppresses actions and restores real controls", async () => {
  const animations = animationHost(), action = vi.fn(), cue = { ...motion.emphasis, loop: true, mode: "parallel" as const, effectId: "effect_1", effectName: "呼吸", effectEnabled: true, effects: [{ ...defaultWebLayoutMotionCue("emphasis", "glow"), id: "effect_2", name: "发光", enabled: true }] };
  const component: WebLayoutComponent = { id: "layout_1", kind: "button", text: "设置", action: "preferences", assetId: "", fit: "contain", desktop: defaultWebPageLayout("title").desktop.primary, mobile: null, motion: { entrance: motion.entrance, emphasis: cue } };
  const props = { rows: [{ component, inline: false, rect: { left: 0, top: 0, width: 200, height: 44 } }], media: [], disabled: false, actionEnabled: () => true, onAction: action };
  const view = render(<PlayerLayoutComponents {...props} statePreview={{ componentId: component.id, state: "normal", motionPreview: { phase: "emphasis", effectId: "effect_2", serial: 1 } }} />);
  expect(animations).toHaveLength(1); expect(animations[0]!.frames[1]).toHaveProperty("filter"); expect(animations[0]!.options.iterations).toBe(2); expect(view.container.firstChild).toHaveAttribute("inert");
  fireEvent.click(view.getByText("设置")); expect(action).not.toHaveBeenCalled(); await act(async () => animations[0]!.finish()); expect(animations).toHaveLength(1);
  view.rerender(<PlayerLayoutComponents {...props} statePreview={{ componentId: component.id, state: "normal", motionPreview: { phase: "emphasis", serial: 2 } }} />); expect(animations).toHaveLength(3);
  view.rerender(<PlayerLayoutComponents {...props} reducedMotion statePreview={{ componentId: component.id, state: "normal", motionPreview: { phase: "emphasis", serial: 2 } }} />); expect(animations.slice(1).every(row => row.cancel.mock.calls.length === 1)).toBe(true);
  view.rerender(<PlayerLayoutComponents {...props} />); fireEvent.click(view.getByText("设置")); expect(action).toHaveBeenCalledOnce(); expect(view.container.firstChild).not.toHaveAttribute("inert");
});
function Host({ value = motion, enabled = true, state = "normal", action = () => {} }: { value?: WebLayoutComponentMotion; enabled?: boolean; state?: WebLayoutVisualState; action?: () => void }) {
  const ref = useRef<HTMLDivElement>(null); useLayoutComponentMotion(ref, value, enabled, state);
  return <div ref={ref} data-testid="motion"><button onClick={action}>原按钮</button></div>;
}
function pointer(element: Element, type: string, pointerType: string) { const event = new Event(type, { bubbles: true }); Object.defineProperty(event, "pointerType", { value: pointerType }); fireEvent(element, event); }
it("keeps entrance results beneath later emphasis and cleans all retained phases when hidden", async () => {
  const animations = animationHost(), entrance = { ...defaultWebLayoutMotionCue("entrance", "custom"), finish: "hold" as const }, view = render(<Host value={{ entrance, emphasis: motion.emphasis }} />), root = view.getByTestId("motion");
  await act(async () => animations[0]!.finish()); expect(animations[0]!.cancel).not.toHaveBeenCalled(); expect(root).toHaveAttribute("data-layout-motion-held", "entrance"); expect(root).toHaveAttribute("data-layout-motion-playing", "emphasis");
  await act(async () => animations[1]!.finish()); expect(root).not.toHaveAttribute("data-layout-motion-playing"); expect(root).toHaveAttribute("data-layout-motion-held", "entrance");
  vi.spyOn(document, "hidden", "get").mockReturnValue(true); fireEvent(document, new Event("visibilitychange")); expect(animations[0]!.cancel).toHaveBeenCalledOnce(); expect(root).not.toHaveAttribute("data-layout-motion-held");
});
it("toggles a finished held emphasis off and replays it on the next activation", async () => {
  const animations = animationHost(), action = vi.fn(), emphasis = { ...defaultWebLayoutMotionCue("emphasis", "custom"), finish: "hold" as const, trigger: "click" as const, retrigger: "toggle" as const }, view = render(<Host value={{ emphasis }} action={action} />), root = view.getByTestId("motion"), button = view.getByRole("button");
  fireEvent.click(button); await act(async () => animations[0]!.finish()); expect(root).toHaveAttribute("data-layout-motion-held", "emphasis"); expect(root).not.toHaveAttribute("data-layout-motion-playing");
  fireEvent.click(button); expect(root).not.toHaveAttribute("data-layout-motion-held"); expect(animations).toHaveLength(1); expect(animations[0]!.cancel).toHaveBeenCalledOnce(); fireEvent.click(button); expect(animations).toHaveLength(2); expect(action).toHaveBeenCalledTimes(3);
  view.rerender(<Host value={{ emphasis }} enabled={false} />); expect(animations[1]!.cancel).toHaveBeenCalledOnce(); expect(root).not.toHaveAttribute("data-layout-motion-held");
});
it("retains hover feedback only while pointer or keyboard focus remains and cleans on unmount", async () => {
  const animations = animationHost(), value = { hover: { ...defaultWebLayoutMotionCue("hover", "custom"), finish: "hold" as const } }, view = render(<Host value={value} />), root = view.getByTestId("motion"), button = view.getByRole("button");
  pointer(root, "pointerenter", "mouse"); fireEvent.focusIn(button); await act(async () => animations[0]!.finish()); expect(root).toHaveAttribute("data-layout-motion-held", "hover"); pointer(root, "pointerleave", "mouse"); expect(animations[0]!.cancel).not.toHaveBeenCalled(); fireEvent.focusOut(button); expect(animations[0]!.cancel).toHaveBeenCalledOnce();
  pointer(root, "pointerenter", "mouse"); await act(async () => animations[1]!.finish()); view.unmount(); expect(animations[1]!.cancel).toHaveBeenCalledOnce();
});
it("runs entrance before finite emphasis, preserving their own delay and restoring natural styles", async () => {
  const animations = animationHost(), view = render(<Host />), root = view.getByTestId("motion");
  expect(animations).toHaveLength(1); expect(animations[0]!.options).toMatchObject({ id: "layout-entrance", duration: 550, fill: "backwards" });
  await act(async () => animations[0]!.finish()); expect(animations).toHaveLength(2);
  expect(animations[1]!.options).toMatchObject({ id: "layout-emphasis", delay: 200, iterations: 3 }); expect(root).toHaveAttribute("data-layout-motion-playing", "emphasis");
  await act(async () => animations[1]!.finish()); expect(root).not.toHaveAttribute("data-layout-motion-playing"); expect(root.style.transform).toBe(""); expect(animations.every(row => row.cancel.mock.calls.length === 1)).toBe(true);
});
it("lets hover interrupt entrance, deduplicates pointer/focus and never delays a button action", async () => {
  const animations = animationHost(), action = vi.fn(), view = render(<Host action={action} />), root = view.getByTestId("motion"), button = view.getByRole("button");
  pointer(root, "pointerenter", "mouse"); expect(animations[0]!.cancel).toHaveBeenCalledOnce(); expect(animations[1]!.options.id).toBe("layout-hover"); expect(animations[1]!.target).toBe(button);
  fireEvent.focusIn(button); expect(animations).toHaveLength(2); pointer(root, "pointerleave", "mouse"); expect(animations[1]!.cancel).not.toHaveBeenCalled();
  fireEvent.click(button); expect(action).toHaveBeenCalledOnce(); expect(animations[1]!.cancel).toHaveBeenCalledOnce();
  await act(async () => animations[0]!.finish()); expect(animations).toHaveLength(2); expect(root).not.toHaveAttribute("data-layout-motion-playing");
});
it("keeps touch activation immediate and provides keyboard focus feedback", () => {
  const animations = animationHost(), action = vi.fn(), view = render(<Host value={{ hover: motion.hover }} action={action} />), root = view.getByTestId("motion"), button = view.getByRole("button");
  pointer(root, "pointerenter", "touch"); pointer(button, "pointerdown", "touch"); fireEvent.focusIn(button); fireEvent.click(button); expect(animations).toHaveLength(0); expect(action).toHaveBeenCalledOnce();
  fireEvent.keyDown(document, { key: "Tab" }); fireEvent.focusIn(button); expect(animations).toHaveLength(1); fireEvent.focusOut(button); expect(animations[0]!.cancel).toHaveBeenCalledOnce();
});
it("cancels on reduced/disabled state, hidden document and unmount without starting delayed emphasis", async () => {
  const animations = animationHost(), view = render(<Host enabled={false} />); expect(animations).toHaveLength(0);
  view.rerender(<Host />); expect(animations).toHaveLength(1); view.rerender(<Host enabled={false} />); expect(animations[0]!.cancel).toHaveBeenCalledOnce();
  await act(async () => animations[0]!.finish()); expect(animations).toHaveLength(1);
  view.rerender(<Host />); vi.spyOn(document, "hidden", "get").mockReturnValue(true); fireEvent(document, new Event("visibilitychange")); expect(animations[1]!.cancel).toHaveBeenCalledOnce();
  await act(async () => animations[1]!.finish()); expect(animations).toHaveLength(2); view.unmount();
});
it("previews hover without auto entrance/emphasis and falls back to a static component when animation is unavailable", () => {
  const animations = animationHost(), view = render(<Host state="hover" />); expect(animations).toHaveLength(1); expect(animations[0]!.options.id).toBe("layout-hover");
  view.rerender(<Host state="disabled" />); expect(animations[0]!.cancel).toHaveBeenCalledOnce(); expect(animations).toHaveLength(1); view.unmount();
  Object.defineProperty(HTMLElement.prototype, "animate", { configurable: true, value: undefined }); const action = vi.fn(); const plain = render(<Host action={action} />); fireEvent.click(plain.getByRole("button")); expect(action).toHaveBeenCalledOnce();
});
it("restarts equal local IDs on a different page and cancels when hidden or reduction is enabled", () => {
  const animations = animationHost(), component: WebLayoutComponent = { id: "layout_1", kind: "button", text: "按钮", assetId: "", fit: "contain", action: "preferences", desktop: defaultWebPageLayout("title").desktop.primary, mobile: null, motion };
  const props = { rows: [{ component, rect: { left: 0, top: 0, width: 100, height: 44 }, inline: false }], media: [], disabled: false, actionEnabled: () => true, onAction: vi.fn() };
  const view = render(<PlayerLayoutComponents {...props} scope="title" />); expect(animations).toHaveLength(1);
  view.rerender(<PlayerLayoutComponents {...props} scope="reading" />); expect(animations).toHaveLength(2); expect(animations[0]!.cancel).toHaveBeenCalledOnce();
  view.rerender(<PlayerLayoutComponents {...props} scope="reading" reducedMotion />); expect(animations[1]!.cancel).toHaveBeenCalledOnce(); expect(animations).toHaveLength(2);
  view.rerender(<PlayerLayoutComponents {...props} scope="reading" rows={[]} />); expect(view.queryByRole("button")).toBeNull();
});
it("keeps a continuous background through hover, click replacement and late feedback completion", async () => {
  const animations = animationHost(), action = vi.fn(), value = { ...motion, emphasis: { ...motion.emphasis, loop: true }, click: defaultWebLayoutMotionCue("click", "press") };
  const view = render(<Host value={value} action={action} />), root = view.getByTestId("motion"), button = view.getByRole("button");
  await act(async () => animations[0]!.finish()); expect(animations[1]!.options.iterations).toBe(Infinity);
  pointer(root, "pointerenter", "mouse"); expect(animations[2]!.options.id).toBe("layout-hover"); expect(animations[1]!.cancel).not.toHaveBeenCalled();
  fireEvent.click(button); expect(action).toHaveBeenCalledOnce(); expect(animations[2]!.cancel).toHaveBeenCalledOnce(); expect(animations[3]!.target).toBe(button); expect(animations[3]!.options.id).toBe("layout-click");
  fireEvent.click(button); expect(action).toHaveBeenCalledTimes(2); expect(animations[3]!.cancel).toHaveBeenCalledOnce();
  await act(async () => animations[3]!.finish()); expect(root).toHaveAttribute("data-layout-motion-feedback", "click"); expect(animations[1]!.cancel).not.toHaveBeenCalled();
  pointer(root, "pointerleave", "mouse"); expect(animations[4]!.cancel).not.toHaveBeenCalled();
  await act(async () => animations[4]!.finish()); expect(root).toHaveAttribute("data-layout-motion-playing", "emphasis");
  view.unmount(); expect(animations[1]!.cancel).toHaveBeenCalledOnce();
});
it("cancels continuous work while hidden and resumes only the loop when the document returns", async () => {
  const animations = animationHost(), value = { entrance: motion.entrance, emphasis: { ...motion.emphasis, loop: true } }, view = render(<Host value={value} />), root = view.getByTestId("motion");
  vi.spyOn(document, "hidden", "get").mockReturnValue(true); fireEvent(document, new Event("visibilitychange"));
  await act(async () => animations[0]!.finish()); expect(animations).toHaveLength(1); expect(root).not.toHaveAttribute("data-layout-motion-playing");
  vi.spyOn(document, "hidden", "get").mockReturnValue(false); fireEvent(document, new Event("visibilitychange"));
  expect(animations[1]!.options).toMatchObject({ id: "layout-emphasis", iterations: Infinity, delay: 200 });
  view.rerender(<Host value={value} enabled={false} />); expect(animations[1]!.cancel).toHaveBeenCalledOnce(); expect(root).not.toHaveAttribute("data-layout-motion-background");
});
it("previews one click without an action or automatic entrance/loop, then cancels on state change", () => {
  const animations = animationHost(), action = vi.fn(), value = { ...motion, emphasis: { ...motion.emphasis, loop: true }, click: defaultWebLayoutMotionCue("click", "glow") };
  const view = render(<Host value={value} state="pressed" action={action} />); expect(animations).toHaveLength(1); expect(animations[0]!.options).toMatchObject({ id: "layout-click", iterations: 1 });
  expect(action).not.toHaveBeenCalled(); view.rerender(<Host value={value} state="disabled" action={action} />); expect(animations[0]!.cancel).toHaveBeenCalledOnce();
});
it("dispatches touch and keyboard actions immediately while reduced motion leaves a functional static button", () => {
  const animations = animationHost(), onAction = vi.fn(), component: WebLayoutComponent = { id: "layout_1", kind: "button", text: "即时操作", assetId: "", fit: "contain", action: "preferences", desktop: defaultWebPageLayout("title").desktop.primary, mobile: null, motion: { emphasis: { ...motion.emphasis, loop: true }, hover: motion.hover, click: { ...defaultWebLayoutMotionCue("click", "press"), delay: 5000 } } };
  const props = { rows: [{ component, rect: { left: 0, top: 0, width: 100, height: 44 }, inline: false }], media: [], disabled: false, actionEnabled: () => true, onAction };
  const view = render(<PlayerLayoutComponents {...props} />), button = view.getByRole("button");
  pointer(button, "pointerdown", "touch"); fireEvent.focusIn(button); fireEvent.click(button, { detail: 1 }); expect(onAction).toHaveBeenCalledOnce(); expect(onAction.mock.lastCall![2]).toBe("touch");
  expect(animations.at(-1)!.options).toMatchObject({ id: "layout-click", delay: 5000 });
  fireEvent.click(button, { detail: 0 }); expect(onAction).toHaveBeenCalledTimes(2); expect(onAction.mock.lastCall![2]).toBe("keyboard");
  const count = animations.length; view.rerender(<PlayerLayoutComponents {...props} reducedMotion />); fireEvent.click(button); expect(onAction).toHaveBeenCalledTimes(3); expect(animations).toHaveLength(count);
});
it("starts hover emphasis once across pointer and focus, layers feedback, and stops only after both leave", async () => {
  const animations = animationHost(), value: WebLayoutComponentMotion = { entrance: motion.entrance, emphasis: { ...motion.emphasis, trigger: "hover" }, hover: motion.hover };
  const view = render(<Host value={value} />), root = view.getByTestId("motion"), button = view.getByRole("button");
  await act(async () => animations[0]!.finish()); expect(animations).toHaveLength(1);
  pointer(root, "pointerenter", "mouse"); const emphasis = animations[1]!; expect(emphasis.options).toMatchObject({ id: "layout-emphasis", iterations: 3 }); expect(animations[2]!.options.id).toBe("layout-hover"); expect(emphasis.cancel).not.toHaveBeenCalled();
  fireEvent.focusIn(button); expect(animations).toHaveLength(3); pointer(root, "pointerleave", "mouse"); expect(emphasis.cancel).not.toHaveBeenCalled();
  fireEvent.focusOut(button); expect(emphasis.cancel).toHaveBeenCalledOnce(); pointer(root, "pointerenter", "mouse"); expect(animations[3]!.options.id).toBe("layout-emphasis");
  await act(async () => emphasis.finish()); expect(root).toHaveAttribute("data-layout-motion-background", "emphasis");
});
it("stops an automatic sequence on activation before entrance ends and does not revive it on visibility return", async () => {
  const animations = animationHost(), action = vi.fn(), value: WebLayoutComponentMotion = { ...motion, emphasis: { ...motion.emphasis, loop: true, stopOn: "click" } };
  const view = render(<Host value={value} action={action} />); fireEvent.click(view.getByRole("button")); expect(action).toHaveBeenCalledOnce(); expect(animations[0]!.cancel).toHaveBeenCalledOnce();
  await act(async () => animations[0]!.finish()); expect(animations).toHaveLength(1);
  vi.spyOn(document, "hidden", "get").mockReturnValue(true); fireEvent(document, new Event("visibilitychange")); vi.spyOn(document, "hidden", "get").mockReturnValue(false); fireEvent(document, new Event("visibilitychange")); expect(animations).toHaveLength(1);
  view.unmount(); render(<Host value={value} />); expect(animations[1]!.options.id).toBe("layout-entrance");
});
it.each(["restart", "ignore", "toggle"] as const)("handles %s click emphasis without delaying or suppressing button actions", async retrigger => {
  const animations = animationHost(), action = vi.fn(), value: WebLayoutComponentMotion = { emphasis: { ...motion.emphasis, loop: true, trigger: "click", retrigger } };
  const view = render(<Host value={value} action={action} />), button = view.getByRole("button"), root = view.getByTestId("motion"); expect(animations).toHaveLength(0);
  fireEvent.click(button); expect(animations).toHaveLength(1); fireEvent.click(button); expect(action).toHaveBeenCalledTimes(2);
  if (retrigger === "ignore") { expect(animations).toHaveLength(1); expect(animations[0]!.cancel).not.toHaveBeenCalled(); }
  else {
    expect(animations[0]!.cancel).toHaveBeenCalledOnce();
    if (retrigger === "toggle") { expect(root).not.toHaveAttribute("data-layout-motion-background"); fireEvent.click(button); }
    expect(animations).toHaveLength(2); await act(async () => animations[0]!.finish()); expect(root).toHaveAttribute("data-layout-motion-background", "emphasis");
  }
});
it("ignores repeated visual clicks while still executing every touch or keyboard activation", () => {
  const animations = animationHost(), action = vi.fn(), value: WebLayoutComponentMotion = { emphasis: { ...motion.emphasis, loop: true, trigger: "hover" }, click: { ...defaultWebLayoutMotionCue("click", "press"), retrigger: "ignore" } };
  const view = render(<Host value={value} action={action} />), root = view.getByTestId("motion"), button = view.getByRole("button");
  pointer(root, "pointerenter", "touch"); pointer(button, "pointerdown", "touch"); fireEvent.focusIn(button); expect(animations).toHaveLength(0);
  fireEvent.click(button); fireEvent.click(button); expect(action).toHaveBeenCalledTimes(2); expect(animations).toHaveLength(1); expect(animations[0]!.options.id).toBe("layout-click");
  fireEvent.keyDown(document, { key: "Tab" }); fireEvent.focusIn(button); expect(animations[1]!.options.id).toBe("layout-emphasis"); expect(animations[0]!.cancel).not.toHaveBeenCalled();
});
it("requires a fresh interactive trigger after visibility loss and respects explicit leave stops", () => {
  const animations = animationHost(), value: WebLayoutComponentMotion = { emphasis: { ...motion.emphasis, loop: true, trigger: "click", stopOn: "leave" } };
  const view = render(<Host value={value} />), button = view.getByRole("button"), root = view.getByTestId("motion"); fireEvent.click(button);
  vi.spyOn(document, "hidden", "get").mockReturnValue(true); fireEvent(document, new Event("visibilitychange")); vi.spyOn(document, "hidden", "get").mockReturnValue(false); fireEvent(document, new Event("visibilitychange"));
  expect(animations).toHaveLength(1); fireEvent.click(button); expect(animations).toHaveLength(2); pointer(root, "pointerleave", "mouse"); expect(animations[1]!.cancel).toHaveBeenCalledOnce();
});
it("isolates emphasis demonstration from its trigger, entrance and actions, then returns to real activation", () => {
  const animations = animationHost(), onAction = vi.fn(), component: WebLayoutComponent = { id: "layout_1", kind: "button", text: "真实触发", action: "preferences", assetId: "", fit: "contain", desktop: defaultWebPageLayout("title").desktop.primary, mobile: null, motion: { entrance: motion.entrance, emphasis: { ...motion.emphasis, loop: true, trigger: "click" } } };
  const props = { rows: [{ component, rect: { left: 0, top: 0, width: 100, height: 44 }, inline: false }], media: [], disabled: false, onAction, actionEnabled: () => true };
  const view = render(<PlayerLayoutComponents {...props} statePreview={{ componentId: "layout_1", state: "normal", emphasisPreview: 1 }} />);
  expect(animations).toHaveLength(1); expect(animations[0]!.options.id).toBe("layout-emphasis"); expect(view.container.querySelector("[data-layout-component]")).toHaveAttribute("inert"); fireEvent.click(view.container.querySelector("button")!); expect(onAction).not.toHaveBeenCalled();
  view.rerender(<PlayerLayoutComponents {...props} />); expect(animations[0]!.cancel).toHaveBeenCalledOnce(); expect(animations[1]!.options.id).toBe("layout-entrance"); fireEvent.click(view.container.querySelector("button")!); expect(onAction).toHaveBeenCalledOnce(); expect(animations[2]!.options.id).toBe("layout-emphasis");
  view.rerender(<PlayerLayoutComponents {...props} reducedMotion />); expect(animations[2]!.cancel).toHaveBeenCalledOnce(); fireEvent.click(view.container.querySelector("button")!); expect(onAction).toHaveBeenCalledTimes(2); expect(animations).toHaveLength(3);
});
it("tests repeated real triggers on the current page while explicitly suppressing only the selected button action", () => {
  const animations = animationHost(), onAction = vi.fn(), component: WebLayoutComponent = { id: "layout_1", kind: "button", text: "触发测试", action: "preferences", assetId: "", fit: "contain", desktop: defaultWebPageLayout("title").desktop.primary, mobile: null, motion: { emphasis: { ...motion.emphasis, loop: true, trigger: "click", retrigger: "toggle" } } };
  const props = { rows: [{ component, rect: { left: 0, top: 0, width: 100, height: 44 }, inline: false }], media: [], disabled: false, onAction, actionEnabled: () => true };
  const view = render(<PlayerLayoutComponents {...props} statePreview={{ componentId: "layout_1", state: "normal", triggerTest: true }} />), button = view.container.querySelector("button")!;
  fireEvent.click(button); expect(animations).toHaveLength(1); expect(onAction).not.toHaveBeenCalled(); fireEvent.click(button); expect(animations[0]!.cancel).toHaveBeenCalledOnce(); expect(onAction).not.toHaveBeenCalled();
  view.rerender(<PlayerLayoutComponents {...props} />); fireEvent.click(button); expect(onAction).toHaveBeenCalledOnce(); expect(animations[1]!.options.id).toBe("layout-emphasis");
});
