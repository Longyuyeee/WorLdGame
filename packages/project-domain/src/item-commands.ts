import type { CanonicalProject, JsonObject, JsonValue } from "./types";
import { validItemCost, type ItemCost, compileItemOutcome, isItemOutcome, itemOutcomeProblem, type ItemOutcome } from "./item-outcomes";
import type { SharedItem, SharedItemCategory } from "./shared-items";
import { isItemBookAppearance, type ItemBookAppearance } from "./item-book-appearance";
import { isItemSceneFeedback, type ItemSceneFeedback } from "./item-feedback";
import { isItemArchiveNote } from "./item-archive-history";

export interface ItemCommandOrigin extends JsonObject {
  sceneId: string;
  stepId: string;
  optionId: string;
}
export interface ItemCommandLine extends JsonObject {
  sceneId: string;
  stepId: string;
}
export interface ItemCommandRoute extends JsonObject, ItemCost {
  itemId: string;
  categoryId?: string;
  targetSceneId: string;
  outcomes?: ItemOutcome[];
}
export interface ItemCommandTarget extends JsonObject {
  id: string;
  label: string;
  characterId?: string;
  inherit?: boolean;
  routes: ItemCommandRoute[];
}
export interface ItemCommand extends JsonObject {
  id: string;
  label: string;
  mode: "browse" | "submit";
  trigger: "option" | "menu";
  empty?: "open" | "disable" | "hide";
  origins: ItemCommandOrigin[];
  lines?: ItemCommandLine[];
  lineShortcut?: "Tab" | "r" | "i";
  targetLabel?: string;
  confirmLabel?: string;
  archiveNote?: string;
  book?: ItemBookAppearance;
  sceneFeedback?: ItemSceneFeedback[];
  targets?: ItemCommandTarget[];
  routes: ItemCommandRoute[];
}
const object = (v: unknown): v is JsonObject => !!v && typeof v === "object" && !Array.isArray(v);
const stable = (v: unknown): v is string => typeof v === "string" && /^[A-Za-z][A-Za-z0-9_.-]{0,127}$/u.test(v);
function validRoutes(routes: unknown): routes is ItemCommandRoute[] {
  return (
    Array.isArray(routes) &&
    routes.every(
      (route) =>
        object(route) &&
        (route.categoryId === undefined
          ? stable(route.itemId)
          : route.itemId === "" && stable(route.categoryId)) &&
        (route.targetSceneId === "" || stable(route.targetSceneId)) &&
        validItemCost(route.consume, route.consumeQuantity) &&
        (route.outcomes === undefined ||
          (Array.isArray(route.outcomes) && route.outcomes.every(isItemOutcome))),
    )
  );
}
export function itemCommandRouteKey(route: ItemCommandRoute) {
  return route.categoryId ? "category:" + route.categoryId : "item:" + route.itemId;
}
export function isItemCommand(v: unknown): v is ItemCommand {
  return (
    object(v) &&
    stable(v.id) &&
    typeof v.label === "string" &&
    !!v.label.trim() &&
    v.label.length <= 80 &&
    (v.mode === "browse" || v.mode === "submit") &&
    (v.trigger === "menu" || v.trigger === "option") &&
    (v.lineShortcut === undefined || v.lineShortcut === "Tab" || v.lineShortcut === "r" || v.lineShortcut === "i") &&
    (v.empty === undefined || v.empty === "open" || v.empty === "disable" || v.empty === "hide") &&
    Array.isArray(v.origins) &&
    v.origins.every((o) => object(o) && stable(o.sceneId) && stable(o.stepId) && stable(o.optionId)) &&
    (v.lines === undefined ||
      (Array.isArray(v.lines) &&
        v.lines.every((line) => object(line) && stable(line.sceneId) && stable(line.stepId)))) &&
    (v.targetLabel === undefined || (typeof v.targetLabel === "string" && v.targetLabel.length <= 48)) &&
    (v.confirmLabel === undefined || (typeof v.confirmLabel === "string" && v.confirmLabel.length <= 48)) &&
    (v.archiveNote === undefined || isItemArchiveNote(v.archiveNote)) &&
    (v.book === undefined || isItemBookAppearance(v.book)) &&
    (v.sceneFeedback === undefined ||
      (Array.isArray(v.sceneFeedback) &&
        v.sceneFeedback.length <= 40 &&
        v.sceneFeedback.every(isItemSceneFeedback))) &&
    validRoutes(v.routes) &&
    (v.targets === undefined ||
      (Array.isArray(v.targets) &&
        v.targets.every(
          (target) =>
            object(target) &&
            stable(target.id) &&
            typeof target.label === "string" &&
            !!target.label.trim() &&
            target.label.length <= 48 &&
            (target.characterId === undefined || stable(target.characterId)) &&
            (target.inherit === undefined || typeof target.inherit === "boolean") &&
            validRoutes(target.routes),
        )))
  );
}
export function commandOriginKey(o: ItemCommandOrigin) {
  return JSON.stringify([o.sceneId, o.stepId, o.optionId]);
}
export function itemCommandProblem(
  project: CanonicalProject,
  items: readonly SharedItem[],
  commands: readonly ItemCommand[],
  categories: readonly SharedItemCategory[] = [],
) {
  const ids = new Set<string>(),
    origins = new Set<string>(),
    menuSteps = new Set<string>();
  const itemsById = new Map(items.map((i) => [i.id, i])),
    scenes = new Set(project.scenes.map((s) => s.id));
  const categoryIds = new Set(categories.map((category) => category.id));
  const characters = new Set(project.characters.characters.map((character) => character.id));
  for (const c of commands) {
    if (!isItemCommand(c)) return "请填写有效的命令文字和入口。";
    if (ids.has(c.id)) return "命令编号重复。";
    if (c.sceneFeedback) {
      const responseScenes = new Set(c.sceneFeedback.map((row) => row.sceneId));
      if (responseScenes.size !== c.sceneFeedback.length) return "请给每条反馈选择不同的回应场景。";
    }
    ids.add(c.id);
    if (!c.origins.length && !c.lines?.length) return "「" + c.label + "」需要至少一个选项或语句。";
    for (const line of c.lines ?? []) {
      if (c.trigger !== "menu") return "绑定普通对白时，选择原阅读菜单作为入口。";
      const step = project.scripts[line.sceneId]?.statements.find((row) => row.id === line.stepId);
      if (step?.kind !== "dialogue" && step?.kind !== "narration")
        return "绑定的对白或旁白已移除，请重新选择。";
      const key = JSON.stringify([line.sceneId, line.stepId]);
      if (menuSteps.has(key)) return "每句对白只能为阅读菜单绑定一个道具命令。";
      menuSteps.add(key);
    }
    for (const o of c.origins) {
      const choice = project.scripts[o.sceneId]?.statements.find((s) => s.id === o.stepId);
      if (
        choice?.kind !== "choice" ||
        !Array.isArray(choice.options) ||
        !choice.options.some((v) => object(v) && v.id === o.optionId)
      )
        return "「" + c.label + "」的原有选项已移除，请重新绑定。";
      const key = commandOriginKey(o);
      if (origins.has(key)) return "同一个剧情选项只能采用一个命令。";
      origins.add(key);
      const menuKey = JSON.stringify([o.sceneId, o.stepId]);
      if (c.trigger === "menu") {
        if (menuSteps.has(menuKey)) return "同一处剧情的阅读菜单只能承接一个命令。";
        menuSteps.add(menuKey);
      }
    }
    const targetIds = new Set<string>(),
      labels = new Set<string>();
    for (const target of c.targets ?? []) {
      if (targetIds.has(target.id) || labels.has(target.label.trim()))
        return "同一命令的使用对象需要不同的名称。";
      if (target.characterId && !characters.has(target.characterId))
        return "使用对象关联的角色已移除，请重新选择。";
      if (c.mode === "submit" && !target.routes.length && (target.inherit === false || !c.routes.length))
        return "请为「" + target.label + "」配置道具规则，或允许使用通用规则。";
      targetIds.add(target.id);
      labels.add(target.label.trim());
    }
    if (c.mode === "submit" && !c.routes.length && !targetIds.size)
      return "请给「" + c.label + "」至少选择一件道具或一个分类。";
    for (const routes of [c.routes, ...(c.targets ?? []).map((target) => target.routes)]) {
      const seen = new Set<string>();
      for (const route of routes) {
        const key = itemCommandRouteKey(route);
        if (
          seen.has(key) ||
          (route.categoryId ? !categoryIds.has(route.categoryId) : !itemsById.has(route.itemId))
        )
          return "「" + c.label + "」的道具规则缺失或重复。";
        if (route.targetSceneId && !scenes.has(route.targetSceneId))
          return "「" + c.label + "」的回应场景已移除。";
        if (itemsById.get(route.itemId)?.profile && (route.consume || route.outcomes?.some(outcome => outcome.consume)))
          return "人物档案可用于出示，请关闭消耗设置。";
        if (!route.outcomes && route.consume && route.consumeQuantity !== undefined) {
          const categoryId = route.categoryId;
          const candidates = categoryId ? items.filter(item => !item.profile && item.categoryIds?.includes(categoryId))
            : items.filter(item => item.id === route.itemId);
          if (!candidates.some(item => (item.caseKey ? 1 : item.limit) >= route.consumeQuantity!))
            return "「" + c.label + "」的扣除数量超过可选道具的持有上限。";
        }
        if (route.outcomes) {
          const issue = itemOutcomeProblem(project, items, route.outcomes, !!c.lines?.length, route);
          if (issue) return issue;
        }
        seen.add(key);
      }
    }
  }
  return null;
}
export function commandAtChoice(commands: readonly ItemCommand[], scene: string, step: string) {
  const actions = new Map<string, ItemCommand>();
  for (const command of commands)
    for (const o of command.origins)
      if (o.sceneId === scene && o.stepId === step) actions.set(o.optionId, command);
  return actions;
}
// Scope wins first. Within a scope, an exact item overrides any matching category.
export function itemCommandRoutesForTarget(
  command: ItemCommand,
  items: readonly SharedItem[],
  targetId?: string,
) {
  const target = command.targets?.find((row) => row.id === targetId);
  const resolved = new Map<string, ItemCommandRoute>();
  if (command.targets?.length ? !target : targetId !== undefined) return resolved;
  function match(rules: readonly ItemCommandRoute[], item: SharedItem) {
    return (
      rules.find((rule) => rule.itemId === item.id) ??
      (!item.profile ? rules.find((rule) => rule.categoryId && item.categoryIds?.includes(rule.categoryId)) : undefined)
    );
  }
  for (const item of items) {
    const route =
      (target && match(target.routes, item)) ??
      (target?.inherit === false ? undefined : match(command.routes, item));
    if (route) resolved.set(item.id, route);
  }
  return resolved;
}
export function itemCommandHasHeldItems(
  command: ItemCommand,
  items: readonly SharedItem[],
  held: (item: SharedItem) => boolean,
) {
  const available = items.filter(held);
  const targetIds = command.targets?.length ? command.targets.map((target) => target.id) : [undefined];
  return targetIds.some((targetId) => itemCommandRoutesForTarget(command, available, targetId).size > 0);
}
export function compileItemCommand(
  command: ItemCommand,
  optionId: string,
  items: ReadonlyMap<string, SharedItem>,
): JsonObject {
  const targets = command.targets?.length ? command.targets.map((target) => target.id) : [undefined];
  // Preserve the compiled route order for projects with exact rules only.
  const catalog =
    !command.targets?.length && !command.routes.some((route) => route.categoryId)
      ? command.routes.flatMap((route) => items.get(route.itemId) ?? [])
      : [...items.values()];
  return {
    commandId: command.id,
    optionId,
    mode: command.mode,
    empty: command.empty ?? "open",
    ...(command.archiveNote?.trim() ? { archiveNote: command.archiveNote.trim() } : {}),
    routes: targets.flatMap((targetId) =>
      [...itemCommandRoutesForTarget(command, catalog, targetId)].map(([itemId, route]) => {
        const item = items.get(itemId)!;
        return {
          itemId,
          stock: item.stock,
          caseState: !!item.caseKey,
          targetSceneId: route.targetSceneId,
          consume: route.consume,
          ...(route.consumeQuantity !== undefined ? {consumeQuantity:route.consumeQuantity} : {}),
          ...(targetId ? { targetId } : {}),
          ...(route.outcomes
            ? { outcomes: route.outcomes.map((outcome) => compileItemOutcome(outcome, items)) }
            : {}),
        };
      }),
    ),
  };
}
export function itemCommandTargets(commands: JsonValue | undefined, optionId: string): string[] | undefined {
  if (!Array.isArray(commands)) return;
  const c = commands.find((c) => object(c) && c.optionId === optionId);
  if (!object(c)) return;
  if (c.mode === "browse") return [];
  return Array.isArray(c.routes)
    ? c.routes
        .filter(object)
        .flatMap((route) =>
          Array.isArray(route.outcomes)
            ? route.outcomes
                .filter(object)
                .flatMap((outcome) =>
                  outcome.destination === "stay"
                    ? []
                    : [outcome.destination === "scene" ? String(outcome.targetSceneId) : ""],
                )
            : [String(route.targetSceneId)],
        )
    : [];
}
