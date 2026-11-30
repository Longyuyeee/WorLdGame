import type { CanonicalProject, WebPlayerSkin } from "@world-studio/project-domain";
import type { SkinBundle, SkinBundleAsset } from "./player-skin-bundle";
import { choiceEffectBranches } from "./choice-option-effects";
import { skinLayerName, skinTransferLayers, type SkinLayerSelection, type SkinLayerTakeOptions } from "./skin-layer-transfer";
import { skinTransferPages } from "./skin-page-transfer";
import { skinReadingRows } from "./skin-reading-transfer";
import { captureSkinTakeAssets, restoreSkinTakeAssets, type SkinTakeRecipe } from "./skin-take-recipes";
import { isScopedSkinRecipe } from "./skin-recipe-format";
import type { SkinScopedTarget } from "./skin-scoped-transfer";
import { isSkinNativeStoryObject } from "./skin-native-object-transfer";

export const SCOPED_SKIN_RECIPE_KEY = "world-studio:skin-scoped-take-recipes:v1";
export const KEEP_SCOPED_RECIPE_TARGET = "@keep";
type TargetHint = { readonly id: string; readonly label: string; readonly role: string };
type SavedTarget = TargetHint & { readonly settings: SkinLayerSelection };
export interface ScopeLocationHint {
  readonly id: string;
  readonly label: string;
  readonly sceneId?: string | undefined;
  readonly sceneName?: string | undefined;
}
export type ScopedSkinRecipe = Pick<SkinTakeRecipe, "id" | "name" | "bundleKey" | "targetProjectId" | "assets" | "includeCredits"> & {
  readonly kind: "layers" | "line" | "choice" | "native";
  readonly context: string;
  readonly sourceId: string;
  readonly targets: readonly SavedTarget[];
  readonly location?: ScopeLocationHint;
};

function selectedTargets(target: SkinScopedTarget, skin: WebPlayerSkin, project: CanonicalProject): {
  kind: ScopedSkinRecipe["kind"]; context: string; hints: TargetHint[];
} {
  if ("pageId" in target) {
    const page = skinTransferPages(skin).find(row => row.id === target.pageId);
    const objects = skinTransferLayers(page);
    return { kind: "layers", context: target.pageId, hints: target.layers.flatMap(layer => {
      const entry = objects.find(row => row.kind === layer.kind && row.row.id === layer.id);
      return entry ? [{ id: layer.id, label: skinLayerName(entry), role: entry.kind === "component" ? entry.row.kind : "container" }] : [];
    }) };
  }
  if (target.type === "native") return { kind: "native", context: target.surface, hints: target.objects.map(({ id, label, part }) => ({ id, label, role: part })) };
  const rows = skinReadingRows(target);
  if (target.type === "line") return {
    kind: "line", context: "", hints: rows.map(row => ({ id: row.id, label: row.label, role: row.target })),
  };
  const scope = target.objects[0]?.scope;
  const branch = choiceEffectBranches(project).find(row => row.sceneId === scope?.sceneId && row.choiceId === scope.choiceId);
  return { kind: "choice", context: JSON.stringify([scope?.sceneId, scope?.choiceId]), hints: rows.map(row => ({
    id: row.id, role: row.target, label: "scope" in row ? branch?.options.find(option => option.id === row.scope.optionId)?.label ?? row.label : row.label,
  })) };
}

export function scopedRecipeMatches(recipe: ScopedSkinRecipe, target: SkinScopedTarget, pages: readonly { id: string }[]) {
  if ("pageId" in target) return recipe.kind === "layers" && pages.some(page => page.id === recipe.sourceId);
  return recipe.kind === target.type && (target.type !== "native" || recipe.context === target.surface);
}

export function captureScopedSkinRecipe(id: string, name: string, bundleKey: string, project: CanonicalProject, skin: WebPlayerSkin,
  target: SkinScopedTarget, options: SkinLayerTakeOptions, assets: readonly SkinBundleAsset[]): ScopedSkinRecipe {
  const { kind, context, hints } = selectedTargets(target, skin, project);
  const location = scopedLocationHint(project, skin, target);
  return {
    id, name, bundleKey, kind, context, sourceId: options.sourceId, targetProjectId: project.manifest.projectId, includeCredits: options.includeCredits,
    targets: hints.map(hint => ({ ...hint, settings: options.selections[hint.id] ?? { sourceId: "", keep: false, excluded: [], device: "both" } })),
    assets: captureSkinTakeAssets(project, assets, options.choices),
    ...(location ? { location } : {}),
  };
}

function scopedLocationHint(project: CanonicalProject, skin: WebPlayerSkin, target: SkinScopedTarget): ScopeLocationHint | undefined {
  if ("pageId" in target) {
    const page = skinTransferPages(skin).find(row => row.id === target.pageId);
    return page ? { id: page.id, label: page.name } : undefined;
  }
  if (target.type === "native") return undefined;
  const scope = target.type === "line" ? target.scope : target.objects[0]?.scope;
  const id = target.type === "line" ? target.scope.textId : target.objects[0]?.scope.choiceId;
  if (!scope || !id) return undefined;
  const item = project.scripts[scope.sceneId]?.statements.find(row => target.type === "line" ? row.textId === id : row.id === id);
  const caption = target.type === "line" ? item?.text : item?.prompt;
  const sceneName = project.scenes.find(row => row.id === scope.sceneId)?.title;
  return { id, label: typeof caption === "string" ? caption.trim().slice(0, 36) : "", sceneId: scope.sceneId, sceneName };
}

const comparable = (label: string) => label.trim().normalize("NFC").replace(/\s+/gu, " ");
export function scopedRecipeTargetMatches(recipe: ScopedSkinRecipe, project: CanonicalProject, skin: WebPlayerSkin, target: SkinScopedTarget) {
  const { kind, context, hints } = selectedTargets(target, skin, project);
  const sameTarget = recipe.targetProjectId === project.manifest.projectId && recipe.context === context;
  return hints.map(hint => {
    const storyObject = kind === "native" && isSkinNativeStoryObject(context, hint.id);
    const trustId = kind === "line" || sameTarget || kind === "native" && recipe.context === context && !storyObject;
    const compatible = recipe.targets.filter(row => row.role === hint.role);
    const sameName = (row: TargetHint) => row.role === hint.role && comparable(row.label) === comparable(hint.label);
    const named = compatible.filter(sameName);
    const exact = trustId ? compatible.find(row => row.id === hint.id) : undefined;
    const namedMatch = (!storyObject || hint.label.includes(" · ")) && named.length === 1 && hints.filter(sameName).length === 1 ? named[0] : undefined;
    return { hint, compatible, suggested: exact ?? namedMatch };
  });
}
export function restoreScopedSkinRecipe(recipe: ScopedSkinRecipe, bundle: SkinBundle, project: CanonicalProject, skin: WebPlayerSkin, target: SkinScopedTarget) {
  const matches = scopedRecipeTargetMatches(recipe, project, skin, target);
  const { choices, pending } = restoreSkinTakeAssets(recipe, bundle, project);
  return { matches, choices, pending };
}

export function scopedRecipeSelection(match: ReturnType<typeof restoreScopedSkinRecipe>["matches"][number], value: string): SkinLayerSelection {
  return match.compatible.find(row => row.id === value)?.settings ?? { sourceId: "", keep: true, excluded: [], device: "both" };
}

export function readScopedSkinRecipes(storage: Pick<Storage, "getItem">): readonly ScopedSkinRecipe[] {
  const data: unknown = JSON.parse(storage.getItem(SCOPED_SKIN_RECIPE_KEY) ?? "[]");
  if (!Array.isArray(data) || !data.every(isScopedSkinRecipe)) throw Error("选区方案无法读取。");
  return data;
}

export function writeScopedSkinRecipes(storage: Pick<Storage, "setItem">, recipes: readonly ScopedSkinRecipe[]) {
  storage.setItem(SCOPED_SKIN_RECIPE_KEY, JSON.stringify(recipes));
}
