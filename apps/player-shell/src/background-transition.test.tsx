import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { DEFAULT_BACKGROUND_EFFECT as base } from "@world-studio/story-core";
import { PlayerBackground } from "./PlayerBackground";
import { backgroundTransitionFrames } from "./background-transition";
import type { PlayerStageImageV1 } from "./player-presentation-adapter";
const image = (id: string): PlayerStageImageV1 => ({ assetId: id, displayName: id, url: `blob:${id}`, transition: "none", durationMilliseconds: 0, easing: "linear" });
const props = { reduced: false, projectId: "preview", onResourceState: vi.fn(), onResourceFailure: vi.fn(), onError: vi.fn() };
const originalAnimate = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "animate");
afterEach(() => { vi.restoreAllMocks(); if (originalAnimate) Object.defineProperty(HTMLElement.prototype, "animate", originalAnimate); else Reflect.deleteProperty(HTMLElement.prototype, "animate"); });
it("defines directional slide, wipe, iris and color handoff with separate incoming/outgoing frames", () => {
  expect(backgroundTransitionFrames({ ...base, kind: "slide", direction: "up", distance: 75 }, true, true)[0]).toMatchObject({ transform: "translate(0%, -75%)" });
  expect(backgroundTransitionFrames({ ...base, kind: "wipe", direction: "left" }, true, true)[0]).toMatchObject({ clipPath: "inset(0% 100% 0% 0%)" });
  expect(backgroundTransitionFrames({ ...base, kind: "iris" }, false, false)[1]).toMatchObject({ clipPath: "circle(0% at 50% 50%)" });
  expect(backgroundTransitionFrames({ ...base, kind: "fade" }, true, true)[1]).toMatchObject({ opacity: 0, offset: .5 });
});
function animations() { const list: { cancel: ReturnType<typeof vi.fn>; pause: ReturnType<typeof vi.fn>; currentTime: number; onfinish: (() => void) | null }[] = []; const animate = vi.fn(() => { const a = { cancel: vi.fn(), pause: vi.fn(), currentTime: 0, onfinish: null as (() => void) | null }; list.push(a); return a as unknown as Animation; }); Object.defineProperty(HTMLElement.prototype, "animate", { configurable: true, value: animate }); return { animate, list }; }
it("keeps the old image until the new image loads, releases it after completion and does not replay on an unrelated rerender", () => {
  const { animate, list } = animations(), first = image("day"), second = image("night");
  const r = render(<PlayerBackground {...props} image={first} cue={{ key: "a", effect: base }}/>); fireEvent.load(screen.getByAltText("day"));
  r.rerender(<PlayerBackground {...props} image={second} cue={{ key: "b", effect: { ...base, kind: "dissolve", duration: 1800 } }}/>);
  expect(r.container.querySelector('[data-background-role="previous"]')).toBeTruthy();
  expect(r.container.querySelector("[data-background-switch]")).toBeTruthy();
  expect(animate).not.toHaveBeenCalled();
  fireEvent.load(screen.getByAltText("night"));
  expect(r.container.querySelector("[data-background-switch]")).toBeNull();
  expect(animate).toHaveBeenCalledTimes(2);
  expect(animate.mock.calls.at(-1)).toBeDefined(); act(() => list[0]!.onfinish?.()); expect(r.container.querySelector('[data-background-role="previous"]')).toBeNull();
  r.rerender(<PlayerBackground {...props} image={{ ...second }} cue={{ key: "b", effect: { ...base, kind: "dissolve", duration: 1800 } }}/>); expect(animate).toHaveBeenCalledTimes(2);
  r.unmount(); expect(list.every(a => a.cancel.mock.calls.length)).toBe(true);
});
it("animates background clear, completes immediately for reduced motion and avoids a resource callback on outgoing images", () => {
  const { animate, list } = animations(), r = render(<PlayerBackground {...props} image={image("day")} cue={{ key: "a", effect: base }}/>); fireEvent.load(screen.getByAltText("day"));
  r.rerender(<PlayerBackground {...props} image={null} cue={{ key: "clear", effect: { ...base, kind: "iris" } }}/>); expect(animate).toHaveBeenCalledTimes(1); expect(r.container.querySelector('[data-background-role="previous"]')).toBeTruthy(); act(() => list[0]!.onfinish?.()); expect(r.container.querySelector('img')).toBeNull();
  r.rerender(<PlayerBackground {...props} reduced image={image("night")} cue={{ key: "next", effect: { ...base, kind: "slide" } }}/>); fireEvent.load(screen.getByAltText("night")); expect(animate).toHaveBeenCalledTimes(1);
  r.unmount();
  const still = render(<PlayerBackground {...props} image={image("night")} cue={{ key: "still", effect: base }} preview={{ fromAssetId: "day", sample: 0, replay: 0 }} previewFrom={image("day")}/>);
  for (const img of still.container.querySelectorAll("img")) fireEvent.load(img);
  expect((still.container.querySelector('[data-background-role="previous"]') as HTMLElement).style.opacity).toBe("1");
  expect((still.container.querySelector('[data-background-role="current"]') as HTMLElement).style.opacity).toBe("0");
});
it("samples the same native keyframes and accepts replay updates only from its authenticated editor preview", () => {
  const { animate, list } = animations(); const r = render(<PlayerBackground {...props} image={image("night")} cue={{ key: "sample", effect: { ...base, kind: "wipe", duration: 2000 } }} preview={{ fromAssetId: "day", sample: 25, replay: 0 }} previewFrom={image("day")} previewToken="token"/>);
  for (const img of r.container.querySelectorAll("img")) fireEvent.load(img);
  expect(list).toHaveLength(2); expect(list.every(a => a.currentTime === 500 && a.pause.mock.calls.length === 1)).toBe(true);
  act(() => window.dispatchEvent(new MessageEvent("message", { source: window, data: { kind: "world-background-preview", token: "wrong", projectId: "preview", sample: 100, replay: 1 } }))); expect(animate).toHaveBeenCalledTimes(2);
  act(() => window.dispatchEvent(new MessageEvent("message", { source: window, data: { kind: "world-background-preview", token: "token", projectId: "preview", sample: 100, replay: 1 } }))); expect(animate).toHaveBeenCalledTimes(4); expect(r.container.querySelector('[data-background-playing="true"]')).toBeTruthy();
});
