import { applyWebReadingPartFields, WEB_READING_PART_FIELDS, WEB_READING_PART_GROUPS, isWebReadingComposition, isWebReadingObject, type WebReadingComposition, type WebReadingPartField, type WebReadingReveal, type WebReadingRevealPartStyle } from "@world-studio/project-domain";
import { readingGlyphs, readingRevealSchedule, type ReadingGlyph } from "@world-studio/player-shell/reading";
import { readingTimingKey } from "./reading-timing-edit";

export const READING_PART_SCOPES = { all: "完整本组", entrance: "入场阶段", appearance: "字体与装饰", continuous: "连续动效", exit: "停留与退出" } as const;
export type ReadingPartScope = keyof typeof READING_PART_SCOPES;
export function readingPartScopeFields(scope: ReadingPartScope): readonly WebReadingPartField[] {
  const groups = WEB_READING_PART_GROUPS;
  const fields: readonly WebReadingPartField[] = scope === "all" ? Object.keys(WEB_READING_PART_FIELDS) as WebReadingPartField[] : scope === "entrance" ? [...groups.motion.fields, ...groups.timing.fields] : scope === "appearance" ? [...groups.decoration.fields, ...groups.font.fields, ...groups.spacing.fields] : scope === "continuous" ? groups.continuous.fields : groups.lifecycle.fields;
  return fields.filter(field => field !== "at");
}
export function captureReadingPartScope(style: WebReadingRevealPartStyle | undefined, scope: ReadingPartScope): WebReadingRevealPartStyle {
  return scope === "all" ? structuredClone(style ?? {}) : applyWebReadingPartFields({ text: "片段" }, style ?? {}, readingPartScopeFields(scope), true).value ?? {};
}

/** An editable illustration of a text-free snapshot; reference words never enter the saved composition. */
export function readingCompositionPreview(source: WebReadingComposition, basis: WebReadingReveal, references: readonly (readonly ReadingGlyph[])[] = []) {
  if (!isWebReadingComposition(source)) throw Error("当前文字组合无效。");
  const fallback = source.groups.map((_, i) => readingGlyphs(`第${i + 1}组 `, "zh-CN")!);
  const candidate = references.length === source.groups.length && references.every(row => row.length && row.some(unit => unit.text.trim())) ? references : fallback;
  const rich = (rows: readonly (readonly ReadingGlyph[])[]) => rows.flat().map(unit => unit.annotation === undefined ? unit.text : `｜${unit.text}《${unit.annotation}》`).join("");
  let units = candidate, text = rich(units), glyphs = readingGlyphs(text, "und");
  if (units.flat().map(unit => unit.text).join("").length > 240 || JSON.stringify(glyphs) !== JSON.stringify(units.flat())) { units = fallback; text = rich(units); glyphs = readingGlyphs(text, "und")!; }
  const phraseId = "revealphrase_composition", keys = source.groups.map((_, index) => readingTimingKey(phraseId, index));
  const value: WebReadingReveal = { ...basis, effect: basis.effect === "instant" ? "fade" : basis.effect, phrases: [{ id: phraseId, enabled: true, match: "first", parts: source.groups.map((group, index) => ({ text: units[index]!.map(unit => unit.text).join(""), value: { ...structuredClone(group.style), at: group.offset } })) }] };
  if (!isWebReadingObject({ reveal: value }, "text") || readingRevealSchedule(glyphs!, value).timeScale < 1) throw Error("组合在当前示例中的演出超过30秒，请缩短组合时间或选择更短的参考文字。");
  return { value, text, glyphs: glyphs!, keys };
}

export const READING_TIME_SCALE_PARTS = { offsets: "组间开始时间", entrance: "入场节奏", hold: "整组停留", exit: "退出节奏" } as const;
export type ReadingTimeScalePart = keyof typeof READING_TIME_SCALE_PARTS;
/** Scale selected dimensions from their current values; reject whole edits rather than clamp individual fields. */
export function scaleReadingTiming(value: WebReadingReveal, glyphs: readonly ReadingGlyph[], keys: readonly string[], percent: number, parts: readonly ReadingTimeScalePart[]): WebReadingReveal {
  if (!isWebReadingObject({ reveal: value }, "text") || !Number.isInteger(percent) || percent < 50 || percent > 200 || !parts.length || parts.some(part => !Object.hasOwn(READING_TIME_SCALE_PARTS, part))) throw Error("请选择缩放范围，时间比例需为50～200%的整数。");
  const chosen = new Set(keys), starts = new Map<string, number>();
  for (const row of readingRevealSchedule(glyphs, value).groups) if (row.phraseId) { const key = readingTimingKey(row.phraseId, row.partIndex!); if (chosen.has(key) && !starts.has(key)) starts.set(key, row.at); }
  if (!starts.size || starts.size !== chosen.size) throw Error("请选择在当前示例中生效的局部文字组。");
  const anchor = Math.min(...starts.values()), scale = (n: number) => Math.round(n * percent / 100);
  const next: WebReadingReveal = { ...value, phrases: value.phrases!.map(phrase => ({ ...phrase, parts: phrase.parts.map((part, index) => {
    const key = readingTimingKey(phrase.id, index); if (!starts.has(key)) return part;
    const style = { ...structuredClone(part.value ?? {}) };
    if (parts.includes("offsets")) style.at = Math.round(anchor + (starts.get(key)! - anchor) * percent / 100);
    if (parts.includes("entrance")) { style.duration = scale(style.duration ?? value.duration); if (style.stagger !== undefined) style.stagger = scale(style.stagger); if (style.delay !== undefined) style.delay = scale(style.delay); if (style.sequence) style.sequence = { ...style.sequence, batchPause: scale(style.sequence.batchPause), ...(style.sequence.pauses ? { pauses: style.sequence.pauses.map(point => ({ ...point, duration: scale(point.duration) })) } : {}) }; }
    if (style.exit && parts.includes("hold")) style.exit = { ...style.exit, hold: scale(style.exit.hold) };
    if (style.exit && parts.includes("exit")) style.exit = { ...style.exit, duration: scale(style.exit.duration), stagger: scale(style.exit.stagger), ...(style.exit.sequence ? { sequence: { ...style.exit.sequence, batchPause: scale(style.exit.sequence.batchPause), ...(style.exit.sequence.pauses ? { pauses: style.exit.sequence.pauses.map(point => ({ ...point, duration: scale(point.duration) })) } : {}) } } : {}) };
    return { ...part, value: style };
  }) })) };
  if (!isWebReadingObject({ reveal: next }, "text")) throw Error("缩放后有参数超出范围（时长100～1600、停留0～8000、错开0～240 ms等）；请选择较小比例或缩放范围，本次候选保持。");
  if (readingRevealSchedule(glyphs, next).timeScale < 1) throw Error("缩放后完整演出超过30秒；本次候选保持。");
  return next;
}
