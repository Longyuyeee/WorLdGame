import type { CanonicalProject, JsonObject } from "./types";

export interface ActivityCost extends JsonObject {
  variable: string;
  name: string;
  icon: string;
  amount: number | string;
  sourcePlace?: string;
}

export function isActivityCostList(value: unknown): value is ActivityCost[] {
  if (!Array.isArray(value)) return false;
  const seen = new Set<string>();
  return value.every(row => {
    if (!row || typeof row.variable !== "string" || !row.variable || seen.has(row.variable) ||
        (row.sourcePlace !== undefined && (typeof row.sourcePlace !== "string" || !row.sourcePlace.trim())) ||
        typeof row.name !== "string" || !row.name.trim() || typeof row.icon !== "string") return false;
    seen.add(row.variable);
    return typeof row.amount === "string" ? !!row.amount.trim() : Number.isSafeInteger(row.amount) && row.amount > 0;
  });
}

export function activityCostProblem(project: CanonicalProject, costs: readonly ActivityCost[]): string | undefined {
  if (!isActivityCostList(costs)) return "请为每项资源填写名称、不同的扣除变量和正整数数量。";
  const numeric = new Set(project.variables.variables.filter(v => v.type === "number").map(v => v.id));
  if (costs.some(cost => !numeric.has(cost.variable) || typeof cost.amount === "string" && !numeric.has(cost.amount)))
    return "资源数量和浮动价格需要选择工程中的数值变量。";
}

export function quoteActivityCosts(costs: readonly ActivityCost[], values: Readonly<Record<string, unknown>>) {
  return costs.map(cost => {
    const amount = typeof cost.amount === "number" ? cost.amount : values[cost.amount];
    const held = values[cost.variable];
    const required = typeof amount === "number" && Number.isSafeInteger(amount) && amount >= 0 ? amount : null;
    const balance = typeof held === "number" && Number.isFinite(held) ? held : null;
    return { ...cost, required, balance, affordable: required !== null && balance !== null && balance >= required };
  });
}

export type ActivityCostQuote = ReturnType<typeof quoteActivityCosts>[number];
export function activityCostShortage(row: ActivityCostQuote): string {
  return row.required === null || row.balance === null ? row.name + "数量不可用" :
    row.name + "还差 " + Math.max(0, row.required - row.balance);
}
