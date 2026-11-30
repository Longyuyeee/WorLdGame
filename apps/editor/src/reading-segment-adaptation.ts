import { webReadingSegmentSignature } from "@world-studio/project-domain";
import { DEFAULT_WEB_READING_SEQUENCE, isWebReadingSegmentMethods, isWebReadingSequenceSegments, type WebReadingSegmentAdaptation, type WebReadingSegmentAdaptations, type WebReadingSequenceSegment as Segment, type WebReadingReveal } from "@world-studio/project-domain";
import { readingRevealRanks, readingRevealSchedule, type ReadingGlyph } from "@world-studio/player-shell/reading";
import { prepareReadingSegmentMethod } from "./reading-segment-methods";
import { editReadingTiming, readingTimingKey } from "./reading-timing-edit";
import type { WebReadingSegmentMethod } from "@world-studio/project-domain";
import { patchReadingSequenceSegments } from "./reading-sequence-segments";
import { fitReadingSegmentMethodTime } from "./reading-segment-time-method";

export type SegmentPhase = "entrance" | "exit";
export type ReadingSegmentTargetChoices = Readonly<Record<string, readonly number[]>>;
export const segmentTargetKey = (key: string, phase: SegmentPhase) => `${key}/${phase}`;
export const defaultSegmentAdaptation: WebReadingSegmentAdaptation = { range: "original", content: "both" };

export function withReadingSegmentAdaptation(method: WebReadingSegmentMethod, adaptation: WebReadingSegmentAdaptations): WebReadingSegmentMethod {
  if (Object.keys(adaptation).length && !isWebReadingSegmentMethods([{ ...method, adaptation }])) throw Error("请检查适配设置：有效阶段、包含所存段的来源范围／目标范围及用时目标；用时比例50～200%，毫秒0～60000，只能用于包含基础速度的取用方式。");
  const next = { ...method }; delete next.adaptation;
  const active = Object.fromEntries((["entrance", "exit"] as const).flatMap(phase => { const row = adaptation[phase]; return row && (row.range !== "original" || row.content !== "both" || row.time) ? [[phase, row]] : []; }));
  if (Object.keys(active).length) next.adaptation = active;
  if (!isWebReadingSegmentMethods([next])) throw Error("请检查适配设置：来源范围必须包含所存段，目标起止步为1～240的有效整数；只能设置已有阶段。");
  return next;
}

export function applyReadingSegmentMethod(value: WebReadingReveal, glyphs: readonly ReadingGlyph[], keys: readonly string[], method: WebReadingSegmentMethod, phases: readonly SegmentPhase[], targets: ReadingSegmentTargetChoices = {}) {
  if (!isWebReadingSegmentMethods([method]) || !phases.length || new Set(phases).size !== phases.length || phases.some(phase => !method[phase]?.length)) throw Error("请选择有效的方法与至少一个保存阶段。");
  const schedule = readingRevealSchedule(glyphs, value), groups = keys.map(key => schedule.groups.find(row => row.phraseId && readingTimingKey(row.phraseId, row.partIndex!) === key));
  if (!keys.length || new Set(keys).size !== keys.length || groups.some(row => !row)) throw Error("先选择当前参考文字中存在的目标组。");
  let result = value;
  const differences: { key: string; text: string; phase: SegmentPhase; steps: number; source: readonly Segment[]; mapped: readonly Segment[]; before: readonly Segment[]; after: readonly Segment[]; content: WebReadingSegmentAdaptation["content"]; time?: ReturnType<typeof fitReadingSegmentMethodTime> }[] = [];
  for (let index = 0; index < keys.length; index++) {
    const key = keys[index]!, group = groups[index]!, text = glyphs.slice(group.start, group.end).map(unit => unit.text).join("").trim();
    const applied: Partial<Record<SegmentPhase, readonly Segment[]>> = {};
    for (const phase of phases) try {
      const style = group.value, exit = style?.exit, source = method[phase]!, config = method.adaptation?.[phase] ?? defaultSegmentAdaptation;
      if (phase === "exit" && !exit) throw Error("尚未启用退出，请先开启或只取入场。");
      const sequence = (phase === "entrance" ? style?.sequence : exit?.sequence) ?? DEFAULT_WEB_READING_SEQUENCE, before = sequence.segments ?? [], ranks = readingRevealRanks(group.end - group.start, phase === "entrance" ? style?.glyphOrder ?? "forward" : exit?.order ?? "forward"), steps = Math.max(0, ...ranks) + 1;
      let mapped = structuredClone(source);
      if (["both", "ranges"].includes(config.content) && config.range !== "original") {
        const from = config.range === "whole" ? 1 : config.targetFrom!, to = config.range === "whole" ? steps : config.targetTo!;
        if (to <= from || to > 240) throw Error("目标只有一步或超过240步，无法适配；可改为指定目标范围。");
        const map = (step: number) => from + Math.round((step - config.sourceFrom!) * (to - from) / (config.sourceTo! - config.sourceFrom!));
        mapped = source.map(row => ({ ...row, from: map(row.from), to: map(row.to) }));
        if (!isWebReadingSequenceSegments(mapped)) throw Error("目标范围过短，有段会缩成零步或重叠；请扩大目标范围。");
      }
      let requested: readonly number[] = [];
      if (config.content !== "both") {
        requested = targets[segmentTargetKey(key, phase)] ?? before.slice(0, source.length).map(row => row.from); const chosen = before.filter(row => requested.includes(row.from));
        if (new Set(requested).size !== requested.length || requested.length !== source.length || chosen.length !== source.length) throw Error(`请明确选择${source.length}个现有目标段，与来源按先后顺序一一对应。`);
        mapped = chosen.map((row, i) => {
          const next = config.content === "ranges" ? { ...mapped[i]!, speed: row.speed } : { ...row, speed: config.content === "profiles" ? row.speed : source[i]!.speed }, profile = ["speeds", "profiles"].includes(config.content) ? source[i]!.profile : row.profile;
          const interpolation = ["speeds", "profiles"].includes(config.content) ? source[i]!.profileInterpolation : row.profileInterpolation;
          if (profile) { next.profile = structuredClone(profile); if (interpolation && interpolation !== "linear") next.profileInterpolation = interpolation; else delete next.profileInterpolation; } else { delete next.profile; delete next.profileInterpolation; } return next;
        });
      }
      const time = config.time ? fitReadingSegmentMethodTime(sequence, phase === "entrance" ? style?.stagger ?? 0 : exit!.stagger, phase === "entrance" ? style?.glyphOrder ?? "forward" : exit?.order ?? "forward", group.end - group.start, mapped, config.time) : undefined;
      if (time) mapped = time.rows;
      const after = config.content === "both" ? method.mode === "replace" ? mapped : patchReadingSequenceSegments(before, { before: [], after: mapped }) : [...before.filter(row => !requested.includes(row.from)), ...mapped].sort((a, b) => a.from - b.from);
      if (!isWebReadingSequenceSegments(after)) throw Error("采用后的范围与未选目标段重叠；请调整范围或对应段。");
      applied[phase] = after;
      differences.push({ key, text, phase, steps, source, mapped, before, after, content: config.content, ...(time ? { time } : {}) });
    } catch (e) { throw Error(`「${text}」${phase === "entrance" ? "入场" : "退出"}：${(e as Error).message}`); }
    const prepared = prepareReadingSegmentMethod({ id: method.id, name: method.name, version: 1, mode: "replace", ...applied }, phases);
    result = editReadingTiming(result, glyphs, [key], { kind: "reuse", value: prepared.value, fields: prepared.fields, keep: false, segments: prepared.patches });
  }
  return { value: result, differences, changed: differences.some(row => webReadingSegmentSignature(row.before) !== webReadingSegmentSignature(row.after)) };
}
