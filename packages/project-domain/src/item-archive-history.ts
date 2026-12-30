import { itemDurabilityMax } from "./item-durability";

export const itemArchiveHistoryModes = ["off", "changes", "all"] as const;
export type ItemArchiveHistoryMode = (typeof itemArchiveHistoryModes)[number];
export const itemArchiveHistoryKinds = ["acquired", "verified", "removed", "kept", "worn", "restored"] as const;
export type ItemArchiveHistoryKind = (typeof itemArchiveHistoryKinds)[number];
export const itemArchiveNoteLimit = 100;
export const itemArchiveTimeLimit = 80;
export const itemArchiveTimeToken = "{时间}";
const entriesPerGroup = 4;
const maxSerializedLength = 12_000;
export type ItemArchiveTime = number | string;

export interface ItemArchiveHistoryEntry {
  readonly order: number;
  readonly kind: ItemArchiveHistoryKind;
  readonly quantity?: number;
  readonly note?: string;
  readonly time?: ItemArchiveTime;
  readonly durability?: { readonly before: number; readonly after: number };
}

export function isItemArchiveNote(value: unknown): value is string {
  return typeof value === "string" && value.length <= itemArchiveNoteLimit;
}

export function itemArchiveTimeValue(value: unknown): ItemArchiveTime | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") return value.replace(/\s+/gu, " ").trim().slice(0, itemArchiveTimeLimit).trimEnd() || undefined;
}

export function isItemArchiveTimeFormat(value: unknown): value is string {
  return typeof value === "string" && value.length <= itemArchiveTimeLimit && value.includes(itemArchiveTimeToken);
}

export function formatItemArchiveTime(value: ItemArchiveTime, format: string) {
  return format.replaceAll(itemArchiveTimeToken, () => String(value));
}

export function readItemArchiveHistory(value: unknown): ItemArchiveHistoryEntry[] {
  if (typeof value !== "string" || !value || value.length > maxSerializedLength) return [];
  try {
    const rows: unknown = JSON.parse(value);
    if (!Array.isArray(rows) || rows.length > entriesPerGroup * 2) return [];
    return rows.filter((entry): entry is ItemArchiveHistoryEntry => entry && typeof entry === "object" &&
      Number.isSafeInteger(entry.order) && entry.order > 0 && itemArchiveHistoryKinds.includes(entry.kind) &&
      (entry.quantity === undefined || Number.isSafeInteger(entry.quantity) && entry.quantity > 0) &&
      (entry.note === undefined || isItemArchiveNote(entry.note)) &&
      (entry.durability === undefined || entry.durability && typeof entry.durability === "object" &&
        [entry.durability.before, entry.durability.after].every((points) => Number.isSafeInteger(points) && points >= 0 && points <= itemDurabilityMax)) &&
      (entry.time === undefined || itemArchiveTimeValue(entry.time) === entry.time));
  } catch {
    return [];
  }
}

export function appendItemArchiveHistory(value: unknown, event: Omit<ItemArchiveHistoryEntry, "order">): string {
  const history = readItemArchiveHistory(value);
  const order = (history[0]?.order ?? 0) + 1;
  const sameGroup = (entry: ItemArchiveHistoryEntry) => (entry.kind === "kept") === (event.kind === "kept");
  let remaining = entriesPerGroup - 1;
  return JSON.stringify([{ ...event, order }, ...history.filter((entry) => !sameGroup(entry) || remaining-- > 0)]);
}
