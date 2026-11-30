import type { WebReadingSegmentAdaptation, WebReadingSegmentAdaptations, WebReadingSegmentMethod, WebReadingReveal } from "@world-studio/project-domain";
import { ReadingEffectNumberField as NumberField } from "./ReadingTextFields";
import { defaultSegmentAdaptation, segmentTargetKey, type SegmentPhase, type ReadingSegmentTargetChoices } from "./reading-segment-adaptation";
import { readingTimingKey } from "./reading-timing-edit";

export function ReadingSegmentAdaptationFields({ method, phases, settings, value, keys, targets, onSettings, onTargets }: {
  method: WebReadingSegmentMethod; phases: readonly SegmentPhase[]; settings: WebReadingSegmentAdaptations; value: WebReadingReveal; keys: readonly string[]; targets: ReadingSegmentTargetChoices;
  onSettings: (settings: WebReadingSegmentAdaptations) => void; onTargets: (targets: ReadingSegmentTargetChoices) => void;
}) {
  const patch = (phase: SegmentPhase, next: WebReadingSegmentAdaptation) => onSettings({ ...settings, [phase]: next });
  const targetParts = value.phrases?.flatMap(phrase => phrase.parts.flatMap((part, i) => { const key = readingTimingKey(phrase.id, i); return keys.includes(key) ? [{ key, part }] : []; })) ?? [];
  return <details className="reading-segment-adaptation"><summary>适配范围与取用内容</summary><p>每个阶段独立选择。可把基础快慢与段内曲线分别组合；按整组适配使用目标的实际节奏步数，倒序／对称顺序自动计算。</p>
    {phases.map(phase => {
      const config = settings[phase] ?? defaultSegmentAdaptation, label = phase === "entrance" ? "入场" : "退出", ranges = method[phase]!, time = config.time, canTime = ["both", "speeds", "base"].includes(config.content);
      return <fieldset key={phase}><legend>{label}方法适配</legend>
        <label>{label}方法取用内容<select aria-label={`${label}方法取用内容`} value={config.content} onChange={event => { const content = event.target.value as typeof config.content, { time: _time, ...rest } = config; patch(phase, ["speeds", "base", "profiles"].includes(content) ? { range: "original", content, ...(content !== "profiles" && time ? { time } : {}) } : { ...rest, content, ...(content === "both" && time ? { time } : {}) }); }}><option value="both">范围与快慢</option><option value="ranges">仅范围，保留目标快慢</option><option value="speeds">仅快慢与曲线，保留目标范围</option><option value="profiles">仅曲线，保留目标基础快慢</option><option value="base">仅基础快慢，保留目标曲线</option></select></label>
        {["both", "ranges"].includes(config.content) && <><label>{label}方法范围适配<select aria-label={`${label}方法范围适配`} value={config.range} onChange={event => { const range = event.target.value as typeof config.range; patch(phase, range === "original" ? { range, content: config.content, ...(time ? { time } : {}) } : { range, content: config.content, sourceFrom: config.sourceFrom ?? Math.min(...ranges.map(row => row.from)), sourceTo: config.sourceTo ?? Math.max(...ranges.map(row => row.to)), ...(range === "custom" ? { targetFrom: config.targetFrom ?? 1, targetTo: config.targetTo ?? 8 } : {}), ...(time ? { time } : {}) }); }}><option value="original">保留所存固定步数</option><option value="whole">按目标整组步数适配</option><option value="custom">对应到指定目标范围</option></select></label>
          {config.range !== "original" && <div className="reading-text-fields"><NumberField label={`${label}方法来源起步`} value={config.sourceFrom!} min={1} max={239} onChange={sourceFrom => patch(phase, { ...config, sourceFrom })} /><NumberField label={`${label}方法来源止步`} value={config.sourceTo!} min={2} max={240} onChange={sourceTo => patch(phase, { ...config, sourceTo })} />{config.range === "custom" && <><NumberField label={`${label}方法目标起步`} value={config.targetFrom!} min={1} max={239} onChange={targetFrom => patch(phase, { ...config, targetFrom })} /><NumberField label={`${label}方法目标止步`} value={config.targetTo!} min={2} max={240} onChange={targetTo => patch(phase, { ...config, targetTo })} /></>}</div>}
        </>}
        {canTime && <details className="reading-method-time"><summary>{label}方法目标用时{time ? " · 已开启" : ""}</summary><label className="reading-text-check"><input type="checkbox" aria-label={`${label}方法按目标用时求解`} checked={!!time} onChange={event => { const { time: _time, ...rest } = config; patch(phase, event.target.checked ? { ...rest, time: { kind: "ratio", value: 125 } } : rest); }} />按目标文字重新求解基础速度</label>
          {time && <><label>{label}方法用时目标<select aria-label={`${label}方法用时目标`} value={time.kind} onChange={event => patch(phase, { ...config, time: event.target.value === "ratio" ? { kind: "ratio", value: 125 } : { kind: "milliseconds", value: 200 } })}><option value="ratio">相对方法参照用时比例</option><option value="milliseconds">指定基础用时毫秒</option></select></label>{time.kind === "ratio" ? <NumberField label={`${label}方法基础用时比例 %`} value={time.value} min={50} max={200} onChange={value => patch(phase, { ...config, time: { ...time, value } })} /> : <NumberField label={`${label}方法期望基础用时 ms`} value={time.value} min={0} max={60000} onChange={value => patch(phase, { ...config, time: { ...time, value } })} />}</>}
          <small>合计本阶段所选段的基础间隔，包含曲线权重，排除明确停顿、分批等待和单字动画。参照为方法落到目标后的用时；各段基础速度共同缩放并取整数，保留曲线。采用与保存分别操作。</small>
        </details>}
        {config.content === "profiles" && <small>只取来源的段内曲线；来源未设曲线时，清除所选目标段的曲线。目标基础速度、范围和其他段保持。</small>}
        {config.content === "base" && <small>只取来源的基础速度，再按需用目标用时求解；目标已有曲线、范围和其他段保持。</small>}
        {config.content === "both" ? <small>使用所存合并／替换策略；其他曲线、错开、停顿和外观保持。</small> : <><small>来源{ranges.length}段按先后顺序对应到所选目标段，必须一一对应；默认取目标最早的{ranges.length}段，可在下方更改。未选目标段保持。此时不替换整份列表。</small>
          {targetParts.map(({ key, part }) => { const id = segmentTargetKey(key, phase), rows = (phase === "entrance" ? part.value?.sequence : part.value?.exit?.sequence)?.segments ?? [], chosen = targets[id] ?? rows.slice(0, ranges.length).map(row => row.from); return <details key={key}><summary>对应目标「{part.text.trim()}」{label} · {chosen.length}/{ranges.length}段</summary>{rows.length ? rows.map(row => <label key={row.from} className="reading-text-check"><input type="checkbox" aria-label={`方法目标「${part.text.trim()}」${label}第${row.from}→${row.to}步`} checked={chosen.includes(row.from)} onChange={event => onTargets({ ...targets, [id]: event.target.checked ? [...chosen, row.from].sort((a, b) => a - b) : chosen.filter(item => item !== row.from) })} />第{row.from}→{row.to}步 · {row.speed}%</label>) : <small>目标尚无可对应的速度段，请先创建，或取用“范围与快慢”。</small>}</details>; })}
        </>}
      </fieldset>;
    })}
    <small>范围映射按整数步吸附，过短导致零长度或重叠时明确拒绝。设置只影响差异预览，采用与保存方法分别操作。</small>
  </details>;
}
