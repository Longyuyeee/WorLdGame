import { applyWebReadingPartFields, isWebReadingComposition, isWebReadingCompositionTimeScale, isWebReadingCompositionTimeOverrides, DEFAULT_WEB_READING_COMPOSITION_TIME_SCALE, WEB_READING_PART_FIELDS, webReadingPartFieldValue, type WebReadingComposition, type WebReadingCompositionTimeOverride, type WebReadingCompositionTimeScale, type WebReadingPartField, type WebReadingReveal, type WebReadingRevealPart, type WebReadingTextMotion, type WebReadingTypography } from "@world-studio/project-domain";
import { type ReadingGlyph } from "@world-studio/player-shell/reading";
import { buildReadingCompositionStructure, readingCompositionReference, readingCompositionStructure, type ReadingCompositionPlacement } from "./reading-composition-structure";
import { adaptReadingCompositionStyle, readingCompositionEffectiveTime } from "./reading-composition-transfer-adaptation";

export type ReadingCompositionTransfer = { readonly fields: readonly WebReadingPartField[]; readonly relative: boolean; readonly timeScale?: WebReadingCompositionTimeScale; readonly targetTimeScales?: readonly (WebReadingCompositionTimeOverride | null)[] } & (
  | { readonly mode: "insert"; readonly anchor: string | null; readonly position: "before" | "after" | "end"; readonly placement: ReadingCompositionPlacement; readonly references: Readonly<Record<number, string>> }
  | ({ readonly mode: "replace"; readonly targets: readonly string[]; readonly keepUnset: boolean } & ({ readonly mapping: "ordered" | "repeat" } | { readonly mapping: "manual"; readonly assignments: readonly (number | null)[] }))
);
export function transferReadingComposition(value: WebReadingReveal, text: string, source: WebReadingComposition, indices: readonly number[], options: ReadingCompositionTransfer, inheritedMotion?: WebReadingTextMotion, inheritedTypography?: WebReadingTypography) {
  if (!isWebReadingComposition(source) || !indices.length || new Set(indices).size !== indices.length || indices.some(index => !Number.isInteger(index) || !source.groups[index])) throw Error("请选择有效且不重复的来源组。");
  if (!options.fields.length && !options.relative || options.fields.some(field => field === "at" || !Object.hasOwn(WEB_READING_PART_FIELDS, field))) throw Error("请选择有效的阶段参数，开始时间请用相对时间选项。");
  const timing = options.timeScale ?? DEFAULT_WEB_READING_COMPOSITION_TIME_SCALE;
  if (!isWebReadingCompositionTimeScale(timing)) throw Error("取用时间比例需为50～200%的整数。");
  if (options.targetTimeScales !== undefined && !isWebReadingCompositionTimeOverrides(options.targetTimeScales)) throw Error("逐组时间覆盖无效，请使用50～200%的比例或恢复共用。");
  const checkCount = (count: number) => { if (options.targetTimeScales && options.targetTimeScales.length !== count) throw Error(`时间覆盖对应${options.targetTimeScales.length}组，当前${count}组；请逐组重新设置或清空覆盖。`); };
  const rows = readingCompositionStructure(value, text), chosen = [...indices].sort((a, b) => a - b);
  const details: { source: number; target: number; before: WebReadingRevealPart | undefined; after: WebReadingRevealPart; timeScale: WebReadingCompositionTimeScale }[] = [];
  let result: ReturnType<typeof buildReadingCompositionStructure>;
  if (options.mode === "replace") {
    if (!["ordered", "repeat", "manual"].includes(options.mapping) || !options.targets.length || new Set(options.targets).size !== options.targets.length || options.targets.some(key => !rows.some(row => row.key === key))) throw Error("请选择有效且不重复的目标组。");
    const targets = rows.flatMap((row, index) => options.targets.includes(row.key) ? [index] : []);
    checkCount(targets.length);
    if (options.mapping === "repeat" && chosen.length !== 1) throw Error("单组重复取用需要只选择一个来源组。");
    if (options.mapping === "ordered" && chosen.length !== targets.length) throw Error(`来源${chosen.length}组与目标${targets.length}组数量不同，请调整选择或使用单组重复。`);
    const assignments = options.mapping === "manual" ? options.assignments : targets.map((_, i) => options.mapping === "repeat" ? chosen[0]! : chosen[i]!);
    if (assignments.length !== targets.length) throw Error(`配方对应${assignments.length}个目标，当前选择${targets.length}组，请逐组指定或重新填入对应。`);
    if ([...assignments].some(index => index !== null && (!Number.isInteger(index) || !chosen.includes(index)))) throw Error("自定对应含未选择或失效的来源，请逐组重新指定。");
    const mapped = targets.flatMap((target, i) => assignments[i] === null ? [] : [{ target, source: assignments[i]!, slot: i }]);
    if (!mapped.length) throw Error("所有目标均保留原样，请至少为一组指定来源。");
    const start = Math.min(...mapped.map(row => rows[row.target]!.at)), first = Math.min(...mapped.map(row => source.groups[row.source]!.offset));
    const parts = rows.map(row => structuredClone(row.part));
    mapped.forEach(row => {
      try {
        const effective = readingCompositionEffectiveTime(timing, options.targetTimeScales?.[row.slot]), group = source.groups[row.source]!, part = options.fields.length ? applyWebReadingPartFields(parts[row.target]!, adaptReadingCompositionStyle(group.style, options.fields, effective), options.fields, options.keepUnset, inheritedMotion, inheritedTypography) : parts[row.target]!;
        const at = Math.round(start + (group.offset - first) * effective.offsets / 100);
        if (options.relative && at > 24000) throw Error("适配后开始时间超过24000 ms；本次候选保持。");
        parts[row.target] = options.relative ? { ...part, value: { ...part.value, at } } : part;
      } catch (e) { throw Error(`目标第${row.target + 1}组（来源第${row.source + 1}组）：${(e as Error).message}`); }
    });
    result = buildReadingCompositionStructure(value, parts, rows.map(row => row.glyphs), targets);
    mapped.forEach(row => details.push({ source: row.source, target: row.target, timeScale: readingCompositionEffectiveTime(timing, options.targetTimeScales?.[row.slot]), before: rows[row.target]!.part, after: result.value.phrases![0]!.parts[row.target]! }));
  } else {
    checkCount(chosen.length);
    if (rows.length + chosen.length > 24) throw Error("插入后超过24组，请减少来源选择或先整理当前组合。");
    if (!["before", "after", "end"].includes(options.position) || !["same", "entrance", "complete"].includes(options.placement)) throw Error("请选择插入位置和开始方式。");
    const anchorIndex = options.anchor === null ? -1 : rows.findIndex(row => row.key === options.anchor);
    if (options.anchor !== null && anchorIndex < 0) throw Error("插入参照组已经失效，请重新选择。");
    const anchor = rows[anchorIndex], start = Math.ceil(!anchor ? 0 : options.placement === "same" ? anchor.at : options.placement === "entrance" ? anchor.arrivedAt : anchor.endAt);
    const position = !anchor || options.position === "end" ? rows.length : anchorIndex + (options.position === "after" ? 1 : 0);
    const first = Math.min(...chosen.map(index => source.groups[index]!.offset));
    const references = chosen.map(index => readingCompositionReference(options.references[index] ?? `来源第${index + 1}组 `));
    const inserted = chosen.map((index, i) => {
      const reference = references[i]!, base: WebReadingRevealPart = { text: reference.map(unit => unit.text).join(""), value: { duration: value.duration, stagger: 0 } };
      try {
        const effective = readingCompositionEffectiveTime(timing, options.targetTimeScales?.[i]), part = options.fields.length ? applyWebReadingPartFields(base, adaptReadingCompositionStyle(source.groups[index]!.style, options.fields, effective), options.fields, false, inheritedMotion, inheritedTypography) : base;
        return { ...part, value: { ...part.value, at: start + (options.relative ? Math.round((source.groups[index]!.offset - first) * effective.offsets / 100) : 0) } };
      } catch (e) { throw Error(`新增第${i + 1}组（来源第${index + 1}组）：${(e as Error).message}`); }
    });
    const parts = rows.map(row => ({ ...structuredClone(row.part), value: { ...structuredClone(row.part.value), at: Math.round(row.at) } }));
    const units: (readonly ReadingGlyph[])[] = rows.map(row => row.glyphs);
    parts.splice(position, 0, ...inserted); units.splice(position, 0, ...references);
    result = buildReadingCompositionStructure(value, parts, units, chosen.map((_, i) => position + i));
    inserted.forEach((after, i) => details.push({ source: chosen[i]!, target: position + i, timeScale: readingCompositionEffectiveTime(timing, options.targetTimeScales?.[i]), before: undefined, after }));
  }
  const selectedFields = [...new Set([...(options.relative || options.mode === "insert" ? ["at" as const] : []), ...options.fields])].filter(field => !(["exit", "stroke", "shadow", "sequence", "exitSequence"] as const).some(parent => options.fields.includes(parent) && field !== parent && field.startsWith(parent)));
  return { ...result, changes: details.map(row => ({ ...row, fields: selectedFields.flatMap(field => { const before = webReadingPartFieldValue(row.before?.value, field), after = webReadingPartFieldValue(row.after.value, field); return JSON.stringify(before) === JSON.stringify(after) ? [] : [{ field, label: WEB_READING_PART_FIELDS[field], before, after }]; }) })) };
}
