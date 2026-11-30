import { restoreSkinLayerRevision, skinLayerTargetKey, type SkinLayerTakeOptions, type SkinLayerTakeRevision, type SkinLayerTarget } from "./skin-layer-transfer";
import { restoreSkinReadingRevision, skinReadingTargetKey, type SkinReadingRevision, type SkinReadingTarget } from "./skin-reading-transfer";
import type { currentSkinAppearance } from "./skin-page-transfer";
import { restoreSkinNativeRevision, skinNativeTargetKey, type SkinNativeRevision, type SkinNativeTarget } from "./skin-native-object-transfer";
import type { SkinBundle } from "./player-skin-bundle";

export type SkinScopedTarget = SkinLayerTarget | SkinReadingTarget | SkinNativeTarget;
export type SkinScopedRevision = SkinLayerTakeRevision | SkinReadingRevision | SkinNativeRevision;
export type SkinScopedTake = { readonly bundle: SkinBundle; readonly options: SkinLayerTakeOptions; readonly revision: SkinScopedRevision };
export type SkinScopedTakeMemory = {
  readonly recent: SkinScopedTake | undefined;
  readonly update: (take: SkinScopedTake | undefined) => void;
};
export const isSkinLayerRevision = (revision: SkinScopedRevision): revision is SkinLayerTakeRevision => "pageId" in revision.target;
export const isSkinNativeRevision = (revision: SkinScopedRevision): revision is SkinNativeRevision => "type" in revision.target && revision.target.type === "native";
export const skinScopedTargetKey = (target: SkinScopedTarget) => "pageId" in target ? skinLayerTargetKey(target)
  : target.type === "native" ? skinNativeTargetKey(target) : skinReadingTargetKey(target);

export function restoreSkinScopedRevision(current: ReturnType<typeof currentSkinAppearance>, revision: SkinScopedRevision) {
  if (isSkinLayerRevision(revision)) return restoreSkinLayerRevision(current, revision);
  return { ...current, skin: isSkinNativeRevision(revision) ? restoreSkinNativeRevision(current.skin, revision) : restoreSkinReadingRevision(current.skin, revision) };
}
