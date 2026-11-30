import { ReadingRevealPhraseSettings, type ReadingRevealReuseProps, type ReadingRevealPartSelection } from "./ReadingRevealPhraseSettings";
import { useMemo, useRef, useState } from "react";
import { ReadingTimingWorkspace } from "./ReadingTimingWorkspace";
import { WEB_READING_REVEAL_GROUPS, WEB_READING_REVEAL_ORDERS, isWebReadingObject, type WebReadingReveal } from "@world-studio/project-domain";
import { readingGlyphs, readingRevealSchedule } from "@world-studio/player-shell/reading";
import { ReadingEffectNumberField } from "./ReadingTextFields";
import { useReadingReuseView } from "./reading-reuse-view";

const sequences = [
  { name: "顺序逐字", group: "character", order: "forward", groupInterval: 400 },
  { name: "词语绽放", group: "word", order: "forward", groupInterval: 400 },
  { name: "句子落定", group: "sentence", order: "forward", groupInterval: 800 },
  { name: "中心展开", group: "character", order: "center", groupInterval: 400 },
  { name: "两端汇入", group: "character", order: "edges", groupInterval: 400 },
  { name: "同时显现", group: "character", order: "together", groupInterval: 400 }
] as const;
export function ReadingRevealSequenceSettings({ value, onChange, sampleText, prefix = "", library, onLibraryChange, onPreview, baseObject, fonts, onWorkspaceApply }: { value: WebReadingReveal; onChange: (value: WebReadingReveal) => void; sampleText: string; prefix?: string } & ReadingRevealReuseProps) {
  const group = value.group ?? "character", order = value.order ?? "forward";
  const [sample, setSample] = useReadingReuseView(`reveal:sample:${prefix}`, sampleText);
  const [selection, setSelection] = useReadingReuseView<ReadingRevealPartSelection>(`reveal:time-selection:${prefix}`, { phraseId: "", partIndex: 0 });
  const phraseEditor = useRef<HTMLDetailsElement>(null);
  const [timingOpen, setTimingOpen] = useState(false);
  const glyphs = useMemo(() => readingGlyphs(sample, "und"), [sample]);
  const valid = isWebReadingObject({ reveal: value }, "text"), schedule = valid && glyphs?.length ? readingRevealSchedule(glyphs, value) : null;
  const selectTimeGroup = (text: string, phraseId?: string, partIndex = 0) => {
    onPreview?.(undefined);
    if (phraseId) setSelection({ phraseId, partIndex });
    else {
      const rules = value.phrases ?? [], existing = rules.find(row => row.parts.map(part => part.text).join("") === text);
      if (existing) setSelection({ phraseId: existing.id, partIndex: 0 });
      else {
        if (rules.length >= 12 || text.length > 240 || !text.trim()) return;
        const id = `revealphrase_${crypto.randomUUID().replaceAll("-", "")}`;
        onChange({ ...value, phrases: [...rules, { id, enabled: true, match: "all", parts: [{ text }] }] });
        setSelection({ phraseId: id, partIndex: 0 });
      }
    }
    if (phraseEditor.current) { phraseEditor.current.open = true; phraseEditor.current.scrollIntoView?.({ block: "nearest" }); }
  };
  return <details className="reading-reveal-sequence"><summary>{prefix}分组与出现顺序 · {WEB_READING_REVEAL_GROUPS[group]} · {WEB_READING_REVEAL_ORDERS[order]}</summary>
    <p>同组文字一起开始，顺序只改变出现时间，正文位置和内容保持。可与出现方式、入场参数和标点停顿组合。</p>
    <div className="reading-object-looks" role="group" aria-label={`${prefix}文字编排起点`}>{sequences.map(row => <button type="button" key={row.name} onClick={() => onChange({ ...value, group: row.group, order: row.order, groupInterval: row.groupInterval })}>{row.name}</button>)}</div>
    <div className="reading-text-fields"><label>{prefix}文字出现分组<select aria-label={`${prefix}文字出现分组`} value={group} onChange={event => onChange({ ...value, group: event.target.value as NonNullable<WebReadingReveal["group"]> })}>{Object.entries(WEB_READING_REVEAL_GROUPS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
      <label>{prefix}文字出现顺序<select aria-label={`${prefix}文字出现顺序`} value={order} onChange={event => onChange({ ...value, order: event.target.value as NonNullable<WebReadingReveal["order"]> })}>{Object.entries(WEB_READING_REVEAL_ORDERS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label></div>
    {group !== "character" && <ReadingEffectNumberField label={`${prefix}文字组间隔 ms`} value={value.groupInterval ?? 400} min={15} max={2400} step={20} onChange={groupInterval => onChange({ ...value, groupInterval })} />}
    <small>逐字沿用逐字间隔；按词／句使用独立组间隔。中心与两端模式对称的组同时开始；同时出现不增加组间等待。每个组末尾的标点按较长停顿合并，内部标点不拆开组。总时长最多30秒。</small>
    <button type="button" disabled={!valid || !glyphs?.length} onClick={() => { onPreview?.(undefined); setTimingOpen(true); }}>{prefix}打开文字节奏工作区</button>
    {timingOpen && glyphs && <ReadingTimingWorkspace fonts={fonts} sampleText={sample} value={value} object={baseObject ?? { reveal: value }} glyphs={glyphs} library={library ?? []} initialKey={selection.phraseId ? `${selection.phraseId}:${selection.partIndex}` : ""} writable={!!onWorkspaceApply} onApply={onWorkspaceApply ?? onChange} onClose={() => setTimingOpen(false)} />}
    <details className="reading-reveal-sequence-inspect"><summary>{prefix}分组与时间示意</summary>
      <label>{prefix}编排示例文字<textarea aria-label={`${prefix}编排示例文字`} maxLength={2000} value={sample} onChange={event => setSample(event.target.value)} /></label><small>示意文字只在此处使用，不改剧情；真实静音试看仍播放作品片段。注音与组合字符保持完整；按词使用浏览器分词，按句使用句末标点和换行。</small>
      {schedule && glyphs ? <><p className="reading-sequence-summary" role="status">{schedule.groups.length}组 · {Math.max(...schedule.groups.map(row => row.rank)) + 1}批开始 · 完整呈现约{schedule.duration} ms（1×速度）</p><small>点选已有局部组可直接编辑；自动组的“定制”会创建单组短语规则，再继续调参。</small><ol className="reading-sequence-groups" aria-label={`${prefix}文字分组时间示意`}>{schedule.groups.slice(0, 24).map((row, index) => { const text = glyphs.slice(row.start, row.end).map(unit => unit.text).join(""); return <li key={index}><button type="button" aria-label={`${prefix}${row.phraseId ? "编辑" : "定制"}时间组第${index + 1}组：${text.trim()}`} aria-pressed={!!row.phraseId && selection.phraseId === row.phraseId && selection.partIndex === row.partIndex} disabled={!row.phraseId && (!text.trim() || text.length > 240 || (value.phrases?.length ?? 0) >= 12)} onClick={() => selectTimeGroup(text, row.phraseId, row.partIndex)}><span className="reading-sequence-rank">{row.rank + 1}</span><span>{text}</span><small>{Math.round(row.at)} ms · {row.phraseId ? "编辑" : "定制"}</small></button></li>; })}</ol>{schedule.groups.length > 24 && <small>仅展示前24组；实际编排包含全部{schedule.groups.length}组。</small>}</> : <p>{!valid ? "修正出现参数后查看时间。" : !sample.trim() ? "输入一段文字查看分组。" : "示例超过600个显示单元，将采用整段呈现。"}</p>}
    </details>
    <ReadingRevealPhraseSettings value={value} onChange={onChange} glyphs={glyphs} prefix={prefix} library={library} onLibraryChange={onLibraryChange} onPreview={onPreview} baseObject={baseObject} fonts={fonts} selection={selection} onSelectionChange={setSelection} editorRef={phraseEditor} />
  </details>;
}
