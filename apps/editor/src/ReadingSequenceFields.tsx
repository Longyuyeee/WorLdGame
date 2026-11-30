import { useContext } from "react";
import { ReadingSequenceRangeContext } from "./reading-sequence-range-context";
import { DEFAULT_WEB_READING_SEQUENCE, WEB_READING_SEQUENCE_CURVES, WEB_READING_REVEAL_ORDERS, isWebReadingSequence, type WebReadingSequence, type WebReadingReveal } from "@world-studio/project-domain";
import { readingSequenceOffsets, type ReadingGlyph } from "@world-studio/player-shell/reading";
import { ReadingEffectNumberField as NumberField } from "./ReadingTextFields";
import { ReadingSequenceSegmentEditor } from "./ReadingSequenceSegmentEditor";
import { ReadingSequencePauseEditor } from "./ReadingSequencePauseEditor";

export function ReadingSequenceFields({ value, stagger, order, onOrder, prefix, phase, onChange, reference, onSample }: { value: WebReadingSequence | undefined; stagger: number; order: NonNullable<WebReadingReveal["order"]>; onOrder?: ((order: NonNullable<WebReadingReveal["order"]>) => void) | undefined; prefix: string; phase: "入场" | "退出"; onChange: (value: WebReadingSequence | undefined, stagger?: number) => void | boolean; reference?: readonly ReadingGlyph[] | undefined; onSample?: ((relative: number) => void) | undefined }) {
  const bridge = useContext(ReadingSequenceRangeContext);
  const config = value ?? DEFAULT_WEB_READING_SEQUENCE, valid = isWebReadingSequence(config) && Number.isFinite(stagger), times = valid ? readingSequenceOffsets(8, stagger, order, config) : [], end = Math.max(1, ...times), title = `${prefix}${phase}`;
  return <details onToggle={event => { if (event.target === event.currentTarget && !event.currentTarget.open && bridge?.pickingPhase === phase) bridge.stopPicking(); }} className="reading-sequence-fields"><summary>{phase}逐字节奏 · {value ? `${WEB_READING_SEQUENCE_CURVES[value.curve]}${value.batchPause ? " · 分批" : ""}` : "均匀"}</summary>
    {onOrder && <label>{title}组内顺序<select aria-label={`${title}组内顺序`} value={order} onChange={event => onOrder(event.target.value as typeof order)}>{Object.entries(WEB_READING_REVEAL_ORDERS).map(([key, name]) => <option value={key} key={key}>{name}</option>)}</select></label>}
    <div className="reading-object-looks" role="group" aria-label={`${title}节奏起点`}>{[
      { name: "逐渐加快", curve: "accelerate", batchSize: 1, batchPause: 0, stagger: 60, hint: "60 ms基准错开" },
      { name: "逐渐放慢", curve: "decelerate", batchSize: 1, batchPause: 0, stagger: 60, hint: "60 ms基准错开" },
      { name: "双步分批", curve: "linear", batchSize: 2, batchPause: 300, stagger: 0, hint: "批内同时，批间300 ms" }
    ].map(row => <button type="button" key={row.name} aria-label={`选择${phase}节奏起点：${row.name}`} onClick={() => onChange({ curve: row.curve as WebReadingSequence["curve"], batchSize: row.batchSize, batchPause: row.batchPause, ...(value?.pauses ? { pauses: structuredClone(value.pauses) } : {}), ...(value?.segments ? { segments: structuredClone(value.segments) } : {}) }, row.stagger)}>{row.name}<small>{row.hint}</small></button>)}</div>
    <label className="reading-text-check"><input type="checkbox" aria-label={`${title}自定义逐字节奏`} checked={!!value} onChange={event => onChange(event.target.checked ? { ...DEFAULT_WEB_READING_SEQUENCE } : undefined)} />自定义曲线、分批、停顿与速度段</label>
    {value && <><label>{title}节奏曲线<select aria-label={`${title}节奏曲线`} value={value.curve} onChange={event => onChange({ ...value, curve: event.target.value as WebReadingSequence["curve"] })}>{Object.entries(WEB_READING_SEQUENCE_CURVES).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select></label><div className="reading-text-fields"><NumberField label={`${title}每批节奏步数`} value={value.batchSize} min={1} max={24} onChange={batchSize => onChange({ ...value, batchSize })} /><NumberField label={`${title}批间额外等待 ms`} value={value.batchPause} min={0} max={4000} step={50} onChange={batchPause => onChange({ ...value, batchPause })} /></div></>}
    <p>曲线只改变逐字错开的分布，单字动画时长保持。每一步按顺序推进一字；从中间／两端时，对称文字算同一步。批间等待额外累加；错开为0时可让同批文字一起出现。</p>
    {value && valid && <ReadingSequencePauseEditor value={value} stagger={stagger} order={order} prefix={prefix} phase={phase} reference={reference} onSample={onSample} onChange={next => onChange(next)} />}
    {value && valid && <ReadingSequenceSegmentEditor value={value} stagger={stagger} order={order} prefix={prefix} phase={phase} reference={reference} onSample={onSample} onChange={next => onChange(next)} />}
    {!valid ? <p role="alert">每批步数需1～24，批间额外等待需0～4000 ms整数；请同时检查逐字错开。</p> : <><svg viewBox="0 0 360 108" role="img" aria-label={`${title}八单元节奏示意`}>{times.map((time, i) => { const x = 30 + time / end * 290, y = 10 + i * 12; return <g key={i}><title>第{i + 1}单元：{time} ms</title><text x={4} y={y + 3}>{i + 1}</text><line x1={30} y1={y} x2={330} y2={y} /><circle cx={x} cy={y} r={4} /></g>; })}</svg><output aria-label={`${title}八单元时间`}>{times.join(" / ")} ms</output></>}
    {stagger === 0 && !config.batchPause && !config.pauses?.some(point => point.duration > 0) && <small>错开、批间等待和有效局部停顿都为0时，各单元同时开始；增加其中一项可看到时间差。</small>}
    <small>上图用8个完整显示单元示意，实际舞台按当前文字计算。起点同时设置标明的错开，并保留已有局部停顿与速度段；关闭自定义会移除曲线、分批、局部停顿和速度段，保留错开、顺序、姿态和其他阶段。</small>
  </details>;
}
