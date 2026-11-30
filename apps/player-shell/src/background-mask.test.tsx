import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { DEFAULT_BACKGROUND_EFFECT as base } from "@world-studio/story-core";
import { backgroundMaskEasing, backgroundMaskTransfer, playBackgroundMask } from "./background-mask";
import { PlayerBackground } from "./PlayerBackground";
const effect = { ...base, kind: "mask" as const, duration: 1000, easing: "linear" as const, maskAssetId: "texture", maskSoftness: 20, maskInverted: false };
const image = (id: string) => ({ assetId: id, displayName: id, url: `blob:${id}`, transition: "none", durationMilliseconds: 0, easing: "linear" as const });
const props = { reduced: false, projectId: "sample", onResourceState: vi.fn(), onResourceFailure: vi.fn(), onError: vi.fn() };
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });
it("reveals dark pixels first or light pixels first, complements clear and fully covers constant-color endpoints", () => {
  const alpha = (luma: number, p: number, inverted = false, outgoing = false) => { const t = backgroundMaskTransfer({ ...effect, maskInverted: inverted }, p, outgoing); return Math.max(0, Math.min(1, luma * t.slope + t.intercept)); };
  expect(alpha(.1, .4)).toBe(1); expect(alpha(.9, .4)).toBe(0);
  expect(alpha(.1, .4, true)).toBe(0); expect(alpha(.9, .4, true)).toBe(1);
  expect(alpha(.5, .5)).toBeCloseTo(.5); expect(alpha(.5, .5, false, true)).toBeCloseTo(.5);
  for (const luma of [0, 1]) for (const inverted of [false, true]) { expect(alpha(luma, 0, inverted)).toBe(0); expect(alpha(luma, 1, inverted)).toBe(1); expect(alpha(luma, 0, inverted, true)).toBe(1); expect(alpha(luma, 1, inverted, true)).toBe(0); }
  expect(backgroundMaskEasing("ease-in", .5)).toBeCloseTo(.31536, 4); expect(backgroundMaskEasing("ease-out", .5)).toBeCloseTo(.68464, 4);
});
it("waits for the imported mask and both reference images, samples luminance and inverts outgoing clear", () => {
  const r = render(<PlayerBackground {...props} image={image("night")} cue={{ key: "cue", effect, mask: image("texture") }} preview={{ fromAssetId: "day", sample: 50, replay: 0 }} previewFrom={image("day")}/>);
  for (const img of r.container.querySelectorAll("img")) fireEvent.load(img);
  expect((r.container.querySelector('[data-background-role="current"]') as HTMLElement).style.opacity).toBe("0");
  fireEvent.load(r.container.querySelector("svg image")!);
  const fn = r.container.querySelector("feFuncA")!;
  expect(fn.getAttribute("slope")).toBe("-5"); expect(Number(fn.getAttribute("intercept"))).toBeCloseTo(3);
  expect((r.container.querySelector('[data-background-role="current"]') as HTMLElement).style.maskImage).toMatch(/^url\(#bg-mask-/u);
  r.rerender(<PlayerBackground {...props} image={null} cue={{ key: "clear", effect, mask: image("texture") }} preview={{ fromAssetId: "day", sample: 50, replay: 0 }} previewFrom={image("day")}/>);
  expect(fn.getAttribute("slope")).toBe("5"); expect(Number(fn.getAttribute("intercept"))).toBeCloseTo(-2);
});
it("stops its animation on cancel and finishes exactly once at the endpoint", () => {
  let tick: FrameRequestCallback | undefined;
  vi.stubGlobal("requestAnimationFrame", vi.fn((cb: FrameRequestCallback) => { tick = cb; return 42; })); const cancelFrame = vi.fn(); vi.stubGlobal("cancelAnimationFrame", cancelFrame); vi.spyOn(performance, "now").mockReturnValue(100);
  const finish = vi.fn(), cancel = playBackgroundMask(null, effect, false, finish); tick!(600); expect(finish).not.toHaveBeenCalled(); tick!(1100); expect(finish).toHaveBeenCalledTimes(1); cancel(); tick!(1200); expect(finish).toHaveBeenCalledTimes(1); expect(cancelFrame).toHaveBeenCalledWith(42);
});
it("reports a corrupt mask and switches immediately; reduced motion also keeps the completed target", () => {
  const onError = vi.fn(), r = render(<PlayerBackground {...props} onError={onError} image={image("night")} cue={{ key: "bad", effect, mask: image("texture") }}/>);
  fireEvent.load(screen.getByAltText("night")); fireEvent.error(r.container.querySelector("svg image")!); expect(onError).toHaveBeenCalledWith(expect.objectContaining({ assetId: "texture" })); expect((r.container.querySelector('[data-background-role="current"]') as HTMLElement).style.opacity).toBe("1");
  r.rerender(<PlayerBackground {...props} reduced image={image("night")} cue={{ key: "reduced", effect, mask: image("texture") }}/>); fireEvent.load(screen.getByAltText("night"));
  expect(r.container.querySelector("svg image")).toBeNull(); expect(r.container.querySelector('[data-background-playing="true"]')).toBeNull();
  r.rerender(<PlayerBackground {...props} image={image("day")} cue={{ key: "zero", effect: { ...effect, duration: 0 }, mask: image("texture") }}/>); fireEvent.load(screen.getByAltText("day"));
  expect(r.container.querySelector("svg image")).toBeNull(); expect((r.container.querySelector('[data-background-role="current"]') as HTMLElement).style.opacity).toBe("1");
});
