import { applyWebReadingPartFields, isWebReadingObject, isWebReadingCompositionTimeScale, isWebReadingCompositionTimeOverride, WEB_READING_COMPOSITION_TIME_SCALE_PARTS, type WebReadingCompositionTimeOverride, type WebReadingCompositionTimeScale, type WebReadingPartField, type WebReadingReveal, type WebReadingRevealPart, type WebReadingRevealPartStyle, type WebReadingTextMotion, type WebReadingTypography } from "@world-studio/project-domain";
import { readingRevealSchedule, type ReadingGlyph } from "@world-studio/player-shell/reading";
import { adaptReadingCompositionStyle } from "./reading-composition-transfer-adaptation";

export interface ReadingCompositionGroupTime { readonly at: number; readonly entrance: number; readonly hold: number; readonly exit: number; readonly duration: number; readonly end: number; readonly glyphs: number; readonly hasExit: boolean; }
export type ReadingCompositionTimeDimension = keyof typeof WEB_READING_COMPOSITION_TIME_SCALE_PARTS;
export type ReadingCompositionCompletionMetric = "entrance" | "exit" | "duration" | "end";
export interface ReadingCompositionMeasureContext { readonly reveal: WebReadingReveal; readonly base: WebReadingRevealPart; readonly glyphs: readonly ReadingGlyph[]; readonly source: WebReadingRevealPartStyle; readonly fields: readonly WebReadingPartField[]; readonly keepUnset: boolean; readonly relative: boolean; readonly at: number; readonly anchor: number; readonly offset: number; readonly motion?: WebReadingTextMotion | undefined; readonly typography?: WebReadingTypography | undefined; }
/** The same player scheduler measures one fixed local group. Other groups are checked by the final transfer. */
export function measureReadingCompositionGroup(context: ReadingCompositionMeasureContext, timing: WebReadingCompositionTimeScale): ReadingCompositionGroupTime {
  if (!context.glyphs.length) throw Error("当前组没有完整显示单元。");
  const adapted = context.fields.length ? applyWebReadingPartFields(context.base, adaptReadingCompositionStyle(context.source, context.fields, timing), context.fields, context.keepUnset, context.motion, context.typography) : context.base;
  const at = context.relative ? Math.round(context.anchor + context.offset * timing.offsets / 100) : context.at;
  const part = { ...adapted, value: { ...adapted.value, at } }, reveal: WebReadingReveal = { ...context.reveal, group: "character", phrases: [{ id: "revealphrase_measure", enabled: true, match: "first", parts: [part] }] };
  if (!isWebReadingObject({ reveal }, "text")) throw Error("本组适配参数超限，开始时间需在0～24000 ms以内。");
  const schedule = readingRevealSchedule(context.glyphs, reveal), row = schedule.groups.find(group => group.phraseId === "revealphrase_measure");
  if (!row || schedule.timeScale < 1) throw Error("本组完整演出超过30秒或参考文字不匹配。");
  return { at: row.at, entrance: row.arrivedAt - row.at, hold: (row.exitAt ?? row.arrivedAt) - row.arrivedAt, exit: row.endAt - (row.exitAt ?? row.endAt), duration: row.endAt - row.at, end: row.endAt, glyphs: context.glyphs.length, hasExit: row.exitAt !== undefined };
}
export function fitReadingCompositionCompletion(measure: (timing: WebReadingCompositionTimeScale) => ReadingCompositionGroupTime, current: WebReadingCompositionTimeScale, metric: ReadingCompositionCompletionMetric, dimension: Exclude<ReadingCompositionTimeDimension, "offsets">, wanted: number) {
  if (!isWebReadingCompositionTimeScale(current) || !["entrance", "exit", "duration", "end"].includes(metric) || !["entrance", "hold", "exit"].includes(dimension) || !Number.isInteger(wanted) || wanted < 0 || wanted > 30000) throw Error("期望完成时间需为0～30000 ms整数，并选择要调整的阶段。");
  const candidates: { percent: number; value: number; time: ReadingCompositionGroupTime }[] = []; let failure = "";
  for (let percent = 50; percent <= 200; percent++) {
    try { const time = measure({ ...current, [dimension]: percent }); if (metric === "exit" && !time.hasExit) throw Error("当前取用结果未启用退出。"); candidates.push({ percent, value: time[metric], time }); }
    catch (e) { failure ||= (e as Error).message; }
  }
  if (!candidates.length) throw Error(failure || "当前阶段没有可用的适配结果。");
  const min = Math.min(...candidates.map(row => row.value)), max = Math.max(...candidates.map(row => row.value));
  if (min === max && wanted !== min) throw Error(`当前所选字段不会改变该完成点（${min} ms）；请勾选该阶段的来源时间字段或换一个阶段。`);
  if (wanted < min || wanted > max) throw Error(`该阶段当前可适配到${min}～${max} ms，期望${wanted} ms超出范围；其他阶段保持。`);
  const best = candidates.sort((a, b) => Math.abs(a.value - wanted) - Math.abs(b.value - wanted) || Math.abs(a.percent - current[dimension]) - Math.abs(b.percent - current[dimension]))[0]!;
  return { ...best, difference: best.value - wanted, min, max };
}

export function copyReadingCompositionTime(common: WebReadingCompositionTimeScale, values: readonly (WebReadingCompositionTimeOverride | null)[], kept: readonly boolean[], source: number, targets: readonly number[], dimensions: readonly ReadingCompositionTimeDimension[], mode: "effective" | "overrides", keepUnset: boolean) {
  if (!isWebReadingCompositionTimeScale(common) || values.length !== kept.length || !values.length || values.length > 24 || [...values].some(row => row !== null && !isWebReadingCompositionTimeOverride(row)) || !Number.isInteger(source) || source < 0 || source >= values.length || kept[source] || !targets.length || new Set(targets).size !== targets.length || targets.some(index => !Number.isInteger(index) || index < 0 || index >= values.length || index === source || kept[index]) || !dimensions.length || new Set(dimensions).size !== dimensions.length || dimensions.some(key => !Object.hasOwn(WEB_READING_COMPOSITION_TIME_SCALE_PARTS, key)) || !["effective", "overrides"].includes(mode)) throw Error("请选择有效的参与组和时间项；先修正覆盖数量，保留组不能参与复用。");
  const changes: { index: number; fields: { dimension: ReadingCompositionTimeDimension; before: number | undefined; after: number | undefined }[] }[] = [];
  const next = values.map((row, index) => {
    if (!targets.includes(index)) return structuredClone(row);
    const draft = { ...row }, fields = [];
    for (const key of dimensions) {
      const value = mode === "effective" ? values[source]?.[key] ?? common[key] : values[source]?.[key];
      if (value === undefined && keepUnset) continue;
      if (value === undefined) delete draft[key]; else Object.assign(draft, { [key]: value });
      if (row?.[key] !== draft[key]) fields.push({ dimension: key, before: row?.[key], after: draft[key] });
    }
    if (fields.length) changes.push({ index, fields });
    return Object.keys(draft).length ? draft : null;
  });
  return { values: next, changes };
}
