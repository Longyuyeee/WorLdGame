import { isWebReadingSequenceSegments, webReadingProfileWeight, type WebReadingSequenceSegment as Segment, type WebReadingSegmentWeightPoint as Point, type WebReadingProfileInterpolation as Interpolation, type WebReadingReveal } from "@world-studio/project-domain";
import { readingProfileGlyphLinks } from "./reading-profile-glyph-links";
import { readingProfileNodeBounds } from "./reading-profile-node-edit";

export interface ReadingProfileSnap { readonly enabled: boolean; readonly target: "grid" | "glyphs"; readonly grid: number; readonly tolerance: number; }
export const DEFAULT_READING_PROFILE_SNAP: ReadingProfileSnap = { enabled: false, target: "grid", grid: 50, tolerance: 20 };
export function readingProfileSnapTargets(segment: Segment, count: number, order: NonNullable<WebReadingReveal["order"]>, options: ReadingProfileSnap) {
  if (!isWebReadingSequenceSegments([segment]) || !["grid", "glyphs"].includes(options.target) || !Number.isInteger(options.tolerance) || options.tolerance < 0 || options.tolerance > 200 || options.target === "grid" && (!Number.isInteger(options.grid) || options.grid < 1 || options.grid > 500)) throw Error("吸附间距为0.1～50%，距离为0～20%，精度0.1%。");
  return options.target === "grid" ? [...new Set([0, ...Array.from({ length: Math.floor(1000 / options.grid) }, (_, i) => (i + 1) * options.grid), 1000])] : [...new Set(readingProfileGlyphLinks(segment, count, order).filter(row => row.index < 240 && row.position !== null).map(row => Math.round(row.position!)))].sort((a, b) => a - b);
}
const nearest = (value: number, targets: readonly number[], tolerance: number) => targets.filter(at => Math.abs(at - value) <= tolerance).sort((a, b) => Math.abs(a - value) - Math.abs(b - value) || a - b)[0];
/** A shared drag delta keeps selected points' relative distances; unreachable guides never attract. */
export function snapReadingProfileDrag(profile: readonly Point[], selected: readonly number[], anchor: number, delta: number, targets: readonly number[], tolerance: number) {
  const bounds = readingProfileNodeBounds(profile, selected);
  if (!selected.includes(anchor) || !Number.isInteger(delta) || !Number.isInteger(tolerance) || tolerance < 0 || targets.some(at => !Number.isInteger(at) || at < 0 || at > 1000)) throw Error("吸附来源或距离无效。");
  const free = Math.max(bounds.minimumPosition, Math.min(bounds.maximumPosition, delta)), at = nearest(anchor + free, targets.filter(at => at - anchor >= bounds.minimumPosition && at - anchor <= bounds.maximumPosition), tolerance);
  return { position: at === undefined ? free : at - anchor, guide: at };
}
export function snapReadingProfileSelection(segment: Segment, selected: readonly number[], targets: readonly number[], tolerance: number) {
  const profile = segment.profile!;
  if (!isWebReadingSequenceSegments([segment]) || !profile) throw Error("请先启用有效曲线。");
  readingProfileNodeBounds(profile, selected);
  if (!targets.length) throw Error("当前参考文字没有可用间隔位置；可改用网格吸附。");
  if (!Number.isInteger(tolerance) || tolerance < 0 || targets.some(at => !Number.isInteger(at) || at < 0 || at > 1000)) throw Error("吸附位置或距离无效。");
  const next = profile.map(point => selected.includes(point.at) && point.at > 0 && point.at < 1000 ? { ...point, at: nearest(point.at, targets, tolerance) ?? point.at } : { ...point });
  // Distribution validation also forbids crossing an unselected node. A snap must not reorder points.
  if (!isWebReadingSequenceSegments([{ ...segment, profile: next }])) throw Error("吸附后节点重合或越过未选点；请减少选点、缩小吸附距离或调整网格。");
  return { profile: next, selected: profile.flatMap((point, i) => selected.includes(point.at) ? [next[i]!.at] : []) };
}

/** Coefficients on an open span, in local u=(x-left)/(right-left). */
function polynomial(profile: readonly Point[], mode: Interpolation, left: number, right: number) {
  const middle = (left + right) / 2, i = profile.findIndex(point => point.at > middle), a = profile[i - 1]!, b = profile[i]!;
  if (mode === "step-start" || mode === "step-end") return [webReadingProfileWeight(profile, middle, mode), 0, 0, 0];
  const c = mode === "smooth" ? [0, 0, 3, -2] : mode === "ease-in" ? [0, 0, 1, 0] : mode === "ease-out" ? [0, 2, -1, 0] : [0, 1, 0, 0], t = (left - a.at) / (b.at - a.at), d = (right - left) / (b.at - a.at), w = b.weight - a.weight;
  return [a.weight + w * (c[1]! * t + c[2]! * t * t + c[3]! * t * t * t), w * d * (c[1]! + 2 * c[2]! * t + 3 * c[3]! * t * t), w * d * d * (c[2]! + 3 * c[3]! * t), w * d * d * d * c[3]!];
}
/** Exact piecewise polynomial maximum, including both sides of step discontinuities. */
export function readingProfileMaximumError(before: readonly Point[], after: readonly Point[], mode: Interpolation = "linear") {
  if (!isWebReadingSequenceSegments([{ from: 1, to: 2, speed: 100, profile: before, profileInterpolation: mode }]) || !isWebReadingSequenceSegments([{ from: 1, to: 2, speed: 100, profile: after, profileInterpolation: mode }])) throw Error("误差比较需要有效曲线。");
  const knots = [...new Set([...before, ...after].map(point => point.at))].sort((a, b) => a - b); let maximum = 0;
  for (const at of knots) maximum = Math.max(maximum, Math.abs(webReadingProfileWeight(before, at, mode) - webReadingProfileWeight(after, at, mode)));
  for (let i = 1; i < knots.length; i++) {
    const p = polynomial(before, mode, knots[i - 1]!, knots[i]!), q = polynomial(after, mode, knots[i - 1]!, knots[i]!), d = p.map((value, j) => value - q[j]!), a = 3 * d[3]!, b = 2 * d[2]!, c = d[1]!, roots = [0, 1];
    if (Math.abs(a) < 1e-10) { if (Math.abs(b) > 1e-10) roots.push(-c / b); }
    else { const disc = b * b - 4 * a * c; if (disc >= 0) { roots.push((-b + Math.sqrt(disc)) / (2 * a), (-b - Math.sqrt(disc)) / (2 * a)); } }
    for (const u of roots.filter(value => value >= 0 && value <= 1)) maximum = Math.max(maximum, Math.abs(d[0]! + u * (d[1]! + u * (d[2]! + u * d[3]!))));
  }
  return maximum;
}
export interface ReadingProfileSimplify { readonly scope: "all" | "selected" | "unselected"; readonly tolerance: number; readonly timeLimit?: number | undefined; }
export function simplifyReadingProfile(segment: Segment, selected: readonly number[], options: ReadingProfileSimplify, preview?: ((next: Segment) => readonly number[] | undefined) | undefined) {
  if (!isWebReadingSequenceSegments([segment]) || !segment.profile) throw Error("请先启用有效曲线。");
  const profile = segment.profile, { scope, tolerance, timeLimit } = options;
  if (!["all", "selected", "unselected"].includes(scope) || !Number.isFinite(tolerance) || tolerance < 0 || tolerance > 150 || Math.abs(tolerance * 10 - Math.round(tolerance * 10)) > 1e-6 || selected.some(at => !profile.some(point => point.at === at)) || new Set(selected).size !== selected.length || timeLimit !== undefined && (!Number.isInteger(timeLimit) || timeLimit < 0 || timeLimit > 1000)) throw Error("误差须为0～150个百分点、精度0.1；时间偏移为0～1000 ms整数，选点须仍在曲线上。");
  const baseline = preview?.(segment), candidates = profile.slice(1, -1).filter(point => scope === "all" || (scope === "selected") === selected.includes(point.at));
  if (timeLimit !== undefined && (!baseline?.length || baseline.some(value => !Number.isFinite(value)))) throw Error("当前没有有效字词计时，无法约束时间；请提供参考文字或关闭时间限制。");
  let best = { profile: profile.map(point => ({ ...point })), error: 0, timeError: baseline ? 0 : undefined as number | undefined };
  for (let mask = 1; mask < 2 ** candidates.length; mask++) {
    const removed = candidates.filter((_, i) => mask & 2 ** i).map(point => point.at), next = profile.filter(point => !removed.includes(point.at));
    if (next.length > best.profile.length) continue;
    const error = readingProfileMaximumError(profile, next, segment.profileInterpolation);
    if (error > tolerance + 1e-8) continue;
    const times = preview?.({ ...segment, profile: next }), validTimes = baseline && times && baseline.length === times.length && times.every(Number.isFinite), timeError = validTimes ? Math.max(0, ...times.map((value, i) => Math.abs(value - baseline[i]!))) : undefined;
    if (timeLimit !== undefined && (timeError === undefined || timeError > timeLimit)) continue;
    if (next.length < best.profile.length || error < best.error - 1e-8 || Math.abs(error - best.error) < 1e-8 && (timeError ?? Infinity) < (best.timeError ?? Infinity)) best = { profile: next.map(point => ({ ...point })), error, timeError };
  }
  return { ...best, selected: selected.filter(at => best.profile.some(point => point.at === at)), removed: profile.filter(point => !best.profile.some(next => next.at === point.at)).map(point => point.at) };
}
