import type { CanonicalProject, JsonObject, WebLayoutComponent, WebNativeRegionSurface, WebPlayerSkin } from "@world-studio/project-domain";
import { isSkinTakeRecipeHeader } from "./skin-recipe-format";
export { skinTakeBundleKey } from "./skin-recipe-format";
import { LAYOUT_BATCH_STYLE_KEYS, type LayoutBatchStyleKey } from "./layout-batch-plan";
import { defaultNativeSkinTarget } from "./skin-native-page-transfer";
import { SKIN_PAGE_SCOPES, SKIP_SKIN_PAGE_OBJECT, skinTransferComponents, skinTransferPages, type SkinPageScope, type SkinPageSelection } from "./skin-page-transfer";
import { defaultSkinChoices, skinAssetCandidates, type SkinAssetChoice, type SkinBundle, type SkinBundleAsset } from "./player-skin-bundle";
import { REVIEW_SKIN_PAGE_MAPPING } from "./skin-transfer-style";

export const SKIN_TAKE_RECIPE_KEY = "world-studio:skin-page-take-recipes:v1";

interface Reference { readonly id: string; readonly label: string; }
interface ComponentRecipe {
  readonly sourceId: string;
  readonly target: Reference | null;
  readonly excluded: readonly LayoutBatchStyleKey[];
  readonly route?: Reference;
}
interface PageRecipe {
  readonly sourceId: string;
  readonly target: Reference;
  readonly scopes: readonly SkinPageScope[];
  readonly keepBackground: boolean;
  readonly components: readonly ComponentRecipe[];
  readonly native: readonly { sourceId: string; target: Reference | null }[];
}
interface AssetRecipe {
  readonly sourceId: string;
  readonly mode: "package" | "existing" | "fallback" | "manual";
  readonly target?: Reference;
}
export interface SkinTakeRecipe {
  readonly id: string;
  readonly bundleKey: string;
  readonly name: string;
  readonly targetProjectId: string;
  readonly pages: readonly PageRecipe[];
  readonly assets: readonly AssetRecipe[];
  readonly includeCredits: boolean;
}

const labelOf = (object: WebLayoutComponent) => object.name ?? object.text;
const normalized = (label: string) => label.trim().normalize("NFC");
const sameLabel = (a: string, b: string) => normalized(a) === normalized(b);
const assetId = (asset: JsonObject) => String(asset.assetId ?? asset.id);
const assetDigest = (asset: JsonObject) => String((asset.source as JsonObject | undefined)?.digest ?? "");

function findReference<T>(hint: Reference, items: readonly T[], id: (row: T) => string, label: (row: T) => string, sameProject: boolean): T | undefined {
  const matches = items.filter(row => sameLabel(label(row), hint.label));
  return (sameProject ? matches.find(row=>id(row)===hint.id) : undefined) ?? (matches.length===1 ? matches[0] : undefined);
}

export function captureSkinTakeRecipe(id: string, name: string, bundleKey: string, bundle: SkinBundle, project: CanonicalProject, target: WebPlayerSkin, selections: readonly SkinPageSelection[], visibleAssets: readonly SkinBundleAsset[], choices: Readonly<Record<string, SkinAssetChoice>>, includeCredits: boolean): SkinTakeRecipe {
  const sourcePages = skinTransferPages(bundle.appearance.skin), targetPages = skinTransferPages(target);
  const pages = selections.map((selection): PageRecipe => {
    const source = sourcePages.find(row=>row.id===selection.sourceId)!;
    const page = targetPages.find(row=>row.id===selection.targetId)!;
    const screen = page.surface as WebNativeRegionSurface;
    const nativeTarget = target.screens?.objects?.[screen] ?? {};
    return {
      sourceId: source.id, target: { id: page.id, label: page.name }, scopes: selection.scopes, keepBackground: !!selection.keepBackground,
      components: skinTransferComponents(source,selection.scopes).map(row=>{
        const destination = page.layout.components.find(item=>item.id===selection.objects[row.id]);
        const route = selection.routes[row.id];
        const routePage = route?.startsWith("page:") ? targetPages.find(item=>item.id===route.slice(5)) : undefined;
        return { sourceId: row.id, target: destination ? { id: destination.id, label: labelOf(destination) } : null,
          excluded: selection.styleExclusions?.[row.id] ?? [],
          ...(route ? { route: { id: route, label: routePage?.name ?? route } } : {}),
        };
      }),
      native: Object.entries(selection.nativeObjects ?? {}).map(([sourceId,id])=>({ sourceId,
        target: id===SKIP_SKIN_PAGE_OBJECT ? null : { id, label: nativeTarget[id]?.label ?? bundle.appearance.skin.screens?.objects?.[screen]?.[sourceId]?.label ?? id },
      })),
    };
  });
  return { id, name, bundleKey, targetProjectId: project.manifest.projectId, pages, assets: captureSkinTakeAssets(project, visibleAssets, choices), includeCredits };
}

export function captureSkinTakeAssets(project: CanonicalProject, visibleAssets: readonly SkinBundleAsset[], choices: Readonly<Record<string, SkinAssetChoice>>) {
  return visibleAssets.map((asset): AssetRecipe => {
    const choice = choices[asset.assetId];
    const existing = choice?.mode==="existing" && skinAssetCandidates(project,asset).find(row=>assetId(row)===choice.assetId);
    if (existing) return { sourceId: asset.assetId, mode: "existing", target: { id: assetId(existing), label: assetDigest(existing) } };
    return { sourceId: asset.assetId, mode: choice?.mode==="package" || choice?.mode==="fallback" ? choice.mode : "manual" };
  });
}

export function restoreSkinTakeRecipe(recipe: SkinTakeRecipe, bundle: SkinBundle, project: CanonicalProject, target: WebPlayerSkin, currentPageId?: string) {
  const sourcePages = skinTransferPages(bundle.appearance.skin), targetPages = skinTransferPages(target);
  const sameProject = project.manifest.projectId===recipe.targetProjectId;
  const customPages = targetPages.filter(row=>row.custom);
  const useCurrentPage = recipe.pages.filter(row=>sourcePages.find(page=>page.id===row.sourceId)?.custom).length===1
    ? customPages.find(row=>row.id===currentPageId) : undefined;
  let pending = 0, firstPendingPage: string | undefined;
  const review = (sourceId?: string) => { pending++; firstPendingPage ??= sourceId; };
  const selections = recipe.pages.flatMap((row): SkinPageSelection[] => {
    const source = sourcePages.find(page=>page.id===row.sourceId);
    if (!source) return [];
    const page = source.custom ? useCurrentPage ?? findReference(row.target,customPages,item=>item.id,item=>item.name,sameProject)
      : targetPages.find(item=>item.id===row.sourceId);
    if (!page) review(row.sourceId);
    const matched = row.components.map(component=>{
      const origin = source.layout.components.find(item=>item.id===component.sourceId);
      const destination = origin && component.target && findReference(component.target,page?.layout.components.filter(item=>item.kind===origin.kind) ?? [],item=>item.id,labelOf,sameProject);
      return { component, destination };
    });
    const objects: Record<string,string> = {}, routes: Record<string,string> = {};
    for (const { component, destination } of matched) {
      if (!component.target) { objects[component.sourceId]=SKIP_SKIN_PAGE_OBJECT; continue; }
      if (!destination || matched.some(other=>other.component!==component && other.destination?.id===destination.id)) {
        if (page) review(row.sourceId);
        continue;
      }
      objects[component.sourceId]=destination.id;
      if (!component.route || destination.kind!=="button" || destination.interaction?.then==="none" ||
          page?.custom?.detailBindings?.actions?.some(action=>action.componentId===destination.id)) continue;
      const route = component.route;
      const knownPage = route.id.startsWith("page:") && customPages.find(item=>item.id===route.id.slice(5) && item.layout.enabled && sameLabel(item.name,route.label));
      if (sameProject && page?.id===row.target.id && destination.id===component.target.id && (knownPage || route.id==="back" || route.id==="none"))
        routes[component.sourceId]=route.id;
      else { routes[component.sourceId]=REVIEW_SKIN_PAGE_MAPPING; review(row.sourceId); }
    }
    const nativeTarget = page && target.screens?.objects?.[page.surface as WebNativeRegionSurface];
    const nativeObjects = Object.fromEntries(row.native.map(item=>{
      if (!item.target) return [item.sourceId,SKIP_SKIN_PAGE_OBJECT];
      if (item.sourceId===item.target.id && defaultNativeSkinTarget(item.sourceId)===item.sourceId ||
        sameProject && nativeTarget?.[item.target.id]?.label===item.target.label) return [item.sourceId,item.target.id];
      review(row.sourceId);
      return [item.sourceId,REVIEW_SKIN_PAGE_MAPPING];
    }));
    return [{ sourceId: row.sourceId, targetId: page?.id ?? "", scopes: row.scopes, keepBackground: row.keepBackground, objects, routes, nativeObjects,
      styleExclusions: Object.fromEntries(row.components.map(component=>[component.sourceId,component.excluded])),
    }];
  });
  const { choices, pending: pendingAssets } = restoreSkinTakeAssets(recipe, bundle, project);
  return { selections, choices, pending: pending + pendingAssets, firstPendingPage };
}

export function restoreSkinTakeAssets(recipe: Pick<SkinTakeRecipe, "assets" | "targetProjectId">, bundle: SkinBundle, project: CanonicalProject) {
  const sameProject = project.manifest.projectId === recipe.targetProjectId;
  const choices = { ...defaultSkinChoices(bundle,project) };
  let pending = 0;
  for (const preferred of recipe.assets) {
    const asset = bundle.assets.find(row=>row.assetId===preferred.sourceId);
    if (!asset) continue;
    if (preferred.mode==="fallback") { choices[asset.assetId]={mode:"fallback"}; continue; }
    if (preferred.mode==="package" && choices[asset.assetId]) continue;
    if (preferred.mode==="existing" && preferred.target) {
      const found = findReference(preferred.target,skinAssetCandidates(project,asset),assetId,assetDigest,sameProject);
      if (found) { choices[asset.assetId]={mode:"existing",assetId:assetId(found)}; continue; }
    }
    delete choices[asset.assetId];
    pending++;
  }
  return { choices, pending };
}

const record = (row: unknown): row is Record<string,unknown> => !!row && typeof row==="object" && !Array.isArray(row);
const string = (value: unknown): value is string => typeof value==="string" && value.length<=512;
const ref = (row: unknown) => record(row) && string(row.id) && string(row.label);
const items = (value: unknown, check: (row:unknown)=>boolean) => Array.isArray(value) && value.every(check);
const isRecipe = (row: unknown): row is SkinTakeRecipe => record(row) && isSkinTakeRecipeHeader(row)
  && items(row.pages,page=>record(page) && string(page.sourceId) && ref(page.target) && typeof page.keepBackground==="boolean"
    && items(page.scopes,scope=>string(scope) && Object.hasOwn(SKIN_PAGE_SCOPES,scope))
    && items(page.components,object=>record(object) && string(object.sourceId) && (object.target===null || ref(object.target))
      && items(object.excluded,field=>LAYOUT_BATCH_STYLE_KEYS.includes(field as LayoutBatchStyleKey)) && (object.route===undefined || ref(object.route)))
    && items(page.native,item=>record(item) && string(item.sourceId) && (item.target===null || ref(item.target))));

export function readSkinTakeRecipes(storage: Pick<Storage,"getItem">): readonly SkinTakeRecipe[] {
  const raw = storage.getItem(SKIN_TAKE_RECIPE_KEY);
  if (raw===null) return [];
  const values: unknown = JSON.parse(raw);
  if (!Array.isArray(values) || !values.every(isRecipe)) throw Error("取用方案无法读取。");
  return values;
}

export function writeSkinTakeRecipes(storage: Pick<Storage,"setItem">, recipes: readonly SkinTakeRecipe[]) {
  storage.setItem(SKIN_TAKE_RECIPE_KEY, JSON.stringify(recipes));
}
