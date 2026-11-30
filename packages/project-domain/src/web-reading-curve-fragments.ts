import type { JsonObject } from "./types";
import { isWebReadingSequenceSegments, type WebReadingSegmentWeightPoint, type WebReadingProfileInterpolation } from "./web-player-reading-objects";

export interface WebReadingCurveFragment extends JsonObject { readonly version: 1; readonly profile: readonly WebReadingSegmentWeightPoint[]; readonly profileInterpolation?: WebReadingProfileInterpolation; }
export function isWebReadingCurveFragment(value: unknown): value is WebReadingCurveFragment {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  return row.version === 1 && Object.hasOwn(row, "profile") && Object.keys(row).every(key => ["version", "profile", "profileInterpolation"].includes(key)) && isWebReadingSequenceSegments([{ from: 1, to: 2, speed: 100, profile: row.profile, ...(Object.hasOwn(row, "profileInterpolation") ? { profileInterpolation: row.profileInterpolation } : {}) }]);
}
