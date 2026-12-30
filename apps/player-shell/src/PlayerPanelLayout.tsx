import { Fragment, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { webLayoutViewportDevice, resolveWebLayoutViewport, type WebLayoutViewportSize, type WebPageLayout, type WebLayoutSurface } from "@world-studio/project-domain";
import { resolvePlayerLayout, type LayoutRect } from "./player-layout";

export type PlayerLayoutPanel = Exclude<WebLayoutSurface, "title" | "reading">;
export interface PlayerPanelContent {
  readonly enabled: boolean;
  readonly layout: ReturnType<typeof resolvePlayerLayout>;
  readonly inline: ReactNode;
  readonly floating: ReactNode;
  readonly audit: ReactNode;
}
export function usePlayerPanelLayout(page: WebPageLayout | undefined, surface: PlayerLayoutPanel, active: boolean) {
  const safe = useRef<HTMLDivElement>(null);
  const [{ area, viewport }, setMeasurement] = useState<{ area: LayoutRect; viewport: WebLayoutViewportSize | null }>({
    area: { left: 0, top: 0, width: 0, height: 0 }, viewport: null,
  });
  const compact = !!viewport && webLayoutViewportDevice(viewport.width, viewport.height) === "mobile";
  useLayoutEffect(() => {
    const element = safe.current;
    if (!page?.enabled || !active || !element) return;
    // Place authored controls before focus and first paint. ResizeObserver already
    // runs before paint, deferring to another frame leaves the old hit boxes live.
    const measure = () => {
      const { left, top, width, height } = element.getBoundingClientRect();
      return { area: { left, top, width, height }, viewport: { width: window.innerWidth, height: window.innerHeight } };
    };
    let current = measure();
    setMeasurement(current);
    const resize = () => {
      const next = measure();
      if (current.viewport.width === next.viewport.width && current.viewport.height === next.viewport.height &&
          current.area.left === next.area.left && current.area.top === next.area.top &&
          current.area.width === next.area.width && current.area.height === next.area.height) return;
      current = next;
      flushSync(() => setMeasurement(next));
    };
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(resize);
    observer?.observe(element);
    window.addEventListener("resize", resize);
    return () => { observer?.disconnect(); window.removeEventListener("resize", resize); };
  }, [page?.enabled, page?.inset, active]);
  const layout = useMemo(() => active ? resolvePlayerLayout(page && viewport ? resolveWebLayoutViewport(page, viewport, compact) : page, surface, area, compact) : null, [page, surface, area, compact, viewport, active]);
  const probe = page?.enabled ? <div ref={safe} aria-hidden="true" className="player-panel-layout-safe" data-layout-surface={surface} style={{ top: `calc(max(${page.inset}px, env(safe-area-inset-top)) + var(--player-viewport-offset, 0px))`, right: `max(${page.inset}px, env(safe-area-inset-right))`, bottom: `max(${page.inset}px, env(safe-area-inset-bottom))`, left: `max(${page.inset}px, env(safe-area-inset-left))` }} /> : null;
  return { layout, probe, enabled: !!page?.enabled };
}
/** Keep opted-in wrappers stable while a panel opens/closes; never remount save/history state on measurement. */
export function PlayerPanelRegion({ enabled, rect, kind, children }: { enabled: boolean; rect: LayoutRect | undefined; kind: "primary" | "secondary"; children: ReactNode }) {
  return enabled ? <div className={`player-panel-layout-${kind}`} data-panel-region={kind} style={rect ?? { display: "contents" }}>{children}</div> : <Fragment>{children}</Fragment>;
}
