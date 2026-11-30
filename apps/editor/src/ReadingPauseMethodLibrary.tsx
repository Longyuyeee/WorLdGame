import { useEffect, useState } from "react";
import { isWebReadingEffectPresets, type WebReadingEffectPreset, type WebReadingPartField, type WebReadingPauseMethod, type WebReadingReveal } from "@world-studio/project-domain";
import type { ReadingGlyph } from "@world-studio/player-shell/reading";
import { captureReadingPauseMethod, prepareReadingPauseMethod } from "./reading-pause-methods";
import { editReadingTiming, readingTimingKey } from "./reading-timing-edit";

const describe = (points: WebReadingPauseMethod["entrance"]) => points?.length ? points.map(point => `第${point.after}步后 ${point.duration} ms`).join("；") : "无停顿";
export function ReadingPauseMethodLibrary({ source, fields, selection, mode, value, glyphs, keys, library, writable, onLibraryChange, onApply }: {
  source: Extract<WebReadingEffectPreset, { kind: "part" }>; fields: readonly WebReadingPartField[]; selection: { entrance: readonly number[]; exit: readonly number[] }; mode: "merge" | "replace";
  value: WebReadingReveal; glyphs: readonly ReadingGlyph[]; keys: readonly string[]; library: readonly WebReadingEffectPreset[]; writable: boolean;
  onLibraryChange: (library: readonly WebReadingEffectPreset[]) => void; onApply: (value: WebReadingReveal) => void;
}) {
  const methods = source.pauseMethods ?? [], [selected, setSelected] = useState(methods[0]?.id ?? ""), method = methods.find(row => row.id === selected) ?? methods[0];
  const [name, setName] = useState("我的停顿方法"), [rename, setRename] = useState(method?.name ?? ""), [notice, setNotice] = useState("");
  const [stageChoice, setStageChoice] = useState<{ id: string; phases: readonly ("entrance" | "exit")[] }>({ id: "", phases: [] });
  const phases = method && stageChoice.id === method.id ? stageChoice.phases : (["entrance", "exit"] as const).filter(phase => method?.[phase]?.length);
  useEffect(() => { setRename(method?.name ?? ""); setNotice(""); }, [method?.id, method?.name]);
  let capture: WebReadingPauseMethod | undefined, captureError = "";
  try { capture = captureReadingPauseMethod(source.value, fields, selection, mode, "readingpause_validation", name); } catch (e) { captureError = (e as Error).message; }
  let result: WebReadingReveal | undefined, error = "";
  if (method && keys.length) try { const prepared = prepareReadingPauseMethod(method, phases); if (!prepared.active) throw Error("请至少选择一个保存的阶段。"); result = editReadingTiming(value, glyphs, keys, { kind: "reuse", value: prepared.value, fields: prepared.fields, keep: false, pauses: prepared.patches }); } catch (e) { error = (e as Error).message; }
  const changes = value.phrases?.flatMap(phrase => phrase.parts.flatMap((part, i) => {
    if (!keys.includes(readingTimingKey(phrase.id, i))) return [];
    const after = result?.phrases?.find(row => row.id === phrase.id)?.parts[i]?.value;
    return (["entrance", "exit"] as const).flatMap(phase => {
      if (!phases.includes(phase) || !method?.[phase]?.length) return [];
      const before = phase === "entrance" ? part.value?.sequence?.pauses : part.value?.exit?.sequence?.pauses, next = phase === "entrance" ? after?.sequence?.pauses : after?.exit?.sequence?.pauses;
      return JSON.stringify(before) === JSON.stringify(next) ? [] : [{ text: part.text.trim(), phase: phase === "entrance" ? "入场" : "退出", before, after: next }];
    });
  })) ?? [];
  const write = (next: readonly WebReadingPauseMethod[], message: string) => { const nextLibrary = library.map(row => row.id === source.id ? { ...source, pauseMethods: next } : row); if (!isWebReadingEffectPresets(nextLibrary)) return; onLibraryChange(nextLibrary); setNotice(message); };
  return <details className="reading-pause-methods"><summary>保存与取用停顿方法 · {methods.length}份</summary>
    <p>方法保存在「{source.name}」中，独立记录选中位置、等待值及合并／替换方式。以后修改来源效果，已存方法保持；选择方法后还可只取一个阶段。</p>
    {writable && <details><summary>把当前所选停顿保存为方法</summary><label>停顿方法名称<input aria-label="停顿方法名称" maxLength={48} value={name} onChange={event => setName(event.target.value)} /></label>
      {capture ? <p>将保存：{capture.entrance && `入场 ${describe(capture.entrance)}`} {capture.exit && `退出 ${describe(capture.exit)}`} · {mode === "merge" ? "按位置合并" : "替换该阶段停顿列表"}</p> : <small>{captureError}</small>}
      <button type="button" disabled={!capture || methods.length >= 12 || methods.some(row => row.name === name.trim())} onClick={() => { if (!capture) return; const row = { ...capture, id: `readingpause_${crypto.randomUUID().replaceAll("-", "")}` }; write([...methods, row], "已保存独立停顿方法候选，应用工作区后随工程保存。"); setSelected(row.id); }}>另存所选停顿为方法</button><small>每份来源片段最多12个方法；先在上方细选局部停顿、位置和取用方式。</small></details>}
    {method && <><label>选择停顿方法<select aria-label="选择停顿方法" value={method.id} onChange={event => { setSelected(event.target.value); setNotice(""); }}>{methods.map(row => <option value={row.id} key={row.id}>{row.name}</option>)}</select></label>
      <strong>{method.mode === "merge" ? "按位置合并；其他位置保留" : "替换所选阶段的整份停顿列表"}</strong>
      <fieldset><legend>停顿方法应用阶段</legend>{(["entrance", "exit"] as const).filter(phase => method[phase]?.length).map(phase => <label className="reading-text-check" key={phase}><input type="checkbox" aria-label={`停顿方法应用阶段：${phase === "entrance" ? "入场" : "退出"}`} checked={phases.includes(phase)} onChange={event => setStageChoice({ id: method.id, phases: event.target.checked ? [...phases, phase] : phases.filter(row => row !== phase) })} />{phase === "entrance" ? "入场" : "退出"} · {describe(method[phase])}</label>)}</fieldset>
      {!keys.length && <small>先选择目标文字组。</small>}{error && <p role="alert">{error}</p>}
      {result && <><table aria-label="停顿方法目标差异"><thead><tr><th>目标／阶段</th><th>当前</th><th>采用后</th></tr></thead><tbody>{changes.map((row, i) => <tr key={i}><th>「{row.text}」{row.phase}</th><td>{describe(row.before)}</td><td>{describe(row.after)}</td></tr>)}</tbody></table>{!changes.length && <small>所选目标在这些位置与方法相同。</small>}</>}
      <button type="button" disabled={!result || !changes.length} onClick={() => { if (result) { onApply(result); setNotice("已取用停顿方法，可在工作区一次撤销。原文字、速度段及其他表现保持。"); } }}>预览停顿方法到所选组</button>
      {writable && <details><summary>管理所选停顿方法</summary><label>停顿方法新名称<input aria-label="停顿方法新名称" value={rename} maxLength={48} onChange={event => setRename(event.target.value)} /></label><div className="reading-reveal-actions">
        <button type="button" disabled={!rename.trim() || rename.trim() === method.name || methods.some(row => row.id !== method.id && row.name === rename.trim())} onClick={() => write(methods.map(row => row.id === method.id ? { ...row, name: rename.trim() } : row), "已重命名停顿方法。")}>重命名停顿方法</button>
        <button type="button" disabled={!capture} onClick={() => capture && write(methods.map(row => row.id === method.id ? { ...capture, id: row.id, name: row.name } : row), "已用当前选择更新方法快照及取用方式，目标文字保持。")}>用当前所选停顿更新方法</button>
        <button type="button" onClick={() => write(methods.filter(row => row.id !== method.id), "已删除方法，已应用的目标停顿保持。")}>删除停顿方法</button></div><small>更新会替换所存位置、等待及策略，请先核对上方“将保存”的内容。</small></details>}
    </>}
    <small>选方法只显示差异，点击预览才写入候选。位置超过目标步数时保留供后续文字使用；退出方法要求目标已启用退出。取消外层工作区会丢弃本次方法调整。</small>{notice && <p role="status">{notice}</p>}
  </details>;
}
