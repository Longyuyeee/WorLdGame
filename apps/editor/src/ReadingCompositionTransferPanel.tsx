import { ReadingCompositionRecipePanel } from "./ReadingCompositionRecipePanel";
import { loadReadingCompositionRecipe, type ReadingCompositionRecipePart, type ReadingCompositionRecipeSettings } from "./reading-composition-recipes";
import { useState } from "react";
import { DEFAULT_WEB_READING_COMPOSITION_TIME_SCALE, WEB_READING_SEQUENCE_CURVES, type WebReadingSequence, type WebReadingCompositionTimeOverride, type WebReadingCompositionTimeScale, type WebReadingEffectPreset, type WebReadingObject, type WebReadingPartExit, type WebReadingPartField, type WebReadingReveal, type WebReadingTypography } from "@world-studio/project-domain";
import { ParameterPicker } from "./ReadingTimingReusePanel";
import { READING_PART_SCOPES, readingPartScopeFields, type ReadingPartScope } from "./reading-composition-edit";
import { transferReadingComposition, type ReadingCompositionTransfer } from "./reading-composition-transfer";
import { readingCompositionReference, readingCompositionStructure, type ReadingCompositionPlacement } from "./reading-composition-structure";
import { readingTimingEqual } from "./use-reading-timing-history";
import { ReadingCompositionTimeAdaptation } from "./ReadingCompositionTimeAdaptation";
import { fillReadingCompositionMapping, type ReadingCompositionMappingPattern } from "./reading-composition-transfer-adaptation";
import { ReadingCompositionTargetTiming, type ReadingCompositionTimeTarget } from "./ReadingCompositionTargetTiming";
import { measureReadingCompositionGroup, type ReadingCompositionMeasureContext } from "./reading-composition-time-planning";

const effectNames: Record<string, string> = { instant: "立即显示", typewriter: "打字机", fade: "柔和渐变", rise: "轻盈浮现", custom: "自定效果", none: "关闭", wave: "波浪", float: "漂浮", pulse: "呼吸", shake: "轻颤" };
const orderNames: Record<string, string> = { forward: "正序", reverse: "倒序", center: "从中间", edges: "从两端", together: "同时" };
const easingNames: Record<string, string> = { linear: "匀速", "ease-out": "柔和减速", "ease-in-out": "先慢后快再慢", snap: "轻快落定", bounce: "轻弹落定" };
function describe(value: unknown, field: WebReadingPartField): string {
  if (value === undefined && (field === "sequence" || field === "exitSequence")) return "均匀节奏 · 无批间等待";
  if (value === undefined && field === "glyphOrder") return "正序（默认）";
  if (value === undefined) return "未设置／继承";
  if (value === null) return "关闭";
  if (typeof value === "boolean") return value ? "开启" : "关闭";
  if (field === "exit") { const exit = value as WebReadingPartExit; return `停留${exit.hold} ms · ${exit.effect === "instant" ? "立即隐藏" : `${effectNames[exit.effect]}${exit.duration} ms`} · ${orderNames[exit.order ?? "forward"]} · 错开${exit.stagger} ms · 位移${exit.x}/${exit.y} px · 缩放${exit.scale}% · 旋转${exit.rotate}° · 模糊${exit.blur} px · ${easingNames[exit.easing]}${exit.sequence ? ` · ${describe(exit.sequence, "exitSequence")}` : ""}`; }
  if (field === "stroke") { const stroke = value as NonNullable<WebReadingTypography["stroke"]>; return `${stroke.width} px · ${stroke.color}`; }
  if (field === "shadow") { const shadow = value as NonNullable<WebReadingTypography["shadow"]>; return `偏移${shadow.x}/${shadow.y} px · 模糊${shadow.blur} px · ${shadow.color} · 不透明度${shadow.opacity}%`; }
  if (["effect", "exitEffect", "textMotionEffect"].includes(field)) return effectNames[String(value)] ?? String(value);
  if (field === "exitOrder" || field === "glyphOrder") return orderNames[String(value)] ?? String(value);
  if (field === "sequence" || field === "exitSequence") { const sequence = value as WebReadingSequence; return `${WEB_READING_SEQUENCE_CURVES[sequence.curve]} · 每批${sequence.batchSize}步 · 额外等待${sequence.batchPause} ms${sequence.segments?.length ? ` · ${describe(sequence.segments, "sequenceSegments")}` : ""}${sequence.pauses?.length ? ` · ${sequence.pauses.map(point => `第${point.after}步后等待${point.duration} ms`).join("；")}` : ""}`; }
  if (field === "sequenceCurve" || field === "exitSequenceCurve") return WEB_READING_SEQUENCE_CURVES[value as WebReadingSequence["curve"]];
  if (field === "sequenceBatchSize" || field === "exitSequenceBatchSize") return `每批${value}步`;
  if (field === "sequenceBatchPause" || field === "exitSequenceBatchPause") return `${value} ms`;
  if (field === "sequencePauses" || field === "exitSequencePauses") return (value as NonNullable<WebReadingSequence["pauses"]>).map(point => `第${point.after}步后等待${point.duration} ms`).join("；") || "无局部停顿";
  if (field === "sequenceSegments" || field === "exitSequenceSegments") return (value as NonNullable<WebReadingSequence["segments"]>).map(row => `第${row.from}→${row.to}步 · ${row.speed}%速度`).join("；") || "无局部速度段";
  if (["easing", "exitEasing"].includes(field)) return easingNames[String(value)] ?? String(value);
  if (field === "font") return ({ serif: "衬线字体", sans: "无衬线字体", mono: "等宽字体", system: "系统字体" } as Record<string, string>)[String(value)] ?? String(value);
  const unit = ["at", "delay", "duration", "stagger", "exitHold", "exitDuration", "exitStagger", "textMotionPeriod", "textMotionStagger"].includes(field) ? " ms" : ["x", "y", "blur", "exitX", "exitY", "exitBlur", "strokeWidth", "shadowX", "shadowY", "shadowBlur", "textMotionAmplitude"].includes(field) ? " px" : ["scale", "fontScale", "exitScale", "shadowOpacity"].includes(field) ? "%" : ["rotate", "exitRotate"].includes(field) ? "°" : field === "letterSpacing" ? " em" : "";
  return `${value}${unit}`;
}
export function ReadingCompositionTransferPanel({ value, text, keys, library, object, editingName, disabled, onChange, onError, onLibraryChange }: { onLibraryChange: (library: readonly WebReadingEffectPreset[]) => void; value: WebReadingReveal; text: string; keys: readonly string[]; library: readonly WebReadingEffectPreset[]; object: WebReadingObject; editingName?: string | undefined; disabled: boolean; onChange: (result: ReturnType<typeof transferReadingComposition>) => void; onError: (message: string) => void }) {
  const sources = library.filter(row => row.kind === "composition"), [sourceId, setSourceId] = useState(sources.find(row => row.name !== editingName)?.id ?? sources[0]?.id ?? ""), source = sources.find(row => row.id === sourceId) ?? sources[0];
  const [indices, setIndices] = useState<readonly number[]>([0]), [mode, setMode] = useState<"replace" | "insert">("replace"), [mapping, setMapping] = useState<"ordered" | "repeat" | "manual">("ordered"), [scope, setScope] = useState<ReadingPartScope | "custom">("exit"), [fields, setFields] = useState<readonly WebReadingPartField[]>(readingPartScopeFields("exit")), [relative, setRelative] = useState(false), [keepUnset, setKeepUnset] = useState(true);
  const [position, setPosition] = useState<"before" | "after" | "end">("after"), [placement, setPlacement] = useState<ReadingCompositionPlacement>("entrance"), [references, setReferences] = useState<Readonly<Record<number, string>>>({}), [message, setMessage] = useState("");
  const [timeScale, setTimeScale] = useState<WebReadingCompositionTimeScale>({ ...DEFAULT_WEB_READING_COMPOSITION_TIME_SCALE }), [fillPattern, setFillPattern] = useState<ReadingCompositionMappingPattern>("cycle"), [skipKept, setSkipKept] = useState(false);
  const allRows = readingCompositionStructure(value, text), structure = JSON.stringify(allRows.map(row => row.text)), targets = allRows.filter(row => keys.includes(row.key)), chosen = [...indices].sort((a, b) => a - b);
  const [manual, setManual] = useState<{ structure: string; keys: readonly string[]; values: readonly (number | null)[] }>({ structure, keys: [], values: [] });
  const targetKeys = targets.map(row => row.key), sameTargets = readingTimingEqual(manual.keys, targetKeys);
  // Keep existing per-target choices when selection changes; newly selected targets start as keep.
  const assignments = manual.structure !== structure ? targetKeys.map(() => null) : sameTargets ? manual.values : targetKeys.map(key => manual.values[manual.keys.indexOf(key)] ?? null);
  const assign = (values: readonly (number | null)[]) => setManual({ structure, keys: targetKeys, values });
  const mappingOptions = mapping === "manual" ? { mapping, assignments } as const : { mapping };
  const timeRows = (nextMode: "insert" | "replace", nextIndices: readonly number[], nextMapping: typeof mapping, nextAssignments: readonly (number | null)[]): readonly ReadingCompositionTimeTarget[] => {
    const selected = [...nextIndices].sort((a, b) => a - b);
    const items = nextMode === "replace" ? targets.map((row, i) => ({ key: row.key, label: `目标第${Number(row.key.split(":").at(-1)) + 1}组「${row.part.text.trim()}」`, index: nextMapping === "manual" ? nextAssignments[i] ?? null : nextMapping === "repeat" ? selected[0] ?? null : selected[i] ?? null })) : selected.map((index, i) => ({ key: `insert:${source?.id}:${index}`, label: `新增第${i + 1}组`, index }));
    const offsets = items.flatMap(item => item.index !== null && source?.value.groups[item.index] ? [source.value.groups[item.index]!.offset] : []), first = Math.min(...offsets);
    const activeTargets = targets.filter((_, i) => items[i]?.index !== null), anchor = nextMode === "replace" ? Math.min(...activeTargets.map(row => row.at)) : 0;
    return items.map(item => {
      const group = item.index === null ? undefined : source?.value.groups[item.index]; let context: ReadingCompositionMeasureContext | undefined;
      const measure = group ? (timing: WebReadingCompositionTimeScale) => {
        if (!context) {
          if (nextMode === "replace") {
            const target = allRows.find(row => row.key === item.key)!;
            context = { reveal: value, base: target.part, glyphs: target.glyphs, source: group.style, fields, keepUnset, relative, at: target.at, anchor, offset: group.offset - first, motion: object.textMotion, typography: object.typography };
          } else {
            if (targets.length > 1) throw Error("插入时请选择一个参照组再适配。");
            const target = targets[0], start = Math.ceil(!target ? 0 : placement === "same" ? target.at : placement === "entrance" ? target.arrivedAt : target.endAt), units = readingCompositionReference(references[item.index!] ?? `来源第${item.index! + 1}组 `);
            context = { reveal: value, base: { text: units.map(unit => unit.text).join(""), value: { duration: value.duration, stagger: 0 } }, glyphs: units, source: group.style, fields, keepUnset: false, relative, at: start, anchor: start, offset: group.offset - first, motion: object.textMotion, typography: object.typography };
          }
        }
        return measureReadingCompositionGroup(context, timing);
      } : undefined;
      return { key: item.key, label: `${item.label}${item.index === null ? "" : ` · 来源第${item.index + 1}组`}`, source: group, offset: group ? group.offset - first : undefined, kept: nextMode === "replace" && nextMapping === "manual" && item.index === null, measure };
    });
  };
  const individualRows = timeRows(mode, indices, mapping, assignments), individualKeys = individualRows.map(row => row.key);
  const [individual, setIndividual] = useState<{ structure: string; keys: readonly string[]; values: readonly (WebReadingCompositionTimeOverride | null)[] }>({ structure, keys: [], values: [] });
  const targetTimeScales = individual.structure !== structure ? individualKeys.map(() => null) : readingTimingEqual(individual.keys, individualKeys) ? individual.values : individualKeys.map(key => individual.values[individual.keys.indexOf(key)] ?? null);
  const setTargetTimeScales = (values: readonly (WebReadingCompositionTimeOverride | null)[]) => setIndividual({ structure, keys: individualKeys, values });
  const timingOptions = { ...(Object.values(timeScale).every(percent => percent === 100) ? {} : { timeScale }), ...(targetTimeScales.some(Boolean) ? { targetTimeScales } : {}) };
  const settings: ReadingCompositionRecipeSettings = mode === "replace" ? { mode, indices, fields, relative, ...timingOptions, ...mappingOptions, keepUnset } : { mode, indices, fields, relative, ...timingOptions, position, placement };
  const loadRecipe = (recipe: ReadingCompositionRecipeSettings, parts: readonly ReadingCompositionRecipePart[]) => {
    const next = loadReadingCompositionRecipe(settings, recipe, parts);
    setMode(next.mode); setIndices([...next.indices]); setFields([...next.fields]); setRelative(next.relative);
    setTimeScale(next.timeScale ?? { ...DEFAULT_WEB_READING_COMPOSITION_TIME_SCALE });
    const nextRows = timeRows(next.mode, next.indices, next.mode === "replace" ? next.mapping : mapping, next.mode === "replace" && next.mapping === "manual" ? next.assignments : assignments);
    setIndividual({ structure, keys: nextRows.map(row => row.key), values: next.targetTimeScales ?? nextRows.map(() => null) });
    if (parts.includes("operation")) setReferences({});
    setScope((Object.keys(READING_PART_SCOPES) as ReadingPartScope[]).find(key => readingTimingEqual([...readingPartScopeFields(key)].sort(), [...next.fields].sort())) ?? "custom");
    if (next.mode === "replace") { setMapping(next.mapping); setKeepUnset(next.keepUnset); if (next.mapping === "manual") assign(next.assignments); } else { setPosition(next.position); setPlacement(next.placement); }
    setMessage("已载入所选配方选项，其他当前选项保持；请核对对应后预览。");
  };
  const proposal = (() => {
    try {
      if (!source) throw Error("先在外层工作区保存一份文字组合，再从这里取用。");
      if (mode === "insert" && targets.length > 1) throw Error("插入时请选择一个参照组，或清空组选择以追加到末尾。");
      const options: ReadingCompositionTransfer = mode === "replace" ? { mode, fields, relative, ...timingOptions, targets: targetKeys, ...mappingOptions, keepUnset } : { mode, fields, relative, ...timingOptions, anchor: targets[0]?.key ?? null, position, placement, references };
      return { result: transferReadingComposition(value, text, source.value, indices, options, object.textMotion, object.typography), error: "" };
    } catch (e) { return { result: undefined, error: (e as Error).message }; }
  })();
  const different = proposal.result && (!readingTimingEqual(proposal.result.value, value) || proposal.result.text !== text);
  return <section className="reading-composition-transfer" aria-label="从组合插入或替换"><p>先选来源和范围，再查看对应与参数变化。“预览到组合候选”记一步历史；保存组合前可继续调整或撤销。</p>
    <nav className="reading-object-tasks" aria-label="组合取用操作"><button type="button" aria-pressed={mode === "replace"} onClick={() => { setMode("replace"); setScope("exit"); setFields(readingPartScopeFields("exit")); setRelative(false); }}>替换所选阶段</button><button type="button" aria-pressed={mode === "insert"} onClick={() => { setMode("insert"); setScope("all"); setFields(readingPartScopeFields("all")); setRelative(true); }}>插入为新组</button></nav>
    {source ? <><label>取用来源组合<select aria-label="取用来源组合" value={source.id} onChange={event => { setSourceId(event.target.value); setIndices([0]); assign(targetKeys.map(() => null)); setIndividual({ structure, keys: [], values: [] }); setReferences({}); setMessage(""); }}>{sources.map(row => <option key={row.id} value={row.id}>{row.name} · {row.value.groups.length}组{row.name === editingName ? " · 库中版本" : ""}</option>)}</select></label><small>来源读取库中快照，当前未保存的组合候选不会反向改动来源。也可取用本组合的库中版本。</small>
      <ReadingCompositionRecipePanel key={source.id} source={source} library={library} settings={settings} disabled={disabled} onLoad={loadRecipe} onLibraryChange={onLibraryChange} />
      <fieldset className="reading-composition-source-cards"><legend>选择要取用的来源组</legend>{source.value.groups.map((group, index) => <label key={`${source.id}:${index}`} data-selected={indices.includes(index) || undefined}><input type="checkbox" aria-label={`取用来源第${index + 1}组`} checked={indices.includes(index)} onChange={event => setIndices(event.target.checked ? [...indices, index] : indices.filter(i => i !== index))} /><b>第{index + 1}组</b><i aria-hidden="true" style={{ backgroundColor: group.style.color ?? "var(--accent)" }} /><small>+{group.offset} ms · {group.style.duration ?? "继承"} ms／字{group.style.exit ? ` · 退出${group.style.exit.duration} ms` : " · 保持文字"}</small></label>)}</fieldset>
      <div className="reading-composition-actions"><button type="button" onClick={() => setIndices(source.value.groups.map((_, i) => i))}>选择全部取用来源组</button><button type="button" disabled={!indices.length} onClick={() => setIndices([])}>清空取用来源组</button></div>
      {mode === "replace" ? <><label>来源与目标对应<select aria-label="来源与目标对应" value={mapping} onChange={event => setMapping(event.target.value as typeof mapping)}><option value="ordered">按阅读顺序一一对应</option><option value="repeat">单组重复到所选目标</option><option value="manual">逐组自定来源／保留</option></select></label><p>当前目标：{targets.length ? targets.map(row => `「${row.part.text.trim()}」`).join("、") : "先从列表、轨道或舞台选择目标组"}</p>
        {mapping === "manual" && <fieldset className="reading-composition-manual-mapping"><legend>为每个目标指定来源</legend><small>按当前目标的阅读顺序取用，可交叉或重复来源。“保留原样”不改参数和开始时间；换选目标后，新选组默认保留。</small>{assignments.length !== targets.length && <p role="status">配方有{assignments.length}个对应，当前{targets.length}个目标；请重新填入或逐组指定。</p>}{targets.map((row, i) => <label key={row.key}>目标第{Number(row.key.split(":").at(-1)) + 1}组「{row.part.text.trim()}」<select aria-label={`目标第${Number(row.key.split(":").at(-1)) + 1}组取用来源`} value={assignments[i] ?? "keep"} onChange={event => assign(targets.map((_, j) => j === i ? event.target.value === "keep" ? null : Number(event.target.value) : assignments[j] ?? null))}><option value="keep">保留原样</option>{assignments[i] != null && !chosen.includes(assignments[i]!) && <option value={assignments[i]!}>来源第{assignments[i]! + 1}组（未选择）</option>}{chosen.map(index => <option key={index} value={index}>来源第{index + 1}组 · +{source.value.groups[index]?.offset ?? "失效"} ms</option>)}</select></label>)}<div className="reading-composition-actions"><button type="button" disabled={!targets.length || !chosen.length} onClick={() => assign(fillReadingCompositionMapping(chosen, targets.length, "ordered"))}>按顺序填入对应</button><button type="button" disabled={!targets.length} onClick={() => assign(targets.map(() => null))}>全部目标保留原样</button></div><details className="reading-composition-batch-mapping"><summary>批量对应：循环与倒序</summary><label>批量对应排列<select aria-label="批量对应排列" value={fillPattern} onChange={event => setFillPattern(event.target.value as ReadingCompositionMappingPattern)}><option value="ordered">顺序填入，剩余目标保留</option><option value="reverse">倒序填入，剩余目标保留</option><option value="cycle">循环来源，填满目标</option><option value="reverse-cycle">倒序循环，填满目标</option></select></label><label className="reading-text-check"><input type="checkbox" aria-label="批量填入时跳过保留目标" checked={skipKept} onChange={event => setSkipKept(event.target.checked)} />跳过当前保留原样的目标</label><small>跳过的目标不占用来源顺序；填入后可继续逐组修改，只更新对应选项。</small><button type="button" disabled={!targets.length || !chosen.length} onClick={() => { try { assign(fillReadingCompositionMapping(chosen, targets.length, fillPattern, assignments, skipKept)); setMessage("已批量填入对应，请逐组核对后预览应用。"); } catch (e) { setMessage((e as Error).message); } }}>批量填入对应</button></details><small>配方只记录按目标阅读顺序的对应模式；目标数量不同会要求重新指定。</small></fieldset>}
        <label className="reading-text-check"><input type="checkbox" aria-label="取用时保留目标未设参数" checked={keepUnset} onChange={event => setKeepUnset(event.target.checked)} />来源未设置时保留目标参数</label><small>关闭后，勾选参数按来源恢复继承；完整停留与退出可取消目标退出。只改某个退出细项时，目标需已启用退出。</small></> : <><label>取用组插入位置<select aria-label="取用组插入位置" value={position} onChange={event => setPosition(event.target.value as typeof position)}><option value="before">参照组之前</option><option value="after">参照组之后</option><option value="end">追加到末尾</option></select></label><label>取用组开始方式<select aria-label="取用组开始方式" value={placement} onChange={event => setPlacement(event.target.value as ReadingCompositionPlacement)}><option value="same">与参照组同时开始</option><option value="entrance">参照组入场完成后</option><option value="complete">参照组完整演出后</option></select></label><small>未选择参照时追加并从0开始；已有组的当前开始时间保持。未取用的入场按当前全局时长、零错开开始，其他未取用效果继承正文。</small><details><summary>插入组的临时参考文字</summary>{chosen.map(index => <label key={`${source.id}:${index}`}>来源第{index + 1}组参考文字<input aria-label={`来源第${index + 1}组参考文字`} maxLength={1200} value={references[index] ?? `来源第${index + 1}组 `} onChange={event => setReferences({ ...references, [index]: event.target.value })} /></label>)}<small>支持注音，只在当前工作区预览，不保存到效果库。</small></details></>}
      <label>跨组合取用范围<select aria-label="跨组合取用范围" value={scope} onChange={event => { const next = event.target.value as typeof scope; setScope(next); if (next !== "custom") setFields(readingPartScopeFields(next)); }}><option value="custom">自选参数</option>{Object.entries(READING_PART_SCOPES).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
      <label className="reading-text-check"><input type="checkbox" aria-label="跨组合取用相对时间" checked={relative} onChange={event => setRelative(event.target.checked)} />保留来源选区内的组间相对时间</label><small>{mode === "replace" ? "不勾选时保留目标开始；勾选时以实际取用目标的最早开始为起点，只取实际对应来源的时间差。同一来源重复到多个目标会同时开始，保留原样的目标不参与。目标文字与未勾选的字体、动效保持。" : "勾选时从插入起点保留所选来源时间差；关闭则新组同时开始。"}</small>
      <ReadingCompositionTimeAdaptation value={timeScale} fields={fields} relative={relative} onChange={setTimeScale} />
      <ReadingCompositionTargetTiming key={structure} rows={individualRows} common={timeScale} overrides={targetTimeScales} fields={fields} relative={relative} onChange={setTargetTimeScales} />
      <details><summary>自选跨组合参数 · {fields.length}项</summary><ParameterPicker prefix="跨组合" fields={fields} onChange={next => { setFields(next); setScope("custom"); }} relative /></details>
      {proposal.result && <div className="reading-composition-transfer-review"><strong>{mode === "insert" ? "插入" : "替换"}{proposal.result.changes.length}组 · {proposal.result.value.phrases![0]!.parts.length}组结果</strong><ol aria-label="组合取用前对照">{proposal.result.changes.map(row => <li key={row.target}><span>来源第{row.source + 1}组 → {mode === "insert" ? "新增" : "目标"}第{row.target + 1}组{row.before ? `「${row.before.text.trim()}」` : ""} · {row.fields.length}项变化</span>{Object.values(row.timeScale).some(percent => percent !== 100) && <small>本组比例：组间{row.timeScale.offsets}% · 入场{row.timeScale.entrance}% · 停留{row.timeScale.hold}% · 退出{row.timeScale.exit}%</small>}{row.fields.length > 0 && <details><summary>查看参数变化</summary><dl>{row.fields.map(field => <div key={field.field}><dt>{field.label}</dt><dd>{describe(field.before, field.field)} → {describe(field.after, field.field)}</dd></div>)}</dl></details>}</li>)}</ol></div>}
      {proposal.error ? <p role="status">{message ? "继续取用前：" : "取用前："}{proposal.error}</p> : !different ? <p role="status">当前选区效果相同，无需重复取用。</p> : null}
      <button type="button" data-action="copy" disabled={disabled || !proposal.result || !different} onClick={() => { if (!proposal.result) return; onChange(proposal.result); onError(""); setMessage(`上次已${mode === "insert" ? "插入" : "替换"}${proposal.result.changes.length}组到组合候选，可静音查看、继续调参或撤销。`); }}>预览取用到组合候选</button>
    </> : <p>先在外层工作区保存一份文字组合，再从这里取用。</p>}{message && <p role="status">{message}</p>}
  </section>;
}
