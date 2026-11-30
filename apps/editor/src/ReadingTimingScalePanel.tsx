import { useState } from "react";
import type { WebReadingReveal } from "@world-studio/project-domain";
import type { ReadingGlyph } from "@world-studio/player-shell/reading";
import { READING_TIME_SCALE_PARTS, scaleReadingTiming, type ReadingTimeScalePart } from "./reading-composition-edit";
import { ReadingEffectNumberField } from "./ReadingTextFields";

const all = Object.keys(READING_TIME_SCALE_PARTS) as ReadingTimeScalePart[];
export function ReadingTimingScalePanel({ value, glyphs, keys, onChange, onError }: { value: WebReadingReveal; glyphs: readonly ReadingGlyph[]; keys: readonly string[]; onChange: (value: WebReadingReveal) => void; onError: (error: string) => void }) {
  const [percent, setPercent] = useState(100), [parts, setParts] = useState<readonly ReadingTimeScalePart[]>(all), [error, setError] = useState("");
  return <details className="reading-timing-scale"><summary>所选组时间缩放</summary><p>50%更快，200%更慢。组间时间围绕所选组最早开始缩放；只调整勾选维度，其他组与姿态保持。</p>
    <ReadingEffectNumberField label="所选组时间比例 %" value={percent} min={50} max={200} step={5} onChange={setPercent} />
    <fieldset><legend>时间缩放范围</legend>{all.map(part => <label className="reading-text-check" key={part}><input type="checkbox" aria-label={`时间缩放：${READING_TIME_SCALE_PARTS[part]}`} checked={parts.includes(part)} onChange={event => setParts(event.target.checked ? [...parts, part] : parts.filter(row => row !== part))} />{READING_TIME_SCALE_PARTS[part]}</label>)}</fieldset>
    <button type="button" disabled={!keys.length || !parts.length} onClick={() => { try { onChange(scaleReadingTiming(value, glyphs, keys, percent, parts)); setError(""); onError(""); } catch (e) { const message = (e as Error).message; setError(message); onError(message); } }}>预览所选组时间缩放</button>
    {error && <p role="alert">{error}</p>}<button type="button" onClick={() => { setPercent(100); setParts(all); setError(""); onError(""); }}>放弃本次缩放输入</button>
    <small>从当前候选计算，每次预览都会累计。继承的入场时长按当前正文固定为局部值；越界时整次保持，连续动效周期不随此次缩放改变。</small>
  </details>;
}
