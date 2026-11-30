import { isWebReadingObject, type WebReadingReveal, type WebReadingRevealPart } from "@world-studio/project-domain";
import { readingGlyphs, readingRevealSchedule, type ReadingGlyph } from "@world-studio/player-shell/reading";
import { readingTimingKey } from "./reading-timing-edit";

export type ReadingCompositionPlacement = "same" | "entrance" | "complete";
export type ReadingCompositionStructureEdit =
  | { kind: "reference"; index: number; text: string }
  | { kind: "add"; index: number | null; text: string; placement: ReadingCompositionPlacement }
  | { kind: "duplicate"; index: number; placement: ReadingCompositionPlacement }
  | { kind: "split"; index: number; after: number; continueEntrance: boolean }
  | { kind: "remove"; indices: readonly number[] }
  | { kind: "move"; indices: readonly number[]; direction: -1 | 1 };

export const readingCompositionRichText = (glyphs: readonly ReadingGlyph[]) => glyphs.map(unit => unit.annotation === undefined ? unit.text : `｜${unit.text}《${unit.annotation}》`).join("");
export function readingCompositionReference(text: string) {
  const units = readingGlyphs(text, "und");
  if (!units?.some(unit => unit.text.trim())) throw Error("参考文字不能为空，且需在600个显示单元以内。");
  return units;
}
export function buildReadingCompositionStructure(value: WebReadingReveal, parts: readonly WebReadingRevealPart[], units: readonly (readonly ReadingGlyph[])[], selected: readonly number[]) {
  const text = readingCompositionRichText(units.flat()), glyphs = readingGlyphs(text, "und"), phrase = value.phrases![0]!;
  if (JSON.stringify(glyphs) !== JSON.stringify(units.flat())) throw Error("相邻参考文字会合并显示单元，请加空格或调整边界，本次候选保持。");
  const next: WebReadingReveal = { ...value, phrases: [{ ...phrase, parts }] };
  if (!isWebReadingObject({ reveal: next }, "text")) throw Error("组合需1～24组、参考文字合计不超过240字，开始时间不超过24000 ms；本次候选保持。");
  readingCompositionStructure(next, text);
  return { value: next, text, selection: selected.map(index => readingTimingKey(phrase.id, index)) };
}
export function readingCompositionStructure(value: WebReadingReveal, text: string) {
  const phrase = value.phrases?.[0], glyphs = readingGlyphs(text, "und");
  if (!isWebReadingObject({ reveal: value }, "text") || value.phrases?.length !== 1 || !phrase?.enabled || !glyphs?.length || phrase.parts.map(part => part.text).join("") !== glyphs.map(unit => unit.text).join("")) throw Error("组合示例与分组不一致，请重开组合编辑。");
  const schedule = readingRevealSchedule(glyphs, value);
  if (schedule.timeScale < 1) throw Error("组合在当前参考文字中超过30秒，本次候选保持。");
  return phrase.parts.map((part, index) => {
    const row = schedule.groups.find(group => group.phraseId === phrase.id && group.partIndex === index);
    if (!row) throw Error("组边界需保持完整显示单元，不能拆开注音或组合字符。");
    const units = glyphs.slice(row.start, row.end);
    return { part, glyphs: units, text: readingCompositionRichText(units), key: readingTimingKey(phrase.id, index), at: row.at, arrivedAt: row.arrivedAt, endAt: row.endAt };
  });
}

/** Reference words and selection travel only in the local history, never in the reusable snapshot. */
export function editReadingCompositionStructure(value: WebReadingReveal, text: string, edit: ReadingCompositionStructureEdit) {
  const rows = readingCompositionStructure(value, text);
  type Item = { part: WebReadingRevealPart; glyphs: readonly ReadingGlyph[]; chosen: boolean };
  const items: Item[] = rows.map(row => ({ part: edit.kind === "reference" ? structuredClone(row.part) : { ...structuredClone(row.part), value: { ...structuredClone(row.part.value), at: Math.round(row.at) } }, glyphs: row.glyphs, chosen: false }));
  const checkIndex = (index: number) => { if (!Number.isInteger(index) || !rows[index]) throw Error("请选择当前组合中的有效组。"); return rows[index]!; };
  const readReference = readingCompositionReference;
  const startAt = (index: number | null, placement: ReadingCompositionPlacement) => {
    if (!["same", "entrance", "complete"].includes(placement)) throw Error("请选择新增组的开始位置。");
    if (index === null) return 0;
    const row = checkIndex(index); return Math.ceil(placement === "same" ? row.at : placement === "entrance" ? row.arrivedAt : row.endAt);
  };
  if (edit.kind === "reference") {
    checkIndex(edit.index); const units = readReference(edit.text);
    items[edit.index] = { part: { ...items[edit.index]!.part, text: units.map(unit => unit.text).join("") }, glyphs: units, chosen: true };
  } else if (edit.kind === "add" || edit.kind === "duplicate") {
    if (items.length >= 24) throw Error("一个组合最多24组，请先删除或整理已有组。");
    const index = edit.index, at = startAt(index, edit.placement);
    const units = edit.kind === "add" ? readReference(edit.text) : checkIndex(edit.index).glyphs;
    const style = edit.kind === "duplicate" ? structuredClone(checkIndex(edit.index).part.value ?? {}) : { duration: value.duration, stagger: 0 };
    items.splice(index === null ? items.length : index + 1, 0, { part: { text: units.map(unit => unit.text).join(""), value: { ...style, at } }, glyphs: units, chosen: true });
  } else if (edit.kind === "split") {
    const row = checkIndex(edit.index);
    if (edit.continueEntrance && (row.part.value?.glyphOrder && row.part.value.glyphOrder !== "forward" || row.part.value?.sequence && (row.part.value.sequence.curve !== "linear" || row.part.value.sequence.batchPause > 0 || row.part.value.sequence.pauses?.some(point => point.duration > 0) || row.part.value.sequence.segments?.some(segment => segment.speed !== 100)))) throw Error("自定顺序、曲线、分批、局部停顿或速度段不能在拆分后原样保留逐字时间；请取消“保留原逐字入场时间”，让两组各自重新计算节奏。");
    if (items.length >= 24) throw Error("一个组合最多24组，请先删除或整理已有组。");
    if (!Number.isInteger(edit.after) || edit.after < 1 || edit.after >= row.glyphs.length) throw Error("请选择两个完整显示单元之间的拆分位置。");
    const left = row.glyphs.slice(0, edit.after), right = row.glyphs.slice(edit.after);
    if (![left, right].every(units => units.some(unit => unit.text.trim()))) throw Error("拆分后的每组都需要可见文字，不能只有空白。");
    items.splice(edit.index, 1, ...[left, right].map((units, index) => ({ part: { ...structuredClone(row.part), text: units.map(unit => unit.text).join(""), value: { ...structuredClone(row.part.value), at: Math.round(row.at + (index && edit.continueEntrance ? edit.after * (row.part.value?.stagger ?? 0) : 0)) } }, glyphs: units, chosen: true })));
  } else {
    const indices = new Set(edit.indices); if (!indices.size || indices.size !== edit.indices.length) throw Error("请选择不重复的有效组合组。");
    for (const index of indices) checkIndex(index);
    items.forEach((item, index) => { item.chosen = indices.has(index); });
    if (edit.kind === "remove") {
      if (indices.size === items.length) throw Error("组合至少保留一组，不能删除全部组。");
      for (let i = items.length - 1; i >= 0; i--) if (indices.has(i)) items.splice(i, 1);
      items[Math.min(Math.min(...indices), items.length - 1)]!.chosen = true;
    } else {
      if (edit.direction !== -1 && edit.direction !== 1) throw Error("请选择上移或下移。");
      let moved = false;
      const swap = (i: number, j: number) => { if (items[i]!.chosen && !items[j]!.chosen) { [items[i], items[j]] = [items[j]!, items[i]!]; moved = true; } };
      if (edit.direction === -1) for (let i = 1; i < items.length; i++) swap(i, i - 1);
      else for (let i = items.length - 2; i >= 0; i--) swap(i, i + 1);
      if (!moved) throw Error("所选组已到这一方向的边界。");
    }
  }
  return buildReadingCompositionStructure(value, items.map(item => item.part), items.map(item => item.glyphs), items.flatMap((item, index) => item.chosen ? [index] : []));
}
