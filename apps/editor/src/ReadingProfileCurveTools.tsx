import { useContext, useEffect, useMemo, useState } from "react";
import { webReadingSegmentSignature, webReadingSegmentWeight, type WebReadingSequenceSegment as Segment, type WebReadingReveal } from "@world-studio/project-domain";
import type { ReadingGlyph } from "@world-studio/player-shell/reading";
import { ReadingEffectNumberField as NumberField } from "./ReadingTextFields";
import { ReadingSegmentSummary } from "./ReadingSegmentSummary";
import { ReadingSequenceRangeContext } from "./reading-sequence-range-context";
import { readingProfileGlyphLinks } from "./reading-profile-glyph-links";
import { readingProfileMaximumError, readingProfileSnapTargets, simplifyReadingProfile, snapReadingProfileSelection, type ReadingProfileSnap, type ReadingProfileSimplify } from "./reading-profile-cleanup";
import type { ReadingProfileGlyphTiming } from "./ReadingProfileGlyphInspector";

const shownError = (value: number) => Math.ceil(Math.max(0, value - 1e-9) * 100) / 100;
export function ReadingProfileCurveTools({ segment, selected, units, order, phase, prefix, timing, snap, onSnap, onSelection, onApply }: {
  segment: Segment; selected: readonly number[]; units: readonly ReadingGlyph[]; order: NonNullable<WebReadingReveal["order"]>; phase: "入场" | "退出"; prefix: string; timing?: ReadingProfileGlyphTiming | undefined; snap: ReadingProfileSnap; onSnap: (next: ReadingProfileSnap) => void; onSelection: (keys: readonly number[]) => void; onApply: (profile: NonNullable<Segment["profile"]>, keys: readonly number[]) => void;
}) {
  const bridge = useContext(ReadingSequenceRangeContext), title = prefix + phase, [operation, setOperation] = useState("snap"), [scope, setScope] = useState<ReadingProfileSimplify["scope"]>("all"), [tolerance, setTolerance] = useState(2), [limitTime, setLimitTime] = useState(true), [timeLimit, setTimeLimit] = useState(2);
  const [restore, setRestore] = useState<{ before: NonNullable<Segment["profile"]>; selected: readonly number[]; after: string }>(), [done, setDone] = useState("");
  const signature = webReadingSegmentSignature([segment]), parameters = JSON.stringify([operation, selected, snap, scope, tolerance, limitTime, timeLimit]), doneKey = signature + parameters, filled = doneKey === done;
  useEffect(() => { setRestore(undefined); setDone(""); }, [segment.from, segment.to, order, JSON.stringify(units)]);
  const plan = useMemo(() => {
    try {
      const result = operation === "snap" ? snapReadingProfileSelection(segment, selected, readingProfileSnapTargets(segment, units.length, order, snap), snap.tolerance) : simplifyReadingProfile(segment, selected, { scope, tolerance, timeLimit: limitTime ? timeLimit : undefined }, timing?.preview);
      const next = { ...segment, profile: result.profile }, times = timing?.preview?.(next), timeError = times && timing?.after.length === times.length ? Math.max(0, ...times.map((value, i) => Math.abs(value - timing.after[i]!))) : undefined;
      return { ...result, next, times, timeError, error: readingProfileMaximumError(segment.profile!, result.profile, segment.profileInterpolation), changed: webReadingSegmentSignature([next]) !== signature };
    } catch (e) { return { message: (e as Error).message }; }
  }, [signature, parameters, units.length, order, JSON.stringify(timing?.after), timing?.preview]);
  const candidate = "message" in plan ? undefined : plan, links = readingProfileGlyphLinks(segment, units.length, order), changes = candidate ? links.map(row => ({ ...row, after: row.position === null ? row.weight : webReadingSegmentWeight(candidate.next, row.rank), time: candidate.times?.[row.index] })).filter(row => Math.abs(row.weight - row.after) > 1e-6 || timing && row.time !== undefined && timing.after[row.index] !== row.time) : [];
  const canRestore = !!restore && signature === restore.after;
  return <details className="reading-profile-cleanup" onToggle={event => { if (event.target === event.currentTarget && event.currentTarget.open) bridge?.stopPicking(); }}>
    <summary>{phase}曲线吸附与整理</summary>
    <p>先看曲线及实际字词误差，再填入草稿。首尾位置固定；简化只移除允许的中间点，保留其余节点的数值与本段过渡。</p>
    <div className="reading-profile-snap-settings">
      <label className="reading-text-check"><input type="checkbox" aria-label={`${title}拖动启用位置吸附`} checked={snap.enabled} onChange={event => onSnap({ ...snap, enabled: event.target.checked })} />拖动节点时吸附位置</label>
      <label>{title}吸附参照<select aria-label={`${title}吸附参照`} value={snap.target} onChange={event => onSnap({ ...snap, target: event.target.value as ReadingProfileSnap["target"] })}><option value="grid">等距网格</option><option value="glyphs">本段实际字词间隔</option></select></label>
      <div className="reading-text-fields">{snap.target === "grid" && <NumberField label={`${title}吸附网格间距 %`} value={snap.grid / 10} min={.1} max={50} step={.1} onChange={value => onSnap({ ...snap, grid: value * 10 })} />}<NumberField label={`${title}最大吸附距离 %`} value={snap.tolerance / 10} min={0} max={20} step={.1} onChange={value => onSnap({ ...snap, tolerance: value * 10 })} /></div>
      <small>拖动以按下的节点为锚，所选点一起平移，保持相对间距；不能越过未选点。Alt暂时自由拖动，精确输入与方向键保持原精度。字词位置按0.1%取整；密网格参考线抽样显示。</small>
    </div>
    <label>{title}曲线整理操作<select aria-label={`${title}曲线整理操作`} value={operation} onChange={event => setOperation(event.target.value)}><option value="snap">所选点分别吸附</option><option value="simplify">在误差内减少节点</option></select></label>
    <div className="reading-reveal-actions"><button type="button" onClick={() => onSelection(segment.profile!.map(point => point.at))}>整理时选择全部{phase}节点</button><button type="button" onClick={() => onSelection(segment.profile!.slice(1, -1).map(point => point.at))} disabled={segment.profile!.length <= 2}>整理时只选{phase}中间点</button></div>
    {operation === "snap" ? <small>本次只将所选中间点分别移动到距离内最近参照，权重保持；距离相同优先左侧。重合或顺序冲突整次拒绝。该按钮可用于预览吸附，不要求开启拖动吸附。</small> : <>
      <label>{title}简化允许移除范围<select aria-label={`${title}简化允许移除范围`} value={scope} onChange={event => setScope(event.target.value as typeof scope)}><option value="all">全部中间点</option><option value="selected">仅所选中间点</option><option value="unselected">仅未选中间点，保留所选</option></select></label>
      <NumberField label={`${title}简化最大权重误差 百分点`} value={tolerance} min={0} max={150} step={.1} onChange={setTolerance} />
      <label className="reading-text-check"><input type="checkbox" aria-label={`${title}简化限制实际字词时间偏移`} checked={limitTime} onChange={event => setLimitTime(event.target.checked)} />同时限制参考字词时间偏移</label>{limitTime && <NumberField label={`${title}简化最大时间偏移 ms`} value={timeLimit} min={0} max={1000} onChange={setTimeLimit} />}
      <small>从允许移除的点中寻找满足限制的最少节点；相同点数优先曲线误差更小。误差检查覆盖整条曲线及阶梯两侧；时间限制检查当前参考文字的累计落点，换文字后需重新确认。0误差也可能允许移除完全冗余点。</small>
    </>}
    {"message" in plan && <p role="alert">{plan.message}</p>}{candidate && <>
      <div className="reading-profile-node-comparison" role="group" aria-label={`${title}曲线整理预览`}><div><strong>当前草稿 · {segment.profile!.length}点</strong><ReadingSegmentSummary rows={[segment]} /></div><div><strong>整理后 · {candidate.profile.length}点</strong><ReadingSegmentSummary rows={[candidate.next]} /></div></div>
      <output aria-label={`${title}曲线整理误差`}>减少{segment.profile!.length - candidate.profile.length}点；全曲线最大误差≤{shownError(candidate.error)}个百分点；参考字词最大时间偏移{candidate.timeError === undefined ? "不可用" : `${candidate.timeError} ms`}。</output>
      <table aria-label={`${title}曲线整理节点差异`}><thead><tr><th>原节点</th><th>整理后</th></tr></thead><tbody>{segment.profile!.map((point, i) => { const next = operation === "snap" ? candidate.profile[i] : candidate.profile.find(row => row.at === point.at); return <tr key={point.at}><th>#{i + 1} · {point.at / 10}%／{point.weight}%</th><td>{next ? `${next.at / 10}%／${next.weight}%${selected.includes(point.at) ? " · 所选" : ""}` : "移除"}</td></tr>; })}</tbody></table>
      {!!changes.length && <table aria-label={`${title}曲线整理字词差异`}><thead><tr><th>实际文字</th><th>权重：当前→整理后</th>{timing && <><th>已采用 ms</th><th>草稿→整理后 ms</th></>}</tr></thead><tbody>{changes.slice(0, 240).map(row => <tr key={row.index}><th>{units[row.index]!.text.trim() || "空白"} · 第{row.rank + 1}步</th><td>{Math.round(row.weight * 10) / 10}% → {Math.round(row.after * 10) / 10}%</td>{timing && <><td>{timing.before[row.index]}</td><td>{timing.after[row.index]} → {row.time ?? "—"}</td></>}</tr>)}</tbody></table>}
      {!candidate.changed && <p role="status">当前设置无需调整；可改变选点、范围或误差限制。</p>}
    </>}
    {filled && <p role="status">已填入曲线草稿，真实舞台仍需明确采用速度段。</p>}
    <div className="reading-reveal-actions"><button type="button" disabled={!candidate?.changed || filled} onClick={() => { if (!candidate) return; setRestore({ before: structuredClone(segment.profile!), selected: [...selected], after: webReadingSegmentSignature([candidate.next]) }); onApply(candidate.profile, candidate.selected); setDone(webReadingSegmentSignature([candidate.next]) + JSON.stringify([operation, candidate.selected, snap, scope, tolerance, limitTime, timeLimit])); }}>将{phase}曲线整理填入草稿</button><button type="button" disabled={!canRestore} onClick={() => { if (!restore || !canRestore) return; onApply(restore.before, restore.selected); setRestore(undefined); setDone(""); }}>恢复{phase}本次整理前草稿</button></div>
    {restore && !canRestore && <small>填入后已有其他曲线编辑，恢复按钮停用以保留后续修改；可用所在工作区历史。</small>}
    <small>只保留最终节点结果；吸附／简化参数属于本次编辑辅助。采用后可在局部曲线片段中命名保存，跨组和阶段复用。</small>
  </details>;
}
