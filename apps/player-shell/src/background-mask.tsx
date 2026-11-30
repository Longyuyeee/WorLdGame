import { useId, type RefObject } from "react";
import type { BackgroundEffect } from "@world-studio/story-core";

/** Black is revealed first. Stretch the mask to the whole background; transparency is black. */
export function backgroundMaskTransfer(effect: BackgroundEffect, progress: number, outgoing = false) {
  const softness = Math.max(1 / 255, (effect.maskSoftness ?? 25) / 100), p = Math.max(0, Math.min(1, progress));
  let slope = (effect.maskInverted ? 1 : -1) / softness;
  let intercept = (p * (1 + softness) - (effect.maskInverted ? 1 : 0)) / softness;
  if (p === 0 || p === 1) { slope = 0; intercept = p; }
  return outgoing ? { slope: -slope, intercept: 1 - intercept } : { slope, intercept };
}
export function backgroundMaskEasing(easing: BackgroundEffect["easing"], progress: number) {
  const p = Math.max(0, Math.min(1, progress));
  if (easing === "linear" || p === 0 || p === 1) return p;
  const [x1, x2] = easing === "ease-in" ? [.42, 1] : easing === "ease-out" ? [0, .58] : [.42, .58];
  const bezier = (t: number, a: number, b: number) => 3 * (1-t) ** 2 * t * a + 3 * (1-t) * t ** 2 * b + t ** 3;
  let lo = 0, hi = 1;
  for (let i = 0; i < 24; i++) { const t = (lo + hi) / 2; if (bezier(t, x1!, x2!) < p) lo = t; else hi = t; }
  return bezier((lo + hi) / 2, 0, 1);
}
export function updateBackgroundMask(host: Element | null, effect: BackgroundEffect, progress: number, outgoing: boolean) {
  const transfer = backgroundMaskTransfer(effect, progress, outgoing), fn = host?.querySelector("feFuncA");
  fn?.setAttribute("slope", String(transfer.slope)); fn?.setAttribute("intercept", String(transfer.intercept));
  host?.setAttribute("data-mask-progress", String(progress));
}
export function playBackgroundMask(host: Element | null, effect: BackgroundEffect, outgoing: boolean, finish: () => void) {
  const start = performance.now(); let frame = 0, stopped = false;
  updateBackgroundMask(host, effect, 0, outgoing);
  const tick = (now: number) => {
    if (stopped) return;
    const p = Math.min(1, Math.max(0, (now - start) / Math.max(1, effect.duration)));
    updateBackgroundMask(host, effect, backgroundMaskEasing(effect.easing, p), outgoing);
    if (p < 1) frame = requestAnimationFrame(tick); else finish();
  };
  frame = requestAnimationFrame(tick);
  return () => { stopped = true; cancelAnimationFrame(frame); };
}
export function useBackgroundMaskId() { return `bg-mask-${useId().replace(/[^a-zA-Z0-9_-]/gu, "")}`; }
export function BackgroundMaskDefinition({ id, url, host, onLoad, onError }: { id: string; url: string; host: RefObject<SVGSVGElement | null>; onLoad?: (() => void) | undefined; onError?: (() => void) | undefined }) {
  return <svg ref={host} width="0" height="0" aria-hidden="true" style={{ position: "absolute", pointerEvents: "none" }} data-background-mask={id}>
    <defs><filter id={`${id}-filter`} x="0" y="0" width="1" height="1" colorInterpolationFilters="sRGB">
      <feFlood floodColor="black" result="black"/><feComposite in="SourceGraphic" in2="black" operator="over"/>
      <feColorMatrix type="luminanceToAlpha"/><feComponentTransfer><feFuncA type="linear" slope="0" intercept="1"/></feComponentTransfer>
    </filter><mask id={id} maskUnits="objectBoundingBox" maskContentUnits="objectBoundingBox" x="0" y="0" width="1" height="1" style={{ maskType: "alpha" }}>
      <image href={url} x="0" y="0" width="1" height="1" preserveAspectRatio="none" filter={`url(#${id}-filter)`} onLoad={onLoad} onError={onError}/>
    </mask></defs>
  </svg>;
}
