import { useMemo, type RefObject } from "react";
import { isWebReadingObject, type WebReadingObject, type WebReadingEffectPreset, type WebReadingReveal, type WebReadingRevealPhrase, type WebReadingRevealPart } from "@world-studio/project-domain";
import { readingGlyphs, readingRevealGroups, readingRevealPhraseMatches, type ReadingGlyph } from "@world-studio/player-shell/reading";
import { useReadingReuseView } from "./reading-reuse-view";
import { ReadingRevealPartFields } from "./ReadingRevealPartFields";
import { ReadingRevealPartLibrary } from "./ReadingRevealPartLibrary";
import type { ReadingPartFontOption } from "./ReadingRevealPartAppearance";
import { ReadingCurveLibraryContext } from "./reading-curve-library-context";

export interface ReadingRevealReuseProps {
  onWorkspaceApply?: ((value: WebReadingReveal, library: readonly WebReadingEffectPreset[]) => void) | undefined;
  fonts?: readonly ReadingPartFontOption[] | undefined;
  baseObject?: WebReadingObject | undefined;
  library?: readonly WebReadingEffectPreset[] | undefined;
  onLibraryChange?: ((library: readonly WebReadingEffectPreset[]) => void) | undefined;
  onPreview?: ((reveal?: WebReadingReveal, label?: string) => void) | undefined;
}
export interface ReadingRevealPartSelection { phraseId: string; partIndex: number; }

const phraseText = (row: WebReadingRevealPhrase) => row.parts.map(part => part.text).join("");
const title = (text: string) => text.trim().slice(0, 36) || "空白";
export function ReadingRevealPhraseSettings({ value, onChange, glyphs, prefix = "", library = [], onLibraryChange, onPreview, selection, onSelectionChange, editorRef, baseObject, fonts }: { value: WebReadingReveal; onChange: (value: WebReadingReveal) => void; glyphs: readonly ReadingGlyph[] | null; prefix?: string; selection?: ReadingRevealPartSelection; onSelectionChange?: (selection: ReadingRevealPartSelection) => void; editorRef?: RefObject<HTMLDetailsElement | null> } & ReadingRevealReuseProps) {
  const rules = value.phrases ?? [];
  const [draft, setDraft] = useReadingReuseView(`reveal:phrase:${prefix}`, ""), [selected, setSelected] = useReadingReuseView(`reveal:phrase-selection:${prefix}`, ""), [partSelections, setPartSelections] = useReadingReuseView<Record<string, number>>(`reveal:part-selections:${prefix}`, {}), [reference, setReference] = useReadingReuseView(`reveal:reference:${prefix}`, 0), [includeNext, setIncludeNext] = useReadingReuseView(`reveal:include-next:${prefix}`, false), [cut, setCut] = useReadingReuseView(`reveal:cut:${prefix}`, 1);
  const automatic = useMemo(() => glyphs ? readingRevealGroups(glyphs, value.group) : [], [glyphs, value.group]);
  const matches = useMemo(() => glyphs ? readingRevealPhraseMatches(glyphs, rules) : [], [glyphs, rules]);
  const rule = rules.find(row => row.id === (selection?.phraseId ?? selected)) ?? rules[0], partIndex = rule ? Math.min((selection?.phraseId === rule.id ? selection.partIndex : partSelections[rule.id]) ?? 0, rule.parts.length - 1) : 0, part = rule?.parts[partIndex];
  const setRules = (phrases: readonly WebReadingRevealPhrase[]) => { const { phrases: _old, ...rest } = value; onChange(phrases.length ? { ...rest, phrases } : rest); };
  const updateRule = (next: WebReadingRevealPhrase) => setRules(rules.map(row => row.id === next.id ? next : row));
  const selectRule = (id: string, index = 0) => { onPreview?.(undefined); setSelected(id); setPartSelections({ ...partSelections, [id]: index }); onSelectionChange?.({ phraseId: id, partIndex: index }); setCut(1); };
  const selectPart = (index: number) => { if (rule) selectRule(rule.id, index); };
  const updatePart = (next: WebReadingRevealPart) => { if (rule) updateRule({ ...rule, parts: rule.parts.map((row, index) => index === partIndex ? next : row) }); };
  const previewPart = (next?: WebReadingRevealPart, label?: string) => onPreview?.(next && rule ? { ...value, phrases: rules.map(row => row.id === rule.id ? { ...row, parts: row.parts.map((item, index) => index === partIndex ? next : item) } : row) } : undefined, label);
  const matchedPart = rule ? matches.find(row => row.phraseId === rule.id)?.parts[partIndex] : undefined;
  const units = useMemo(() => matchedPart && glyphs ? glyphs.slice(matchedPart.start, matchedPart.end) : part ? readingGlyphs(part.text, "und") : null, [matchedPart, glyphs, part]);
  const cuts = (units ?? []).map((unit, index) => ({ index: index + 1, label: unit.text, offset: units!.slice(0, index + 1).map(row => row.text).join("").length })).filter(row => part && row.offset < part.text.length && part.text.slice(0, row.offset).trim() && part.text.slice(row.offset).trim());
  const selectedCut = cuts.find(row => row.index === cut) ?? cuts[0];
  const canAdd = !!draft.trim() && draft.length <= 240 && rules.length < 12 && !rules.some(row => phraseText(row) === draft);
  const refIndex = Math.min(reference, automatic.length - 1), ref = automatic[refIndex], refEnd = includeNext && automatic[refIndex + 1] ? automatic[refIndex + 1]!.end : ref?.end;
  return <details ref={editorRef} className="reading-reveal-phrases" role="group" aria-label={`${prefix}手动短语编辑器`} onToggle={event => { if (!event.currentTarget.open) onPreview?.(undefined); }}><summary>{prefix}手动分组与局部表现 · {rules.length}条短语规则</summary>
    <p>用可复用的短语修正自动分组，再分别设置组内效果。规则只影响匹配到的文字；其他对白继续使用自动编排。</p>
    {automatic.length > 0 && <div className="reading-phrase-reference"><label>{prefix}自动分组参考<select aria-label={`${prefix}自动分组参考`} value={refIndex} onChange={event => setReference(Number(event.target.value))}>{automatic.map((row, index) => <option key={index} value={index}>第{index + 1}组 · {title(glyphs!.slice(row.start, row.end).map(unit => unit.text).join(""))}</option>)}</select></label><label className="reading-text-check"><input type="checkbox" aria-label={`${prefix}连同下一参考组`} checked={includeNext && !!automatic[refIndex + 1]} disabled={!automatic[refIndex + 1]} onChange={event => setIncludeNext(event.target.checked)} />连同下一组，合成一组出现</label><button type="button" onClick={() => { if (ref && refEnd !== undefined) setDraft(glyphs!.slice(ref.start, refEnd).map(unit => unit.text).join("")); }}>从参考组带入短语</button></div>}
    <label>{prefix}新短语文字<input aria-label={`${prefix}新短语文字`} value={draft} maxLength={240} onChange={event => setDraft(event.target.value)} /></label><small>空格和标点会精确保留；使用画面中的文字，注音填写正文而非注音标记。最多12条规则，每条最多24组、240字符。</small><button type="button" disabled={!canAdd} onClick={() => { if (!canAdd) return; const next: WebReadingRevealPhrase = { id: `revealphrase_${crypto.randomUUID().replaceAll("-", "")}`, enabled: true, match: "all", parts: [{ text: draft }] }; setRules([...rules, next]); selectRule(next.id); setDraft(""); }}>添加短语分组规则</button>
    {rules.some(row => phraseText(row) === draft) && <small>这段短语已有规则，请在下方继续编辑。</small>}
    <nav className="reading-phrase-rule-list" aria-label={`${prefix}短语分组规则`}>{rules.map(row => <button type="button" key={row.id} aria-label={`编辑短语：${title(phraseText(row))}`} aria-pressed={rule?.id === row.id} onClick={() => selectRule(row.id, partSelections[row.id] ?? 0)}>{title(phraseText(row))} · {row.parts.length}组{row.enabled ? "" : " · 已停用"}</button>)}</nav>
    {rule && part && <section className="reading-phrase-editor" aria-label={`${prefix}所选短语规则`}>
      <p className="reading-phrase-literal">{phraseText(rule)}</p><label className="reading-text-check"><input type="checkbox" aria-label={`${prefix}启用所选短语规则`} checked={rule.enabled} onChange={event => updateRule({ ...rule, enabled: event.target.checked })} />启用这条规则</label><label>{prefix}短语匹配范围<select aria-label={`${prefix}短语匹配范围`} value={rule.match} onChange={event => updateRule({ ...rule, match: event.target.value as "first" | "all" })}><option value="all">所有完整匹配</option><option value="first">首次完整匹配</option></select></label>
      <p role="status">示例中生效{matches.filter(row => row.phraseId === rule.id).length}处 · 当前短语分成{rule.parts.length}组</p><small>规则从上往下处理，早规则优先；重叠或切开完整注音／组合字符的匹配不会生效。没有生效时可调整短语、启停或顺序。</small>
      <div className="reading-reveal-actions">{([-1, 1] as const).map(direction => <button type="button" key={direction} disabled={rules.indexOf(rule) + direction < 0 || rules.indexOf(rule) + direction >= rules.length} onClick={() => { const next = [...rules], index = next.indexOf(rule); [next[index], next[index + direction]] = [next[index + direction]!, next[index]!]; setRules(next); }}>{direction < 0 ? "上移规则" : "下移规则"}</button>)}</div>
      <nav className="reading-phrase-parts" aria-label={`${prefix}短语内文字组`}>{rule.parts.map((row, index) => <button type="button" key={index} aria-label={`编辑短语第${index + 1}组：${title(row.text)}`} aria-pressed={index === partIndex} onClick={() => selectPart(index)}><small>第{index + 1}组</small><span>{row.text}</span>{row.value && <small>独立表现</small>}</button>)}</nav>
      <label>{prefix}规则中的本组文字<input aria-label={`${prefix}规则中的本组文字`} maxLength={240} value={part.text} onChange={event => updatePart({ ...part, text: event.target.value })} /></label><small>这里只修改规则匹配的文字，不修改剧情。原局部设置保留。</small>
      <details className="reading-phrase-boundaries"><summary>拆分与合并所选组</summary><label>{prefix}本组拆分位置<select aria-label={`${prefix}本组拆分位置`} disabled={!selectedCut} value={selectedCut?.index ?? ""} onChange={event => setCut(Number(event.target.value))}>{cuts.map(row => <option value={row.index} key={row.index}>第{row.index}个单元「{row.label === " " ? "空格" : row.label === "\n" ? "换行" : row.label}」后</option>)}</select></label><button type="button" disabled={!selectedCut || rule.parts.length >= 24} onClick={() => { if (!selectedCut) return; const left = { ...structuredClone(part), text: part.text.slice(0, selectedCut.offset) }, right = { ...structuredClone(part), text: part.text.slice(selectedCut.offset) }; updateRule({ ...rule, parts: [...rule.parts.slice(0, partIndex), left, right, ...rule.parts.slice(partIndex + 1)] }); setCut(1); }}>在此拆分文字组</button><button type="button" disabled={!rule.parts[partIndex + 1]} onClick={() => { const next = rule.parts[partIndex + 1]; if (!next) return; updateRule({ ...rule, parts: [...rule.parts.slice(0, partIndex), { ...part, text: part.text + next.text }, ...rule.parts.slice(partIndex + 2)] }); setCut(1); }}>合并下一组（保留当前组效果）</button><small>拆分会为两组各复制当前局部设置，之后独立编辑；合并保留当前组设置，移除下一组设置。</small></details>
      {onLibraryChange && <ReadingRevealPartLibrary part={part} library={library} onLibraryChange={onLibraryChange} onChange={updatePart} onPreview={onPreview ? previewPart : undefined} inheritedMotion={baseObject?.textMotion} inheritedTypography={baseObject?.typography} valid={isWebReadingObject({ reveal: value }, "text")} prefix={prefix} />}
      <ReadingCurveLibraryContext.Provider value={{ library, onChange: onLibraryChange }}><ReadingRevealPartFields reference={units ?? undefined} label={`第${partIndex + 1}组 · ${title(part.text)}`} base={value} baseObject={baseObject} fonts={fonts} value={part.value} prefix={prefix} onChange={next => { const { value: _old, ...rest } = part; updatePart(next ? { ...rest, value: next } : rest); }} /></ReadingCurveLibraryContext.Provider>
      {!isWebReadingObject({ reveal: value }, "text") && <p role="alert">局部参数超出范围，请修正后试看和保存。</p>}
      <button type="button" onClick={() => { setRules(rules.filter(row => row.id !== rule.id)); selectRule(""); }}>移除此条短语规则</button>
    </section>}
  </details>;
}
