import type { CSSProperties, PointerEvent, KeyboardEvent } from "react";
import type { ReadingTimingDeltaKind } from "./reading-timing-edit";

interface TimingRow { readonly at: number; readonly arrivedAt: number; readonly exitAt?: number; readonly endAt: number; readonly value?: { readonly exit?: { readonly effect: string } } | undefined; }
export function ReadingTimingTrack({ row, name, localKey, selected, sample, viewEnd, onSelect, onStart, onMove, onFinish, onCancel, onNudge }: {
  row: TimingRow; name: string; localKey: string; selected: boolean; sample: number; viewEnd: number;
  onSelect: (append: boolean) => void; onStart: (event: PointerEvent<HTMLButtonElement>, kind: ReadingTimingDeltaKind) => void;
  onMove: (event: PointerEvent<HTMLButtonElement>) => void; onFinish: () => void; onCancel: () => void;
  onNudge: (kind: ReadingTimingDeltaKind, milliseconds: number) => void;
}) {
  const point = (time: number) => Math.max(0, Math.min(100, time / viewEnd * 100));
  const range = (start: number, end: number): CSSProperties => ({ left: `${point(start)}%`, width: `${Math.min(100 - point(start), Math.max(.4, (end - start) / viewEnd * 100))}%` });
  const events = (kind: ReadingTimingDeltaKind) => ({ onPointerDown: (event: PointerEvent<HTMLButtonElement>) => onStart(event, kind), onPointerMove: onMove, onPointerUp: onFinish, onPointerCancel: onCancel, onLostPointerCapture: onCancel,
    onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => { if (["ArrowLeft", "ArrowRight"].includes(event.key)) { event.preventDefault(); onNudge(kind, (event.key === "ArrowLeft" ? -1 : 1) * (event.shiftKey ? 100 : 10)); } } });
  const handle = (kind: ReadingTimingDeltaKind, time: number, label: string, hint: string, disabled = false) => <button type="button" className={`reading-timing-handle reading-timing-handle-${kind}`} style={{ left: `clamp(6px, ${point(time)}%, calc(100% - 6px))` }} aria-label={`${label}：${name}`} title={hint} disabled={disabled} {...events(kind)}>⋮</button>;
  return <div className="reading-timing-track" data-has-exit={row.exitAt !== undefined || undefined}>
    <span className="reading-timing-playhead" style={{ left: `${point(sample)}%` }} />
    <div className="reading-timing-bar" style={range(row.at, row.arrivedAt)}><button type="button" className="reading-timing-drag" disabled={!localKey} aria-label={`移动时间组：${name}`} aria-pressed={selected} title="整体平移本组全部阶段" {...events("shift")} onClick={event => { if (event.detail === 0) onSelect(event.ctrlKey || event.metaKey); }}>↔ {name}</button></div>
    {!!localKey && handle("duration", row.arrivedAt, "调整时间组时长", "调整入场每字时长；方向键10 ms，Shift为100 ms")}
    {row.exitAt !== undefined && <>
      <div className="reading-timing-phase-hold" style={range(row.arrivedAt, row.exitAt)}><span>停留</span></div>
      <div className="reading-timing-phase-exit" style={range(row.exitAt, row.endAt)}><span>退出</span></div>
      {handle("hold", row.exitAt, "调整整组停留", "改变停留时间；多组同步增减并保留原差异。方向键10 ms，Shift为100 ms")}
      {handle("exitDuration", row.endAt, "调整退出时长", row.value?.exit?.effect === "instant" ? "立即隐藏不使用动画时长；可调整停留与逐字错开" : "调整退出每字时长，逐字错开和退出顺序保持。方向键10 ms，Shift为100 ms", row.value?.exit?.effect === "instant")}
    </>}
  </div>;
}
