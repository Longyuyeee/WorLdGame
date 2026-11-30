import type { ReadingObjectPreview } from "./reading-effect-selection";
import { ReadingEffectLibrary } from "./ReadingEffectLibrary";
import type { WebReadingEffectPreset } from "@world-studio/project-domain";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { webReadingEmphasisMatches, type WebReadingObject, type WebReadingEmphasisRule } from "@world-studio/project-domain";
import { readingGlyphs, readingPlainText } from "@world-studio/player-shell/reading";
import { ReadingEffectColorField } from "./ReadingTextFields";
import { ReadingTextMotionSettings } from "./ReadingTextMotionSettings";

const looks = [
  { name: "金色关键词", color: "#ffd88a", background: "transparent", bold: true, underline: false },
  { name: "荧光标记", color: "#fff5db", background: "#634369", bold: false, underline: false },
  { name: "下划线心绪", color: "#9fe8e1", background: "transparent", bold: false, underline: true }
] as const;
export function ReadingEmphasisSettings({ object, sampleText, onChange, onReplay, effectPresets=[],onEffectPresetsChange,onPreview }: { onPreview?:ReadingObjectPreview|undefined;effectPresets?:readonly WebReadingEffectPreset[];onEffectPresetsChange?:((value:readonly WebReadingEffectPreset[])=>void)|undefined;object: WebReadingObject; sampleText: string; onChange: (object: WebReadingObject) => void; onReplay: () => void }) {
  const [phrase, setPhrase] = useState(""), [look, setLook] = useState(0), [selection, setSelection] = useState("");
  const sample = useRef<HTMLParagraphElement>(null), rules = object.emphasis ?? [], selected = rules.find(row => row.id === selection) ?? rules[0], index = selected ? rules.indexOf(selected) : -1;
  const parameters = useRef<HTMLElement>(null), matchInput = useRef<HTMLInputElement>(null), pendingFocus = useRef(false);
  useLayoutEffect(() => {
    if (!pendingFocus.current || !selected) return;
    pendingFocus.current = false;
    parameters.current?.scrollIntoView?.({ block: "nearest" });
    matchInput.current?.focus({ preventScroll: true });
  }, [selected?.id]);
  const units = useMemo(() => readingGlyphs(sampleText, "und"), [sampleText]), matches = useMemo(() => units ? webReadingEmphasisMatches(units, rules) : [], [units, rules]);
  const count = selected && units ? units.reduce((sum, unit, index) => sum + (matches[index]?.id === selected.id ? unit.text.length : 0), 0) / Math.max(1, selected.phrase.length) : 0;
  const update = (next: readonly WebReadingEmphasisRule[]) => { const { emphasis: _old, ...rest } = object; onChange({ ...rest, ...(next.length ? { emphasis: next } : {}) }); };
  const edit = (patch: Partial<Pick<WebReadingEmphasisRule, "phrase" | "enabled" | "match" | "bold" | "underline" | "color" | "background">>) => { if (selected) update(rules.map(row => row.id === selected.id ? { ...row, ...patch } : row)); };
  const selectText = () => { const selectedText = window.getSelection(); if (!selectedText?.anchorNode || !selectedText.focusNode || !sample.current?.contains(selectedText.anchorNode) || !sample.current.contains(selectedText.focusNode)) return; const text = selectedText.toString().trim(); if (text && text.length <= 48 && !/[\r\n]/u.test(text)) setPhrase(text); };
  const duplicate = rules.some(row => row.phrase === phrase.trim());
  const canAdd = !!phrase.trim() && !/[\r\n]/u.test(phrase) && !duplicate && rules.length < 12;
  const add = () => {
    if (!canAdd) return;
    const id = `emphasis_${crypto.randomUUID().replaceAll("-", "")}`, { name: _name, ...style } = looks[look]!;
    pendingFocus.current = true;
    update([...rules, { id, phrase: phrase.trim(), enabled: true, match: "all", ...style }]);
    setSelection(id); setPhrase("");
  };
  return <section className="reading-emphasis-editor" aria-label="重点词编辑">
    <h4>让哪几个词更有表现力</h4>
    <p ref={sample} className="reading-emphasis-sample" aria-label="选词参考片段" tabIndex={0} onMouseUp={selectText} onKeyUp={selectText} onTouchEnd={selectText}>{readingPlainText(sampleText)}</p>
    <small>可选中片段文字填入下方，也可直接输入。参考原稿；无正文时使用独立示例。此处不修改故事文字，译文按各自文字匹配。</small>
    <div className="reading-text-fields"><label>新的重点词<input aria-label="新的重点词" type="text" maxLength={48} placeholder="输入或选取一段词语" value={phrase} onChange={event => setPhrase(event.target.value)} onKeyDown={event => { if (event.key === "Enter" && !event.nativeEvent.isComposing) { event.preventDefault(); add(); } }} /></label><label>强调起点<select aria-label="强调起点" value={look} onChange={event => setLook(Number(event.target.value))}>{looks.map((row, index) => <option key={row.name} value={index}>{row.name}</option>)}</select></label><button type="button" disabled={!canAdd} onClick={add}>添加重点词</button>{duplicate && <small>此词已有规则，请从下方选中继续编辑。</small>}</div>
    <nav className="reading-emphasis-rules" aria-label="重点词规则">{rules.map(row => <button type="button" key={row.id} aria-label={`编辑重点词：${row.phrase}`} aria-pressed={selected?.id === row.id} onClick={() => setSelection(row.id)}><strong>{row.phrase || "待填写词语"}</strong><small>{row.enabled ? "已启用" : "已停用"} · {row.match === "first" ? "首次匹配" : "全部匹配"}</small></button>)}</nav>
    {selected ? <section ref={parameters} className="reading-text-fields" aria-label="所选重点词参数">
      <label>匹配文字<input ref={matchInput} aria-label="重点词匹配文字" type="text" maxLength={48} value={selected.phrase} onChange={event => edit({ phrase: event.target.value })} /></label>
      <label className="reading-text-check"><input type="checkbox" aria-label="启用所选重点词" checked={selected.enabled} onChange={event => edit({ enabled: event.target.checked })} />启用这条规则</label>
      <label>匹配范围<select aria-label="重点词匹配范围" value={selected.match} onChange={event => edit({ match: event.target.value as "all" | "first" })}><option value="all">所有出现位置</option><option value="first">每句首次匹配</option></select></label>
      <p role="status">{!units ? "长段落采用轻量整段显示，请在实际片段中确认效果。" : selected.enabled ? `参考片段命中 ${count} 处。` : "规则已停用，参数仍保留。"}靠前规则优先，重叠处不叠加；组合字符与注音词组保持完整。</p>
      {onEffectPresetsChange && <details className="reading-word-library-entry"><summary>保存或复用这个词的效果</summary><ReadingEffectLibrary onPreview={onPreview} key={selected.id} library={effectPresets} onLibraryChange={onEffectPresetsChange} object={object} onObjectChange={onChange} word={selected} onWordChange={word=>update(rules.map(row=>row.id === selected.id?word:row))} /></details>}
      <div className="reading-object-looks" role="group" aria-label="所选重点词配色起点">{looks.map(({ name, ...style }) => <button type="button" key={name} onClick={() => edit(style)}><span aria-hidden="true" style={{ color: style.color, background: style.background === "transparent" ? "#242338" : style.background }}>词</span>{name}</button>)}</div>
      <label className="reading-text-check"><input type="checkbox" aria-label="自定义重点词颜色" checked={selected.color !== undefined} onChange={event => { const { color: _color, ...rest } = selected; update(rules.map(row => row.id === selected.id ? { ...rest, ...(event.target.checked ? { color: "#ffd88a" } : {}) } : row)); }} />独立文字颜色</label>
      {selected.color !== undefined && <ReadingEffectColorField label="重点词颜色" value={selected.color} onChange={color => edit({ color })} />}
      <label className="reading-text-check"><input type="checkbox" aria-label="启用重点词背景" checked={selected.background !== undefined && selected.background !== "transparent"} onChange={event => edit({ background: event.target.checked ? "#634369" : "transparent" })} />荧光背景</label>
      {selected.background && selected.background !== "transparent" && <ReadingEffectColorField label="重点词背景" value={selected.background} onChange={background => edit({ background })} />}
      <label className="reading-text-check"><input type="checkbox" aria-label="加粗重点词" checked={selected.bold} onChange={event => edit({ bold: event.target.checked })} />加粗</label>
      <label className="reading-text-check"><input type="checkbox" aria-label="重点词下划线" checked={selected.underline} onChange={event => edit({ underline: event.target.checked })} />下划线</label>
      <ReadingTextMotionSettings label="重点词" value={selected.motion} inherit onChange={motion => { const { motion: _old, ...rest } = selected; update(rules.map(row => row.id === selected.id ? { ...rest, ...(motion ? { motion } : {}) } : row)); }} />
      <div className="reading-emphasis-actions">{([-1, 1] as const).map(offset => <button type="button" key={offset} disabled={index + offset < 0 || index + offset >= rules.length} onClick={() => { const next = [...rules]; [next[index], next[index + offset]] = [next[index + offset]!, next[index]!]; update(next); }}>{offset < 0 ? "上移重点词规则" : "下移重点词规则"}</button>)}<button type="button" disabled={rules.length >= 12} onClick={() => { const id = `emphasis_${crypto.randomUUID().replaceAll("-", "")}`; update([...rules, { ...structuredClone(selected), id }]); setSelection(id); }}>复制重点词规则</button><button type="button" onClick={() => update(rules.filter(row => row.id !== selected.id))}>删除重点词规则</button></div>
    </section> : <p>先添加一个词，再分别调整它的外观和动效。规则作用于作品中匹配的正文，不改写台词。</p>}
    <button type="button" onClick={onReplay}>重播重点词效果</button><small>{rules.length}/12 条规则。支持字面匹配，可复制后修改匹配文字；高对比阅读保留加粗和下划线，隐藏自定配色。</small>
  </section>;
}
