import { DEFAULT_WEB_READING_RHYTHM, type WebReadingReveal } from "@world-studio/project-domain";
import { ReadingEffectNumberField } from "./ReadingTextFields";

export function ReadingRhythmSettings({ value, onChange }: { value: WebReadingReveal; onChange: (value: WebReadingReveal) => void }) {
  const rhythm = value.rhythm ?? DEFAULT_WEB_READING_RHYTHM;
  return <section className="reading-text-rhythm" aria-label="标点节奏">
    <label className="reading-text-check"><input type="checkbox" aria-label="启用标点停顿" checked={!!value.rhythm} onChange={event => { const { rhythm: _old, ...rest } = value; onChange(event.target.checked ? { ...rest, rhythm: { ...DEFAULT_WEB_READING_RHYTHM } } : rest); }} />让文字在标点处停一停</label>
    {value.rhythm && <><div className="reading-object-looks" role="group" aria-label="标点节奏起点">{[{ name: "轻快对白", comma: 60, sentence: 140, newline: 180 }, { name: "自然叙述", comma: 140, sentence: 320, newline: 420 }, { name: "悬念留白", comma: 180, sentence: 600, newline: 700 }].map(({ name, ...rhythm }) => <button type="button" key={name} onClick={() => onChange({ ...value, rhythm })}>{name}</button>)}</div><div className="reading-text-fields">{([["comma", "逗号与短停顿 ms"], ["sentence", "句号与问叹停顿 ms"], ["newline", "换行停顿 ms"]] as const).map(([key, label]) => <ReadingEffectNumberField key={key} label={label} min={0} max={1500} step={10} value={rhythm[key]} onChange={next => onChange({ ...value, rhythm: { ...rhythm, [key]: next } })} />)}</div></>}
    <small>停顿发生在下一个字出现前，末尾不额外等待。连续标点、引号与换行合并为较长的一次停顿；小数点保持连读。玩家速度同步调整停顿，整段最长30秒。</small>
  </section>;
}
