import { WEB_LAYOUT_SURFACE_LABELS, webReadingLineKey, type CanonicalProject } from "@world-studio/project-domain";
import { createBlobDigest } from "@world-studio/project-persistence";
import { choiceEffectBranches } from "./choice-option-effects";
import { choiceSelectionKey } from "./choice-customization";
import type { SkinAssetChoice, SkinBundle } from "./player-skin-bundle";
import { buildSkinLayerCandidate, type SkinLayerTakeOptions } from "./skin-layer-transfer";
import { buildSkinNativeCandidate } from "./skin-native-object-transfer";
import { aliasSkinTransferSource, currentSkinAppearance, finishSkinTransfer, skinTransferPages } from "./skin-page-transfer";
import { buildSkinReadingCandidate } from "./skin-reading-transfer";
import { scopedRecipeMatches, type ScopedSkinRecipe } from "./skin-scoped-recipes";
import { isSkinComboRecipe, type SkinComboRecipe } from "./skin-recipe-format";
import type { SkinScopedTarget } from "./skin-scoped-transfer";

const storageKey = "world-studio:skin-combo-take-recipes:v1";
export interface SkinComboReview {
  readonly target: SkinScopedTarget;
  readonly options: SkinLayerTakeOptions;
  readonly assetIds: readonly string[];
}
export interface SkinComboGroup {
  readonly recipe: ScopedSkinRecipe;
  readonly review?: SkinComboReview;
  readonly skipped?: boolean;
}
export interface SkinComboSession {
  readonly bundle: SkinBundle;
  readonly bundleKey: string;
  readonly name: string;
  readonly active: string;
  readonly groups: readonly SkinComboGroup[];
  readonly recipeId?: string;
}

export function readSkinComboRecipes(storage: Pick<Storage, "getItem">): readonly SkinComboRecipe[] {
  const rows: unknown = JSON.parse(storage.getItem(storageKey) ?? "[]");
  if (!Array.isArray(rows) || !rows.every(isSkinComboRecipe)) throw Error("跨页面方案暂时无法读取。");
  return rows;
}
export function saveSkinComboRecipe(storage: Pick<Storage, "getItem" | "setItem">, recipe: SkinComboRecipe) {
  if (!isSkinComboRecipe(recipe)) throw Error("请填写组合名称，并加入至少一组已检查的设置。");
  const recipes = readSkinComboRecipes(storage);
  if (recipes.some(row => row.id !== recipe.id && row.bundleKey === recipe.bundleKey && row.name === recipe.name)) {
    throw Error("已有同名组合，请换一个名称。");
  }
  storage.setItem(storageKey, JSON.stringify([...recipes.filter(row => row.id !== recipe.id), recipe]));
}

export function describeSkinComboTarget(project: CanonicalProject, target: SkinScopedTarget) {
  if ("pageId" in target) return skinTransferPages(currentSkinAppearance(project).skin).find(row => row.id === target.pageId)?.name ?? "自定义页面";
  if (target.type === "native") return WEB_LAYOUT_SURFACE_LABELS[target.surface];
  if (target.type === "line") {
    const line = project.scripts[target.scope.sceneId]?.statements.find(row => row.textId === target.scope.textId);
    return `对白 · ${String(line?.text ?? "当前对白").slice(0, 36)}`;
  }
  const selected = target.objects[0]?.scope;
  const branch = choiceEffectBranches(project).find(row => row.sceneId === selected?.sceneId && row.choiceId === selected.choiceId);
  return `分支 · ${(branch?.prompt || "当前分支").slice(0, 36)}`;
}

export function skinComboGroupMatches(bundle: SkinBundle, project: CanonicalProject, recipe: ScopedSkinRecipe, target: SkinScopedTarget) {
  const pages = skinTransferPages(bundle.appearance.skin);
  if (!scopedRecipeMatches(recipe, target, pages)) return false;
  if (!("pageId" in target)) return true;
  const source = pages.find(row => row.id === recipe.sourceId);
  const destination = skinTransferPages(currentSkinAppearance(project).skin).find(row => row.id === target.pageId);
  return !!source?.layout.enabled && !!destination?.layout.enabled && (destination.custom ? !!source.custom : source.id === destination.id && !source.custom);
}

function reviewedObjectKeys({ target, options }: SkinComboReview) {
  const selected = (id: string) => !options.selections[id]?.keep;
  if ("pageId" in target) return target.layers.filter(row => selected(row.id)).map(row => JSON.stringify(["layers", target.pageId, row.kind, row.id]));
  if (target.type === "native") return target.objects.filter(row => selected(row.id)).map(row => JSON.stringify(["native", target.surface, row.id]));
  if (target.type === "line") return target.objects.filter(row => selected(row.target)).map(row => JSON.stringify(["line", webReadingLineKey(target.scope), row.target]));
  return target.objects.map(choiceSelectionKey).filter(selected).map(id => JSON.stringify(["choice", id]));
}

/** Keep checked group choices on one base project and one set of source aliases until the final commit. */
export function buildSkinComboCandidate(bundle: SkinBundle, project: CanonicalProject, groups: readonly SkinComboGroup[]) {
  if (groups.some(group => !group.skipped && !group.review)) throw Error("请先逐组确认目标对象和预览，或跳过本次不用的组。");
  const reviewed = groups.flatMap(group => !group.skipped && group.review ? [{ name: group.recipe.name, review: group.review }] : []);
  if (!reviewed.length) throw Error("请先加入至少一组设置。");
  let current = currentSkinAppearance(project);
  const incoming = aliasSkinTransferSource(bundle, project, current);
  const destinations = new Map<string, string>();
  const selectedAssets = new Map<string, { name: string; choice: SkinAssetChoice }>();
  const equivalent = (a: SkinAssetChoice, b: SkinAssetChoice) => {
    if (a.mode === "file" && b.mode === "file") return a.mimeType === b.mimeType && (a.bytes === b.bytes || createBlobDigest(a.bytes) === createBlobDigest(b.bytes));
    if (a.mode === "existing" && b.mode === "existing") return a.assetId === b.assetId;
    return a.mode === b.mode;
  };
  const pageNames = new Set<string>();
  for (const { name, review } of reviewed) {
    for (const key of reviewedObjectKeys(review)) {
      const prior = destinations.get(key);
      if (prior) throw Error(`「${prior}」与「${name}」选中了同一个对象。请在其中一组保留该对象，或跳过其中一组。`);
      destinations.set(key, name);
    }
    for (const id of review.assetIds) {
      const choice = review.options.choices[id], prior = selectedAssets.get(id);
      if (!choice) continue;
      if (prior && !equivalent(prior.choice, choice)) {
        const assetName = bundle.assets.find(asset => asset.assetId === id)?.displayName ?? id;
        throw Error(`「${prior.name}」与「${name}」为素材「${assetName}」选择了不同来源。请回到组设置统一素材对应。`);
      }
      selectedAssets.set(id, { name, choice });
    }
    const { target, options } = review;
    const context = { ...incoming, current };
    try {
      const candidate = "pageId" in target ? buildSkinLayerCandidate(bundle, project, target, options.sourceId, options.selections, undefined, context)
        : target.type === "native" ? buildSkinNativeCandidate(bundle, project, target, options.selections, undefined, context)
          : buildSkinReadingCandidate(bundle, project, target, options.selections, undefined, context);
      current = candidate.appearance;
      candidate.pageNames.forEach(page => pageNames.add(page));
    } catch (error) { throw Error(`「${name}」${(error as Error).message}`); }
  }
  return {
    candidate: finishSkinTransfer(bundle, current, incoming.aliases, [...pageNames]),
    choices: Object.fromEntries([...selectedAssets].map(([id, row]) => [id, row.choice])),
    includeCredits: reviewed.some(({ review }) => review.assetIds.length > 0 && review.options.includeCredits), count: reviewed.length,
  };
}
