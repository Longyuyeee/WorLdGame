import { isWebReadingSequenceSegments, webReadingProfileWeight, type WebReadingSequenceSegment as Segment, type WebReadingSegmentWeightPoint as Point } from "@world-studio/project-domain";
import { readingRevealRanks } from "@world-studio/player-shell/reading";
import type { WebReadingReveal } from "@world-studio/project-domain";

export interface ReadingProfileGlyphLink { readonly index: number; readonly rank: number; readonly position: number | null; readonly weight: number; readonly influences: readonly { readonly at: number; readonly amount: number }[]; }
export function readingProfileGlyphLinks(segment: Segment, count: number, order: NonNullable<WebReadingReveal["order"]>): readonly ReadingProfileGlyphLink[] {
  if (!isWebReadingSequenceSegments([segment]) || !Number.isInteger(count) || count < 0 || count > 600) return [];
  const profile: readonly Point[] = segment.profile ?? [{ at: 0, weight: 100 }, { at: 1000, weight: 100 }];
  return readingRevealRanks(count, order).map((rank, index) => {
    if (rank < segment.from || rank >= segment.to) return { index, rank, position: null, weight: 100, influences: [] };
    const position = segment.to - segment.from === 1 ? 500 : (rank - segment.from) * 1000 / (segment.to - segment.from - 1), exact = profile.find(point => Math.abs(point.at - position) < 1e-8);
    if (exact) return { index, rank, position, weight: exact.weight, influences: [{ at: exact.at, amount: 1 }] };
    const right = profile.findIndex(point => point.at > position), a = profile[right - 1]!, b = profile[right]!;
    // Probe the same sampler as playback to derive each endpoint's contribution, including steps.
    const amount = (webReadingProfileWeight([{ at: a.at, weight: 100 }, { at: b.at, weight: 200 }], position, segment.profileInterpolation) - 100) / 100;
    return { index, rank, position, weight: webReadingProfileWeight(profile, position, segment.profileInterpolation), influences: [{ at: a.at, amount: 1 - amount }, { at: b.at, amount }].filter(row => row.amount > 1e-8) };
  });
}
