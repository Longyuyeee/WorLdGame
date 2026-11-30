import { isWebReadingSequence, isWebReadingSequenceSegments, webReadingSegmentWeight, type WebReadingSequence, type WebReadingSequenceSegment, type WebReadingReveal } from "@world-studio/project-domain";
import { readingRevealRanks, readingSequenceOffsets } from "@world-studio/player-shell/reading";

export function readingGlyphSegmentRange(count: number, order: NonNullable<WebReadingReveal["order"]>, anchor: number, focus: number) {
  const ranks = readingRevealRanks(count, order);
  if (![anchor, focus].every(i => Number.isInteger(i) && i >= 0 && i < count)) throw Error("请选择当前文字中的完整显示单元。");
  const from = Math.min(ranks[anchor]!, ranks[focus]!) + 1, to = Math.max(ranks[anchor]!, ranks[focus]!) + 1;
  if (from === to) throw Error("这两个显示单元处于同一步，请选择不同节奏步作为两个端点。");
  if (to > 240) throw Error("速度段最多编辑到第240步，请选择范围内的文字。");
  return { from, to };
}

/** Only curved base gaps participate. Explicit waits and per-glyph animation durations stay independent. */
export function planReadingSegmentTime(sequence: WebReadingSequence, stagger: number, order: NonNullable<WebReadingReveal["order"]>, count: number, range: WebReadingSequenceSegment, target: { kind: "ratio" | "milliseconds"; value: number }) {
  if (!isWebReadingSequence(sequence) || !Number.isInteger(stagger) || stagger < 0 || stagger > 240 || !Number.isInteger(target.value) || target.kind === "ratio" && (target.value < 50 || target.value > 200) || target.kind === "milliseconds" && (target.value < 0 || target.value > 60000)) throw Error("请填写有效整数：用时比例50～200%，或目标基础用时0～60000 ms。");
  const ranks = readingRevealRanks(count, order), steps = Math.max(0, ...ranks) + 1;
  if (!isWebReadingSequenceSegments([range])) throw Error("请先修正速度段范围与速度。");
  const base = readingSequenceOffsets(count, stagger, order, { curve: sequence.curve, batchSize: 1, batchPause: 0 }), times = Array.from({ length: steps }, (_, rank) => base[ranks.indexOf(rank)] ?? 0), gaps = times.slice(range.from, Math.min(steps, range.to)).map((time, i) => time - times[range.from + i - 1]!);
  if (!gaps.length) throw Error("该范围尚未作用于当前文字，暂不能按实际用时换算。");
  if (!gaps.some(gap => gap > 0)) throw Error("当前基础错开为0；请先增加逐字错开，再按用时换算。");
  const elapsed = (speed: number) => gaps.reduce((sum, gap, i) => sum + Math.round(gap * webReadingSegmentWeight(range, range.from + i) / speed), 0), before = elapsed(range.speed), requested = target.kind === "ratio" ? Math.round(before * target.value / 100) : target.value, minimum = elapsed(200), maximum = elapsed(50);
  if (requested < minimum || requested > maximum) throw Error(`当前范围可达到${minimum}～${maximum} ms；50～200%速度无法达到目标${requested} ms。`);
  const speeds = Array.from({ length: 151 }, (_, i) => i + 50).sort((a, b) => Math.abs(elapsed(a) - requested) - Math.abs(elapsed(b) - requested) || Math.abs(a - range.speed) - Math.abs(b - range.speed));
  const speed = speeds[0]!; return { before, requested, after: elapsed(speed), speed, minimum, maximum, coveredTo: Math.min(range.to, steps) };
}
