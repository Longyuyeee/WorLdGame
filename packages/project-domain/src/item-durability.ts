import { sha256 } from "./sha256";
import type { JsonObject } from "./types";

export const itemDurabilityMax = 9999;
export const selectedItemDurability = "$itemDurability";
export const itemDurabilityVariableId = (stock: string) => `durability_${sha256(stock).slice(0, 24)}`;

export interface ItemDurability extends JsonObject {
  label: string;
  maximum: number;
  initial: number;
  resetOnAcquire: boolean;
  empty: string;
}

export const defaultItemDurability: ItemDurability = {
  label: "耐久", maximum: 3, initial: 3, resetOnAcquire: true, empty: "已耗尽",
};

export function isItemDurability(value: unknown): value is ItemDurability {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const rule = value as Record<string, unknown>;
  return typeof rule.label === "string" && !!rule.label.trim() && rule.label.length <= 24 &&
    typeof rule.empty === "string" && rule.empty.length <= 80 && typeof rule.resetOnAcquire === "boolean" &&
    typeof rule.maximum === "number" && Number.isSafeInteger(rule.maximum) && rule.maximum >= 1 && rule.maximum <= itemDurabilityMax &&
    typeof rule.initial === "number" && Number.isSafeInteger(rule.initial) && rule.initial >= 0 && rule.initial <= rule.maximum;
}

export function itemDurabilityValue(rule: Pick<ItemDurability, "initial" | "maximum">, value: unknown) {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? Math.min(value, rule.maximum) : rule.initial;
}

export function changeItemDurability(value: number, delta: number, maximum: number) {
  return Math.min(maximum, Math.max(0, value + delta));
}
