import { useLayoutEffect, useRef, useState, type PointerEvent, type RefObject } from "react";
import { backgroundArtworkStyle, type BackgroundAppearance } from "@world-studio/story-core";
import { backgroundPan } from "./background-appearance-authoring";
import type { StageCanvasTransform } from "./stage-canvas-view";
export interface BackgroundStageBinding { readonly value: BackgroundAppearance; readonly onChange: (value: BackgroundAppearance) => void }
export function BackgroundStageCanvas({ frame, revision, scale, viewport, binding }: { frame: RefObject<HTMLIFrameElement | null>; revision: number; scale: number; viewport: StageCanvasTransform; binding: BackgroundStageBinding }) {
  const target = useRef<HTMLElement | null>(null), world = useRef<HTMLElement | null>(null), [ready, setReady] = useState(false), [draft, setDraft] = useState<BackgroundAppearance | null>(null);
  const drag = useRef<{ id: number; x: number; y: number; before: BackgroundAppearance; value: BackgroundAppearance; node: HTMLElement; style: string; stage: Parameters<typeof backgroundPan>[2] } | null>(null);
  const cancel = () => { const d = drag.current; if (d) d.node.style.transform = d.style; drag.current = null; setDraft(null); };
  useLayoutEffect(() => {
    cancel(); setReady(false); let scheduled = 0, disposed = false;
    const doc = frame.current?.contentDocument;
    if (!doc) return;
    const measure = () => { scheduled = 0; target.current = doc.querySelector<HTMLElement>('[data-background-artwork="current"]'); world.current = doc.querySelector<HTMLElement>(".player-stage-world"); setReady(!!target.current && !!world.current?.clientWidth); };
    const schedule = () => { if (!disposed && !scheduled) scheduled = requestAnimationFrame(measure); };
    const observer = new MutationObserver(schedule); observer.observe(doc, { subtree: true, childList: true }); doc.addEventListener("load", schedule, true); schedule();
    return () => { disposed = true; cancelAnimationFrame(scheduled); observer.disconnect(); doc.removeEventListener("load", schedule, true); cancel(); target.current = null; world.current = null; };
  }, [frame,revision,scale,viewport.zoom,viewport.offsetX,viewport.offsetY]);
  useLayoutEffect(() => { cancel(); }, [binding.value]);
  useLayoutEffect(() => { const stop = () => cancel(); window.addEventListener("blur", stop); return () => window.removeEventListener("blur", stop); }, []);
  const down = (event: PointerEvent<SVGRectElement>) => {
    const node = target.current, w = world.current, view = frame.current?.contentWindow;
    if (event.defaultPrevented || event.button !== 0 || !node || !w || !view) return;
    const matrix = new DOMMatrixReadOnly(view.getComputedStyle(w).transform);
    event.preventDefault(); event.stopPropagation(); event.currentTarget.focus(); event.currentTarget.setPointerCapture?.(event.pointerId);
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, before: binding.value, value: binding.value, node, style: node.style.transform, stage: { width: w.clientWidth, height: w.clientHeight, a: matrix.a, b: matrix.b, c: matrix.c, d: matrix.d, viewScale: scale * viewport.zoom } };
  };
  const move = (event: PointerEvent<SVGRectElement>) => {
    const d = drag.current; if (!d || d.id !== event.pointerId) return;
    d.value = backgroundPan(d.before, { x: event.clientX-d.x, y: event.clientY-d.y }, d.stage, !event.altKey, event.shiftKey);
    d.node.style.transform = backgroundArtworkStyle(d.value).transform; setDraft(d.value);
  };
  const finish = (event: PointerEvent<SVGRectElement>, abandon = false) => {
    const d = drag.current; if (!d || d.id !== event.pointerId) return;
    if (abandon) { cancel(); return; }
    drag.current = null; setDraft(null); if (d.value.x !== d.before.x || d.value.y !== d.before.y) binding.onChange(d.value);
  };
  const shown = draft ?? binding.value;
  return <div className="background-stage-canvas" role="group" aria-label="真实背景构图编辑">{ready ? <svg onKeyDown={event => { if (event.key === "Escape" && drag.current) { event.preventDefault(); event.stopPropagation(); cancel(); } }}><rect width="100%" height="100%" role="button" tabIndex={0} aria-label="拖动背景位置" className="background-stage-drag" onPointerDown={down} onPointerMove={move} onPointerUp={e => finish(e)} onPointerCancel={e => finish(e,true)} onLostPointerCapture={e => finish(e,true)} onKeyDown={event => {
    if (!event.key.startsWith("Arrow")) return;
    event.preventDefault(); event.stopPropagation(); const step = event.shiftKey ? 1 : .1, key = event.key === "ArrowLeft" || event.key === "ArrowRight" ? "x" : "y", sign = event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 1;
    binding.onChange({ ...binding.value, [key]: Number(Math.max(-100,Math.min(100,binding.value[key]+sign*step)).toFixed(4)) });
  }}/><g className="background-stage-guides"><line x1="33.333%" y1="0" x2="33.333%" y2="100%"/><line x1="66.667%" y1="0" x2="66.667%" y2="100%"/><line x1="0" y1="33.333%" x2="100%" y2="33.333%"/><line x1="0" y1="66.667%" x2="100%" y2="66.667%"/><text x="12" y="24">拖动背景 · {shown.x}% / {shown.y}%</text></g></svg> : <p role="status">正在定位背景画面…</p>}</div>;
}
