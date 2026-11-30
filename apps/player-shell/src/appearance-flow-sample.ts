import { canEnterPlayerCoreReplayV1, playerCoreMetaProgressV1, type PlayerCoreSnapshotV1, type PlayerCoreState } from "@world-studio/player-core";
import type { WebAdditionalLayoutSurface } from "@world-studio/project-domain";
import type { RuntimeMetaProgressV1 } from "@world-studio/runtime";
import type { PlayerPreferences } from "./player-preferences";

export type AppearanceFlowCatalogState = "locked" | "unlocked";
interface AppearanceFlowCatalogSample {
  readonly collection?: RuntimeMetaProgressV1;
  readonly mediaIds?: readonly string[];
  readonly replayIds?: readonly string[];
  readonly galleryAssetId?: string;
}

export interface AppearanceFlowSample extends AppearanceFlowCatalogSample {
  readonly catalogVariants?: Readonly<Record<AppearanceFlowCatalogState, AppearanceFlowCatalogSample>>;
  readonly endingName?: string;
  readonly preferences?: PlayerPreferences;
}

function appearanceFlowCatalogVariants(state: PlayerCoreState, surface: WebAdditionalLayoutSurface, galleryAssetId: string | null) {
  const catalogs = state.artifacts?.catalogs;
  if (!catalogs) return undefined;
  const items = surface === "additional" ? [] : catalogs[surface];
  const hasItems = surface === "additional"
    ? !!(catalogs.gallery.length || catalogs.music.length || catalogs.replay.length || catalogs.endings.length) : items.length > 0;
  if (!hasItems) return undefined;
  const media = (unlocked: boolean) => [...new Set(items.flatMap(item => {
    if (!unlocked && !item.revealBeforeUnlock) return [];
    return [...(item.coverAssetId ? [item.coverAssetId] : []), ...(unlocked && "assetId" in item ? [item.assetId] : [])];
  }))];
  const progress: RuntimeMetaProgressV1 = {
    schemaVersion: 1, projectId: state.projectId, progressScopeId: "player", readTextIds: [], unlockedGalleryAssetIds: [], reachedEndingIds: [],
  };
  const locked: AppearanceFlowCatalogSample = { collection: progress, mediaIds: media(false) };
  const unlocked: AppearanceFlowCatalogSample = {
    collection: { ...progress, unlockedGalleryAssetIds: [...new Set([...catalogs.gallery, ...catalogs.music].map(item => item.assetId))],
      reachedEndingIds: catalogs.endings.map(item => item.endingId) },
    mediaIds: media(true),
    ...(surface === "replay" ? { replayIds: catalogs.replay.filter(item => item.endingIds.length).map(item => item.replayId) } : {}),
    ...(surface === "gallery" && galleryAssetId ? { galleryAssetId } : {}),
  };
  return { locked, unlocked };
}

export function appearanceFlowCollectionSample(
  state: PlayerCoreState,
  content: PlayerCoreSnapshotV1["additionalContent"],
  surface: WebAdditionalLayoutSurface,
  galleryAssetId: string | null,
): AppearanceFlowSample {
  const progress = playerCoreMetaProgressV1(state);
  const covers = (items: readonly { coverAssetId: string | null }[]) =>
    items.flatMap(item => item.coverAssetId ? [item.coverAssetId] : []);
  const mediaIds = surface === "gallery"
    ? [...covers(content.galleryItems), ...content.galleryItems.filter(item=>item.unlocked).map(item=>item.assetId)]
    : surface === "music" ? [...covers(content.musicItems), ...content.musicItems.filter(item=>item.unlocked).map(item=>item.assetId)]
      : surface === "replay" ? covers(content.replayItems)
        : surface === "endings" ? covers(content.endingItems) : [];
  const catalogVariants = appearanceFlowCatalogVariants(state, surface, galleryAssetId);
  return {
    ...(progress ? { collection: { ...progress, readTextIds: [] } } : {}),
    mediaIds: [...new Set(mediaIds)],
    ...(surface === "gallery" && galleryAssetId ? { galleryAssetId } : {}),
    ...(surface === "replay" ? { replayIds: content.replayItems.filter(item=>canEnterPlayerCoreReplayV1(state,item.replayId)).map(item=>item.replayId) } : {}),
    ...(catalogVariants ? { catalogVariants } : {}),
  };
}
