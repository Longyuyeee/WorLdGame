import { act, fireEvent, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { defaultWebLayoutMotionCue, defaultWebPageLayout, type WebLayoutComponent, type WebLayoutSurface } from "@world-studio/project-domain";
import { PlayerLayoutComponents } from "./PlayerLayout";

const originalAnimate = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "animate");
afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); if (originalAnimate) Object.defineProperty(HTMLElement.prototype, "animate", originalAnimate); else Reflect.deleteProperty(HTMLElement.prototype, "animate"); });
function animationHost() {
  vi.spyOn(document, "hidden", "get").mockReturnValue(false);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ x: 40, y: 60, left: 40, top: 60, right: 240, bottom: 140, width: 200, height: 80, toJSON: () => ({}) });
  const entries: { target: HTMLElement; options: KeyframeAnimationOptions; cancel: ReturnType<typeof vi.fn>; finish: () => void }[] = [];
  Object.defineProperty(HTMLElement.prototype, "animate", { configurable: true, value: vi.fn(function(this: HTMLElement, _frames: Keyframe[], options: KeyframeAnimationOptions) {
    let finish!: () => void, reject!: () => void; const finished = new Promise<void>((yes, no) => { finish = yes; reject = no; });
    const cancel = vi.fn(reject); entries.push({ target: this, options, finish, cancel }); return { finished, cancel } as unknown as Animation;
  }) }); return entries;
}
const component: WebLayoutComponent = { id: "layout_1", kind: "button", text: "立即开始", action: "start", assetId: "", fit: "contain", desktop: defaultWebPageLayout("title").desktop.primary, mobile: null,
  appearance: { normal: { font: "serif", color: "#123456" } }, motion: { emphasis: { ...defaultWebLayoutMotionCue("emphasis", "float"), loop: true }, exit: { ...defaultWebLayoutMotionCue("exit", "sink"), duration: 800, delay: 100 } } };
const action = vi.fn();
it("retains a sequential exit group through its complete duration and cancels every child together", async () => {
  vi.useFakeTimers(); const animations = animationHost();
  const composed = { ...component, motion: { exit: { ...component.motion!.exit!, mode: "sequence" as const, effectId: "effect_1", effectName: "下沉", effectEnabled: true, effects: [{ ...defaultWebLayoutMotionCue("exit", "fade-out"), id: "effect_2", name: "淡出", enabled: true, duration: 400, delay: 200 }] } } };
  const props = { scope: "title" as const, media: [], disabled: false, onAction: action, actionEnabled: () => true };
  const rows = [{ component: composed, rect: { left: 0, top: 0, width: 200, height: 80 }, inline: false }];
  const view = render(<main className="player-shell"><PlayerLayoutComponents {...props} rows={rows} /></main>);
  view.rerender(<main className="player-shell"><PlayerLayoutComponents {...props} rows={[]} /></main>);
  expect(animations.map(row => row.options.delay)).toEqual([100, 1100]); expect(view.container.querySelector("[data-layout-exit]")).not.toBeNull();
  act(() => vi.advanceTimersByTime(1500)); expect(view.container.querySelector("[data-layout-exit]")).not.toBeNull();
  act(() => vi.advanceTimersByTime(100)); await act(async () => {}); expect(view.container.querySelector("[data-layout-exit]")).toBeNull(); expect(animations.every(row => row.cancel.mock.calls.length === 1)).toBe(true);
});
function Host({ visible = true, scope = "title", inline = false, reduced = false, preview = false, panel = false }: { visible?: boolean; scope?: WebLayoutSurface; inline?: boolean; reduced?: boolean; preview?: boolean; panel?: boolean }) {
  const props = { rows: visible ? [{ component, rect: { left: 0, top: 0, width: 200, height: 80 }, inline }] : [], scope, media: [], disabled: false, onAction: action, actionEnabled: () => true, reducedMotion: reduced, statePreview: preview ? { componentId: component.id, state: "normal" as const, exitPreview: 1 } : undefined };
  const children = <><PlayerLayoutComponents {...props} /><PlayerLayoutComponents {...props} inline /></>;
  return <main className="player-shell" data-effective-reduce-motion={reduced}>{panel ? visible && <section aria-label="面板">{children}</section> : children}</main>;
}
it("removes the real object immediately, stops its loop and retains only an inert styled exit snapshot", async () => {
  const animations = animationHost(), view = render(<Host />); action.mockClear();
  view.rerender(<Host visible={false} />);
  expect(view.container.querySelector("[data-layout-component]")).toBeNull();
  const copy = view.container.querySelector<HTMLElement>("[data-layout-exit]")!;
  expect(copy).toHaveAttribute("data-layout-exit", "title:layout_1"); expect(copy.closest("[data-layout-exit-layer]")).toHaveAttribute("inert");
  expect(copy.querySelector("button")).toHaveAttribute("tabindex", "-1"); expect(copy.style.pointerEvents).toBe("none");
  fireEvent.click(copy.querySelector("button")!); expect(action).not.toHaveBeenCalled(); expect(animations[0]!.cancel).toHaveBeenCalledOnce();
  const exit = animations.find(row => row.options.id === "layout-exit")!; expect(exit.options).toMatchObject({ duration: 800, delay: 100, iterations: 1, fill: "both" });
  await act(async () => exit.finish()); expect(view.container.querySelector("[data-layout-exit-layer]")).toBeNull(); expect(exit.cancel).toHaveBeenCalledOnce();
});
it("keeps page identities separate and cancels a previous departure when the same object returns", async () => {
  const animations = animationHost(), view = render(<Host />); view.rerender(<Host scope="reading" />);
  const firstExit = animations.find(row => row.options.id === "layout-exit")!;
  expect(view.container.querySelector("[data-layout-exit='title:layout_1']")).not.toBeNull();
  view.rerender(<Host />); expect(firstExit.cancel).toHaveBeenCalledOnce();
  expect(view.container.querySelector("[data-layout-exit='title:layout_1']")).toBeNull(); expect(view.container.querySelector("[data-layout-exit='reading:layout_1']")).not.toBeNull();
  await act(async () => firstExit.finish()); expect(view.container.querySelector("[data-layout-component='layout_1']")).not.toBeNull();
});
it("captures inline components before their entire panel closes and leaves navigation immediate", () => {
  const animations = animationHost(), view = render(<Host panel inline />); fireEvent.click(view.getByRole("button", { name: "立即开始" })); expect(action).toHaveBeenCalled();
  view.rerender(<Host panel inline visible={false} />); expect(view.queryByRole("region", { name: "面板" })).toBeNull();
  expect(view.container.querySelector("[data-layout-exit]")).not.toBeNull(); expect(animations.at(-1)!.options.id).toBe("layout-exit");
});
it("does not leave a duplicate when responsive fallback moves a component into native actions", () => {
  animationHost(); const view = render(<Host />); view.rerender(<Host inline />);
  expect(view.container.querySelectorAll("[data-layout-component]")).toHaveLength(1); expect(view.container.querySelector("[data-layout-exit]")).toBeNull();
});
it("cleans departures on reduction, visibility and scrolling without resuming them later", async () => {
  const animations = animationHost(), view = render(<Host />); view.rerender(<Host visible={false} />); view.rerender(<Host visible={false} reduced />);
  await act(async () => {}); expect(view.container.querySelector("[data-layout-exit]")).toBeNull();
  view.rerender(<Host />); view.rerender(<Host visible={false} />); vi.spyOn(document, "hidden", "get").mockReturnValue(true); fireEvent(document, new Event("visibilitychange"));
  expect(view.container.querySelector("[data-layout-exit]")).toBeNull(); vi.spyOn(document, "hidden", "get").mockReturnValue(false); fireEvent(document, new Event("visibilitychange"));
  expect(view.container.querySelector("[data-layout-exit]")).toBeNull(); view.rerender(<Host />); view.rerender(<Host visible={false} />); fireEvent.scroll(document);
  expect(view.container.querySelector("[data-layout-exit]")).toBeNull(); expect(animations.filter(row => row.options.id === "layout-exit").every(row => row.cancel.mock.calls.length === 1)).toBe(true);
});
it("bounds unfinished exits and releases observers and animations when the player itself unmounts", async () => {
  vi.useFakeTimers(); const animations = animationHost(), view = render(<Host />); view.rerender(<Host visible={false} />);
  act(() => vi.advanceTimersByTime(1000)); expect(view.container.querySelector("[data-layout-exit]")).toBeNull();
  view.rerender(<Host />); view.rerender(<Host visible={false} />); view.unmount(); await act(async () => {});
  expect(vi.getTimerCount()).toBe(0); expect(animations.filter(row => row.options.id === "layout-exit").every(row => row.cancel.mock.calls.length === 1)).toBe(true);
});
it("skips exit retention for reduced motion or unsupported animation and cleans animation failures", () => {
  animationHost(); const view = render(<Host reduced />); view.rerender(<Host reduced visible={false} />); expect(view.container.querySelector("[data-layout-exit]")).toBeNull();
  Object.defineProperty(HTMLElement.prototype, "animate", { configurable: true, value: undefined }); view.rerender(<Host />); view.rerender(<Host visible={false} />); expect(view.container.querySelector("[data-layout-exit]")).toBeNull();
  view.rerender(<Host />); Object.defineProperty(HTMLElement.prototype, "animate", { configurable: true, value: () => { throw new Error("unavailable"); } }); view.rerender(<Host visible={false} />); expect(view.container.querySelector("[data-layout-exit-layer]")).toBeNull();
});
it("previews exit alone without looping or dispatching actions, and resets to an ordinary live object", async () => {
  const animations = animationHost(), view = render(<Host preview />); action.mockClear();
  expect(animations).toHaveLength(1); expect(animations[0]!.options).toMatchObject({ id: "layout-exit", fill: "forwards" });
  fireEvent.click(view.container.querySelector("button")!); expect(action).not.toHaveBeenCalled(); await act(async () => animations[0]!.finish()); expect(animations[0]!.cancel).not.toHaveBeenCalled();
  view.rerender(<Host />); expect(animations[0]!.cancel).toHaveBeenCalledOnce(); expect(animations.at(-1)!.options.iterations).toBe(Infinity);
});
