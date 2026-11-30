import { DEFAULT_WEB_READING_SEQUENCE, applyWebReadingPartFields, isWebReadingObject, type WebReadingReveal, type WebReadingRevealPartStyle, type WebReadingPartField, type WebReadingRevealPart, type WebReadingTextMotion, type WebReadingTypography } from "@world-studio/project-domain";
import { patchReadingSequencePauses, type ReadingPausePatches } from "./reading-sequence-pauses";
import { patchReadingSequenceSegments, type ReadingSegmentPatches } from "./reading-sequence-segments";
import { readingRevealSchedule, type ReadingGlyph } from "@world-studio/player-shell/reading";

export const readingTimingKey = (phraseId: string, partIndex: number) => `${phraseId}:${partIndex}`;
export type ReadingTimingDeltaKind = "shift" | "duration" | "hold" | "exitDuration";
export type ReadingTimingEdit = { kind: ReadingTimingDeltaKind; milliseconds: number } | { kind: "spacing"; milliseconds: number } | { kind: "fields"; at?: number; duration?: number; stagger?: number } | { kind: "automatic" } | { kind: "pauses"; patches: ReadingPausePatches } | { kind: "reuse"; value: WebReadingRevealPartStyle; fields: readonly WebReadingPartField[]; keep: boolean; pauses?: ReadingPausePatches; segments?: ReadingSegmentPatches; inheritedMotion?: WebReadingTextMotion | undefined; inheritedTypography?: WebReadingTypography | undefined };
function applyPauses(part: WebReadingRevealPart, patches: ReadingPausePatches, segments?: ReadingSegmentPatches): WebReadingRevealPart {
  const value = { ...structuredClone(part.value) };
  for (const phase of ["entrance", "exit"] as const) {
    const patch = patches[phase], rangePatch = segments?.[phase]; if (!patch && !rangePatch) continue;
    if (phase === "exit" && !value.exit) throw Error("所选组包含未启用退出的文字；请先开启退出或只取入场节奏。");
    const sequence = { ...(phase === "entrance" ? value.sequence : value.exit?.sequence) ?? DEFAULT_WEB_READING_SEQUENCE };
    if (patch) { const points = patchReadingSequencePauses(sequence.pauses ?? [], patch); if (points.length) sequence.pauses = points; else delete sequence.pauses; }
    if (rangePatch) { const ranges = patchReadingSequenceSegments(sequence.segments ?? [], rangePatch); if (ranges.length) sequence.segments = ranges; else delete sequence.segments; }
    if (phase === "entrance") value.sequence = sequence; else value.exit = { ...value.exit!, sequence };
  }
  return { ...part, value };
}
export function editReadingTiming(value: WebReadingReveal, glyphs: readonly ReadingGlyph[], keys: readonly string[], edit: ReadingTimingEdit): WebReadingReveal {
  if (!isWebReadingObject({ reveal: value }, "text")) throw Error("请先修正当前出现参数。");
  const schedule = readingRevealSchedule(glyphs, value), chosen = new Set(keys), rows = schedule.groups.filter(row => row.phraseId && chosen.has(readingTimingKey(row.phraseId, row.partIndex!))), starts = new Map<string, number>();
  for (const row of rows) { const key = readingTimingKey(row.phraseId!, row.partIndex!); if (!starts.has(key)) starts.set(key, Math.round(row.at)); }
  if (!starts.size || starts.size !== chosen.size) throw Error("请选择在当前示例中生效的局部文字组。");
  if ("milliseconds" in edit) if (!Number.isInteger(edit.milliseconds) || edit.kind === "spacing" && edit.milliseconds < 0) throw Error("时间必须是有效整数。");
  if (edit.kind === "hold" || edit.kind === "exitDuration") {
    if (rows.some(row => !row.value?.exit)) throw Error("所选组包含未启用退出的文字；请先启用或调整选择。");
    if (edit.kind === "exitDuration" && rows.some(row => row.value?.exit?.effect === "instant")) throw Error("立即隐藏不使用退出时长；请调整选择，或先改为淡出／自定退出。");
  }
  if (edit.kind === "fields" && ![edit.at, edit.duration, edit.stagger].some(field => field !== undefined)) throw Error("请至少选择一项时间参数。");
  const ordered = [...starts.keys()], first = Math.min(...starts.values());
  const next = { ...value, phrases: value.phrases!.map(phrase => ({ ...phrase, parts: phrase.parts.map((part, index) => {
    const key = readingTimingKey(phrase.id, index); if (!starts.has(key)) return part;
    if (edit.kind === "pauses") return applyPauses(part, edit.patches);
    if (edit.kind === "reuse") { const next = edit.fields.length || !edit.pauses && !edit.segments ? applyWebReadingPartFields(part, edit.value, edit.fields, edit.keep, edit.inheritedMotion, edit.inheritedTypography) : part; return edit.pauses || edit.segments ? applyPauses(next, edit.pauses ?? {}, edit.segments) : next; }
    const style = { ...part.value };
    if (edit.kind === "automatic") delete style.at;
    else if (edit.kind === "shift") style.at = starts.get(key)! + edit.milliseconds;
    else if (edit.kind === "spacing") style.at = first + ordered.indexOf(key) * edit.milliseconds;
    else if (edit.kind === "duration") style.duration = (part.value?.duration ?? value.duration) + edit.milliseconds;
    else if (edit.kind === "hold" || edit.kind === "exitDuration") { const field = edit.kind === "hold" ? "hold" : "duration"; style.exit = { ...style.exit!, [field]: style.exit![field] + edit.milliseconds }; }
    else if (edit.kind === "fields") for (const field of ["at", "duration", "stagger"] as const) if (edit[field] !== undefined) Object.assign(style, { [field]: edit[field] });
    const { value: _old, ...identity } = part; return Object.keys(style).length ? { ...identity, value: style } : identity;
  }) })) };
  if (!isWebReadingObject({ reveal: next }, "text")) throw Error("开始时间需在0～24000 ms，入场／退出单字时长100～1600 ms，整组停留0～8000 ms，错开0～240 ms；本次候选保持。");
  if (readingRevealSchedule(glyphs, next).timeScale < 1) throw Error("调整后超过30秒，请缩短时间或错开；本次候选保持。");
  return next;
}
