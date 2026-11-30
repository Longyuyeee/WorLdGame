import { WEB_LAYOUT_SURFACE_LABELS, WEB_READING_LOOK_TARGETS, WEB_READING_OBJECT_LABELS,
  type CanonicalProject, type WebNativeRegionSurface } from "@world-studio/project-domain";
import { choiceEffectBranches } from "./choice-option-effects";
import { choiceSelectionKey } from "./choice-customization";
import type { SkinBundle } from "./player-skin-bundle";
import { skinLayerName, skinTransferLayers } from "./skin-layer-transfer";
import { isSkinNativeSurface } from "./skin-native-object-transfer";
import { currentSkinAppearance, skinTransferPages } from "./skin-page-transfer";
import { skinReadingRows } from "./skin-reading-transfer";
import type { ScopedSkinRecipe } from "./skin-scoped-recipes";
import type { SkinScopedTarget } from "./skin-scoped-transfer";

export interface SkinComboLocation {
  readonly id: string;
  readonly label: string;
  readonly sceneId?: string;
  readonly sceneName?: string;
  readonly surface?: WebNativeRegionSurface;
}
export const skinComboLocationKey = (row: SkinComboLocation) => JSON.stringify([row.sceneId ?? "", row.id]);
export const skinComboSearchText = (value: string) => value.trim().normalize("NFC").replace(/\s+/gu, " ").toLocaleLowerCase();

export function skinComboLocations(bundle: SkinBundle, project: CanonicalProject, recipe: ScopedSkinRecipe): readonly SkinComboLocation[] {
  if (recipe.kind === "layers") {
    const source = skinTransferPages(bundle.appearance.skin).find(page => page.id === recipe.sourceId && page.layout.enabled);
    return source ? skinTransferPages(currentSkinAppearance(project).skin)
      .filter(page => page.layout.enabled && (source.custom ? !!page.custom : page.id === source.id && !page.custom))
      .map(page => ({ id: page.id, label: page.name })) : [];
  }
  if (recipe.kind === "native") return isSkinNativeSurface(recipe.context)
    ? [{ id: recipe.context, label: WEB_LAYOUT_SURFACE_LABELS[recipe.context], surface: recipe.context }] : [];
  if (recipe.kind === "choice") return choiceEffectBranches(project).map(row => ({ id: row.choiceId, sceneId: row.sceneId, sceneName: row.title, label: row.prompt }));
  return project.scenes.flatMap(scene => (project.scripts[scene.id]?.statements ?? []).flatMap(row =>
    (row.kind === "narration" || row.kind === "dialogue") && typeof row.textId === "string" && typeof row.text === "string"
      ? [{ id: row.textId, label: row.text, sceneId: scene.id, sceneName: scene.title }] : []));
}

export function suggestedSkinComboLocation(rows: readonly SkinComboLocation[], recipe: ScopedSkinRecipe, projectId: string) {
  if (rows.length === 1) return rows[0];
  const hint = recipe.location;
  const exact = recipe.targetProjectId === projectId && (hint || recipe.context) ? rows.find(row =>
    hint ? row.id === hint.id && row.sceneId === hint.sceneId : recipe.kind === "choice"
      ? JSON.stringify([row.sceneId, row.id]) === recipe.context : recipe.kind === "layers" && row.id === recipe.context) : undefined;
  if (exact) return exact;
  const label = skinComboSearchText(hint?.label || recipe.name.replace(/^(对白|分支) · /u, ""));
  if (!label) return undefined;
  const named = rows.filter(row => skinComboSearchText(recipe.kind === "layers" ? row.label : row.label.trim().slice(0, 36)) === label);
  const sceneName = hint?.sceneName && skinComboSearchText(hint.sceneName);
  const sceneMatches = named.filter(row => row.sceneName && skinComboSearchText(row.sceneName) === sceneName);
  return sceneMatches.length === 1 ? sceneMatches[0] : named.length === 1 ? named[0] : undefined;
}

export function skinComboLocationTarget(project: CanonicalProject, recipe: ScopedSkinRecipe, row: SkinComboLocation): SkinScopedTarget | undefined {
  if (recipe.kind === "layers") {
    const page = skinTransferPages(currentSkinAppearance(project).skin).find(page => page.id === row.id);
    return { pageId: row.id, layers: skinTransferLayers(page).map(layer => ({ kind: layer.kind, id: layer.row.id })) };
  }
  if (!row.sceneId) return undefined;
  if (recipe.kind === "line") {
    const line = project.scripts[row.sceneId]?.statements.find(line => line.textId === row.id);
    if (!line) return undefined;
    return { type: "line", scope: { sceneId: row.sceneId, textId: row.id }, objects: WEB_READING_LOOK_TARGETS
      .filter(target => target !== "name" || line.kind === "dialogue").map(target => ({ target, label: WEB_READING_OBJECT_LABELS[target] })) };
  }
  const branch = choiceEffectBranches(project).find(branch => branch.sceneId === row.sceneId && branch.choiceId === row.id);
  if (!branch) return undefined;
  const roles = (["choice", "choiceNumber"] as const).filter(role => recipe.targets.some(target => target.role === role));
  return { type: "choice", objects: branch.options.flatMap(option => roles.map(target => ({ target, label: option.label,
    scope: { sceneId: branch.sceneId, choiceId: branch.choiceId, optionId: option.id } }))) };
}

export function skinComboLocationObjects(project: CanonicalProject, target: SkinScopedTarget) {
  if ("pageId" in target) {
    const page = skinTransferPages(currentSkinAppearance(project).skin).find(page => page.id === target.pageId);
    return skinTransferLayers(page).map((layer, index) => ({ id: layer.row.id, label: `${skinLayerName(layer)} · 图层 ${index + 1}` }));
  }
  if (target.type === "native") return [...target.objects];
  const rows = skinReadingRows(target);
  return rows.map(row => ({ id: row.id, label: "scope" in row
    ? `${row.label} · ${row.target === "choiceNumber" ? "编号" : "按钮"}` : row.label }));
}

export function pickSkinComboLocationObjects(target: SkinScopedTarget, ids: ReadonlySet<string>): SkinScopedTarget | undefined {
  if ("pageId" in target) {
    const layers = target.layers.filter(row => ids.has(row.id));
    return layers.length ? { ...target, layers } : undefined;
  }
  if (target.type === "line") {
    const objects = target.objects.filter(row => ids.has(row.target));
    return objects.length ? { ...target, objects } : undefined;
  }
  if (target.type === "choice") {
    const objects = target.objects.filter(row => ids.has(choiceSelectionKey(row)));
    return objects.length ? { ...target, objects } : undefined;
  }
  const objects = target.objects.filter(row => ids.has(row.id));
  return objects.length ? { ...target, objects } : undefined;
}
