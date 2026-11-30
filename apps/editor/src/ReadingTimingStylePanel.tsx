import { useEffect, useRef, useState } from "react";
import { WEB_READING_EFFECT_PRESET_LIMIT, WEB_READING_PART_GROUPS, WEB_READING_EXIT_ORDERS, isWebReadingRevealPartStyle, isWebReadingEffectPresets, webReadingPartChangedFields, webReadingPartFieldValue, type WebReadingEffectPreset, type WebReadingObject, type WebReadingPartField, type WebReadingReveal, type WebReadingRevealPartStyle } from "@world-studio/project-domain";
import { readingRevealSchedule, type ReadingGlyph } from "@world-studio/player-shell/reading";
import type { ReadingPausePatches } from "./reading-sequence-pauses";
import type { ReadingSegmentPatches } from "./reading-sequence-segments";
import { ReadingSequenceRangeContext, type ReadingSequenceRangeBridge } from "./reading-sequence-range-context";
import { ReadingRevealPartFields } from "./ReadingRevealPartFields";
import type { ReadingPartFontOption } from "./ReadingRevealPartAppearance";
import { editReadingTiming, readingTimingKey } from "./reading-timing-edit";
import { captureReadingPartScope, READING_PART_SCOPES, type ReadingPartScope } from "./reading-composition-edit";
import { ReadingCurveLibraryContext } from "./reading-curve-library-context";

const modes = { entrance: "入场", appearance: "字体与装饰", continuous: "连续动效", lifecycle: "停留与退出" } as const;
const modeFields: Record<keyof typeof modes, readonly WebReadingPartField[]> = {
  entrance: [...WEB_READING_PART_GROUPS.motion.fields, ...WEB_READING_PART_GROUPS.timing.fields],
  appearance: [...WEB_READING_PART_GROUPS.decoration.fields, ...WEB_READING_PART_GROUPS.font.fields, ...WEB_READING_PART_GROUPS.spacing.fields],
  continuous: WEB_READING_PART_GROUPS.continuous.fields,
  lifecycle: WEB_READING_PART_GROUPS.lifecycle.fields
};
export function ReadingTimingStylePanel({ value, object, glyphs, keys, style, text, fonts, library, writable, onChange, onError, openRequest = 0, phases, onSample, rangeBridge }: { rangeBridge?: ReadingSequenceRangeBridge | undefined; value: WebReadingReveal; object: WebReadingObject; glyphs: readonly ReadingGlyph[]; keys: readonly string[]; style: WebReadingRevealPartStyle | undefined; text: string; fonts: readonly ReadingPartFontOption[]; library: readonly WebReadingEffectPreset[]; writable: boolean; openRequest?: number; phases?: { arrivedAt: number; exitAt?: number; endAt: number } | undefined; onSample?: (time: number) => void; onChange: (value: WebReadingReveal, library: readonly WebReadingEffectPreset[]) => void; onError: (error: string) => void }) {
  const [open, setOpen] = useState(false), [mode, setMode] = useState<keyof typeof modes>("appearance"), [buffer, setBuffer] = useState(style), [error, setError] = useState(""), [name, setName] = useState("我的文字组表现"), [message, setMessage] = useState("");
  const [saveScope, setSaveScope] = useState<ReadingPartScope>("all");
  const panel = useRef<HTMLDetailsElement>(null);
  useEffect(() => { if (!openRequest) return; setOpen(true); if (panel.current) panel.current.open = true; const frame = requestAnimationFrame(() => panel.current?.scrollIntoView?.({ block: "start" })); return () => cancelAnimationFrame(frame); }, [openRequest]);
  const signature = `${keys.join("|")}:${JSON.stringify(style)}`;
  useEffect(() => { setBuffer(style); setError(""); setMessage(""); }, [signature]);
  const attempt = (next: WebReadingRevealPartStyle | undefined, fields: readonly WebReadingPartField[], keep = false, pauses?: ReadingPausePatches, segments?: ReadingSegmentPatches) => {
    setBuffer(next); setMessage("");
    try {
      if (!isWebReadingRevealPartStyle(next ?? {})) throw Error("参数未通过范围检查；尚未写入候选，请修正输入。");
      if (fields.length || pauses || segments) { const result = editReadingTiming(value, glyphs, keys, { kind: "reuse", value: next ?? {}, fields, keep, ...(pauses ? { pauses } : {}), ...(segments ? { segments } : {}), inheritedMotion: object.textMotion, inheritedTypography: object.typography }); setBuffer(result.phrases?.flatMap(rule => rule.parts.map((part, i) => ({ key: readingTimingKey(rule.id, i), value: part.value }))).find(row => row.key === keys[0])?.value); onChange(result, library); }
      setError(""); onError(""); return true;
    } catch (e) { if (segments) setBuffer(style); const notice = (e as Error).message; setError(notice); onError(notice); return false; }
  };
  const update = (next: WebReadingRevealPartStyle | undefined) => {
    const changed = webReadingPartChangedFields(style, next), patches: { entrance?: NonNullable<ReadingPausePatches["entrance"]>; exit?: NonNullable<ReadingPausePatches["exit"]> } = {};
    if (changed.includes("sequencePauses")) patches.entrance = { before: style?.sequence?.pauses ?? [], after: next?.sequence?.pauses ?? [] };
    if (changed.includes("exitSequencePauses")) patches.exit = { before: style?.exit?.sequence?.pauses ?? [], after: next?.exit?.sequence?.pauses ?? [] };
    const segments: { entrance?: NonNullable<ReadingSegmentPatches["entrance"]>; exit?: NonNullable<ReadingSegmentPatches["exit"]> } = {};
    if (changed.includes("sequenceSegments")) segments.entrance = { before: style?.sequence?.segments ?? [], after: next?.sequence?.segments ?? [] };
    if (changed.includes("exitSequenceSegments")) segments.exit = { before: style?.exit?.sequence?.segments ?? [], after: next?.exit?.sequence?.segments ?? [] };
    return attempt(next, changed.filter(field => !["sequencePauses", "exitSequencePauses", "sequenceSegments", "exitSequenceSegments"].includes(field)), false, Object.keys(patches).length ? patches : undefined, Object.keys(segments).length ? segments : undefined);
  };
  const valid = isWebReadingRevealPartStyle(buffer ?? {}), active = modeFields[mode];
  const selectedParts = value.phrases?.flatMap(phrase => phrase.parts.filter((_, index) => keys.includes(readingTimingKey(phrase.id, index)))) ?? [];
  const savedStyle = captureReadingPartScope(style, saveScope);
  const saveError = error || (!Object.keys(savedStyle).length ? "该范围尚未设置可保存的参数。" : !name.trim() ? "请先填写片段名称。" : library.some(row => row.kind === "part" && row.name === name.trim()) ? "片段名称已存在，请换一个名称。" : library.length >= WEB_READING_EFFECT_PRESET_LIMIT ? "效果库已满，可在效果库管理中更新或移除已有预设后再另存。" : "");
  const referenceRow = readingRevealSchedule(glyphs, value).groups.find(row => row.phraseId && readingTimingKey(row.phraseId, row.partIndex!) === keys[0]), reference = referenceRow ? glyphs.slice(referenceRow.start, referenceRow.end) : undefined;
  return <details ref={panel} className="reading-timing-style" onToggle={event => setOpen(event.currentTarget.open)}><summary>所选组外观与动效 · {keys.length}组</summary>{open && (keys.length ? <>
    <div className="reading-timing-style-heading"><strong>「{text.trim()}」{keys.length > 1 ? ` · 共${keys.length}组` : ""}</strong><small>{keys.length > 1 ? "以这一组显示参数；只同步本次修改项，每组其他设置保持。" : "有效参数直接进入候选与右侧静音预览，可在工作区撤销。"}</small>
    <nav className="reading-object-tasks" aria-label="所选组表现编辑任务">{Object.entries(modes).map(([key, label]) => <button type="button" key={key} aria-pressed={mode === key} onClick={() => { rangeBridge?.stopPicking(); setMode(key as keyof typeof modes); }}>{label}</button>)}</nav></div>
    {mode === "lifecycle" && selectedParts.length > 1 && <div className="reading-timing-phase-differences" aria-label="所选组退出差异"><strong>各组当前设置 · 修改项共同变化，其他参数独立保留</strong><ul>{selectedParts.map((part, index) => <li key={index}>「{part.text.trim()}」：{part.value?.exit ? `停留 ${part.value.exit.hold} ms · ${part.value.exit.effect === "instant" ? "单步隐藏" : `退出 ${part.value.exit.duration} ms`} · ${WEB_READING_EXIT_ORDERS[part.value.exit.order ?? "forward"]} · 错开 ${part.value.exit.stagger} ms` : "保持文字，尚未启用退出"}</li>)}</ul></div>}
    <ReadingCurveLibraryContext.Provider value={{ library, onChange: writable ? next => onChange(value, next) : undefined }}><ReadingSequenceRangeContext.Provider value={rangeBridge}><ReadingRevealPartFields mode={mode} label={text.trim()} base={value} value={buffer} baseObject={object} fonts={fonts} prefix="工作区" onChange={update} reference={reference} onSequenceSample={onSample && referenceRow ? (phase, time) => onSample((phase === "入场" ? referenceRow.at : referenceRow.exitAt ?? referenceRow.arrivedAt) + time) : undefined} /></ReadingSequenceRangeContext.Provider></ReadingCurveLibraryContext.Provider>
    {mode === "lifecycle" && phases?.exitAt !== undefined && <div className="reading-timing-phase-preview"><small>参照组：入场完成 {Math.round(phases.arrivedAt)} ms → 退出开始 {Math.round(phases.exitAt)} ms → 退出完成 {Math.round(phases.endAt)} ms</small><div className="reading-reveal-actions"><button type="button" onClick={() => onSample?.((phases.arrivedAt + phases.exitAt!) / 2)}>查看停留中段</button><button type="button" onClick={() => onSample?.(phases.exitAt! + (style!.exit!.effect === "instant" ? 1 : style!.exit!.duration) / 2)}>查看退出中段</button><button type="button" onClick={() => onSample?.(phases.endAt + 1)}>查看退出完成</button></div></div>}
    {error && <p role="alert">{error}</p>}
    <div className="reading-reveal-actions">{error && valid && <button type="button" onClick={() => update(buffer)}>重试表现修改</button>}<button type="button" onClick={() => attempt(style, [])}>放弃未生效的表现输入</button><button type="button" onClick={() => attempt({}, active)}>恢复所选组本页继承</button></div>
    {keys.length > 1 && <details><summary>同步参照组的本页设置</summary><p>将参照组本页已设置的完整参数带入所选组。完整描边／阴影会一起开启；目标的其他维度保持。</p><button type="button" disabled={!valid} onClick={() => attempt(buffer, active.filter(field => webReadingPartFieldValue(buffer, field) !== undefined), true)}>同步本页已设置参数</button></details>}
    {writable && keys.length === 1 && <details><summary>将所选组保存为片段</summary><label>片段保存范围<select aria-label="片段保存范围" value={saveScope} onChange={event => setSaveScope(event.target.value as ReadingPartScope)}>{Object.entries(READING_PART_SCOPES).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label><small>{saveScope === "all" ? "完整快照保留当前组设置。" : Object.keys(savedStyle).length ? "只保存所选范围；阶段片段不绑定原文或固定开始时间。" : "该范围尚未设置可保存的参数。"}</small><label>工作区片段名称<input aria-label="工作区片段名称" maxLength={48} value={name} onChange={event => setName(event.target.value)} /></label><small aria-label="工作区片段保存容量">工程文字效果库 {library.length}/{WEB_READING_EFFECT_PRESET_LIMIT}份，正文、重点词、片段与组合共用。</small>{saveError && <p role="status">{saveError}</p>}<button type="button" disabled={!!saveError} onClick={() => {
      const row: WebReadingEffectPreset = { id: `readingfx_${crypto.randomUUID().replaceAll("-", "")}`, name: name.trim(), kind: "part", value: structuredClone(savedStyle) };
      if (!isWebReadingEffectPresets([...library, row])) return; onChange(value, [...library, row]); setMessage("已保存片段候选；可在本工作区取用，应用后随工程保存。");
    }}>保存所选组为片段</button></details>}
    {message && <p role="status">{message}</p>}
  </> : <p>先从画面或轨道选择局部文字组；自动组可先明确“定制”。</p>)}</details>;
}
