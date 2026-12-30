import { useId, useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import { readBackgroundForeground, type CanonicalProject } from "@world-studio/project-domain";

// Project the drawn outline through the same image fit, crop and camera framing as the artwork.
// The mask removes pixels from the character layer, so the original background shows through.
export function ForegroundCharacterPlane({ project, assetId, generation, children }: {
  project: CanonicalProject; assetId: string | undefined; generation: string; children: ReactNode;
}) {
  const regions = useMemo(() => assetId ? readBackgroundForeground(project, assetId) : [], [project, assetId]);
  const maskId = useId();
  const shape = useRef<SVGGElement>(null);
  const plane = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const group = shape.current;
    const actors = plane.current;
    const stack = actors?.parentElement?.querySelector<HTMLElement>(".player-background-stack");
    if (!group || !actors || !stack || !regions.length) return;
    let frame = 0;
    function align() {
      const layer = stack!.querySelector<HTMLElement>('[data-background-role="current"]');
      const art = layer?.querySelector<HTMLElement>(".player-background-artwork");
      const media = art?.querySelector<HTMLImageElement | HTMLCanvasElement>("img.player-stage-background, canvas.player-stage-background");
      const w = actors!.clientWidth, h = actors!.clientHeight;
      const iw = media instanceof HTMLImageElement ? media.naturalWidth : media?.width;
      const ih = media instanceof HTMLImageElement ? media.naturalHeight : media?.height;
      if (!art || !layer || !media || media.dataset.assetId !== assetId || !iw || !ih || !w || !h ||
          media.getAttribute("aria-busy") === "true" || getComputedStyle(layer).opacity === "0") {
        group!.setAttribute("visibility", "hidden");
        return;
      }
      const style = getComputedStyle(media);
      const scale = style.objectFit === "contain" ? Math.min(w / iw, h / ih) : Math.max(w / iw, h / ih);
      const dw = style.objectFit === "fill" ? w : iw * scale, dh = style.objectFit === "fill" ? h : ih * scale;
      const [px, py] = style.objectPosition.split(" ").map(value => Number.parseFloat(value) / 100);
      const matrix = new DOMMatrix().scale(1 / w, 1 / h).translate(w / 2, h / 2);
      for (const host of [layer, art]) {
        const transform = getComputedStyle(host).transform;
        if (transform !== "none") matrix.multiplySelf(new DOMMatrix(transform));
      }
      matrix.translateSelf(-w / 2 + (w - dw) * (px ?? .5), -h / 2 + (h - dh) * (py ?? .5)).scaleSelf(dw / 100, dh / 100);
      group!.setAttribute("transform", matrix.toString());
      group!.removeAttribute("visibility");
    }
    function paint() {
      frame = 0;
      align();
      if (stack!.dataset.backgroundPlaying === "true") schedule();
    }
    function schedule() { if (!frame) frame = requestAnimationFrame(paint); }
    const mutations = new MutationObserver(schedule);
    mutations.observe(stack, { subtree: true, childList: true, attributes: true });
    const size = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(schedule);
    size?.observe(actors);
    stack.addEventListener("load", schedule, true);
    align();
    return () => { mutations.disconnect(); size?.disconnect(); stack.removeEventListener("load", schedule, true); cancelAnimationFrame(frame); };
  }, [assetId, generation, regions]);
  return <>
    <div ref={plane} className="player-effect-character-plane" style={regions.length ? { maskImage: `url(#${maskId})` } : undefined}>{children}</div>
    {!!regions.length && <svg width="0" height="0" aria-hidden="true" style={{position:"absolute", pointerEvents:"none"}}>
      <defs><mask id={maskId} maskUnits="objectBoundingBox" maskContentUnits="objectBoundingBox" x="0" y="0" width="1" height="1" style={{maskType:"luminance"}}>
        <rect width="1" height="1" fill="white"/>
        <g ref={shape} fill="black" visibility="hidden">{regions.map((points, index) =>
          <polygon key={index} points={points.map(p => `${p.x},${p.y}`).join(" ")}/>)}</g>
      </mask></defs>
    </svg>}
  </>;
}
