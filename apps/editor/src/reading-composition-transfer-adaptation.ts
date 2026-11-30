import { isWebReadingCompositionTimeScale, isWebReadingCompositionTimeOverride, isWebReadingRevealPartStyle, DEFAULT_WEB_READING_COMPOSITION_TIME_SCALE, type WebReadingCompositionTimeOverride, type WebReadingCompositionTimeScale, type WebReadingPartField, type WebReadingRevealPartStyle } from "@world-studio/project-domain";

export function readingCompositionEffectiveTime(common: WebReadingCompositionTimeScale, override?: WebReadingCompositionTimeOverride | null): WebReadingCompositionTimeScale {
  if (!isWebReadingCompositionTimeScale(common) || override != null && !isWebReadingCompositionTimeOverride(override)) throw Error("取用时间比例需为50～200%的整数。");
  return { ...common, ...override };
}
/** Fit one explicit millisecond field; report rounding instead of silently changing the requested value. */
export function fitReadingCompositionTime(source: number, wanted: number) {
  if (!Number.isInteger(source) || source < 0 || !Number.isInteger(wanted) || wanted < 0 || wanted > 24000) throw Error("期望时间需为0～24000 ms的整数。");
  if (source === 0 && wanted !== 0) throw Error("来源时间为0，无法通过比例变为非零；请选择其他时间项。");
  const percent = source === 0 ? 100 : Math.round(wanted * 100 / source);
  if (percent < 50 || percent > 200) throw Error(`期望时间对应${percent}%，超出50～200%；当前来源可调整到约${Math.round(source * .5)}～${Math.round(source * 2)} ms。`);
  const value = Math.round(source * percent / 100);
  return { percent, value, difference: value - wanted };
}

export type ReadingCompositionMappingPattern = "ordered" | "reverse" | "cycle" | "reverse-cycle";
/** Fill a method for review; skipped keep slots do not consume a source. No target identifiers are persisted. */
export function fillReadingCompositionMapping(indices: readonly number[], count: number, pattern: ReadingCompositionMappingPattern, current: readonly (number | null)[] = [], skipKept = false): readonly (number | null)[] {
  if (!indices.length || [...indices].some(index => !Number.isInteger(index) || index < 0 || index > 23) || new Set(indices).size !== indices.length || !Number.isInteger(count) || count < 1 || count > 24 || !["ordered", "reverse", "cycle", "reverse-cycle"].includes(pattern)) throw Error("请选择有效来源和目标后填入对应。");
  const chosen = [...indices].sort((a, b) => a - b); if (pattern === "reverse" || pattern === "reverse-cycle") chosen.reverse();
  const cycle = chosen.length === 1 || pattern === "cycle" || pattern === "reverse-cycle"; let cursor = 0;
  return Array.from({ length: count }, (_, i) => skipKept && (current[i] ?? null) === null ? null : chosen[cycle ? cursor++ % chosen.length : cursor++] ?? null);
}

/** Scale only explicitly selected and source-defined timing fields, before copying them to a target. */
export function adaptReadingCompositionStyle(source: WebReadingRevealPartStyle, fields: readonly WebReadingPartField[], timing: WebReadingCompositionTimeScale = DEFAULT_WEB_READING_COMPOSITION_TIME_SCALE): WebReadingRevealPartStyle {
  if (!isWebReadingCompositionTimeScale(timing)) throw Error("取用时间比例需为50～200%的整数。");
  const style = structuredClone(source), scale = (n: number, percent: number) => Math.round(n * percent / 100);
  for (const key of ["duration", "delay", "stagger"] as const) if (fields.includes(key) && style[key] !== undefined) Object.assign(style, { [key]: scale(style[key]!, timing.entrance) });
  if ((fields.includes("sequence") || fields.includes("sequenceBatchPause")) && style.sequence) Object.assign(style, { sequence: { ...style.sequence, batchPause: scale(style.sequence.batchPause, timing.entrance) } });
  if ((fields.includes("sequence") || fields.includes("sequencePauses")) && style.sequence?.pauses) Object.assign(style, { sequence: { ...style.sequence, pauses: style.sequence.pauses.map(point => ({ ...point, duration: scale(point.duration, timing.entrance) })) } });
  if (style.exit) {
    const exit = { ...style.exit };
    if (fields.includes("exit") || fields.includes("exitHold")) Object.assign(exit, { hold: scale(exit.hold, timing.hold) });
    for (const key of ["duration", "stagger"] as const) if (fields.includes("exit") || fields.includes(key === "duration" ? "exitDuration" : "exitStagger")) Object.assign(exit, { [key]: scale(exit[key], timing.exit) });
    if ((fields.includes("exit") || fields.includes("exitSequence") || fields.includes("exitSequenceBatchPause")) && exit.sequence) exit.sequence = { ...exit.sequence, batchPause: scale(exit.sequence.batchPause, timing.exit) };
    if ((fields.includes("exit") || fields.includes("exitSequence") || fields.includes("exitSequencePauses")) && exit.sequence?.pauses) exit.sequence = { ...exit.sequence, pauses: exit.sequence.pauses.map(point => ({ ...point, duration: scale(point.duration, timing.exit) })) };
    Object.assign(style, { exit });
  }
  if (!isWebReadingRevealPartStyle(style)) throw Error("取用后时间参数超出范围（动效时长100～1600 ms、整组停留0～8000 ms、错开0～240 ms等），请降低比例或减少取用字段；本次候选保持。");
  return style;
}
