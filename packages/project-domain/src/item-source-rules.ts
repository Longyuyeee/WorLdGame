import { isItemUseCondition, itemUseConditionsMatch, type ItemUseCondition } from "./item-outcomes";
import type { JsonObject } from "./types";
import type { ItemSourceStatus } from "./item-source-feedback";

export interface ItemSourceRules extends JsonObject {
  conditions?: ItemUseCondition[];
  cycleVariableId?: string;
  capacity?: "partial" | "all";
}

export function isItemSourceRules(input: unknown): input is ItemSourceRules {
  if (!input || typeof input !== "object" || Array.isArray(input)) return false;
  const { conditions, cycleVariableId, capacity } = input as ItemSourceRules;
  return Object.keys(input).every((key) => ["conditions", "cycleVariableId", "capacity"].includes(key)) &&
    (conditions === undefined || Array.isArray(conditions) && conditions.length <= 12 && Array.from(conditions).every(isItemUseCondition)) &&
    (cycleVariableId === undefined || typeof cycleVariableId === "string" && /^[a-z][a-z0-9_.-]{0,127}$/iu.test(cycleVariableId)) &&
    (capacity === undefined || capacity === "partial" || capacity === "all");
}

export function itemSourceRuleProblem(rules: ItemSourceRules | undefined, variables: ReadonlyMap<string, unknown>) {
  if (rules === undefined) return null;
  if (!isItemSourceRules(rules)) return "领取条件、周期变量或容量设置无效。";
  if (rules.cycleVariableId && !["boolean", "number", "string"].includes(String(variables.get(rules.cycleVariableId))))
    return "请选择存在的补货周期变量。";
  for (const row of rules.conditions ?? []) {
    const type = variables.get(row.variableId);
    if (type !== typeof row.value || type !== "number" && row.compare !== "eq" && row.compare !== "ne")
      return "领取条件须使用类型匹配的变量和比较方式。";
  }
  return null;
}

export function itemSourceCycleKey(value: unknown): string | undefined {
  if (typeof value === "boolean" || typeof value === "string" || typeof value === "number" && Number.isFinite(value))
    return JSON.stringify(value);
  return undefined;
}

export function planItemSourceGrant({ held, amount, limit, caseState, once, claimed, lastCycle, rules, values }: {
  held: number;
  amount: number;
  limit: number;
  caseState: boolean;
  once: boolean;
  claimed: boolean;
  lastCycle?: string | undefined;
  rules?: ItemSourceRules | undefined;
  values: Readonly<Record<string, unknown>>;
}) {
  const cycle = rules?.cycleVariableId ? itemSourceCycleKey(values[rules.cycleVariableId]) : undefined;
  const record = (status: ItemSourceStatus, after = held, grant = 0, recordClaim = false) =>
    ({ status, after, grant, recordClaim, cycle });
  if ((rules?.cycleVariableId && cycle === undefined) || !itemUseConditionsMatch(rules?.conditions ?? [], values))
    return record("condition");
  if (once && claimed || cycle !== undefined && cycle === lastCycle) return record("claimed");
  const space = Math.max(0, (caseState ? 1 : limit) - held);
  const grant = rules?.capacity === "all" && space < amount ? 0 : Math.min(space, amount);
  // Old once-per-playthrough sources record the visit even when already full.
  const recordClaim = (once || cycle !== undefined) && (grant > 0 || rules?.capacity === undefined && cycle === undefined);
  return grant ? record("granted", held + grant, grant, recordClaim) : record("capacity", held, 0, recordClaim);
}
