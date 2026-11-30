import { useLayoutEffect, useRef, useState, type PointerEvent, type RefObject } from "react";
import type { StageCanvasTransform } from "./stage-canvas-view";
import type { PreviewCameraGeometry } from "./preview-media-runtime";
import { cameraGesture, cameraNumber, type CameraMode, type CameraSettings } from "./camera-authoring";
import { cameraTransform } from "@world-studio/player-shell/camera";

export interface CameraStageBinding {
  readonly value: CameraSettings; readonly from: PreviewCameraGeometry; readonly mode: CameraMode;
  readonly guides: boolean; readonly sample: number; readonly playRequest: number;
  readonly onChange: (value: CameraSettings) => void;
}
type Props = { frame: RefObject<HTMLIFrameElement | null>; host: RefObject<HTMLDivElement | null>; revision: number; scale: number; viewport: StageCanvasTransform; binding: CameraStageBinding };
interface CameraBox { readonly x: number; readonly y: number; readonly width: number; readonly height: number }
/** Manipulates the native static Player stage, never the editor-only viewport transform. */
export function CameraStageCanvas({ frame, host, revision, scale, viewport, binding }: Props) {
  const svg = useRef<SVGSVGElement>(null), world = useRef<HTMLElement | null>(null), animation = useRef<Animation | null>(null), played = useRef(0);
  const [box, setBox] = useState<CameraBox | null>(null), [gesture, setGesture] = useState<CameraSettings | null>(null), [playing, setPlaying] = useState(false);
  const drag = useRef<{ id: number; start: { x: number; y: number }; before: CameraSettings; draft: CameraSettings; world: HTMLElement; transform: string; changed: boolean } | null>(null);
  const stopAnimation = () => { if (animation.current) animation.current.onfinish = null; animation.current?.cancel(); animation.current = null; setPlaying(false); };
  const cancel = () => { const d = drag.current; if (d) d.world.style.transform = d.transform; drag.current = null; setGesture(null); };
  useLayoutEffect(() => {
    setBox(null);
    const doc = frame.current?.contentDocument, view = doc?.defaultView;
    if (!doc || !view) return;
    let scheduled = 0, disposed = false;
    const measure = () => {
      scheduled = 0;
      const element = doc.querySelector<HTMLElement>(".player-stage-world");
      if (!element || !element.clientWidth || !element.clientHeight) return;
      world.current = element;
      const rect = element.getBoundingClientRect(), matrix = new DOMMatrixReadOnly(view.getComputedStyle(element).transform);
      const s = scale * viewport.zoom;
      const next = { x: (rect.left + rect.width / 2 - matrix.e) * s + viewport.offsetX, y: (rect.top + rect.height / 2 - matrix.f) * s + viewport.offsetY, width: element.clientWidth * s, height: element.clientHeight * s };
      setBox(old => JSON.stringify(old) === JSON.stringify(next) ? old : next);
    };
    const schedule = () => { if (!disposed && !scheduled) scheduled = requestAnimationFrame(measure); };
    const resize = typeof view.ResizeObserver === "undefined" ? undefined : new view.ResizeObserver(schedule);
    if (doc.body) resize?.observe(doc.body);
    const mutation = new MutationObserver(schedule); mutation.observe(doc.body, { childList: true, subtree: true });
    doc.addEventListener("load", schedule, true); view.addEventListener("resize", schedule); schedule();
    return () => { disposed = true; cancelAnimationFrame(scheduled); resize?.disconnect(); mutation.disconnect(); doc.removeEventListener("load", schedule, true); view.removeEventListener("resize", schedule); cancel(); stopAnimation(); world.current = null; };
  }, [frame, host, revision, scale, viewport.zoom, viewport.offsetX, viewport.offsetY]);
  useLayoutEffect(() => {
    const stop = () => cancel(); window.addEventListener("blur", stop);
    return () => window.removeEventListener("blur", stop);
  }, []);
  useLayoutEffect(() => { cancel(); }, [binding.mode, binding.value]);
  useLayoutEffect(() => {
    const element = world.current;
    if (!element || !box) return;
    stopAnimation();
    element.style.transition = "none"; element.style.transform = cameraTransform(binding.value);
    const reduced = frame.current?.contentWindow?.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!element.animate || binding.value.duration === 0 || reduced && binding.sample === 100) return;
    const keyframes = [{ transform: cameraTransform(binding.from) }, { transform: cameraTransform(binding.value) }];
    if (binding.playRequest > played.current) {
      played.current = binding.playRequest;
      animation.current = element.animate(keyframes, { duration: binding.value.duration, easing: binding.value.easing });
      setPlaying(true); animation.current.onfinish = () => setPlaying(false);
    } else if (binding.sample < 100) {
      animation.current = element.animate(keyframes, { duration: binding.value.duration, easing: binding.value.easing, fill: "both" });
      animation.current.pause(); animation.current.currentTime = binding.sample / 100 * binding.value.duration;
    }
    return stopAnimation;
  }, [box, revision, binding.value, binding.from, binding.sample, binding.playRequest]);
  const at = (event: PointerEvent<SVGGElement>) => { const rect = svg.current!.getBoundingClientRect(); return { x: event.clientX - rect.left - box!.x, y: event.clientY - rect.top - box!.y }; };
  const down = (event: PointerEvent<SVGGElement>) => {
    if (event.button !== 0 || !world.current || !box || binding.sample !== 100) return;
    event.preventDefault(); event.stopPropagation(); event.currentTarget.focus(); stopAnimation();
    world.current.style.transform = cameraTransform(binding.value);
    event.currentTarget.setPointerCapture?.(event.pointerId);
    drag.current = { id: event.pointerId, start: at(event), before: binding.value, draft: binding.value, world: world.current, transform: world.current.style.transform, changed: false };
  };
  const move = (event: PointerEvent<SVGGElement>) => {
    const d = drag.current; if (!d || d.id !== event.pointerId || !box) return;
    d.draft = cameraGesture(d.before, binding.mode, d.start, at(event), box, !event.altKey, event.shiftKey);
    d.changed = ["x", "y", "zoom", "rotation"].some(k => d.draft[k as keyof CameraSettings] !== d.before[k as keyof CameraSettings]);
    d.world.style.transform = cameraTransform(d.draft); setGesture(d.draft);
  };
  const finish = (event: PointerEvent<SVGGElement>, abandon = false) => {
    const d = drag.current; if (!d || d.id !== event.pointerId) return;
    if (abandon) { cancel(); return; }
    drag.current = null; setGesture(null); if (d.changed) binding.onChange(d.draft);
  };
  const shown = gesture ?? binding.value, label = { pan: "舞台拖动镜头平移", zoom: "舞台拖动镜头倍率", rotation: "舞台拖动镜头旋转" }[binding.mode];
  const center = box ? { x: box.x, y: box.y } : null;
  const handle = box ? { x: Math.max(24, Math.min((host.current?.clientWidth ?? box.width) - 24, box.x + (binding.mode === "pan" ? 0 : box.width * .25))), y: Math.max(24, Math.min((host.current?.clientHeight ?? box.height) - 24, box.y - (binding.mode === "pan" ? 0 : box.height * .2))) } : null;
  return <div className="camera-stage-canvas" role="group" aria-label="真实镜头构图编辑">{box && center && handle ? <svg ref={svg} onKeyDown={event => { if (event.key === "Escape" && drag.current) { event.preventDefault(); event.stopPropagation(); cancel(); } }}>
    {binding.guides && <g className="camera-stage-guides"><rect x={box.x - box.width / 2} y={box.y - box.height / 2} width={box.width} height={box.height}/>{[1, 2].map(n => <g key={n}><path d={`M${box.x - box.width / 2 + box.width * n / 3} ${box.y - box.height / 2}v${box.height}`}/><path d={`M${box.x - box.width / 2} ${box.y - box.height / 2 + box.height * n / 3}h${box.width}`}/></g>)}</g>}
    <circle data-stage-focus-point="true" cx={center.x} cy={center.y} r={0}/>
    {binding.sample === 100 && !playing && <g role="button" tabIndex={0} aria-label={label} className="camera-stage-handle" transform={`translate(${handle.x} ${handle.y})`} onPointerDown={down} onPointerMove={move} onPointerUp={e => finish(e)} onPointerCancel={e => finish(e, true)} onLostPointerCapture={e => finish(e, true)} onKeyDown={event => {
      if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
      event.preventDefault(); event.stopPropagation(); const direction = ["ArrowLeft", "ArrowDown"].includes(event.key) ? -1 : 1;
      if (binding.mode === "pan") binding.onChange({ ...binding.value, ...(event.key === "ArrowLeft" || event.key === "ArrowRight" ? { x: cameraNumber(binding.value.x + (event.key === "ArrowLeft" ? -1 : 1) * (event.shiftKey ? 1 : .1), -100, 100) } : { y: cameraNumber(binding.value.y + (event.key === "ArrowUp" ? -1 : 1) * (event.shiftKey ? 1 : .1), -100, 100) }) });
      else if (binding.mode === "zoom") binding.onChange({ ...binding.value, zoom: cameraNumber(binding.value.zoom + direction * (event.shiftKey ? .1 : .01), .5, 3) });
      else binding.onChange({ ...binding.value, rotation: cameraNumber(binding.value.rotation + direction * (event.shiftKey ? 5 : 1), -30, 30) });
    }}><circle r={24} fill="transparent"/><circle r={13}/><path d="M-6 0h12 M0 -6v12"/><text x={20} y={-18}>{binding.mode === "pan" ? `${shown.x}% / ${shown.y}%` : binding.mode === "zoom" ? `${shown.zoom}×` : `${shown.rotation}°`}</text></g>}
  </svg> : <p role="status">正在定位镜头画面…</p>}{playing && <p className="camera-playing-note" role="status">正在试播运镜 · 可回到目标构图</p>}</div>;
}
