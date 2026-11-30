import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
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
  const safe = useRef<HTMLDivElement>(null), [area, setArea] = useState<LayoutRect>({ left: 0, top: 0, width: 0, height: 0 });
  const [viewport, setViewport] = useState<WebLayoutViewportSize | null>(null);
  const compact = !!viewport && webLayoutViewportDevice(viewport.width, viewport.height) === "mobile";
  useEffect(() => {
    const element = safe.current;
    if (!page?.enabled || !active || !element) return;
    const measure = () => {
      const rect = element.getBoundingClientRect();
      const next={ left: rect.left, top: rect.top, width: rect.width, height: rect.height };
      setArea(previous=>previous.left===next.left && previous.top===next.top && previous.width===next.width && previous.height===next.height?previous:next);
      const width = window.innerWidth, height = window.innerHeight;
      setViewport(previous => previous?.width === width && previous.height === height ? previous : { width, height });
    };
    let scheduled=0;
    const schedule=()=>{if(!scheduled)scheduled=requestAnimationFrame(()=>{scheduled=0;measure();});};
    measure(); const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(schedule);
    observer?.observe(element); window.addEventListener("resize", schedule);
    return () => { observer?.disconnect(); cancelAnimationFrame(scheduled); window.removeEventListener("resize", schedule); };
  }, [page?.enabled, page?.inset, active]);
  const layout = useMemo(() => active ? resolvePlayerLayout(page && viewport ? resolveWebLayoutViewport(page, viewport, compact) : page, surface, area, compact) : null, [page, surface, area, compact, viewport, active]);
  const probe = page?.enabled ? <div ref={safe} aria-hidden="true" className="player-panel-layout-safe" data-layout-surface={surface} style={{ top: `calc(max(${page.inset}px, env(safe-area-inset-top)) + var(--player-viewport-offset, 0px))`, right: `max(${page.inset}px, env(safe-area-inset-right))`, bottom: `max(${page.inset}px, env(safe-area-inset-bottom))`, left: `max(${page.inset}px, env(safe-area-inset-left))` }} /> : null;
  return { layout, probe, enabled: !!page?.enabled };
}
/** Keep opted-in wrappers stable while a panel opens/closes; never remount save/history state on measurement. */
export function PlayerPanelRegion({ enabled, rect, kind, children }: { enabled: boolean; rect: LayoutRect | undefined; kind: "primary" | "secondary"; children: ReactNode }) {
  return enabled ? <div className={`player-panel-layout-${kind}`} data-panel-region={kind} style={rect ?? { display: "contents" }}>{children}</div> : <Fragment>{children}</Fragment>;
}
