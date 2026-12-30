import {
  createVariableEntity,
  hasItemFeedback,
  itemFeedbackCueAssets,
  itemFeedbackStageAssetOptions,
  itemSourceFeedbackStatuses,
  remapStageCueAssets,
  isItemCommand,
  isSharedItemArchive,
  isSharedItemInspection,
  isSharedItemInspectionBox,
  isSharedItemInspectionFlag,
  isSharedItemInspectionLayout,
  isSharedItemInspectionMode,
  isSharedItemInspectionViews,
  isSharedItemInspectionZoom,
  isItemDurability,
  selectedItemDurability,
  itemCommandProblem,
  sharedItemCandidates,
  sharedItemInspectionPoints,
  sharedItemWipeLookEntries,
  type SharedItemWipeButtonLooks,
  type CanonicalProject,
  type ItemCommand,
  type ItemCommandRoute,
  type ItemFeedbackStage,
  type ItemSourceFeedback,
  type JsonObject,
  type SharedInventory,
  type SharedItem,
  type SharedItemArchive,
  type SharedItemInspectionPoint,
  type SharedItemInspectionLayout,
  type SharedItemInspectionView,
  type SharedItemInspectionZoom,
  type ItemDurability,
  type SharedItemCategory,
  type VariableScope,
  type VariableType,
} from "@world-studio/project-domain";
import { rehearsalAnchors } from "./item-command-authoring";

type ReferenceBase = { id: string; name: string };
type ItemRef = ReferenceBase & {
  kind: "item";
  detail: string;
  limit: number;
  categories: string[];
  seriesId?: string;
  required: boolean;
  verified: boolean;
  illustrated: boolean;
  archive?: SharedItemArchive;
  inspection?: SharedItemInspectionPoint[];
  inspectionViews?: SharedItemInspectionView[];
  inspectionZoom?: SharedItemInspectionZoom;
  inspectionMode?: SharedItem["inspectionMode"];
  inspectionBox?: SharedItem["inspectionBox"];
  inspectionLayout?: SharedItemInspectionLayout;
  durability?: ItemDurability;
  carryAcrossRoutes?: boolean;
};
type VariableRef = ReferenceBase & {
  kind: "variable";
  type: VariableType;
  scope: VariableScope;
  value: boolean | number | string;
  itemId?: string;
  cell?: "stock" | "discoveryId";
  required?: false;
};
type SimpleRef = ReferenceBase & { kind: "category" | "character" | "line" | "choice" };
type SceneRef = ReferenceBase & { kind: "scene"; required?: false };
type StageAssetRef = ReferenceBase & { kind: "stage-asset"; type: "image" | "audio" };
export type ItemRuleReference = ItemRef | VariableRef | SimpleRef | SceneRef | StageAssetRef;
export interface ItemCommandPackage {
  kind: "worldStudio.itemCommand";
  version: 1;
  source: string;
  command: ItemCommand;
  references: ItemRuleReference[];
}
export const newReference = ":new";
export const referenceKey = (reference: ItemRuleReference) => reference.kind + ":" + reference.id;
export const itemCommandOptionAnchor = (anchor: { sceneId: string; stepId: string; optionId?: string }) =>
  JSON.stringify(
    anchor.optionId ? [anchor.sceneId, anchor.stepId, anchor.optionId] : [anchor.sceneId, anchor.stepId],
  );
const variableTypes = ["boolean", "number", "string"] as const;
const variableScopes = ["story", "chapter", "scene", "meta"] as const;
const typeIs = (type: unknown): type is VariableType => variableTypes.some((value) => value === type);
const scopeIs = (scope: unknown): scope is VariableScope => variableScopes.some((value) => value === scope);

export function exportItemCommandPackage(
  project: CanonicalProject,
  config: SharedInventory,
  command: ItemCommand,
  sourceVariableIds: readonly string[] = [],
  sourceFeedbacks: readonly ItemSourceFeedback[] = [],
): ItemCommandPackage {
  const issue = itemCommandProblem(project, config.items, [command], config.categories ?? []);
  if (issue) throw Error(issue);
  const allRoutes = [command.routes, ...(command.targets ?? []).map((target) => target.routes)].flat();
  const categories = new Set(allRoutes.flatMap((route) => (route.categoryId ? [route.categoryId] : [])));
  const requiredItems = new Set(allRoutes.flatMap((route) => (route.itemId ? [route.itemId] : [])));
  const variables = new Set<string>(),
    scenes = new Set<string>();
  for (const route of allRoutes) {
    if (route.targetSceneId) scenes.add(route.targetSceneId);
    for (const outcome of route.outcomes ?? []) {
      if (outcome.destination === "scene") scenes.add(outcome.targetSceneId);
      if (outcome.onceVariableId) variables.add(outcome.onceVariableId);
      for (const condition of outcome.conditions) if (condition.variableId !== selectedItemDurability) variables.add(condition.variableId);
      for (const effect of outcome.effects) {
        if (effect.kind === "grant") requiredItems.add(effect.itemId);
        else if (effect.kind !== "durability") variables.add(effect.variableId);
      }
    }
  }
  const references: ItemRuleReference[] = [];
  const sceneFeedback = command.sceneFeedback?.filter((row) =>
    project.scenes.some((scene) => scene.id === row.sceneId),
  );
  const feedbackScenes = new Set(sceneFeedback?.map((row) => row.sceneId));
  const feedbackStages = [
    ...allRoutes.flatMap((route) => route.outcomes?.flatMap((outcome) => outcome.feedbackStage ?? []) ?? []),
    ...(sceneFeedback ?? []).flatMap((row) => row.stage ?? []),
    ...sourceFeedbacks.flatMap((feedback) => itemSourceFeedbackStatuses.flatMap((status) => feedback[status]?.stage ?? [])),
  ];
  const seenAssets = new Set<string>();
  for (const {id, type} of feedbackStages.flatMap((stage) => stage.cues.flatMap(itemFeedbackCueAssets))) {
    if (seenAssets.has(id)) continue;
    seenAssets.add(id);
    const asset = itemFeedbackStageAssetOptions(project, type).find((row) => (row.assetId ?? row.id) === id);
    references.push({ kind: "stage-asset", id, type, name: String(asset?.displayName || id) });
  }
  const optionalItems = new Set<string>();
  const referencedVariables = new Set([...variables, ...sourceVariableIds]);
  for (const id of referencedVariables) {
    const owner = config.items.find((item) => item.stock === id || item.discoveryId === id);
    if (owner) (variables.has(id) ? requiredItems : optionalItems).add(owner.id);
  }
  const packagedItems = config.items.filter(item =>
    requiredItems.has(item.id) || optionalItems.has(item.id) || item.categoryIds?.some(id => categories.has(id)));
  const packagedItemIds = new Set(packagedItems.map(item => item.id));
  const requiredInspectionFlags = new Set<string>();
  for (const item of packagedItems) {
    for (const point of sharedItemInspectionPoints(item)) {
      for (const flag of [point.discoveryFlag, point.visibleAfterFlag])
        if (flag) referencedVariables.add(flag);
      if (!point.tool) continue;
      if (point.discoveryFlag) requiredInspectionFlags.add(point.discoveryFlag);
      const toolId = point.tool.itemId;
      const tool = config.items.find(row => row.id === toolId && !row.profile && row.id !== item.id);
      if (!tool) throw Error("缺少「" + item.name + "」的检查工具。");
      requiredItems.add(toolId);
      if (!packagedItemIds.has(toolId)) {
        packagedItemIds.add(toolId);
        packagedItems.push(tool);
      }
    }
  }
  for (const id of referencedVariables) {
    const variable = project.variables.variables.find((row) => row.id === id);
    if (!variable || !typeIs(variable.type) || !scopeIs(variable.scope)) throw Error("缺少规则使用的变量。");
    const owner = (variables.has(id) || sourceVariableIds.includes(id))
      ? config.items.find((item) => item.stock === id || item.discoveryId === id) : undefined;
    const value = variable.defaultValue;
    if (
      (typeof value !== "boolean" && typeof value !== "number" && typeof value !== "string") ||
      typeof value !== variable.type
    )
      throw Error("变量初始值无效。");
    references.push({
      kind: "variable",
      id,
      name: String(variable.name ?? id),
      type: variable.type,
      scope: variable.scope,
      value,
      ...(!variables.has(id) && !requiredInspectionFlags.has(id) ? { required: false as const } : {}),
      ...(owner ? { itemId: owner.id, cell: owner.stock === id ? "stock" : "discoveryId" } : {}),
    });
  }
  const seriesCategories = new Set<string>();
  for (const item of packagedItems) {
    const memberships = (item.categoryIds ?? []).filter((id) => categories.has(id));
    if (item.seriesId) seriesCategories.add(item.seriesId);
    references.push({
      kind: "item",
      id: item.id,
      name: item.name,
      detail: item.detail,
      limit: item.limit,
      categories: item.seriesId ? [...new Set([...memberships, item.seriesId])] : memberships,
      ...(item.seriesId ? { seriesId: item.seriesId } : {}),
      required: requiredItems.has(item.id),
      verified: !!item.caseKey,
      illustrated: !!item.image,
      ...(item.archive ? { archive: item.archive } : {}),
      ...(item.inspection?.length ? { inspection: item.inspection.map(stripInspectionArtwork) } : {}),
      ...(item.inspectionViews?.length ? { inspectionViews: item.inspectionViews.map(view => ({
        ...view, image: "", points: view.points.map(stripInspectionArtwork),
      })) } : {}),
      ...(item.inspectionZoom ? { inspectionZoom: item.inspectionZoom } : {}),
      ...(item.inspectionMode && item.inspectionMode !== "model" ? { inspectionMode: item.inspectionMode } : {}),
      ...(item.inspectionBox ? { inspectionBox: structuredClone(item.inspectionBox) } : {}),
      ...(item.inspectionLayout ? { inspectionLayout: { ...item.inspectionLayout } } : {}),
      ...(item.durability ? { durability: item.durability } : {}),
      ...(item.carryAcrossRoutes ? { carryAcrossRoutes: true } : {}),
    });
  }
  for (const category of config.categories ?? [])
    if (categories.has(category.id) || seriesCategories.has(category.id))
      references.push({ kind: "category", id: category.id, name: category.name });
  for (const scene of project.scenes)
    if (scenes.has(scene.id) || feedbackScenes.has(scene.id))
      references.push({
        kind: "scene",
        id: scene.id,
        name: scene.title,
        ...(!scenes.has(scene.id) ? { required: false as const } : {}),
      });
  const characterIds = new Set((command.targets ?? []).map((target) => target.characterId));
  for (const character of project.characters.characters)
    if (characterIds.has(String(character.id)))
      references.push({
        kind: "character",
        id: String(character.id),
        name: String(character.displayName ?? character.id),
      });
  const keys = new Set([...command.origins, ...(command.lines ?? [])].map(itemCommandOptionAnchor));
  for (const anchor of rehearsalAnchors(project))
    if (keys.has(anchor.key))
      references.push({ kind: anchor.optionId ? "choice" : "line", id: anchor.key, name: anchor.label });
  return {
    kind: "worldStudio.itemCommand",
    version: 1,
    source: project.manifest.title,
    command: sceneFeedback ? { ...command, sceneFeedback } : command,
    references,
  };
}
function stripInspectionArtwork(point: SharedItemInspectionPoint): SharedItemInspectionPoint {
  if (!point.tool?.wipe) return point;
  const { coverImage: _cover, revealImage: _reveal, initialImage: _initial, buttonLooks: sourceLooks, ...wipe } = point.tool.wipe;
  const buttonLooks: SharedItemWipeButtonLooks = {};
  for (const { phase, button, look } of sharedItemWipeLookEntries(sourceLooks)) {
    const { iconAssetId: _icon, textures: _textures, ...style } = look;
    buttonLooks[phase] = { ...buttonLooks[phase], [button]: style };
  }
  return { ...point, tool: { ...point.tool, wipe: Object.keys(buttonLooks).length ? { ...wipe, buttonLooks } : wipe } };
}

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function usableReference(value: unknown): value is ItemRuleReference {
  if (
    !object(value) ||
    typeof value.id !== "string" ||
    !value.id ||
    typeof value.name !== "string" ||
    !value.name.trim()
  )
    return false;
  if (value.kind === "item")
    return (
      typeof value.detail === "string" &&
      typeof value.limit === "number" &&
      Number.isSafeInteger(value.limit) &&
      value.limit >= 1 &&
      value.limit <= 999999 &&
      Array.isArray(value.categories) &&
      value.categories.every((id) => typeof id === "string") &&
      (value.seriesId === undefined || typeof value.seriesId === "string" && value.categories.includes(value.seriesId)) &&
      typeof value.required === "boolean" &&
      typeof value.verified === "boolean" &&
      typeof value.illustrated === "boolean" &&
      (value.archive === undefined || isSharedItemArchive(value.archive)) &&
      (value.inspection === undefined || isSharedItemInspection(value.inspection)) &&
      (value.inspectionViews === undefined || isSharedItemInspectionViews(value.inspectionViews)) &&
      (value.inspectionZoom === undefined || isSharedItemInspectionZoom(value.inspectionZoom)) &&
      (value.inspectionMode === undefined || value.inspectionMode !== "model" && isSharedItemInspectionMode(value.inspectionMode)) &&
      (value.inspectionMode === "box" ? isSharedItemInspectionBox(value.inspectionBox, value.inspectionViews) : value.inspectionBox === undefined) &&
      (value.inspectionLayout === undefined || isSharedItemInspectionLayout(value.inspectionLayout)) &&
      (value.durability === undefined || value.limit === 1 && isItemDurability(value.durability)) &&
      (value.carryAcrossRoutes === undefined || typeof value.carryAcrossRoutes === "boolean")
    );
  if (value.kind === "variable")
    return (
      typeIs(value.type) &&
      scopeIs(value.scope) &&
      typeof value.value === value.type &&
      (value.required === undefined || value.required === false) &&
      (value.type !== "number" || Number.isFinite(value.value)) &&
      (value.itemId === undefined
        ? value.cell === undefined
        : typeof value.itemId === "string" && (value.cell === "stock" || value.cell === "discoveryId"))
    );
  if (value.kind === "stage-asset") return value.type === "image" || value.type === "audio";
  return value.kind === "scene"
    ? value.required === undefined || value.required === false
    : ["category", "character", "line", "choice"].includes(String(value.kind));
}
export function readItemCommandPackage(text: string): ItemCommandPackage {
  const file: unknown = JSON.parse(text);
  if (
    !object(file) ||
    file.kind !== "worldStudio.itemCommand" ||
    file.version !== 1 ||
    typeof file.source !== "string" ||
    !isItemCommand(file.command) ||
    !Array.isArray(file.references) ||
    !file.references.every(usableReference) ||
    new Set(file.references.map(referenceKey)).size !== file.references.length
  )
    throw Error("无法识别这个道具规则包。");
  return {
    kind: "worldStudio.itemCommand",
    version: 1,
    source: file.source,
    command: file.command,
    references: file.references,
  };
}
export function remapRuleFeedbackStage(stage: ItemFeedbackStage | undefined, asset: (id: string) => string) {
  if (!stage) return { stage: undefined, skipped: 0 };
  const cues = stage.cues.flatMap((cue) => {
    const replacements = new Map(itemFeedbackCueAssets(cue).map(({ id }) => [id, asset(id)]));
    return [...replacements.values()].some((id) => !id) ? [] : [remapStageCueAssets(cue, (id) => replacements.get(id)!)];
  });
  return { stage: cues.length ? { ...stage, cues } : undefined, skipped: stage.cues.length - cues.length };
}
export function withImportedRuleVariables(
  project: CanonicalProject,
  added: readonly JsonObject[],
): CanonicalProject {
  return added.length
    ? { ...project, variables: { ...project.variables, variables: [...project.variables.variables, ...added] } }
    : project;
}
function uniqueName(name: string, used: Set<string>, max: number) {
  let result = name.slice(0, max),
    index = 0;
  while (used.has(result)) {
    index++;
    const suffix = "（副本" + (index === 1 ? "" : index) + "）";
    result = name.slice(0, max - suffix.length) + suffix;
  }
  used.add(result);
  return result;
}
export function ruleItemCandidates(project: CanonicalProject, config: SharedInventory) {
  const used = new Set(config.items.flatMap((row) => [row.id, row.stock]));
  return sharedItemCandidates(project).filter((row) => {
    if (
      used.has(row.id) ||
      used.has(row.stock) ||
      !project.variables.variables.some(
        (variable) => variable.id === row.stock && variable.type === "number" && variable.scope === "story",
      )
    )
      return false;
    used.add(row.id);
    used.add(row.stock);
    return true;
  });
}
export function prepareItemCommandImport(
  bundle: ItemCommandPackage,
  project: CanonicalProject,
  config: SharedInventory,
  choices: Readonly<Record<string, string>>,
  fresh: (prefix: string) => string,
) {
  const lookup = new Map(bundle.references.map((row) => [referenceKey(row), row]));
  const result = new Map<string, string>();
  const source = bundle.command;
  const categories: SharedItemCategory[] = [...(config.categories ?? [])],
    items: SharedItem[] = [...config.items];
  const added: JsonObject[] = [];
  const ownItems = new Map(config.items.map((item) => [item.id, item]));
  const candidates = ruleItemCandidates(project, config);
  const categoryNames = new Set(categories.map((category) => category.name.trim()));
  const itemNames = new Set(items.map((item) => item.name.trim()));
  const variableNames = new Set(
    project.variables.variables.map((variable) => String(variable.name ?? "").trim()),
  );
  function mapped(kind: ItemRuleReference["kind"], id: string, required = true) {
    const key = kind + ":" + id;
    const reference = lookup.get(key);
    if (!reference) throw Error("规则包缺少「" + id + "」的引用信息。");
    const match = result.get(key);
    if (!match && required) throw Error("请对应「" + reference.name + "」。");
    return match ?? "";
  }
  for (const ref of bundle.references)
    if (ref.kind === "category") {
      const key = referenceKey(ref),
        choice = choices[key];
      if (choice === newReference) {
        const id = fresh("category_");
        categories.push({ id, name: uniqueName(ref.name.trim(), categoryNames, 48) });
        result.set(key, id);
      } else if (config.categories?.some((category) => category.id === choice) && choice)
        result.set(key, choice);
    }
  for (const ref of bundle.references)
    if (ref.kind === "item") {
      const key = referenceKey(ref),
        choice = choices[key];
      if (choice === newReference) {
        const id = fresh("item_");
        const seriesId = ref.seriesId && mapped("category", ref.seriesId);
        items.push({
          id,
          stock: "stock_" + id,
          discoveryId: fresh("seen_"),
          name: uniqueName(ref.name.trim(), itemNames, 100),
          limit: ref.limit,
          detail: ref.detail,
          ...(ref.archive ? { archive: ref.archive } : {}),
          ...(ref.inspection?.length ? { inspection: ref.inspection.map(point => ({ ...point })) } : {}),
          ...(ref.inspectionZoom ? { inspectionZoom: ref.inspectionZoom } : {}),
          ...(ref.inspectionMode ? { inspectionMode: ref.inspectionMode } : {}),
          ...(ref.inspectionBox ? { inspectionBox: structuredClone(ref.inspectionBox) } : {}),
          ...(ref.inspectionLayout ? { inspectionLayout: { ...ref.inspectionLayout } } : {}),
          ...(ref.durability ? { durability: ref.durability } : {}),
          ...(ref.carryAcrossRoutes ? { carryAcrossRoutes: true } : {}),
          image: "",
          categoryIds: [...new Set(ref.categories.map((id) => mapped("category", id)))],
          ...(seriesId ? { seriesId } : {}),
        });
        result.set(key, id);
      } else if (choice) {
        const original = candidates.find((row) => row.id === choice);
        if (ownItems.has(choice)) result.set(key, choice);
        else if (original) {
          const item = { ...original, discoveryId: fresh("seen_") };
          items.push(item);
          ownItems.set(item.id, item);
          itemNames.add(item.name.trim());
          result.set(key, item.id);
        }
      }
      if (ref.required && !result.has(key)) throw Error("请对应道具「" + ref.name + "」。");
    }
  for (const ref of bundle.references)
    if (ref.kind === "variable") {
      const key = referenceKey(ref),
        choice = choices[key];
      if (ref.itemId && ref.cell) {
        const item = items.find((row) => row.id === mapped("item", ref.itemId!, ref.required !== false));
        if (!item) continue;
        const imported = lookup.get("item:" + ref.itemId);
        if (ref.cell === "stock" && imported?.kind === "item" && imported.verified !== !!item.caseKey) {
          if (ref.required === false) continue;
          throw Error("「" + imported.name + "」的规则读取了原库存状态，请对应同类型库存。");
        }
        if (!item[ref.cell]) {
          if (ref.required === false) continue;
          throw Error("「" + item.name + "」没有可对应的取得记录。");
        }
        result.set(key, item[ref.cell]!);
      } else if (choice === newReference) {
        const id = fresh("rule_var_");
        added.push(
          createVariableEntity(
            id,
            uniqueName(ref.name.trim(), variableNames, 100),
            ref.type,
            ref.value,
            ref.scope,
          ),
        );
        result.set(key, id);
      } else if (
        choice &&
        project.variables.variables.some((row) => row.id === choice && row.type === ref.type)
      )
        result.set(key, choice);
    }
  for (const ref of bundle.references) {
    if (ref.kind !== "item" || (!ref.inspection?.length && !ref.inspectionViews?.length) || choices[referenceKey(ref)] !== newReference) continue;
    const item = items.find(row => row.id === mapped("item", ref.id))!;
    const mapInspectionFlag = (flag: string, required: boolean) => {
      const target = mapped("variable", flag, required);
      if (!target) return undefined;
      const variable = added.find(row => row.id === target) ?? project.variables.variables.find(row => row.id === target);
      if (!isSharedItemInspectionFlag(variable) && !items.some(row => row.discoveryId === target))
        throw Error("请将「" + ref.name + "」的检查点对应到本局开关。");
      return target;
    };
    const mapPoint = ({ discoveryFlag, visibleAfterFlag, tool, ...point }: SharedItemInspectionPoint) => {
      const record = discoveryFlag && mapInspectionFlag(discoveryFlag, !!tool);
      const reveal = visibleAfterFlag && mapInspectionFlag(visibleAfterFlag, true);
      const toolId = tool && mapped("item", tool.itemId);
      if (toolId && (toolId === item.id || !items.some(row => row.id === toolId && !row.profile)))
        throw Error("请为「" + ref.name + "」的检查点对应另一件道具。");
      return { ...point,
        ...(record ? { discoveryFlag: record } : {}),
        ...(reveal ? { visibleAfterFlag: reveal } : {}),
        ...(tool && toolId ? { tool: { ...tool, itemId: toolId } } : {}),
      };
    };
    if (ref.inspection?.length) item.inspection = ref.inspection.map(mapPoint);
    if (ref.inspectionViews?.length) item.inspectionViews = ref.inspectionViews.map(view => ({
      ...view, image: "", points: view.points.map(mapPoint),
    }));
  }
  const anchors = new Map(rehearsalAnchors(project).map((anchor) => [anchor.key, anchor]));
  for (const ref of bundle.references) {
    const key = referenceKey(ref),
      choice = choices[key];
    if (!choice) continue;
    if (
      (ref.kind === "scene" && project.scenes.some((scene) => scene.id === choice)) ||
      (ref.kind === "character" &&
        project.characters.characters.some((character) => character.id === choice)) ||
      (ref.kind === "stage-asset" && itemFeedbackStageAssetOptions(project, ref.type).some((asset) => (asset.assetId ?? asset.id) === choice)) ||
      ((ref.kind === "line" || ref.kind === "choice") &&
        anchors.has(choice) &&
        !!anchors.get(choice)?.optionId === (ref.kind === "choice"))
    )
      result.set(key, choice);
  }
  let unboundStageCues = 0;
  function remapStage(original: ItemFeedbackStage | undefined) {
    const { stage, skipped } = remapRuleFeedbackStage(original, (id) => mapped("stage-asset", id, false));
    unboundStageCues += skipped;
    return stage ? { stage } : {};
  }
  function remapRoute(route: ItemCommandRoute): ItemCommandRoute {
    return {
      ...route,
      itemId: route.itemId ? mapped("item", route.itemId) : "",
      ...(route.categoryId ? { categoryId: mapped("category", route.categoryId) } : {}),
      targetSceneId: route.targetSceneId ? mapped("scene", route.targetSceneId) : "",
      ...(route.outcomes
        ? {
            outcomes: route.outcomes.map(({ feedbackStage, ...outcome }) => {
              const { stage } = remapStage(feedbackStage);
              return {
                ...outcome,
                ...(outcome.onceVariableId ? {onceVariableId:mapped("variable",outcome.onceVariableId)} : {}),
                ...(stage ? { feedbackStage: stage } : {}),
                targetSceneId: outcome.destination === "scene" ? mapped("scene", outcome.targetSceneId) : "",
                conditions: outcome.conditions.map((row) => ({
                  ...row,
                  variableId: row.variableId === selectedItemDurability ? row.variableId : mapped("variable", row.variableId),
                })),
                effects: outcome.effects.map((row) =>
                  row.kind === "grant"
                    ? { ...row, itemId: mapped("item", row.itemId) }
                    : row.kind === "durability" ? row : { ...row, variableId: mapped("variable", row.variableId) },
                ),
              };
            }),
          }
        : {}),
    };
  }
  const origins = source.origins.flatMap((origin) => {
    const anchor = anchors.get(mapped("choice", itemCommandOptionAnchor(origin), false));
    return anchor ? [{ sceneId: anchor.sceneId, stepId: anchor.stepId, optionId: anchor.optionId }] : [];
  });
  const lines = (source.lines ?? []).flatMap((line) => {
    const anchor = anchors.get(mapped("line", itemCommandOptionAnchor(line), false));
    return anchor ? [{ sceneId: anchor.sceneId, stepId: anchor.stepId }] : [];
  });
  const id = fresh("command_");
  const targets = (source.targets ?? []).map((target) => {
    const { characterId, ...base } = target;
    const assigned = characterId ? mapped("character", characterId, false) : "";
    const sourceCharacter = characterId && lookup.get("character:" + characterId);
    const name =
      assigned && sourceCharacter && target.label === sourceCharacter.name
        ? String(
            project.characters.characters.find((row) => row.id === assigned)?.displayName ?? target.label,
          ).slice(0, 48)
        : target.label;
    return {
      ...base,
      label: name,
      ...(assigned ? { characterId: assigned } : {}),
      routes: target.routes.map(remapRoute),
    };
  });
  const sceneFeedback = source.sceneFeedback?.flatMap(({ stage, ...row }) => {
    const sceneId = mapped("scene", row.sceneId, false);
    if (!sceneId) return [];
    const feedback = { ...row, sceneId, ...remapStage(stage) };
    return hasItemFeedback(feedback) ? [feedback] : [];
  });
  const command: ItemCommand = {
    ...source,
    id,
    origins,
    lines,
    targets,
    routes: source.routes.map(remapRoute),
    ...(sceneFeedback ? { sceneFeedback } : {}),
  };
  const commands = [...(config.commands ?? []), command];
  const nextProject = withImportedRuleVariables(project, added);
  const issue = itemCommandProblem(nextProject, items, commands, categories);
  if (issue) throw Error(issue);
  const mappedCategories = new Set(
    bundle.references.filter((ref) => ref.kind === "category").map((ref) => result.get(referenceKey(ref))),
  );
  return {
    config: { ...config, commands, items, categories },
    command,
    variables: added,
    variableMappings: new Map(bundle.references.flatMap((ref) => {
      const id = ref.kind === "variable" ? result.get(referenceKey(ref)) : undefined;
      return id ? [[ref.id, id] as const] : [];
    })),
    stageAssetMappings: new Map(bundle.references.flatMap((ref) => {
      const id = ref.kind === "stage-asset" ? result.get(referenceKey(ref)) : undefined;
      return id ? [[ref.id, id] as const] : [];
    })),
    itemMappings: new Map(
      bundle.references.flatMap((ref) => {
        const id = ref.kind === "item" ? result.get(referenceKey(ref)) : undefined;
        return id ? [[ref.id, id] as const] : [];
      }),
    ),
    createdItems: items.length - config.items.length,
    createdCategories: categories.length - (config.categories?.length ?? 0),
    emptyCategories: categories
      .filter(
        (category) =>
          mappedCategories.has(category.id) && !items.some((item) => item.categoryIds?.includes(category.id)),
      )
      .map((category) => category.name),
    unbound: source.origins.length + (source.lines?.length ?? 0) - origins.length - lines.length,
    unboundFeedback: (source.sceneFeedback?.length ?? 0) - (sceneFeedback?.length ?? 0),
    unboundStageCues,
  };
}
