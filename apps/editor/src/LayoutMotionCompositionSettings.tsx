import type { LayoutMotionPreviewContext } from "./LayoutMotionReusePreview";
import { useState } from "react";
import { WEB_LAYOUT_MOTION_EFFECT_LIMIT, WEB_LAYOUT_MOTION_PRESETS, webLayoutMotionCycleDuration, webLayoutMotionEffects, webLayoutMotionProperties, type WebLayoutMotionCue, type WebLayoutMotionEffect, type WebLayoutMotionPhase, type WebLayoutMotionPreset } from "@world-studio/project-domain";
import type { LayoutMotionPreview } from "@world-studio/player-shell/layout";
import { LayoutMotionTriggerSettings } from "./LayoutMotionTriggerSettings";
import { newMotionEffect, singleMotion, withMotionEffects } from "./layout-motion-composition";
import { webLayoutMotionSchedule } from "@world-studio/project-domain";
import { LayoutMotionTimeline } from "./LayoutMotionTimeline";
import { LayoutMotionValueSettings } from "./LayoutMotionValueSettings";
import { WEB_LAYOUT_MOTION_EASINGS, withWebLayoutMotionPreset } from "@world-studio/project-domain";

export function LayoutMotionCompositionSettings({ cue, phase, button, onChange, onPreview, onPreviewEmphasis, onOpenPresets,previewContext,automaticOnly }: { previewContext?:LayoutMotionPreviewContext|undefined;automaticOnly?:boolean|undefined; cue: WebLayoutMotionCue; phase: WebLayoutMotionPhase; button: boolean; onChange: (cue: WebLayoutMotionCue | undefined) => void; onPreview?: ((request: LayoutMotionPreview | undefined) => void) | undefined; onPreviewEmphasis?: ((mode: "effect" | "triggers" | "normal") => void) | undefined; onOpenPresets?: ((id: string, entry: HTMLButtonElement) => void) | undefined }) {
  const [task, setTask] = useState("list"), [selection, setSelection] = useState(cue.effectId), [preset, setPreset] = useState(Object.keys(WEB_LAYOUT_MOTION_PRESETS[phase])[0] as WebLayoutMotionPreset);
  const rows = webLayoutMotionEffects(cue, phase), selected = rows.find(row => row.id === selection) ?? rows[0]!, index = rows.indexOf(selected);
  const changeRows = (next: readonly WebLayoutMotionEffect[]) => onChange(withMotionEffects(cue, next));
  const edit = (patch: Partial<Pick<WebLayoutMotionEffect, "name" | "enabled" | "preset" | "duration" | "delay" | "strength" | "easing" | "repeats">>) => changeRows(rows.map(row => row.id === selected.id ? { ...row, ...patch } : row));
  const add = (copy = false) => { const row = newMotionEffect(cue, phase, preset, copy ? selected : undefined); changeRows([...rows, row]); setSelection(row.id); setTask("parameters"); };
  const move = (offset: number) => { const next = [...rows]; [next[index], next[index + offset]] = [next[index + offset]!, next[index]!]; changeRows(next); };
  const schedule = webLayoutMotionSchedule(cue, phase);
  const influenceEnd = (row: typeof schedule[number]) => row.effect.finish === "hold" || phase === "exit" && row.effect.finish === undefined ? webLayoutMotionCycleDuration(cue, phase) : row.end!;
  const conflicts = [...new Set(schedule.flatMap((a, index) => schedule.slice(index + 1).flatMap(b => a.start !== null && b.start !== null && a.start < influenceEnd(b) && b.start < influenceEnd(a) ? webLayoutMotionProperties(a.effect.preset, a.effect.custom).filter(property => webLayoutMotionProperties(b.effect.preset, b.effect.custom).includes(property)) : [])))];
  const preview = (effectId?: string) => onPreview?.({ phase, ...(effectId ? { effectId } : {}), serial: Date.now() });
  return <div className="layout-motion-composition">
    <nav className="layout-motion-tasks" aria-label="组合动效任务">{[["list", "效果列表与顺序"], ["timeline", "时间编排"], ["parameters", "所选效果参数"], ["playback", "播放与触发"]].map(([key, name]) => <button type="button" key={key} aria-pressed={task === key} onClick={() => setTask(key!)}>{name}</button>)}</nav>
    {task === "timeline" && <LayoutMotionTimeline cue={cue} phase={phase} selection={selected.id} onSelect={setSelection} onEdit={edit} onPreview={onPreview} />}
    {task === "list" && <>
      <label>组合方式<select aria-label="组件动效组合方式" value={cue.mode} onChange={event => onChange({ ...cue, mode: event.target.value as "parallel" | "sequence" })}><option value="parallel">同时播放</option><option value="sequence">按列表顺序播放</option></select></label>
      <ol className="layout-motion-effects" aria-label="本阶段效果列表">{rows.map((row, position) => <li key={row.id} data-selected={row.id === selected.id}><button type="button" aria-label={`编辑效果 ${position + 1}：${row.name}`} aria-pressed={row.id === selected.id} onClick={() => { setSelection(row.id); setTask("parameters"); }}><span>{position + 1}. {row.name}</span><small>{row.enabled ? "已启用" : "已停用"} · {row.delay + row.duration * row.repeats} ms</small></button><label><input type="checkbox" aria-label={`启用效果 ${position + 1}：${row.name}`} checked={row.enabled} onChange={event => changeRows(rows.map(item => item.id === row.id ? { ...item, enabled: event.target.checked } : item))} />启用</label></li>)}</ol>
      <label>添加效果<select aria-label="待添加动效" value={preset} onChange={event => setPreset(event.target.value as WebLayoutMotionPreset)}>{Object.entries(WEB_LAYOUT_MOTION_PRESETS[phase]).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label><button type="button" disabled={rows.length >= WEB_LAYOUT_MOTION_EFFECT_LIMIT} onClick={() => add()}>添加到效果列表</button>
      <small>已添加 {rows.length}/{WEB_LAYOUT_MOTION_EFFECT_LIMIT} 项。停用保留参数；选中一项可调参、复制和调整顺序。</small>
      {cue.mode === "parallel" && conflicts.length > 0 && <p role="status">{conflicts.join("、")}有多个效果同时控制：重叠或保留期间列表靠后的效果优先。可调整顺序，或改为顺序播放。</p>}
    </>}
    {task === "parameters" && <>
      <label>当前效果<select aria-label="当前动效" value={selected.id} onChange={event => setSelection(event.target.value)}>{rows.map((row, position) => <option key={row.id} value={row.id}>{position + 1}. {row.name}</option>)}</select></label>
      <label>效果名称<input aria-label="效果名称" maxLength={60} value={selected.name} onChange={event => edit({ name: event.target.value })} /></label>
      <label><input type="checkbox" aria-label="启用所选效果" checked={selected.enabled} onChange={event => edit({ enabled: event.target.checked })} />启用所选效果</label>
      <label>效果预设<select aria-label="所选动效预设" value={selected.preset} onChange={event => changeRows(rows.map(row => row.id === selected.id ? withWebLayoutMotionPreset(row, phase, event.target.value as WebLayoutMotionPreset) : row))}>{Object.entries(WEB_LAYOUT_MOTION_PRESETS[phase]).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
      <div className="layout-motion-numbers">{([["duration", "时长", 100, 4000, "ms"], ["delay", "延迟", 0, 5000, "ms"], ...(selected.preset !== "custom" ? [["strength", "强度", 0, 100, "%"] as const] : []), ...(phase === "emphasis" ? [["repeats", "次数", 1, 5, "次"] as const] : [])] as const).map(([key, label, min, max, unit]) => <label key={key}>{label} {unit}<input aria-label={`所选效果${label}`} type="number" min={min} max={max} step={1} value={Number.isFinite(selected[key]) ? selected[key] : ""} onChange={event => edit({ [key]: event.target.value === "" ? NaN : Number(event.target.value) })} /></label>)}</div>
      <label>缓动<select aria-label="所选效果缓动" value={selected.easing} onChange={event => edit({ easing: event.target.value as WebLayoutMotionEffect["easing"] })}>{Object.entries(WEB_LAYOUT_MOTION_EASINGS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
      <LayoutMotionValueSettings previewContext={previewContext} value={selected} phase={phase} loop={!!cue.loop} onChange={value => changeRows(rows.map(row => row.id === selected.id ? value : row))} />
      <div className="layout-motion-actions"><button type="button" disabled={index === 0} onClick={() => move(-1)}>上移所选效果</button><button type="button" disabled={index === rows.length - 1} onClick={() => move(1)}>下移所选效果</button><button type="button" disabled={rows.length >= WEB_LAYOUT_MOTION_EFFECT_LIMIT} onClick={() => add(true)}>复制所选效果</button><button type="button" onClick={() => { changeRows(rows.filter(row => row.id !== selected.id)); setTask("list"); }}>移除所选效果</button></div>
      {onPreview && <button type="button" disabled={!selected.enabled} onClick={() => preview(selected.id)}>只试播所选效果</button>}{onOpenPresets && <button type="button" onClick={event => onOpenPresets(selected.id, event.currentTarget)}>所选效果 · 保存与复用</button>}<button type="button" onClick={() => onChange(singleMotion(cue, selected))}>退回单效果（只保留所选）</button>
    </>}
    {task === "playback" && <>
      {phase === "emphasis" && !(cue.trigger === "condition" && cue.condition?.mode === "while") && <label>强调播放方式<select aria-label="组件强调播放方式" value={cue.loop ? "continuous" : "finite"} onChange={event => { const { loop: _loop, ...finite } = cue; onChange(event.target.value === "continuous" ? { ...cue, loop: true } : finite); }}><option value="finite">整组播放一轮后结束</option><option value="continuous">整组持续循环</option></select></label>}
      {!automaticOnly && <LayoutMotionTriggerSettings phase={phase} cue={cue} button={button} onChange={onChange} />}
      {phase === "emphasis" && onPreviewEmphasis && <><button type="button" onClick={() => onPreviewEmphasis("triggers")}>在本页测试触发</button><button type="button" onClick={() => onPreviewEmphasis("normal")}>恢复按钮操作</button><small>触发测试保留整组播放条件，暂不执行所选组件的页面动作。</small></>}
      <p>每轮 {webLayoutMotionCycleDuration(cue, phase)} ms。{cue.mode === "sequence" ? "逐项等待延迟并播放，完成后再开始下一项。" : "所有启用项从同一时刻计算各自延迟。"}循环会重复整组与每项延迟，停用项跳过。</p>
      <small>单项试播只播放指定次数；整组试播遵循循环设置。停止、离开页面或减少动效时清理整组。</small>
    </>}
    <div className="layout-motion-actions">{onPreview && <><button type="button" disabled={!rows.some(row => row.enabled)} onClick={() => preview()}>试播整组效果</button><button type="button" onClick={() => onPreview(undefined)}>恢复显示并操作</button></>}</div>
    <small role="status">{rows.filter(row => row.enabled).length} 项启用 · {cue.mode === "parallel" ? "同时播放" : "顺序播放"} · 每轮 {webLayoutMotionCycleDuration(cue, phase)} ms</small>
    <button type="button" onClick={() => onChange(undefined)}>移除本阶段动效</button>
  </div>;
}
