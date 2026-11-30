import { isWebReadingCurveFragment, isWebReadingSequenceSegments, isWebReadingSegmentWeightProfile, webReadingProfileWeight, webReadingSegmentSignature, type WebReadingCurveFragment as Fragment, type WebReadingSequenceSegment as Segment, type WebReadingSegmentWeightPoint as Point, type WebReadingProfileInterpolation as Interpolation } from "@world-studio/project-domain";
import { readingProfileGlyphLinks } from "./reading-profile-glyph-links";
import type { WebReadingReveal } from "@world-studio/project-domain";

export function captureReadingCurveFragment(segment: Segment, selected: readonly number[], includeInterior = true): Fragment {
  if (!isWebReadingSequenceSegments([segment]) || !segment.profile || selected.length < 2 || new Set(selected).size !== selected.length || selected.some(at => !segment.profile!.some(point => point.at === at))) throw Error("请从当前曲线选择至少两个不同节点。");
  const from = Math.min(...selected), to = Math.max(...selected), source = segment.profile.filter(point => includeInterior ? point.at >= from && point.at <= to : selected.includes(point.at));
  const result: Fragment = { version: 1, profile: source.map(point => ({ at: Math.round((point.at - from) * 1000 / (to - from)), weight: point.weight })), ...(segment.profileInterpolation && segment.profileInterpolation !== "linear" ? { profileInterpolation: segment.profileInterpolation } : {}) };
  if (!isWebReadingCurveFragment(result)) throw Error("当前选区无法形成有效片段。"); return result;
}
export interface ReadingCurveFragmentPaste { readonly from: number; readonly to: number; readonly mode: "insert" | "replace"; readonly protect: boolean; readonly strength: number; readonly reverse: boolean; readonly interpolation: "target" | "source"; }
const reversed: Record<Interpolation, Interpolation> = { linear: "linear", smooth: "smooth", "ease-in": "ease-out", "ease-out": "ease-in", "step-end": "step-start", "step-start": "step-end" };
export function pasteReadingCurveFragment(segment: Segment, fragment: Fragment, options: ReadingCurveFragmentPaste) {
  if (!isWebReadingSequenceSegments([segment]) || !isWebReadingCurveFragment(fragment)) throw Error("请先修正当前曲线或来源片段。");
  const { from, to, mode, protect, strength, reverse, interpolation } = options;
  if (![from, to, strength].every(Number.isInteger) || from < 0 || to > 1000 || to <= from || strength < 0 || strength > 100 || !["insert", "replace"].includes(mode) || !["source", "target"].includes(interpolation) || typeof protect !== "boolean" || typeof reverse !== "boolean") throw Error("目标范围须在0～100%内、精度0.1%且起点小于终点；混合强度为0～100%整数。");
  const original: readonly Point[] = segment.profile ?? [{ at: 0, weight: 100 }, { at: 1000, weight: 100 }];
  if (strength === 0) return { segment: structuredClone(segment), profile: structuredClone(original), selected: [] as readonly number[], mapped: [] as readonly Point[], removed: 0, added: 0, changed: false };
  const source = reverse ? fragment.profile.map(point => ({ ...point, at: 1000 - point.at })).reverse() : fragment.profile;
  const mapped = source.map((point, i) => { const at = Math.round(from + point.at * (to - from) / 1000), base = webReadingProfileWeight(original, at, segment.profileInterpolation), weight = protect && (i === 0 || i === source.length - 1) ? Math.round(base) : Math.round(base + (point.weight - base) * strength / 100); return { at, weight }; });
  if (new Set(mapped.map(point => point.at)).size !== mapped.length) throw Error("目标范围太窄，片段节点映射后重合；请扩大范围。");
  if (mode === "insert") { const collision = mapped.find(point => original.some(row => row.at === point.at && row.weight !== point.weight)); if (collision) throw Error(`${collision.at / 10}%位置已有不同权重的节点；请改范围或选择替换区间，本次不覆盖原点。`); }
  const kept = mode === "replace" ? original.filter(point => point.at < from || point.at > to) : original;
  const merged = new Map(kept.map(point => [point.at, { ...point }])); for (const point of mapped) merged.set(point.at, point);
  const profile = [...merged.values()].sort((a, b) => a.at - b.at);
  if (profile.length > 8) throw Error(`取用后需要${profile.length}点，每段最多8点；请缩小来源、改为替换区间或先整理目标。`);
  if (!isWebReadingSegmentWeightProfile(profile)) throw Error("取用后的曲线无效，本次保持原曲线。");
  const next = { ...segment, profile }, sourceMode = reverse ? reversed[fragment.profileInterpolation ?? "linear"] : fragment.profileInterpolation ?? "linear", nextMode = interpolation === "source" ? sourceMode : segment.profileInterpolation ?? "linear";
  if (nextMode === "linear") delete next.profileInterpolation; else next.profileInterpolation = nextMode;
  return { segment: next, profile, selected: mapped.map(point => point.at), mapped, removed: original.filter(point => !profile.some(next => next.at === point.at)).length, added: profile.filter(point => !original.some(old => old.at === point.at)).length, changed: webReadingSegmentSignature([segment]) !== webReadingSegmentSignature([next]) };
}
export function readingCurveFragmentWordRange(segment: Segment, count: number, order: NonNullable<WebReadingReveal["order"]>, anchor: number, focus: number) {
  const rows = readingProfileGlyphLinks(segment, count, order), a = rows[anchor], b = rows[focus];
  if (![anchor, focus].every(index => Number.isInteger(index) && index >= 0 && index < 240) || a?.position == null || b?.position == null || a.position === b.position) throw Error("请选择本段内两个不同间隔位置；同一步文字不能单独容纳曲线片段。");
  return { from: Math.round(Math.min(a.position, b.position)), to: Math.round(Math.max(a.position, b.position)) };
}
