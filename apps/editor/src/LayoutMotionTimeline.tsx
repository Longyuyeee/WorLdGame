import { useState } from "react";
import { webLayoutMotionCycleDuration, webLayoutMotionSchedule, type WebLayoutMotionCue, type WebLayoutMotionEffect, type WebLayoutMotionPhase } from "@world-studio/project-domain";
import type { LayoutMotionPreview } from "@world-studio/player-shell/layout";

export function LayoutMotionTimeline({ cue, phase, selection, onSelect, onEdit, onPreview }: { cue: WebLayoutMotionCue; phase: WebLayoutMotionPhase; selection: string; onSelect: (id: string) => void; onEdit: (patch: Partial<Pick<WebLayoutMotionEffect, "delay" | "duration">>) => void; onPreview?: ((request: LayoutMotionPreview) => void) | undefined }) {
  const schedule = webLayoutMotionSchedule(cue, phase), selected = schedule.find(row => row.effect.id === selection) ?? schedule[0]!, total = webLayoutMotionCycleDuration(cue, phase);
  const [from, setFrom] = useState(schedule[0]!.effect.id), [to, setTo] = useState(schedule.at(-1)!.effect.id);
  const first = schedule.findIndex(row => row.effect.id === from), last = schedule.findIndex(row => row.effect.id === to), range = first >= 0 && last >= first ? schedule.slice(first, last + 1).map(row => row.effect.id) : [];
  const valid = Number.isFinite(total) && schedule.every(row => row.start === null || Number.isFinite(row.start) && Number.isFinite(row.end));
  const base = selected.waitingFrom ?? 0, start = base + selected.effect.delay;
  const firstEnabled = schedule.find(row => row.start !== null), align = cue.mode === "sequence" ? 0 : firstEnabled?.effect.delay ?? 0;
  return <section className="layout-motion-timeline" aria-label="阶段时间编排">
    <p>本阶段每轮从 0 ms 计时，{valid ? `共 ${total} ms` : "请先修正时间参数"}。斜纹是等待，彩条是播放；停用项不占时间。</p>
    <div className="layout-motion-time-ruler" aria-hidden="true"><span>0 ms</span><span>{valid ? `${total} ms` : "—"}</span></div>
    <ol aria-label="效果时间范围">{schedule.map((row, index) => <li key={row.effect.id}>
      <button type="button" aria-pressed={selection === row.effect.id} aria-label={`选择时间项 ${index + 1}：${row.effect.name}`} onClick={() => onSelect(row.effect.id)}>
        <span>{index + 1}. {row.effect.name}</span><small>{row.start === null ? "已停用，不占时间" : valid ? `${row.start}–${row.end} ms · 等待 ${row.effect.delay} ms${row.effect.finish === "hold" ? " · 结束保留" : ""}` : "时间参数待修正"}</small>
        <span className="layout-motion-time-track" aria-hidden="true">{valid && row.start !== null && total > 0 && <><i className="layout-motion-time-wait" style={{ left: `${row.waitingFrom! / total * 100}%`, width: `${(row.start - row.waitingFrom!) / total * 100}%` }} /><i className="layout-motion-time-active" style={{ left: `${row.start / total * 100}%`, width: `${(row.end! - row.start) / total * 100}%`, background: ["#8061be", "#168c87", "#b45d8d", "#b37d25"][index % 4] }} /></>}</span>
      </button>
    </li>)}</ol>
    <fieldset><legend>调整“{selected.effect.name}”</legend>
      <label>开始时间 ms<input aria-label="所选效果开始时间" type="number" min={base} max={base + 5000} step={1} disabled={!selected.effect.enabled} value={Number.isFinite(start) ? start : ""} onChange={event => onEdit({ delay: event.target.value === "" ? NaN : Number(event.target.value) - base })} /></label>
      <input aria-label="开始时间滑杆" type="range" min={base} max={base + 5000} step={50} disabled={!selected.effect.enabled || !valid} value={Number.isFinite(start) ? start : base} onChange={event => onEdit({ delay: Number(event.target.value) - base })} />
      <label>单次时长 ms<input aria-label="所选效果单次时长" type="number" min={100} max={4000} step={1} value={Number.isFinite(selected.effect.duration) ? selected.effect.duration : ""} onChange={event => onEdit({ duration: event.target.value === "" ? NaN : Number(event.target.value) })} /></label>
      <input aria-label="单次时长滑杆" type="range" min={100} max={4000} step={50} disabled={!valid} value={Number.isFinite(selected.effect.duration) ? selected.effect.duration : 100} onChange={event => onEdit({ duration: Number(event.target.value) })} />
      <button type="button" disabled={!selected.effect.enabled || selected.effect.delay === align} onClick={() => onEdit({ delay: align })}>{cue.mode === "sequence" ? "紧接前项播放" : "与首个启用项对齐"}</button>
      <small>{cue.mode === "sequence" ? `当前项最早从 ${base} ms 开始，修改前项会带动后项。` : "并行项可独立调整开始时间。"}本项播放 {selected.effect.repeats} 次。</small>
    </fieldset>
    {onPreview && <fieldset><legend>局部试播</legend>
      <label>从<select aria-label="试播范围起点" value={from} onChange={event => setFrom(event.target.value)}>{schedule.map((row, i) => <option key={row.effect.id} value={row.effect.id}>{i + 1}. {row.effect.name}</option>)}</select></label>
      <label>到<select aria-label="试播范围终点" value={to} onChange={event => setTo(event.target.value)}>{schedule.map((row, i) => <option key={row.effect.id} value={row.effect.id}>{i + 1}. {row.effect.name}</option>)}</select></label>
      <button type="button" disabled={!valid || !range.some(id => schedule.find(row => row.effect.id === id)!.effect.enabled)} onClick={() => onPreview({ phase, effectIds: range, serial: Date.now() })}>试播这个范围</button>
      <small>按列表选取连续项，保留各项延迟和组合方式，从选定范围重新计时，播放一轮。{range.length === 0 ? "终点须位于起点之后或同一项。" : ""}</small>
    </fieldset>}
  </section>;
}
