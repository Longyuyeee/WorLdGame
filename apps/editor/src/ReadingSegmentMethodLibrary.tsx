import { webReadingSegmentSignature } from "@world-studio/project-domain";
import { useEffect, useMemo, useRef, useState } from "react";
import { isWebReadingEffectPresets, type WebReadingEffectPreset, type WebReadingPartField, type WebReadingSegmentMethod, type WebReadingSegmentAdaptations, type WebReadingReveal } from "@world-studio/project-domain";
import type { ReadingGlyph } from "@world-studio/player-shell/reading";
import { captureReadingSegmentMethod } from "./reading-segment-methods";
import { readingTimingKey } from "./reading-timing-edit";
import { ReadingSegmentAdaptationFields } from "./ReadingSegmentAdaptationFields";
import { ReadingSegmentSummary } from "./ReadingSegmentSummary";
import { applyReadingSegmentMethod, segmentTargetKey, withReadingSegmentAdaptation, type ReadingSegmentTargetChoices } from "./reading-segment-adaptation";

const describe = (points: WebReadingSegmentMethod["entrance"]) => points?.length ? points.map(point => `第${point.from}→${point.to}步 ${point.speed}%${point.profile ? ` · 曲线${point.profile.length}点` : ""}`).join("；") : "无速度段";
export function ReadingSegmentMethodLibrary({ source, fields, selection, mode, value, glyphs, keys, library, writable, onLibraryChange, onApply }: {
  source: Extract<WebReadingEffectPreset, { kind: "part" }>; fields: readonly WebReadingPartField[]; selection: { entrance: readonly number[]; exit: readonly number[] }; mode: "merge" | "replace";
  value: WebReadingReveal; glyphs: readonly ReadingGlyph[]; keys: readonly string[]; library: readonly WebReadingEffectPreset[]; writable: boolean;
  onLibraryChange: (library: readonly WebReadingEffectPreset[]) => void; onApply: (value: WebReadingReveal) => void;
}) {
  const methods = source.segmentMethods ?? [], [selected, setSelected] = useState(methods[0]?.id ?? ""), method = methods.find(row => row.id === selected) ?? methods[0];
  const [name, setName] = useState("我的速度段方法"), [rename, setRename] = useState(method?.name ?? ""), [notice, setNotice] = useState("");
  const [stageChoice, setStageChoice] = useState<{ id: string; phases: readonly ("entrance" | "exit")[] }>({ id: "", phases: [] });
  const [settings, setSettings] = useState<WebReadingSegmentAdaptations>(method?.adaptation ?? {}), [targets, setTargets] = useState<ReadingSegmentTargetChoices>({}), [applied, setApplied] = useState("");
  const correspondenceHistory = useRef<{ before: string; after: string; beforeTargets: ReadingSegmentTargetChoices; afterTargets: ReadingSegmentTargetChoices } | null>(null);
  useEffect(() => { setSettings(structuredClone(method?.adaptation ?? {})); setTargets({}); setApplied(""); correspondenceHistory.current = null; }, [method?.id, JSON.stringify(method?.adaptation)]);
  const valueSignature = JSON.stringify(value);
  useEffect(() => { const row = correspondenceHistory.current; if (row && valueSignature === row.before) setTargets(row.beforeTargets); else if (row && valueSignature === row.after) setTargets(row.afterTargets); }, [valueSignature]);
  const phases = method && stageChoice.id === method.id ? stageChoice.phases : (["entrance", "exit"] as const).filter(phase => method?.[phase]?.length);
  useEffect(() => { setRename(method?.name ?? ""); setNotice(""); }, [method?.id, method?.name]);
  let capture: WebReadingSegmentMethod | undefined, captureError = "";
  try { capture = captureReadingSegmentMethod(source.value, fields, selection, mode, "readingspeed_validation", name); } catch (e) { captureError = (e as Error).message; }
  let replacement: WebReadingSegmentMethod | undefined, replacementError = "";
  if (capture && method) try { replacement = withReadingSegmentAdaptation({ ...capture, id: method.id, name: method.name }, method.adaptation ?? {}); } catch (e) { replacementError = (e as Error).message; }
  const requestKey = JSON.stringify([value, method, settings, phases, targets, keys]), done = applied === requestKey;
  let result: WebReadingReveal | undefined, error = "", configured: WebReadingSegmentMethod | undefined, preview: ReturnType<typeof applyReadingSegmentMethod> | undefined;
  try { if (method) configured = withReadingSegmentAdaptation(method, settings); } catch (e) { error = (e as Error).message; }
  if (done) result = value;
  const solved = useMemo(() => { if (!configured || !keys.length || done) return undefined; try { return { preview: applyReadingSegmentMethod(value, glyphs, keys, configured, phases, targets) }; } catch (e) { return { error: (e as Error).message }; } }, [valueSignature, JSON.stringify(glyphs), JSON.stringify(configured), phases.join("|"), JSON.stringify(keys), JSON.stringify(targets), done]);
  if (!done && solved?.preview) { preview = solved.preview; result = preview.value; } else if (solved?.error) error = solved.error;
  const changes = value.phrases?.flatMap(phrase => phrase.parts.flatMap((part, i) => {
    if (!keys.includes(readingTimingKey(phrase.id, i))) return [];
    const after = result?.phrases?.find(row => row.id === phrase.id)?.parts[i]?.value;
    return (["entrance", "exit"] as const).flatMap(phase => {
      if (!phases.includes(phase) || !method?.[phase]?.length) return [];
      const before = phase === "entrance" ? part.value?.sequence?.segments : part.value?.exit?.sequence?.segments, next = phase === "entrance" ? after?.sequence?.segments : after?.exit?.sequence?.segments;
      return webReadingSegmentSignature(before) === webReadingSegmentSignature(next) ? [] : [{ text: part.text.trim(), phase: phase === "entrance" ? "入场" : "退出", before, after: next }];
    });
  })) ?? [];
  const write = (next: readonly WebReadingSegmentMethod[], message: string) => { const nextLibrary = library.map(row => row.id === source.id ? { ...source, segmentMethods: next } : row); if (!isWebReadingEffectPresets(nextLibrary)) return; onLibraryChange(nextLibrary); setNotice(message); };
  return <details className="reading-segment-methods"><summary>保存与取用速度段方法 · {methods.length}份</summary>
    <p>方法保存在「{source.name}」中，独立记录选中位置、范围与速度及合并／替换方式。以后修改来源效果，已存方法保持；选择方法后还可只取一个阶段。</p>
    {writable && <details><summary>把当前所选速度段保存为方法</summary><label>速度段方法名称<input aria-label="速度段方法名称" maxLength={48} value={name} onChange={event => setName(event.target.value)} /></label>
      {capture ? <p>将保存：{capture.entrance && `入场 ${describe(capture.entrance)}`} {capture.exit && `退出 ${describe(capture.exit)}`} · {mode === "merge" ? "按起点合并" : "替换该阶段速度段列表"}</p> : <small>{captureError}</small>}
      <button type="button" disabled={!capture || methods.length >= 12 || methods.some(row => row.name === name.trim())} onClick={() => { if (!capture) return; const row = { ...capture, id: `readingspeed_${crypto.randomUUID().replaceAll("-", "")}` }; write([...methods, row], "已保存独立速度段方法候选，应用工作区后随工程保存。"); setSelected(row.id); }}>另存所选速度段为方法</button><small>每份来源片段最多12个方法；先在上方细选局部速度段、位置和取用方式。</small></details>}
    {method && <><label>选择速度段方法<select aria-label="选择速度段方法" value={method.id} onChange={event => { setSelected(event.target.value); setNotice(""); }}>{methods.map(row => <option value={row.id} key={row.id}>{row.name}</option>)}</select></label>
      <strong>{method.mode === "merge" ? "范围与快慢：按起点合并；其他速度段保留" : "范围与快慢：替换所选阶段的整份速度段列表"}</strong>
      <fieldset><legend>速度段方法应用阶段</legend>{(["entrance", "exit"] as const).filter(phase => method[phase]?.length).map(phase => <label className="reading-text-check" key={phase}><input type="checkbox" aria-label={`速度段方法应用阶段：${phase === "entrance" ? "入场" : "退出"}`} checked={phases.includes(phase)} onChange={event => setStageChoice({ id: method.id, phases: event.target.checked ? [...phases, phase] : phases.filter(row => row !== phase) })} />{phase === "entrance" ? "入场" : "退出"} · {describe(method[phase])}</label>)}</fieldset>
      <ReadingSegmentAdaptationFields method={method} phases={phases} settings={settings} value={value} keys={keys} targets={targets} onSettings={next => { setSettings(next); setApplied(""); }} onTargets={next => { setTargets(next); setApplied(""); }} />
      {writable && <button type="button" disabled={!configured || JSON.stringify(configured.adaptation) === JSON.stringify(method.adaptation)} onClick={() => configured && write(methods.map(row => row.id === method.id ? configured! : row), "已保存方法适配设置；目标文字保持，下次取用按各自目标重新计算。")}>保存所选速度段方法适配设置</button>}
      {!keys.length && <small>先选择目标文字组。</small>}{error && <p role="alert">{error}</p>}
      {preview && !done && <details><summary>查看方法范围对应</summary><table aria-label="速度段方法范围对应"><thead><tr><th>目标／步数</th><th>所存来源</th><th>实际对应</th></tr></thead><tbody>{preview.differences.map(row => <tr key={`${row.key}/${row.phase}`}><th>「{row.text}」{row.phase === "entrance" ? "入场" : "退出"} · {row.steps}步</th><td><ReadingSegmentSummary rows={row.source} /></td><td><ReadingSegmentSummary rows={row.mapped} /></td></tr>)}</tbody></table><small>曲线小图上方较慢、下方较快，范围为50～200%用时权重；悬停可查看节点数值。</small></details>}
      {preview?.differences.some(row => row.time) && !done && <table aria-label="方法用时适配结果"><thead><tr><th>目标／阶段</th><th>方法参照 → 目标</th><th>实际达到</th></tr></thead><tbody>{preview.differences.filter(row => row.time).map(row => <tr key={`${row.key}/${row.phase}`}><th>「{row.text}」{row.phase === "entrance" ? "入场" : "退出"}</th><td>{row.time!.before} → {row.time!.requested} ms</td><td>{row.time!.after} ms{row.time!.after !== row.time!.requested && `（误差${row.time!.after - row.time!.requested} ms）`}<small>基础速度 {row.time!.speeds.join("／")}%</small>{(row.time!.activeRanges < row.time!.totalRanges || row.time!.partial) && <small>仅按已作用的{row.time!.activeRanges}/{row.time!.totalRanges}段、至第{row.time!.steps}步计算。</small>}</td></tr>)}</tbody></table>}
      {result && <><table aria-label="速度段方法目标差异"><thead><tr><th>目标／阶段</th><th>当前</th><th>采用后</th></tr></thead><tbody>{changes.map((row, i) => <tr key={i}><th>「{row.text}」{row.phase}</th><td><ReadingSegmentSummary rows={row.before} /></td><td><ReadingSegmentSummary rows={row.after} /></td></tr>)}</tbody></table>{!changes.length && <small>所选目标在这些范围与方法相同。</small>}</>}
      {done && <p role="status">已采用本次方法设置；修改适配参数或重新选择目标后可继续。</p>}
      <button type="button" disabled={!result || !changes.length || done} onClick={() => { if (result) { const nextTargets = { ...targets }; for (const row of preview?.differences ?? []) if (row.content !== "both") nextTargets[segmentTargetKey(row.key, row.phase)] = row.mapped.map(item => item.from); correspondenceHistory.current = { before: valueSignature, after: JSON.stringify(result), beforeTargets: targets, afterTargets: nextTargets }; setTargets(nextTargets); setApplied(JSON.stringify([result, method, settings, phases, nextTargets, keys])); onApply(result); setNotice("已取用速度段方法，可在工作区一次撤销。原文字、停顿及其他表现保持。"); } }}>预览速度段方法到所选组</button>
      {writable && <details><summary>管理所选速度段方法</summary><label>速度段方法新名称<input aria-label="速度段方法新名称" value={rename} maxLength={48} onChange={event => setRename(event.target.value)} /></label><div className="reading-reveal-actions">
        <button type="button" disabled={!rename.trim() || rename.trim() === method.name || methods.some(row => row.id !== method.id && row.name === rename.trim())} onClick={() => write(methods.map(row => row.id === method.id ? { ...row, name: rename.trim() } : row), "已重命名速度段方法。")}>重命名速度段方法</button>
        <button type="button" disabled={!replacement} onClick={() => replacement && write(methods.map(row => row.id === method.id ? replacement! : row), "已用当前选择更新方法快照及取用方式，保留有效的已存适配；目标文字保持。")}>用当前所选速度段更新方法</button>
        <button type="button" onClick={() => write(methods.filter(row => row.id !== method.id), "已删除方法，已应用的目标速度段保持。")}>删除速度段方法</button></div><small>更新会替换所存位置、范围、速度及策略，并保留有效的已存适配；请先核对上方“将保存”的内容。</small>{replacementError && <small>{replacementError} 请先修正方法适配或所选来源。</small>}</details>}
    </>}
    <small>选方法、改适配只显示差异，点击预览才写入候选。固定／指定范围超过目标步数时为后续文字保留；整组适配在每次取用时重新计算，已采用结果不会随正文自动改变。退出要求目标已启用退出。取消外层工作区会丢弃本次方法调整。</small>{notice && <p role="status">{notice}</p>}
  </details>;
}
