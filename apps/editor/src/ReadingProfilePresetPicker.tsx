import { useState } from "react";
import { WEB_READING_PROFILE_INTERPOLATIONS, webReadingSegmentSignature, webReadingSegmentWeight, type WebReadingSequenceSegment as Segment, type WebReadingProfileInterpolation as Interpolation, type WebReadingReveal } from "@world-studio/project-domain";
import { readingRevealRanks, type ReadingGlyph } from "@world-studio/player-shell/reading";
import { buildReadingProfilePreset, READING_PROFILE_PRESETS } from "./reading-profile-curves";
import { ReadingSegmentSummary } from "./ReadingSegmentSummary";
import { ReadingEffectNumberField as NumberField } from "./ReadingTextFields";

export function ReadingProfilePresetPicker({ segment, units, order, phase, prefix, onApply }: { segment: Segment; units: readonly ReadingGlyph[]; order: NonNullable<WebReadingReveal["order"]>; phase: "入场" | "退出"; prefix: string; onApply: (preset: ReturnType<typeof buildReadingProfilePreset>) => void }) {
  const title = `${prefix}${phase}`, [kind, setKind] = useState<keyof typeof READING_PROFILE_PRESETS>("focus"), [strength, setStrength] = useState(100), [position, setPosition] = useState(50), [interpolation, setInterpolation] = useState<Interpolation>("smooth");
  let preset: ReturnType<typeof buildReadingProfilePreset> | undefined, error = "";
  try { preset = buildReadingProfilePreset(kind, strength, position, interpolation); } catch (e) { error = (e as Error).message; }
  const candidate: Segment | undefined = preset ? { from: segment.from, to: segment.to, speed: segment.speed, ...preset } : undefined, changed = candidate && webReadingSegmentSignature([candidate]) !== webReadingSegmentSignature([segment]), ranks = readingRevealRanks(units.length, order);
  return <details className="reading-profile-preset-picker"><summary>可调{phase}节奏预设</summary>
    <p>先选择节奏，再调整强度、强调位置和过渡方式；填入后仍可逐点编辑。预设替换本段曲线和过渡方式，其他速度段、基础速度与动画保持。</p>
    <label>{title}可调节奏预设<select aria-label={`${title}可调节奏预设`} value={kind} onChange={event => { const next = event.target.value as keyof typeof READING_PROFILE_PRESETS; setKind(next); setInterpolation(READING_PROFILE_PRESETS[next].interpolation); }}>{Object.entries(READING_PROFILE_PRESETS).map(([key, row]) => <option key={key} value={key}>{row.name}</option>)}</select></label>
    <div className="reading-text-fields"><NumberField label={`${title}预设强度 %`} value={strength} min={0} max={100} onChange={setStrength} /><NumberField label={`${title}预设强调位置 %`} value={position} min={10} max={90} onChange={setPosition} /></div>
    <label>{title}预设过渡方式<select aria-label={`${title}预设过渡方式`} value={interpolation} onChange={event => setInterpolation(event.target.value as Interpolation)}>{Object.entries(WEB_READING_PROFILE_INTERPOLATIONS).map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select></label>
    <small>强度0%时回到100%用时权重；强调位置会移动本预设的内部节点。过渡的快慢描述节点权重如何变化，并非直接指定文字的快慢。</small>
    {error && <p role="alert">{error}</p>}
    {candidate && <><div className="reading-profile-node-comparison" role="group" aria-label={`${title}可调预设曲线对比`}><div><strong>当前曲线</strong><ReadingSegmentSummary rows={[segment]} /></div><div><strong>预设曲线</strong><ReadingSegmentSummary rows={[candidate]} /></div></div><table aria-label={`${title}可调预设字词权重`}><thead><tr><th>当前文字／步数</th><th>当前权重</th><th>预设权重</th></tr></thead><tbody>{units.flatMap((unit, index) => ranks[index]! >= segment.from && ranks[index]! < segment.to ? [{ unit, index }] : []).slice(0, 12).map(({ unit, index }) => <tr key={index}><th>{unit.text.trim() || "空白"} · 第{ranks[index]! + 1}步</th><td>{Math.round(webReadingSegmentWeight(segment, ranks[index]!) * 10) / 10}%</td><td>{Math.round(webReadingSegmentWeight(candidate, ranks[index]!) * 10) / 10}%</td></tr>)}</tbody></table><small>显示前12个有效单元。实际文字的取样可能错过强调峰值；换顺序、增加文字或改范围后会重新取样。</small></>}
    <button type="button" disabled={!preset || !changed} onClick={() => preset && onApply(preset)}>将{phase}可调预设填入曲线</button>
    {!changed && candidate && <small>当前曲线与预设相同。</small>}
  </details>;
}
