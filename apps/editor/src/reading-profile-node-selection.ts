import type { WebReadingSegmentWeightPoint as Point } from "@world-studio/project-domain";

export interface ReadingProfileSelectionBox { readonly from: { readonly at: number; readonly weight: number }; readonly to: { readonly at: number; readonly weight: number }; }
/** Select node centres in relative curve coordinates, in curve order. */
export function selectReadingProfileNodesInBox(profile: readonly Point[], box: ReadingProfileSelectionBox, before: readonly number[] = [], additive = false): readonly number[] {
  if (![box.from.at, box.to.at, box.from.weight, box.to.weight].every(Number.isFinite)) return additive ? profile.filter(point => before.includes(point.at)).map(point => point.at) : [];
  const left = Math.max(0, Math.min(box.from.at, box.to.at)), right = Math.min(1000, Math.max(box.from.at, box.to.at)), low = Math.max(50, Math.min(box.from.weight, box.to.weight)), high = Math.min(200, Math.max(box.from.weight, box.to.weight));
  return profile.filter(point => additive && before.includes(point.at) || point.at >= left && point.at <= right && point.weight >= low && point.weight <= high).map(point => point.at);
}
