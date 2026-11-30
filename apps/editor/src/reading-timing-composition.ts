import { applyWebReadingPartFields, isWebReadingComposition, isWebReadingObject, type WebReadingComposition, type WebReadingPartField, type WebReadingReveal, type WebReadingRevealPart, type WebReadingTextMotion, type WebReadingTypography } from "@world-studio/project-domain";
import { readingRevealSchedule, type ReadingGlyph } from "@world-studio/player-shell/reading";
import { readingTimingKey } from "./reading-timing-edit";

function selection(value: WebReadingReveal, glyphs: readonly ReadingGlyph[], keys: readonly string[]) {
  if (!isWebReadingObject({ reveal: value }, "text")) throw Error("请先修正当前出现参数。");
  const rows = new Map<string, number>();
  for (const row of readingRevealSchedule(glyphs, value).groups) if (row.phraseId) {
    const key = readingTimingKey(row.phraseId, row.partIndex!);
    if (keys.includes(key) && !rows.has(key)) rows.set(key, Math.round(row.at));
  }
  if (!rows.size || rows.size !== new Set(keys).size) throw Error("请选择在当前示例中生效的局部文字组。");
  return rows;
}
function mapParts(value: WebReadingReveal, glyphs: readonly ReadingGlyph[], map: (part: WebReadingRevealPart, key: string) => WebReadingRevealPart) {
  const next = { ...value, phrases: value.phrases!.map(rule => ({ ...rule, parts: rule.parts.map((part, i) => map(part, readingTimingKey(rule.id, i))) })) };
  if (!isWebReadingObject({ reveal: next }, "text")) throw Error("结果超出局部参数范围；本次候选保持。");
  if (readingRevealSchedule(glyphs, next).timeScale < 1) throw Error("结果超过30秒，请缩短时间；本次候选保持。");
  return next;
}
export function captureReadingComposition(value: WebReadingReveal, glyphs: readonly ReadingGlyph[], keys: readonly string[]): WebReadingComposition {
  const rows = selection(value, glyphs, keys), first = Math.min(...rows.values());
  const parts = new Map(value.phrases!.flatMap(rule => rule.parts.map((part, i) => [readingTimingKey(rule.id, i), part] as const)));
  const groups = [...rows].map(([key, at]) => {
    const { at: _at, ...style } = parts.get(key)!.value ?? {};
    return { offset: at - first, style: structuredClone({ ...style, duration: style.duration ?? value.duration, stagger: style.stagger ?? 0 }) };
  });
  const result = { version: 1 as const, groups };
  if (!isWebReadingComposition(result)) throw Error("组合需包含1～24个局部组，时间跨度不超过24000 ms。");
  return result;
}
export function applyReadingComposition(value: WebReadingReveal, glyphs: readonly ReadingGlyph[], keys: readonly string[], source: WebReadingComposition, indices: readonly number[], fields: readonly WebReadingPartField[], relative: boolean, keep: boolean, inheritedMotion?: WebReadingTextMotion, inheritedTypography?: WebReadingTypography): WebReadingReveal {
  if (!isWebReadingComposition(source) || !indices.length || new Set(indices).size !== indices.length || indices.some(i => !Number.isInteger(i) || !source.groups[i])) throw Error("请选择有效的来源组。");
  if (fields.includes("at")) throw Error("组合开始时间请使用相对时间选项。");
  if (!fields.length && !relative) throw Error("请选择相对时间或至少一项表现参数。");
  const targets = selection(value, glyphs, keys), chosen = [...indices].sort((a, b) => a - b);
  if (targets.size !== chosen.length) throw Error(`来源${chosen.length}组与目标${targets.size}组数量不同，请调整选择。`);
  const first = Math.min(...targets.values()), sourceStart = Math.min(...chosen.map(i => source.groups[i]!.offset));
  const mapping = new Map([...targets.keys()].map((key, i) => [key, source.groups[chosen[i]!]!]));
  return mapParts(value, glyphs, (part, key) => {
    const row = mapping.get(key); if (!row) return part;
    const next = fields.length ? applyWebReadingPartFields(part, row.style, fields, keep, inheritedMotion, inheritedTypography) : part;
    return relative ? { ...next, value: { ...next.value, at: first + row.offset - sourceStart } } : next;
  });
}
export function restoreReadingTiming(value: WebReadingReveal, basis: WebReadingReveal, glyphs: readonly ReadingGlyph[], keys: readonly string[], fields: readonly WebReadingPartField[], inheritedMotion?: WebReadingTextMotion, inheritedTypography?: WebReadingTypography): WebReadingReveal {
  const targets = selection(value, glyphs, keys);
  const original = new Map(basis.phrases?.flatMap(rule => rule.parts.map((part, i) => [readingTimingKey(rule.id, i), part.value ?? {}] as const)) ?? []);
  return mapParts(value, glyphs, (part, key) => targets.has(key) ? applyWebReadingPartFields(part, original.get(key) ?? {}, fields, false, inheritedMotion, inheritedTypography) : part);
}
