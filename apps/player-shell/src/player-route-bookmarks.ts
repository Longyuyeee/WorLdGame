import { isStableId, routeMapBookmarkLimit } from "@world-studio/project-domain";
import { runtimeStateHashV1, type RuntimeStateV1 } from "@world-studio/runtime";

export interface PlayerRouteBookmark {
  readonly fingerprint: string;
  readonly revision: number;
  readonly sceneId: string;
}

export function makePlayerRouteBookmark(state: RuntimeStateV1): PlayerRouteBookmark {
  // History rebases newly read text and collections onto old checkpoints.
  // A mark should keep pointing at the same story state after that merge.
  const metaProgress = { ...state.metaProgress, readTextIds: [], unlockedGalleryAssetIds: [], reachedEndingIds: [] };
  return { fingerprint: runtimeStateHashV1({ ...state, metaProgress }), revision: state.stateRevision, sceneId: state.cursor.sceneId };
}

export function isPlayerRouteBookmarks(value: unknown): value is readonly PlayerRouteBookmark[] {
  if (!Array.isArray(value) || value.length > routeMapBookmarkLimit) return false;
  const fingerprints = new Set<string>();
  return value.every(mark => {
    if (!mark || typeof mark !== "object" || Object.keys(mark).length !== 3 ||
      typeof mark.fingerprint !== "string" || !/^[0-9a-f]{64}$/u.test(mark.fingerprint) || fingerprints.has(mark.fingerprint) ||
      typeof mark.sceneId !== "string" || !isStableId(mark.sceneId) || !Number.isSafeInteger(mark.revision) || mark.revision < 0) return false;
    fingerprints.add(mark.fingerprint);
    return true;
  });
}
