import { isWebReadingSequence, isWebReadingSequenceSegments, webReadingSegmentWeight, type WebReadingSequence, type WebReadingSequenceSegment as Segment, type WebReadingSegmentTimeTarget, type WebReadingReveal } from "@world-studio/project-domain";
import { readingRevealRanks, readingSequenceOffsets } from "@world-studio/player-shell/reading";

/** Search all distinct integer-speed vectors reachable by a common scale, without clipping individual segments. */
export function fitReadingSegmentMethodTime(sequence: WebReadingSequence, stagger: number, order: NonNullable<WebReadingReveal["order"]>, count: number, rows: readonly Segment[], target: WebReadingSegmentTimeTarget) {
  if (!isWebReadingSequence(sequence) || !isWebReadingSequenceSegments(rows) || !rows.length || !Number.isInteger(stagger) || stagger < 0 || stagger > 240 || !Number.isInteger(target.value) || !["ratio", "milliseconds"].includes(target.kind) || target.kind === "ratio" && (target.value < 50 || target.value > 200) || target.kind === "milliseconds" && (target.value < 0 || target.value > 60000)) throw Error("请检查目标用时、曲线和基础错开参数。");
  const ranks = readingRevealRanks(count, order), steps = Math.max(0, ...ranks) + 1, base = readingSequenceOffsets(count, stagger, order, { curve: sequence.curve, batchSize: 1, batchPause: 0 }), times = Array.from({ length: steps }, (_, rank) => base[ranks.indexOf(rank)] ?? 0);
  const gaps = rows.map(row => Array.from({ length: Math.max(0, Math.min(row.to, steps) - row.from) }, (_, i) => { const rank = row.from + i; return { gap: times[rank]! - times[rank - 1]!, weight: webReadingSegmentWeight(row, rank) }; }));
  if (!gaps.some(row => row.length)) throw Error("所选段尚未作用于当前文字，无法按实际用时适配；请调整范围。");
  if (!gaps.some(row => row.some(item => item.gap > 0))) throw Error("当前所选段的基础错开为0；请先增加逐字错开。");
  const elapsed = (speeds: readonly number[]) => gaps.reduce((sum, row, i) => sum + row.reduce((sum, item) => sum + Math.round(item.gap * item.weight / speeds[i]!), 0), 0), original = rows.map(row => row.speed), before = elapsed(original), requested = target.kind === "ratio" ? Math.round(before * target.value / 100) : target.value;
  const minimumFactor = Math.max(...original.map(speed => 50 / speed)), maximumFactor = Math.min(...original.map(speed => 200 / speed)), atFactor = (factor: number) => original.map(speed => Math.round(speed * factor)), minimum = elapsed(atFactor(maximumFactor)), maximum = elapsed(atFactor(minimumFactor));
  if (requested < minimum || requested > maximum) throw Error(`保持各段快慢比例时可达到${minimum}～${maximum} ms，无法达到目标${requested} ms；请调整目标或所存基础速度。`);
  const edges = new Set([minimumFactor, maximumFactor]);
  for (const speed of original) for (let n = 50; n < 200; n++) { const factor = (n + .5) / speed; if (factor > minimumFactor && factor < maximumFactor) edges.add(factor); }
  const ordered = [...edges].sort((a, b) => a - b), factors = [minimumFactor, maximumFactor, 1, ...ordered.slice(0, -1).map((from, i) => (from + ordered[i + 1]!) / 2)], seen = new Set<string>();
  let best: { speeds: readonly number[]; after: number; error: number; distortion: number; distance: number } | undefined;
  for (const factor of factors) {
    const speeds = atFactor(factor), signature = speeds.join(","); if (seen.has(signature) || speeds.some(speed => speed < 50 || speed > 200)) continue; seen.add(signature);
    const after = elapsed(speeds), error = Math.abs(after - requested), ratios = speeds.map((speed, i) => speed / original[i]!), distortion = Math.max(...ratios) - Math.min(...ratios), distance = ratios.reduce((sum, ratio) => sum + Math.abs(ratio - 1), 0);
    if (!best || error < best.error || error === best.error && (distortion < best.distortion - 1e-10 || Math.abs(distortion - best.distortion) < 1e-10 && distance < best.distance)) best = { speeds, after, error, distortion, distance };
  }
  if (!best) throw Error("当前没有有效的整数速度组合。");
  return { rows: rows.map((row, i) => ({ ...row, speed: best!.speeds[i]! })), before, requested, after: best.after, minimum, maximum, speeds: best.speeds, activeRanges: gaps.filter(row => row.length > 0).length, totalRanges: rows.length, partial: rows.some(row => row.to > steps), steps };
}
