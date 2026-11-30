import { webReadingSegmentSignature } from "@world-studio/project-domain";
import { useEffect, useRef, useState, type PointerEvent, type KeyboardEvent } from "react";
import type { WebReadingSequenceSegment } from "@world-studio/project-domain";

type Handle = "from" | "to" | "move";
interface Drag { pointer: number; x: number; width: number; span: number; start: number; end: number; key: string; kind: Handle; base: WebReadingSequenceSegment; next: WebReadingSequenceSegment; }
interface Box { pointer: number; x: number; current: number; left: number; width: number; start: number; span: number; additive: boolean; before: readonly number[]; }
export function ReadingSequenceSegmentCanvas({ focusRequest = 0, segments, selected, draft, valid, steps, phase, prefix, onSelect, onDraft, onCommit, batch }: {
  focusRequest?: number; segments: readonly WebReadingSequenceSegment[]; selected: string; draft: WebReadingSequenceSegment; valid: boolean; steps: number; phase: "入场" | "退出"; prefix: string;
  onSelect: (key: string) => void; onDraft: (next: WebReadingSequenceSegment) => void; onCommit: (next: WebReadingSequenceSegment, key: string) => void;
  batch?: { keys: readonly number[]; onSelect: (keys: readonly number[]) => void };
}) {
  const axis = useRef<HTMLDivElement>(null), gesture = useRef<Drag | null>(null), [viewStart, setViewStart] = useState(1), [span, setSpan] = useState(12), [dragging, setDragging] = useState(false);
  const boxRef = useRef<Box | null>(null), [box, setBox] = useState<Box | null>(null), anchor = useRef<number | undefined>(undefined);
  const total = Math.min(240, Math.max(2, steps, ...segments.map(row => row.to), Number.isFinite(draft.to) ? draft.to : 2)), start = gesture.current?.start ?? Math.min(viewStart, total - 1), end = gesture.current?.end ?? Math.min(total, start + span), width = end - start, title = `${prefix}${phase}`;
  const signature = webReadingSegmentSignature(segments);
  useEffect(() => { gesture.current = null; setDragging(false); boxRef.current = null; setBox(null); }, [signature, steps]);
  useEffect(() => { boxRef.current = null; setBox(null); anchor.current = undefined; }, [!!batch]);
  useEffect(() => { if (focusRequest && valid) { setViewStart(Math.max(1, draft.from - 1)); setSpan(Math.min(239, Math.max(12, draft.to - draft.from + 2))); } }, [focusRequest]);
  const position = (step: number) => (Math.max(start, Math.min(end, step)) - start) / width * 100;
  const bounds = (key: string, base: WebReadingSequenceSegment) => { const others = segments.filter(row => String(row.from) !== key); return { min: Math.max(1, ...others.filter(row => row.to <= base.from).map(row => row.to)), max: Math.min(240, ...others.filter(row => row.from >= base.to).map(row => row.from)) }; };
  const adjusted = (base: WebReadingSequenceSegment, key: string, kind: Handle, delta: number) => {
    const { min, max } = bounds(key, base);
    if (kind === "from") return { ...base, from: Math.max(min, Math.min(base.to - 1, base.from + delta)) };
    if (kind === "to") return { ...base, to: Math.max(base.from + 1, Math.min(max, base.to + delta)) };
    const shift = Math.max(min - base.from, Math.min(max - base.to, delta)); return { ...base, from: base.from + shift, to: base.to + shift };
  };
  const begin = (event: PointerEvent<HTMLButtonElement>, base: WebReadingSequenceSegment, key: string, kind: Handle) => {
    if (event.button !== 0 || !axis.current) return;
    event.preventDefault(); event.currentTarget.focus(); if (key !== selected) { onSelect(key); return; }
    gesture.current = { pointer: event.pointerId, x: event.clientX, width: axis.current.getBoundingClientRect().width, span: width, start, end, key, kind, base: { ...base }, next: { ...base } }; setDragging(true); event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const move = (event: PointerEvent<HTMLButtonElement>) => { const drag = gesture.current; if (!drag || drag.pointer !== event.pointerId || drag.width <= 0) return; drag.next = adjusted(drag.base, drag.key, drag.kind, Math.round((event.clientX - drag.x) * drag.span / drag.width)); onDraft(drag.next); };
  const cancel = () => { const drag = gesture.current; gesture.current = null; setDragging(false); if (drag) onDraft(drag.base); };
  const finish = (event: PointerEvent<HTMLButtonElement>) => { const drag = gesture.current; if (!drag || drag.pointer !== event.pointerId) return; gesture.current = null; setDragging(false); if (drag.next.from !== drag.base.from || drag.next.to !== drag.base.to) onCommit(drag.next, drag.key); if (event.currentTarget.hasPointerCapture?.(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); };
  const keyboard = (event: KeyboardEvent<HTMLButtonElement>, base: WebReadingSequenceSegment, key: string, kind: Handle) => {
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); cancel(); return; }
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault(); const delta = event.key === "Home" ? -240 : event.key === "End" ? 240 : (event.key === "ArrowLeft" ? -1 : 1) * (event.shiftKey ? 5 : 1), next = adjusted(base, key, kind, delta);
    if (next.from !== base.from || next.to !== base.to) onCommit(next, key);
  };
  const boxKeys = (value: Box) => {
    const step = (x: number) => value.start + Math.max(0, Math.min(1, (x - value.left) / value.width)) * value.span, low = Math.min(step(value.x), step(value.current)), high = Math.max(step(value.x), step(value.current));
    return segments.filter(row => value.additive && value.before.includes(row.from) || row.from < high && row.to > low).map(row => row.from);
  };
  const cancelBox = () => { boxRef.current = null; setBox(null); };
  const visible = segments.filter(row => String(row.from) !== selected || !valid), selectedRows = batch ? segments : valid ? [...visible, draft] : visible, ticks = Array.from({ length: width + 1 }, (_, i) => start + i).filter((step, i) => width <= 16 || i % Math.ceil(width / 12) === 0 || step === end);
  const batchKeys = box ? boxKeys(box) : batch?.keys ?? [];
  const focusBatch = () => { const rows = segments.filter(row => batch?.keys.includes(row.from)); if (!rows.length) return; const first = Math.min(...rows.map(row => row.from)), last = Math.max(...rows.map(row => row.to)); setViewStart(Math.max(1, first - 1)); setSpan(Math.min(239, Math.max(12, last - first + 2))); };
  return <div className="reading-speed-canvas">
    {batch && <button type="button" disabled={!!box || !batch.keys.length} onClick={focusBatch}>定位所选{phase}速度段</button>}
    <div className="reading-speed-chart" ref={axis} aria-label={`${title}速度段范围图`} data-dragging={dragging || !!box || undefined} data-batch={!!batch || undefined} tabIndex={batch ? 0 : undefined}
      onPointerDown={event => { if (!batch || event.button !== 0 || (event.target as Element).closest("button")) return; const rect = event.currentTarget.getBoundingClientRect(); if (rect.width <= 0) return; event.preventDefault(); event.currentTarget.focus(); const next: Box = { pointer: event.pointerId, x: event.clientX, current: event.clientX, left: rect.left, width: rect.width, start, span: width, additive: event.shiftKey || event.ctrlKey || event.metaKey, before: batch.keys }; boxRef.current = next; setBox(next); event.currentTarget.setPointerCapture?.(event.pointerId); }}
      onPointerMove={event => { const active = boxRef.current; if (!active || active.pointer !== event.pointerId) return; const next = { ...active, current: event.clientX }; boxRef.current = next; setBox(next); }}
      onPointerUp={event => { const active = boxRef.current; if (!active || active.pointer !== event.pointerId) return; const next = { ...active, current: event.clientX }; if (Math.abs(next.current - next.x) >= 4) batch?.onSelect(boxKeys(next)); else if (!active.additive) batch?.onSelect([]); cancelBox(); if (event.currentTarget.hasPointerCapture?.(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); }}
      onPointerCancel={cancelBox} onLostPointerCapture={cancelBox} onKeyDown={event => { if (batch && event.key === "Escape") { event.preventDefault(); event.stopPropagation(); cancelBox(); } }}>
      <div className="reading-speed-axis" />{steps < end && <div className="reading-speed-future" style={{ left: `${position(steps)}%`, right: 0 }}><small>后续文字</small></div>}
      {selectedRows.filter(row => row === draft && dragging || row.to > start && row.from < end).map(row => {
        const chosen = batch ? batchKeys.includes(row.from) : valid && row === draft, key = !batch && chosen ? selected : String(row.from), base = row;
        return <button type="button" key={!batch && chosen ? "draft" : row.from} className="reading-speed-bar" data-selected={chosen || undefined} data-new={!batch && chosen && selected === "new" || undefined} aria-label={`选择${phase}速度段：第${row.from}→${row.to}步`} aria-pressed={chosen} style={{ left: `${position(row.from)}%`, width: `${position(row.to) - position(row.from)}%` }} onClick={event => { if (batch) { const from = segments.findIndex(item => item.from === anchor.current), to = segments.indexOf(row), keys = event.shiftKey && from >= 0 ? segments.slice(Math.min(from, to), Math.max(from, to) + 1).map(item => item.from) : batch.keys.includes(row.from) ? batch.keys.filter(item => item !== row.from) : [...batch.keys, row.from]; batch.onSelect([...new Set(keys)].sort((a, b) => a - b)); if (!event.shiftKey) anchor.current = row.from; } else if (!chosen) onSelect(key); }} onPointerDown={event => !batch && begin(event, base, key, "move")} onPointerMove={move} onPointerUp={finish} onPointerCancel={cancel} onLostPointerCapture={cancel} onKeyDown={event => !batch && keyboard(event, base, key, "move")}><span>{!batch && chosen && selected === "new" ? "待添加 · " : ""}{row.speed}%{row.profile ? " · 曲线" : ""}</span></button>;
      })}
      {!batch && valid && (["from", "to"] as const).filter(kind => gesture.current?.kind === kind || draft[kind] >= start && draft[kind] <= end).map(kind => { const limit = bounds(selected, draft), minimum = kind === "from" ? limit.min : draft.from + 1, maximum = kind === "from" ? draft.to - 1 : limit.max; return <button type="button" role="slider" key={kind} aria-label={`调整${phase}速度段${kind === "from" ? "起点" : "终点"}`} aria-valuemin={minimum} aria-valuemax={maximum} aria-valuenow={draft[kind]} aria-valuetext={`第${draft[kind]}步`} className={`reading-speed-handle reading-speed-${kind}`} style={{ left: `${position(draft[kind])}%` }} onPointerDown={event => begin(event, draft, selected, kind)} onPointerMove={move} onPointerUp={finish} onPointerCancel={cancel} onLostPointerCapture={cancel} onKeyDown={event => keyboard(event, draft, selected, kind)}>{kind === "from" ? "起" : "止"}</button>; })}
      {box && <div className="reading-speed-box" style={{ left: `${Math.max(0, Math.min(100, (Math.min(box.x, box.current) - box.left) / box.width * 100))}%`, width: `${(Math.max(0, Math.min(box.width, Math.max(box.x, box.current) - box.left)) - Math.max(0, Math.min(box.width, Math.min(box.x, box.current) - box.left))) / box.width * 100}%` }} />}
      {ticks.map(step => <span className="reading-speed-tick" key={step} style={{ left: `${position(step)}%` }}>{step}</span>)}
    </div>
    <small>{batch ? "点选切换多段，Shift点选连续段；在图的空白处横向框选，Shift／Ctrl框选追加，Esc取消框选。选中只决定操作范围，采用后才更新舞台。" : "点选紫色段，拖动起／止手柄或整段，自动吸附整数步并停在相邻段边界；松手更新真实舞台，记一次撤销。方向键1步，Shift为5步，Esc取消拖动。"}</small>
    <details><summary>{phase}范围图视野 · 第{start}～{end}步</summary><label>{title}范围图起步<input aria-label={`${title}范围图起步`} type="number" min={1} max={239} value={start} disabled={dragging || !!box} onChange={event => { const next = Number(event.target.value); if (Number.isInteger(next) && next >= 1 && next <= 239) setViewStart(next); }} /></label><label>{title}范围图显示间隔<select aria-label={`${title}范围图显示间隔`} value={span} disabled={dragging || !!box} onChange={event => setSpan(Number(event.target.value))}>{[8, 12, 24, 48, 239].map(n => <option key={n} value={n}>{n === 239 ? "全部" : `${n}步`}</option>)}</select></label><div className="reading-reveal-actions"><button type="button" disabled={dragging || !!box || start <= 1} onClick={() => setViewStart(Math.max(1, start - span))}>向前查看{phase}范围</button><button type="button" disabled={dragging || !!box || end >= total} onClick={() => setViewStart(Math.min(total - 1, start + span))}>向后查看{phase}范围</button>{!batch && <button type="button" disabled={dragging || !valid} onClick={() => { setViewStart(Math.max(1, draft.from - 1)); setSpan(Math.min(239, Math.max(12, draft.to - draft.from + 2))); }}>定位所选{phase}速度段</button>}</div></details>
  </div>;
}
