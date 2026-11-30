import { createBlobDigest } from "@world-studio/project-persistence";
import type { SkinBundle } from "./player-skin-bundle";
import type { ScopeLocationHint, ScopedSkinRecipe } from "./skin-scoped-recipes";

export interface SkinComboRecipe {
  readonly id: string;
  readonly name: string;
  readonly bundleKey: string;
  readonly groups: readonly ScopedSkinRecipe[];
}

export function skinTakeBundleKey(bundle: Pick<SkinBundle, "appearance" | "assets">): string {
  return createBlobDigest(new TextEncoder().encode(JSON.stringify([
    bundle.appearance, bundle.assets.map(row => [row.assetId, row.source.digest]).sort(([a], [b]) => a!.localeCompare(b!)),
  ])));
}

const record = (row: unknown): row is Record<string, unknown> => !!row && typeof row === "object" && !Array.isArray(row);
const short = (value: unknown): value is string => typeof value === "string" && value.length <= 512;
const string = (value: unknown): value is string => typeof value === "string" && value.length <= 2048;
const ref = (row: unknown) => record(row) && short(row.id) && short(row.label);
const location = (row: unknown): row is ScopeLocationHint => record(row) && short(row.id) && short(row.label) &&
  (row.sceneId === undefined || short(row.sceneId)) && (row.sceneName === undefined || short(row.sceneName));
export const isSkinTakeRecipeHeader = (row: unknown): boolean => record(row) && short(row.id) && short(row.bundleKey) && short(row.name) &&
  short(row.targetProjectId) && typeof row.includeCredits === "boolean" && Array.isArray(row.assets) && row.assets.every(asset =>
    record(asset) && short(asset.sourceId) && typeof asset.mode === "string" && ["package", "existing", "fallback", "manual"].includes(asset.mode) &&
    (asset.target === undefined || ref(asset.target)));

export function isScopedSkinRecipe(value: unknown): value is ScopedSkinRecipe {
  return record(value) && isSkinTakeRecipeHeader(value) && typeof value.kind === "string" && ["layers", "line", "choice", "native"].includes(value.kind) &&
    string(value.context) && string(value.sourceId) && (value.location === undefined || location(value.location)) &&
    Array.isArray(value.targets) && value.targets.length <= 64 && value.targets.every(row => record(row) &&
      string(row.id) && string(row.label) && string(row.role) && record(row.settings) && string(row.settings.sourceId) &&
      typeof row.settings.keep === "boolean" && typeof row.settings.device === "string" && ["both", "desktop", "mobile"].includes(row.settings.device) &&
      Array.isArray(row.settings.excluded) && row.settings.excluded.every(string));
}

export function isSkinComboRecipe(value: unknown): value is SkinComboRecipe {
  return record(value) && short(value.id) && short(value.name) && !!value.name.trim() && value.name.length <= 80 && short(value.bundleKey) &&
    Array.isArray(value.groups) && value.groups.length > 0 && value.groups.every(group => isScopedSkinRecipe(group) && group.bundleKey === value.bundleKey) &&
    new Set(value.groups.map(group => group.id)).size === value.groups.length;
}

export function portableSkinCombos(value: unknown, bundle: Pick<SkinBundle, "appearance" | "assets">): readonly SkinComboRecipe[] {
  const key = skinTakeBundleKey(bundle), availableAssets = new Set(bundle.assets.map(asset => asset.assetId));
  if (!Array.isArray(value) || !value.length || !value.every(row => isSkinComboRecipe(row) && row.bundleKey === key &&
    row.groups.every(group => group.assets.every(asset => availableAssets.has(asset.sourceId)))) || new Set(value.map(row => row.id)).size !== value.length) {
    throw Error("随包组合格式无效，或与风格包来源不一致。");
  }
  return (value as SkinComboRecipe[]).map(({ id, name, bundleKey, groups }) => ({ id, name, bundleKey, groups: groups.map(group => ({
    id: group.id, name: group.name, bundleKey, kind: group.kind, context: group.context, sourceId: group.sourceId,
    targetProjectId: group.targetProjectId, includeCredits: group.includeCredits,
    ...(group.location ? { location: { id: group.location.id, label: group.location.label, sceneId: group.location.sceneId, sceneName: group.location.sceneName } } : {}),
    assets: group.assets.map(({ sourceId, mode, target }) => ({ sourceId, mode, ...(target ? { target: { id: target.id, label: target.label } } : {}) })),
    targets: group.targets.map(({ id, label, role, settings }) => ({ id, label, role, settings: {
      sourceId: settings.sourceId, keep: settings.keep, excluded: settings.excluded, device: settings.device,
    } })),
  })) }));
}
