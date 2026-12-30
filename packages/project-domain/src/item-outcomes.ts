import type { SharedItem } from "./shared-items";
import type { CanonicalProject, JsonObject } from "./types";
import { isItemFeedbackLook, replyPosesFitDialogue, type ItemFeedbackLook } from "./item-feedback";
import { isItemFeedbackStage, type ItemFeedbackStage } from "./item-feedback-stage";
import { isItemArchiveNote } from "./item-archive-history";
import { changeItemDurability, itemDurabilityMax, itemDurabilityVariableId, selectedItemDurability } from "./item-durability";

type Scalar = string | number | boolean;
export type ItemComparison = "eq" | "ne" | "lt" | "lte" | "gt" | "gte";
export interface ItemUseCondition extends JsonObject {
  variableId: string;
  compare: ItemComparison;
  value: Scalar;
}
export type ItemUseEffect =
  | (JsonObject & { kind: "set"; variableId: string; value: Scalar })
  | (JsonObject & { kind: "add"; variableId: string; value: number; min?: number; max?: number })
  | (JsonObject & { kind: "durability"; amount: number })
  | (JsonObject & { kind: "grant"; itemId: string; amount: number });

export interface ItemCost {
  consume: boolean;
  consumeQuantity?: number;
}

export function validItemCost(consume: unknown, quantity: unknown): boolean {
  return typeof consume === "boolean" && (quantity === undefined ||
    (consume && typeof quantity === "number" && Number.isSafeInteger(quantity) && quantity >= 1 && quantity <= 999999));
}

// Old rules with only consume=true cost one unit. A case item's state 2 means
// verified, never two units. Callers supply the number of physical items.
export function quoteItemUse(
  rule: ItemCost & { onceVariableId?: string },
  held: number,
  values: Readonly<Record<string, unknown>>,
) {
  const count = rule.consume ? rule.consumeQuantity ?? 1 : 0;
  const marker = rule.onceVariableId;
  const problem = !validItemCost(rule.consume, rule.consumeQuantity) || !Number.isSafeInteger(held) || held < 0
    ? "扣除数量或库存无效。"
    : marker && typeof values[marker] !== "boolean" ? "完成标记不可用。"
    : marker && values[marker] ? "已经完成，本次不再扣除。"
    : held < 1 ? "当前没有持有这件道具。"
    : held < count ? "需要 " + count + " 件，持有 " + held + " 件，还差 " + (count - held) + " 件。" : "";
  const completed = !!marker && values[marker] === true;
  const shortage = held > 0 && held < count && !completed && (!marker || values[marker] === false);
  return { count, problem, completed, shortage, after: problem ? held : held - count };
}

export interface ItemOutcome extends JsonObject, ItemCost {
  conditions: ItemUseCondition[];
  effects: ItemUseEffect[];
  onceVariableId?: string;
  destination: "stay" | "option" | "scene";
  targetSceneId: string;
  feedback: string;
  archiveNote?: string;
  feedbackLook?: ItemFeedbackLook;
  feedbackStage?: ItemFeedbackStage;
}

const object = (value: unknown): value is JsonObject =>
  !!value && typeof value === "object" && !Array.isArray(value);
const scalar = (value: unknown): value is Scalar =>
  typeof value === "boolean" ||
  (typeof value === "string" && value.length <= 200) ||
  Number.isSafeInteger(value);
const comparisons = new Set(["eq", "ne", "lt", "lte", "gt", "gte"]);
export function isItemUseCondition(row: unknown): row is ItemUseCondition {
  return object(row) && typeof row.variableId === "string" && typeof row.compare === "string" &&
    comparisons.has(row.compare) && scalar(row.value) && (row.variableId !== selectedItemDurability || typeof row.value === "number");
}
export function isItemOutcome(value: unknown): value is ItemOutcome {
  if (
    !object(value) ||
    !validItemCost(value.consume, value.consumeQuantity) ||
    (value.onceVariableId !== undefined && (typeof value.onceVariableId !== "string" ||
      !/^[A-Za-z][A-Za-z0-9_.-]{0,127}$/u.test(value.onceVariableId))) ||
    typeof value.targetSceneId !== "string" ||
    !["stay", "option", "scene"].includes(String(value.destination)) ||
    typeof value.feedback !== "string" ||
    value.feedback.length > 220 ||
    (value.archiveNote !== undefined && !isItemArchiveNote(value.archiveNote)) ||
    (value.feedbackLook !== undefined && !isItemFeedbackLook(value.feedbackLook)) ||
    (value.feedbackStage !== undefined && !isItemFeedbackStage(value.feedbackStage)) ||
    !replyPosesFitDialogue(value.feedbackStage, value.feedbackLook) ||
    !Array.isArray(value.conditions) ||
    !Array.isArray(value.effects)
  )
    return false;
  return (
    value.conditions.every(isItemUseCondition) &&
    value.effects.every(
      (row) =>
        object(row) &&
        (row.kind === "grant"
          ? typeof row.itemId === "string" && Number.isSafeInteger(row.amount) && Number(row.amount) > 0
          : row.kind === "durability" ? typeof row.amount === "number" && Number.isSafeInteger(row.amount) && row.amount !== 0 && Math.abs(row.amount) <= itemDurabilityMax
          : typeof row.variableId === "string" &&
            ((row.kind === "set" && scalar(row.value)) ||
              (row.kind === "add" &&
                Number.isSafeInteger(row.value) &&
                (row.min === undefined || Number.isSafeInteger(row.min)) &&
                (row.max === undefined || Number.isSafeInteger(row.max)) &&
                !(typeof row.min === "number" && typeof row.max === "number" && row.min > row.max)))),
    )
  );
}
export function itemOutcomeProblem(
  project: CanonicalProject,
  items: readonly SharedItem[],
  outcomes: readonly ItemOutcome[],
  onLine: boolean,
  route?: { itemId: string; categoryId?: string },
) {
  if (
    outcomes.length === 0 ||
    outcomes.at(-1)?.conditions.length ||
    outcomes.slice(0, -1).some((outcome) => !outcome.conditions.length)
  )
    return "请把无条件的默认结果放在最后。";
  const variables = new Map(project.variables.variables.map((variable) => [variable.id, variable.type]));
  const candidates = route ? items.filter((item) =>
    route.categoryId ? !item.profile && item.categoryIds?.includes(route.categoryId) : item.id === route.itemId) : items;
  const hasDurability = candidates.some((item) => item.durability);
  const someWithoutDurability = candidates.some((item) => !item.durability);
  const reserved = new Set(items.flatMap((item) => [item.stock, item.discoveryId, item.archivedVerificationId, item.archiveHistoryId, itemDurabilityVariableId(item.stock)]));
  for (const outcome of outcomes) {
    if (!isItemOutcome(outcome)) return "请检查条件、数值范围和反馈。";
    if (outcome.consume && candidates.length && !candidates.some(item => !item.profile && (item.caseKey ? 1 : item.limit) >= (outcome.consumeQuantity ?? 1)))
      return "扣除数量超过了可选道具的持有上限。";
    if (outcome.onceVariableId) {
      const marker = project.variables.variables.find(row => row.id === outcome.onceVariableId);
      if (!marker || marker.type !== "boolean" || marker.scope !== "story" || reserved.has(outcome.onceVariableId))
        return "请选择本局故事中的开关作为完成标记。";
      if (outcome.effects.some(effect => effect.kind === "set" && effect.variableId === outcome.onceVariableId))
        return "结果会自动开启完成标记，请移除重复写入该开关的效果。";
    }
    if (outcome.destination === "option" && onLine) return "绑定对白的命令请用「停在当前处」或选择回应场景。";
    if (outcome.destination === "scene" && !project.scenes.some((scene) => scene.id === outcome.targetSceneId))
      return "请为跳转结果选择回应场景。";
    for (const condition of outcome.conditions) {
      if (condition.variableId === selectedItemDurability && !hasDurability) return "此道具规则需要先启用独立耐久。";
      const type = condition.variableId === selectedItemDurability ? "number" : variables.get(condition.variableId);
      if (type !== typeof condition.value || (type !== "number" && !["eq", "ne"].includes(condition.compare)))
        return "条件必须使用对应类型的剧情变量。";
    }
    for (const effect of outcome.effects) {
      if (effect.kind === "grant") {
        const item = items.find((row) => row.id === effect.itemId);
        if (!item || effect.amount > item.limit) return "发放的道具须存在，数量须在道具上限内。";
      } else if (effect.kind === "durability") {
        if (!hasDurability) return "此道具规则需要先启用独立耐久。";
        if (someWithoutDurability && !outcome.conditions.some((condition) => condition.variableId === selectedItemDurability))
          return "分类包含没有耐久的道具。请为此结果添加耐久条件，或把效果设在单件规则里。";
      } else if (reserved.has(effect.variableId) || variables.get(effect.variableId) !== typeof effect.value) {
        return "请选择类型匹配的变量，库存请通过消耗或给予修改。";
      }
    }
  }
  return null;
}
export function itemUseConditionsMatch(conditions: readonly ItemUseCondition[], values: Readonly<Record<string, unknown>>, durability?: number) {
  return conditions.every((condition) => {
    const current = condition.variableId === selectedItemDurability ? durability : values[condition.variableId];
    if (typeof current !== typeof condition.value) return false;
    if (condition.compare === "eq") return current === condition.value;
    if (condition.compare === "ne") return current !== condition.value;
    if (typeof current !== "number" || typeof condition.value !== "number") return false;
    switch (condition.compare) {
      case "lt":
        return current < condition.value;
      case "lte":
        return current <= condition.value;
      case "gt":
        return current > condition.value;
      case "gte":
        return current >= condition.value;
    }
  });
}
export function itemOutcomeMatches(outcome: ItemOutcome, values: Readonly<Record<string, unknown>>, durability?: number) {
  return itemUseConditionsMatch(outcome.conditions, values, durability);
}
export function matchingItemOutcome<T extends ItemOutcome>(
  outcomes: readonly T[],
  values: Readonly<Record<string, unknown>>,
  durability?: number,
): T | undefined {
  return outcomes.find((outcome) => itemOutcomeMatches(outcome, values, durability));
}

export function itemOutcomeDurability(outcome: ItemOutcome | undefined, value: number, maximum: number) {
  return outcome?.effects.reduce((points, effect) => effect.kind === "durability" ? changeItemDurability(points, effect.amount, maximum) : points, value) ?? value;
}

export function compileItemOutcome(outcome: ItemOutcome, items: ReadonlyMap<string, SharedItem>): JsonObject {
  return {
    ...outcome,
    effects: outcome.effects.map((effect) => {
      if (effect.kind !== "grant") return effect;
      const item = items.get(effect.itemId)!;
      return { ...effect, stock: item.stock, limit: item.limit, caseState: !!item.caseKey };
    }),
  };
}
