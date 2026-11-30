import { useContext, useEffect, useRef, useState } from "react";
import { webReadingSegmentSignature, type WebReadingSequenceSegment as Segment, type WebReadingSegmentWeightPoint as Point, type WebReadingReveal } from "@world-studio/project-domain";
import { readingRevealRanks, type ReadingGlyph } from "@world-studio/player-shell/reading";
import { ReadingSequenceRangeContext } from "./reading-sequence-range-context";
import { planReadingProfileWordBatch, readingProfileWordSelection, type ReadingWordWeightOperation } from "./reading-profile-word-batch";
import { ReadingEffectNumberField as NumberField } from "./ReadingTextFields";

export function ReadingProfileWordBatch({ segment, units, order, phase, prefix, onChange }: { segment: Segment; units: readonly ReadingGlyph[]; order: NonNullable<WebReadingReveal["order"]>; phase: "入场" | "退出"; prefix: string; onChange: (profile: readonly Point[]) => void }) {
  const bridge = useContext(ReadingSequenceRangeContext), [selection, setSelection] = useState<{ anchor: number; focus: number; waiting: boolean }>(), [operation, setOperation] = useState<ReadingWordWeightOperation>({ mode: "set", value: 150, protect: true }), [applied, setApplied] = useState("");
  const handled = useRef(0), picking = bridge?.pickingPhase === phase && bridge.pickingPurpose === "weights", pickingRef = useRef(picking); pickingRef.current = picking;
  const title = `${prefix}${phase}`, ranks = readingRevealRanks(units.length, order), key = JSON.stringify([webReadingSegmentSignature([segment]), units, order, selection, operation]), done = key === applied;
  useEffect(() => { setSelection(undefined); setApplied(""); if (pickingRef.current) bridge?.stopPicking(); }, [segment.from, segment.to, order, JSON.stringify(units)]);
  useEffect(() => () => { if (pickingRef.current) bridge?.stopPicking(); }, [bridge?.stopPicking]);
  const pick = (index: number, extend: boolean) => { if (index < 0 || index >= units.length || index >= 240 || ranks[index]! < segment.from || ranks[index]! >= segment.to) return; setSelection(current => !current || !current.waiting && !extend ? { anchor: index, focus: index, waiting: true } : { anchor: current.anchor, focus: index, waiting: false }); setApplied(""); };
  useEffect(() => { const request = bridge?.request; if (!request || request.phase !== phase || request.purpose !== "weights" || request.serial === handled.current) return; handled.current = request.serial; pick(request.index, request.extend); }, [bridge?.request?.serial]);
  let plan: ReturnType<typeof planReadingProfileWordBatch> | undefined, error = "", selected: ReturnType<typeof readingProfileWordSelection> | undefined;
  if (selection) try { selected = readingProfileWordSelection(segment, units.length, order, selection.anchor, selection.focus); if (!done) plan = planReadingProfileWordBatch(segment, units.length, order, selection.anchor, selection.focus, operation); } catch (e) { error = (e as Error).message; }
  useEffect(() => { if (selected && picking) bridge?.updateRange(phase, { from: selected.from, to: selected.to }, "weights"); }, [selected?.from, selected?.to, picking, phase, bridge?.updateRange]);
  return <details className="reading-profile-word-batch" onToggle={event => { if (event.target === event.currentTarget && !event.currentTarget.open && picking) bridge?.stopPicking(); }}>
    <summary>连续字词批量调整{phase}权重</summary>
    <p>先点起点，再点终点；Shift点选延伸。按原文连续选取，对称同一步一起变化。第一个节奏步没有前间隔，段外单元不可选。</p>
    <div className="reading-profile-glyphs" role="group" aria-label={`${title}批量权重选字`}>{units.slice(0, 240).map((unit, index) => <button type="button" key={index} aria-label={`选择${phase}批量权重文字：第${index + 1}单元「${unit.text.trim() || "空白"}」`} aria-pressed={selected?.indices.includes(index) ?? false} data-anchor={selection?.anchor === index && selection.waiting || undefined} disabled={ranks[index]! < segment.from || ranks[index]! >= segment.to} onClick={event => pick(index, event.shiftKey)}>{unit.annotation ? <ruby>{unit.text}<rt>{unit.annotation}</rt></ruby> : unit.text.trim() || "空白"}<small>第{ranks[index]! + 1}步</small></button>)}</div>
    {units.length > 240 && <small>文字条显示前240个完整单元；同一步的对称单元会共同采用权重。</small>}
    <div className="reading-reveal-actions"><button type="button" disabled={!selection} onClick={() => { setSelection(undefined); setApplied(""); if (picking) bridge?.updateRange(phase, { from: 0, to: 0 }, "weights"); }}>清除{phase}批量权重选区</button>{bridge && <button type="button" aria-pressed={picking} onClick={() => { if (picking) bridge.stopPicking(); else bridge.startPicking(phase, { from: selected?.from ?? 0, to: selected?.to ?? 0 }, "weights", ranks.flatMap((rank, index) => index < 240 && rank >= segment.from && rank < segment.to ? [index] : [])); }}>{picking ? `结束舞台${phase}权重选择` : `从舞台选择${phase}权重文字`}</button>}</div>
    <label>{title}字词批量操作<select aria-label={`${title}字词批量操作`} value={operation.mode} onChange={event => setOperation({ ...operation, mode: event.target.value as ReadingWordWeightOperation["mode"] })}><option value="set">统一设为用时权重</option><option value="scale">按原权重比例调整</option></select></label>
    <NumberField label={`${title}字词${operation.mode === "set" ? "统一用时权重" : "权重调整比例"} %`} value={operation.value} min={50} max={200} onChange={value => setOperation({ ...operation, value })} />
    <label className="reading-text-check"><input type="checkbox" aria-label={`${title}保护相邻字权重`} checked={operation.protect} onChange={event => setOperation({ ...operation, protect: event.target.checked })} />保护相邻未选字（按需增加节点）</label>
    <p role="status">{selected ? `已选${selected.indices.length}个显示单元、${selected.chosen.length}个有效间隔${selection?.waiting ? "，请点终点或Shift延伸。" : "。"}` : "先选择本段内的字词。"}</p>
    {error && <p role="alert">{error}</p>}
    {plan && <><p>采用后{plan.profile.length}/8个节点{plan.affectedOutside ? `；选区外${plan.affectedOutside}个单元随插值变化，请核对下表。` : "；当前选区外字词权重保持。"}</p><table aria-label={`${title}字词批量权重差异`}><thead><tr><th>文字／节奏步</th><th>范围</th><th>当前权重</th><th>采用后</th></tr></thead><tbody>{plan.rows.filter(row => row.selected || Math.abs(row.before - row.after) > 1e-6).slice(0, 240).map(row => <tr key={row.index}><th>{units[row.index]!.text.trim() || "空白"} · 第{row.rank + 1}步</th><td>{row.selected ? "选中" : "选外联动"}</td><td>{Math.round(row.before * 10) / 10}%</td><td>{Math.round(row.after * 10) / 10}%</td></tr>)}</tbody></table></>}
    {done && <p role="status">已填入本段曲线草稿；采用速度段后更新真实舞台。重新选字或改参数可继续调整。</p>}
    <button type="button" disabled={!plan?.changed || done} onClick={() => { if (!plan) return; onChange(plan.profile); setApplied(JSON.stringify([webReadingSegmentSignature([{ ...segment, profile: plan.profile }]), units, order, selection, operation])); }}>将{phase}字词批量权重填入曲线</button>
    <small>保留选区外原节点；相邻字保护会补入邻字权重。节点间按所选方式过渡，整数位置与权重可能产生细微误差，表中显示实际采样结果。超过8点或50～200%权重时本次不填入。</small>
  </details>;
}
