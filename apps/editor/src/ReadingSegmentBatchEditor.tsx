import { useEffect, useState } from "react";
import type { WebReadingReveal, WebReadingSequence } from "@world-studio/project-domain";
import { readingSequenceOffsets, readingRevealRanks, type ReadingGlyph } from "@world-studio/player-shell/reading";
import { ReadingSequenceSegmentCanvas } from "./ReadingSequenceSegmentCanvas";
import { ReadingEffectNumberField as NumberField } from "./ReadingTextFields";
import { transformReadingSegments, type ReadingSegmentBatchAction } from "./reading-segment-batch";

export function ReadingSegmentBatchEditor({ value, stagger, order, units, phase, prefix, open, pending, initialKey, onOpen, onDiscard, onChange }: {
  value: WebReadingSequence; stagger: number; order: NonNullable<WebReadingReveal["order"]>; units: readonly ReadingGlyph[]; phase: "入场" | "退出"; prefix: string;
  open: boolean; pending: boolean; initialKey: string; onOpen: (open: boolean) => void; onDiscard: () => void; onChange: (next: WebReadingSequence, key: string) => void | boolean;
}) {
  const segments = value.segments ?? [], title = `${prefix}${phase}`;
  const [keys, setKeys] = useState<readonly number[]>([]), [kind, setKind] = useState<ReadingSegmentBatchAction["kind"]>("speed"), [speedMode, setSpeedMode] = useState<"set" | "scale">("scale"), [speed, setSpeed] = useState(125), [offset, setOffset] = useState(1), [from, setFrom] = useState(1), [to, setTo] = useState(12), [gap, setGap] = useState(1), [copy, setCopy] = useState(false), [adopted, setAdopted] = useState("");
  useEffect(() => { if (open) { setKeys(segments.some(row => String(row.from) === initialKey) ? [Number(initialKey)] : []); setAdopted(""); } }, [open]);
  useEffect(() => { setAdopted(""); }, [kind, speedMode, speed, offset, from, to, gap, copy]);
  const select = (next: readonly number[]) => { setKeys(next); setAdopted(""); };
  const selection = keys.filter(key => segments.some(row => row.from === key)), chosen = segments.filter(row => selection.includes(row.from));
  const action: ReadingSegmentBatchAction = kind === "speed" ? { kind, mode: speedMode, value: speed } : kind === "shift" ? { kind, offset, copy } : kind === "map" ? { kind, from, to, copy } : { kind, from, gap, copy };
  const requestKey = JSON.stringify([segments, selection, action]), done = adopted === requestKey;
  let result: ReturnType<typeof transformReadingSegments> | undefined, error = "";
  if (selection.length && !done) try { result = transformReadingSegments(segments, selection, action); } catch (e) { error = (e as Error).message; }
  const before = readingSequenceOffsets(units.length, stagger, order, value), after = result ? readingSequenceOffsets(units.length, stagger, order, { ...value, segments: result.rows }) : before, ranks = readingRevealRanks(units.length, order), steps = Math.max(0, ...ranks) + 1;
  return <details className="reading-segment-batch" open={open} onToggle={event => { if (event.target === event.currentTarget) onOpen(event.currentTarget.open); }}><summary>批量调整{phase}速度段 · {segments.length}段</summary>
    {open && (pending ? <><p>单段表单还有未采用的输入。先返回采用／放弃，或明确放弃后开始批量编辑。</p><button type="button" onClick={onDiscard}>放弃{phase}单段输入并开始批量编辑</button></> : <>
      <p>先选段，再调整快慢、位置或范围。变化先列在下方，采用后一次更新舞台；其他速度段、停顿、外观和独立阶段保持。</p>
      <fieldset><legend>{phase}批量选择 · {selection.length}段</legend><div className="reading-reveal-actions"><button type="button" disabled={!segments.length} onClick={() => select(segments.map(row => row.from))}>选择全部{phase}速度段</button><button type="button" disabled={!selection.length} onClick={() => select([])}>清空{phase}速度段多选</button><button type="button" disabled={!segments.length} onClick={() => select(segments.filter(row => !selection.includes(row.from)).map(row => row.from))}>反选{phase}速度段</button></div>
        <div className="reading-segment-batch-choices">{segments.map(row => <label key={row.from} className="reading-text-check"><input type="checkbox" aria-label={`批量选择${phase}速度段：第${row.from}→${row.to}步`} checked={selection.includes(row.from)} onChange={event => select(event.target.checked ? [...selection, row.from].sort((a, b) => a - b) : selection.filter(key => key !== row.from))} />第{row.from}→{row.to}步 · {row.speed}%{row.from >= steps ? " · 后续文字" : ""}</label>)}</div>
      </fieldset>
      <ReadingSequenceSegmentCanvas segments={segments} selected="new" draft={chosen[0] ?? { from: 1, to: 2, speed: 100 }} valid={false} steps={steps} phase={phase} prefix={prefix} batch={{ keys: selection, onSelect: select }} onSelect={() => {}} onDraft={() => {}} onCommit={() => {}} />
      <label>{title}批量操作<select aria-label={`${title}批量操作`} value={kind} onChange={event => setKind(event.target.value as ReadingSegmentBatchAction["kind"])}><option value="speed">调整快慢</option><option value="shift">整体移动／复制</option><option value="map">缩放到目标范围</option><option value="space">按相同空隙排列</option></select></label>
      <div className="reading-text-fields">{kind === "speed" ? <><label>{title}批量速度方式<select aria-label={`${title}批量速度方式`} value={speedMode} onChange={event => setSpeedMode(event.target.value as "set" | "scale")}><option value="scale">各段速度按比例调整</option><option value="set">统一为同一速度</option></select></label><NumberField label={`${title}批量${speedMode === "scale" ? "速度比例" : "统一速度"} %`} value={speed} min={50} max={200} onChange={setSpeed} /></> : <>
        {kind === "shift" ? <NumberField label={`${title}批量移动步数`} value={offset} min={-239} max={239} onChange={setOffset} /> : <NumberField label={`${title}批量目标起步`} value={from} min={1} max={239} onChange={setFrom} />}
        {kind === "map" && <NumberField label={`${title}批量目标止步`} value={to} min={2} max={240} onChange={setTo} />}{kind === "space" && <NumberField label={`${title}批量段间空隙`} value={gap} min={0} max={239} onChange={setGap} />}
        <label className="reading-text-check"><input type="checkbox" aria-label={`${title}批量保留原段并复制`} checked={copy} onChange={event => setCopy(event.target.checked)} />保留原段并复制</label>
      </>}</div>
      <small>{kind === "speed" ? "按比例调整速度会保留各段快慢差异；例如125%会让各段更快，基础用时约为原来的80%。超出50～200%时整次拒绝。" : kind === "map" ? "把最早起步到最晚止步映射到目标范围；段长与空隙一起等比缩放，吸附整数步。过短导致零长度或与其他段重叠时拒绝。" : kind === "space" ? "保留各段长度和速度，从目标起步按原先顺序排列；空隙0为首尾相接。" : "正数向后移动，负数向前；保留段长、速度和彼此空隙。复制最多保留8段。"}</small>
      {!selection.length && <p role="status">请从范围图或列表选择速度段。</p>}{done && <p role="status">已采用这组参数；更改参数或重新选择后可继续调整。</p>}{error && <p role="alert">{error}</p>}
      {result && <><table aria-label={`${title}批量速度段差异`}><thead><tr><th>当前范围</th><th>采用后范围</th><th>速度变化</th></tr></thead><tbody>{result.before.map((row, i) => <tr key={row.from}><td>第{row.from}→{row.to}步</td><td>第{result!.after[i]!.from}→{result!.after[i]!.to}步</td><td>{row.speed}% → {result!.after[i]!.speed}%</td></tr>)}</tbody></table>
        <details><summary>查看{phase}批量调整前后时间</summary><table aria-label={`${title}批量速度段前后时间`}><thead><tr><th>显示单元</th><th>当前 ms</th><th>采用后 ms</th></tr></thead><tbody>{units.slice(0, 12).map((unit, i) => <tr key={i}><td>{unit.text.trim() || "空白"}</td><td>{before[i]}</td><td>{after[i]}</td></tr>)}</tbody></table><small>仅列前12个显示单元，正式舞台使用全部文字；后续文字范围会随文案增长生效。</small></details>
        {!result.changed && <small>当前设置与采用后相同。</small>}
      </>}
      <div className="reading-reveal-actions"><button type="button" disabled={!result?.changed || done} onClick={() => { if (!result?.changed) return; const next = { ...value, segments: result.rows }; if (onChange(next, String(result.selection[0])) === false) return; setKeys(result.selection); setAdopted(JSON.stringify([result.rows, result.selection, action])); }}>采用{phase}速度段批量调整</button><button type="button" onClick={() => onOpen(false)}>返回{phase}单段编辑</button></div>
      <small>批量调速只改基础速度，各段曲线独立保留。采用一次可在工作区一次撤销。保存为片段后，可继续细选这些速度段，命名为方法并取用到其他文字组。</small>
    </>)}
  </details>;
}
