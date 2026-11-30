import { isWebReadingSequenceSegments, isWebReadingSegmentWeightProfile, webReadingSegmentWeight, webReadingProfileWeight, webReadingSegmentSignature, type WebReadingSequenceSegment as Segment, type WebReadingSegmentWeightPoint as Point, type WebReadingReveal } from "@world-studio/project-domain";
import { readingRevealRanks } from "@world-studio/player-shell/reading";

const flat: readonly Point[] = [{ at: 0, weight: 100 }, { at: 1000, weight: 100 }];
export type ReadingWordWeightOperation = { readonly mode: "set" | "scale"; readonly value: number; readonly protect: boolean };
export function readingProfileWordSelection(segment: Segment, count: number, order: NonNullable<WebReadingReveal["order"]>, anchor: number, focus: number) {
  if (!isWebReadingSequenceSegments([segment]) || ![anchor, focus].every(index => Number.isInteger(index) && index >= 0 && index < count && index < 240)) throw Error("请选择当前速度段内的完整显示单元。");
  const ranks = readingRevealRanks(count, order), low = Math.min(anchor, focus), high = Math.max(anchor, focus), eligible = (rank: number) => rank >= segment.from && rank < segment.to;
  if (!eligible(ranks[anchor]!) || !eligible(ranks[focus]!)) throw Error("所选端点须在本段内；第一个节奏步没有前间隔，不能设置字词权重。");
  const chosen = [...new Set(ranks.slice(low, high + 1).filter(eligible))].sort((a, b) => a - b), indices = ranks.flatMap((rank, index) => chosen.includes(rank) ? [index] : []);
  return { ranks, chosen, indices, from: chosen[0]! + 1, to: chosen.at(-1)! + 1 };
}

/** Keep source nodes outside the chosen span; show any linked changes from piecewise interpolation explicitly. */
export function planReadingProfileWordBatch(segment: Segment, count: number, order: NonNullable<WebReadingReveal["order"]>, anchor: number, focus: number, operation: ReadingWordWeightOperation) {
  const selection = readingProfileWordSelection(segment, count, order, anchor, focus);
  if (!["set", "scale"].includes(operation.mode) || !Number.isInteger(operation.value) || operation.value < 50 || operation.value > 200) throw Error("权重或调整比例须为50～200%整数。");
  const position = (rank: number) => segment.to - segment.from === 1 ? 500 : (rank - segment.from) * 1000 / (segment.to - segment.from - 1), start = Math.floor(position(selection.chosen[0]!)), end = Math.ceil(position(selection.chosen.at(-1)!));
  const source = segment.profile ?? flat, sample = (at: number) => webReadingProfileWeight(source, at, segment.profileInterpolation);
  const changedWeight = (at: number) => operation.mode === "set" ? operation.value : Math.round(sample(at) * operation.value / 100);
  const nodes = new Map(source.map(point => [point.at, { ...point }]));
  for (const point of source) if (point.at >= start && point.at <= end) nodes.set(point.at, { at: point.at, weight: changedWeight(point.at) });
  for (const at of new Set([start, end])) nodes.set(at, { at, weight: changedWeight(at) });
  if (operation.protect) {
    const eligible = [...new Set(selection.ranks.filter(rank => rank >= segment.from && rank < segment.to))].sort((a, b) => a - b), before = eligible.filter(rank => rank < selection.chosen[0]!).at(-1), after = eligible.find(rank => rank > selection.chosen.at(-1)!);
    for (const rank of [before, after]) if (rank !== undefined) { const at = Math.round(position(rank)); if (!nodes.has(at)) nodes.set(at, { at, weight: Math.round(sample(at)) }); }
  }
  const profile = [...nodes.values()].sort((a, b) => a.at - b.at);
  if (profile.some(point => point.weight < 50 || point.weight > 200)) throw Error("调整后有权重超出50～200%，本次未填入；请减小比例。");
  if (profile.length > 8) throw Error(`本次需要${profile.length}个权重点，每段最多8点；请缩小选区、移除已有中间点，或关闭相邻字保护后查看联动差异。`);
  if (!isWebReadingSegmentWeightProfile(profile)) throw Error("当前范围无法形成有效曲线，请调整选区。");
  const next = { ...segment, profile }, rows = selection.ranks.flatMap((rank, index) => rank >= segment.from && rank < segment.to ? [{ index, rank, selected: selection.chosen.includes(rank), before: webReadingSegmentWeight(segment, rank), after: webReadingSegmentWeight(next, rank) }] : []);
  return { profile, selection, rows, affectedOutside: rows.filter(row => !row.selected && Math.abs(row.before - row.after) > 1e-6).length, changed: webReadingSegmentSignature([segment]) !== webReadingSegmentSignature([next]) };
}
