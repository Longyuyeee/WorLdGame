import { useContext, useEffect, useRef, useState } from "react";
import { isWebReadingSequenceSegments, webReadingSegmentSignature, type WebReadingProfileInterpolation, type WebReadingSegmentWeightPoint, type WebReadingSequenceSegment, type WebReadingSequence, type WebReadingReveal } from "@world-studio/project-domain";
import { readingRevealRanks, readingSequenceOffsets, type ReadingGlyph } from "@world-studio/player-shell/reading";
import { ReadingSequenceRangeContext } from "./reading-sequence-range-context";
import { ReadingSequenceGlyphRange } from "./ReadingSequenceGlyphRange";
import { ReadingSegmentProfileEditor } from "./ReadingSegmentProfileEditor";
import { ReadingSegmentTimePlanner } from "./ReadingSegmentTimePlanner";
import { ReadingSequenceSegmentCanvas } from "./ReadingSequenceSegmentCanvas";
import { ReadingSegmentBatchEditor } from "./ReadingSegmentBatchEditor";
import { relocateReadingSequenceSegment } from "./reading-sequence-segments";
import { ReadingEffectNumberField as NumberField } from "./ReadingTextFields";

export function ReadingSequenceSegmentEditor({ value, stagger, order, prefix, phase, reference, onSample, onChange }: {
  value: WebReadingSequence; stagger: number; order: NonNullable<WebReadingReveal["order"]>; prefix: string; phase: "入场" | "退出";
  reference?: readonly ReadingGlyph[] | undefined; onSample?: ((relative: number) => void) | undefined; onChange: (next: WebReadingSequence) => void | boolean;
}) {
  const bridge = useContext(ReadingSequenceRangeContext);
  const segments = value.segments ?? [], signature = webReadingSegmentSignature(segments), title = `${prefix}${phase}`;
  const units = reference?.length ? reference : Array.from({ length: 8 }, (_, i) => ({ text: String(i + 1) })), ranks = readingRevealRanks(units.length, order), steps = Math.max(0, ...ranks) + 1;
  const [selected, setSelected] = useState("new"), [from, setFrom] = useState(1), [to, setTo] = useState(2), [speed, setSpeed] = useState(150), [destination, setDestination] = useState("1"), [rangeFocus, setRangeFocus] = useState(0);
  const desiredSelection = useRef("new");
  const [profile, setProfile] = useState<readonly WebReadingSegmentWeightPoint[] | undefined>(undefined);
  const [profileInterpolation, setProfileInterpolation] = useState<WebReadingProfileInterpolation>("linear");
  const draft: WebReadingSequenceSegment = { from, to, speed, ...(profile ? { profile, ...(profileInterpolation !== "linear" ? { profileInterpolation } : {}) } : {}) };
  const baseline = useRef(webReadingSegmentSignature([{ from: 1, to: 2, speed: 150 }])), [batchOpen, setBatchOpen] = useState(false);
  const choose = (key: string, remember = true) => {
    if (remember) desiredSelection.current = key; setSelected(key); const row = segments.find(item => String(item.from) === key);
    if (row) { baseline.current = webReadingSegmentSignature([row]); setProfile(row.profile ? structuredClone(row.profile) : undefined); setProfileInterpolation(row.profileInterpolation ?? "linear"); setFrom(row.from); setTo(row.to); setSpeed(row.speed); setDestination(String(row.to)); }
    else { const start = Array.from({ length: 239 }, (_, i) => i + 1).find(step => !segments.some(item => step >= item.from && step < item.to)) ?? 1; baseline.current = webReadingSegmentSignature([{ from: start, to: start + 1, speed: 150 }]); setProfile(undefined); setProfileInterpolation("linear"); setFrom(start); setTo(start + 1); setSpeed(150); }
  };
  useEffect(() => { choose(segments.some(row => String(row.from) === desiredSelection.current) ? desiredSelection.current : "new", false); }, [signature]);
  useEffect(() => { setBatchOpen(false); }, [JSON.stringify(units.map(unit => unit.text))]);
  const pending = baseline.current !== webReadingSegmentSignature([draft]);
  const proposed = [...segments.filter(row => String(row.from) !== selected), draft].sort((a, b) => a.from - b.from), valid = isWebReadingSequenceSegments(proposed), changed = webReadingSegmentSignature(proposed) !== signature;
  const candidate: WebReadingSequence = { ...value, segments: proposed }, before = readingSequenceOffsets(units.length, stagger, order, value), after = valid ? readingSequenceOffsets(units.length, stagger, order, candidate) : before;
  const write = (rows: NonNullable<WebReadingSequence["segments"]>, key?: string) => { if (!isWebReadingSequenceSegments(rows)) return false; const next = { ...value }; if (rows.length) next.segments = rows; else delete next.segments; if (onChange(next) === false) return false; if (key) { desiredSelection.current = key; setSelected(key); } return true; };
  const commitRange = (range: WebReadingSequenceSegment, key: string) => write([...segments.filter(row => String(row.from) !== key), range].sort((a, b) => a.from - b.from), String(range.from));
  const relocation = (copy: boolean) => { try { if (!destination.trim()) throw Error("请填写目标起步。"); return { rows: relocateReadingSequenceSegment(segments, Number(selected), Number(destination), copy), error: "" }; } catch (e) { return { rows: undefined, error: (e as Error).message }; } };
  const moved = relocation(false), copied = relocation(true);

  return <details onToggle={event => { if (event.target === event.currentTarget && !event.currentTarget.open) { setBatchOpen(false); if (bridge?.pickingPhase === phase) bridge.stopPicking(); } }} className="reading-sequence-segments"><summary>{phase}局部速度段 · {segments.length}段</summary>
    <p>选择一段连续节奏步，只加快或放慢这段的基础错开。100%为原速，200%用时减半，50%用时加倍；明确设置的停顿、批间等待和单字动画时长保持。</p>
    <ReadingSegmentBatchEditor value={value} stagger={stagger} order={order} units={units} phase={phase} prefix={prefix} open={batchOpen} pending={pending} initialKey={selected} onOpen={open => { if (open) bridge?.stopPicking(); setBatchOpen(open); }} onDiscard={() => choose(selected)} onChange={(next, key) => write(next.segments ?? [], key)} />
    {(!batchOpen || pending) && <>
    <ReadingSequenceGlyphRange units={units} order={order} phase={phase} from={from} to={to} selectionKey={selected} onRange={range => { setFrom(range.from); setTo(range.to); setRangeFocus(current => current + 1); }} />
    <label>{title}选择速度段<select aria-label={`${title}选择速度段`} value={selected} onChange={event => choose(event.target.value)}><option value="new">新建速度段</option>{segments.map(row => <option key={row.from} value={row.from}>第{row.from}→{row.to}步 · {row.speed}%{row.profile ? ` · 曲线${row.profile.length}点` : ""}</option>)}</select></label>
    <div className="reading-text-fields"><NumberField label={`${title}速度段起步`} value={from} min={1} max={239} onChange={setFrom} /><NumberField label={`${title}速度段止步`} value={to} min={2} max={240} onChange={setTo} /><NumberField label={`${title}速度段速度 %`} value={speed} min={50} max={200} onChange={setSpeed} /></div>
    <label>{title}速度段快慢<input type="range" aria-label={`${title}速度段快慢`} min={50} max={200} step={1} value={speed} onChange={event => setSpeed(Number(event.target.value))} /></label>
    <ReadingSegmentProfileEditor segment={draft} units={units} order={order} phase={phase} prefix={prefix} onChange={setProfile} onInterpolationChange={setProfileInterpolation} timing={{ before, after, onSample, preview: next => { const rows = [...segments.filter(row => String(row.from) !== selected), next].sort((a, b) => a.from - b.from); return isWebReadingSequenceSegments(rows) ? readingSequenceOffsets(units.length, stagger, order, { ...value, segments: rows }) : undefined; } }} />
    <ReadingSegmentTimePlanner value={value} stagger={stagger} order={order} count={units.length} range={draft} basisSpeed={segments.find(row => String(row.from) === selected)?.speed ?? 100} valid={valid} prefix={prefix} phase={phase} onSpeed={setSpeed} />
    <small>第{from}→{to}步控制这两个落点之间的间隔，后续文字随之顺延。参照文字共{units.length}个显示单元、{steps}步；对称文字共享同一步。最多8段，允许相邻，范围不可重叠。</small>
    {!valid && <p role="alert">请填写有效整数范围和50～200%速度；止步须大于起步，速度段不能重叠。</p>}
    <ReadingSequenceSegmentCanvas focusRequest={rangeFocus} segments={segments} selected={selected} draft={draft} valid={valid} steps={steps} phase={phase} prefix={prefix} onSelect={choose} onDraft={next => { setFrom(next.from); setTo(next.to); setSpeed(next.speed); setProfile(next.profile); setProfileInterpolation(next.profileInterpolation ?? "linear"); }} onCommit={commitRange} />
    {valid && <>
      <table aria-label={`${title}速度段前后时间`}><thead><tr><th>显示单元</th><th>节奏步</th><th>当前 ms</th><th>采用后 ms</th></tr></thead><tbody>{units.slice(0, 12).map((unit, i) => <tr key={i}><td>{unit.text.trim() || "空白"}</td><td>{ranks[i]! + 1}</td><td>{before[i]}</td><td>{after[i]}</td></tr>)}</tbody></table>{units.length > 12 && <small>表中显示前12个单元，实际舞台使用全部文字。</small>}</>}
    {from >= steps ? <p role="status">该范围尚未作用于当前文字；增加文字后生效。</p> : to > steps ? <p role="status">当前仅作用到第{steps}步，超出部分为后续文字保留。</p> : null}
    {stagger === 0 && <small>当前基础错开为0，速度段暂时不产生时间差。请先增加逐字错开。</small>}
    <div className="reading-reveal-actions"><button type="button" disabled={!valid || !changed} onClick={() => write(proposed, String(from))}>{selected === "new" ? `添加${phase}速度段` : `采用${phase}速度段修改`}</button><button type="button" disabled={selected === "new"} onClick={() => write(segments.filter(row => String(row.from) !== selected))}>移除所选{phase}速度段</button><button type="button" disabled={!segments.length} onClick={() => write([])}>清除列出的{phase}速度段</button><button type="button" onClick={() => choose(selected)}>放弃{phase}速度段输入</button></div>
    {selected !== "new" && <details><summary>移动或复制所选{phase}速度段</summary><label>{title}速度段目标起步<input aria-label={`${title}速度段目标起步`} type="number" min={1} max={239} value={destination} onChange={event => setDestination(event.target.value)} /></label><small>保留段长度和速度。{changed ? "请先采用或放弃未生效输入。" : copied.error && `复制：${copied.error}`}</small><div className="reading-reveal-actions"><button type="button" disabled={changed || !moved.rows || Number(destination) === Number(selected)} onClick={() => moved.rows && write(moved.rows, destination)}>移动所选{phase}速度段到此步</button><button type="button" disabled={changed || !copied.rows} onClick={() => copied.rows && write(copied.rows, destination)}>复制所选{phase}速度段到此步</button></div></details>}
    {onSample && selected !== "new" && <button type="button" disabled={from >= steps || changed || !valid} onClick={() => { const indices = ranks.flatMap((rank, i) => rank + 1 >= from && rank + 1 <= Math.min(to, steps) ? [i] : []); const times = indices.map(i => before[i]!); if (times.length) onSample((Math.min(...times) + Math.max(...times)) / 2); }}>查看{phase}速度段中段</button>}
    <small>表格先预览输入；点击添加／采用后更新真实静音舞台，并可在工作区一次撤销。多选时只修改本次变化的速度段，若与任一目标范围冲突，则全部保持。</small>
    </>}
  </details>;
}
