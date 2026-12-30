import { isStoredItemFeedbackCue, type ItemFeedbackCue, type StoredItemFeedbackCue } from "./item-feedback";
import type { JsonObject } from "./types";

export const itemSourceFeedbackStatuses = ["granted", "condition", "capacity", "claimed"] as const;
export type ItemSourceStatus = (typeof itemSourceFeedbackStatuses)[number];
export type ItemSourceFeedback = JsonObject & Partial<Record<ItemSourceStatus, StoredItemFeedbackCue>>;
export interface ItemSourceFeedbackReceipt {
  readonly sourceId: string;
  readonly status: ItemSourceStatus;
  readonly granted: number;
  readonly holding: number;
}

export function isItemSourceStatus(value: unknown): value is ItemSourceStatus {
  return itemSourceFeedbackStatuses.some(status => status === value);
}
export function isItemSourceFeedback(value: unknown): value is ItemSourceFeedback {
  return !!value && typeof value === "object" && !Array.isArray(value) &&
    Object.entries(value).every(([key, cue]) => isItemSourceStatus(key) && isStoredItemFeedbackCue(cue));
}
export function isItemSourceFeedbackReceipt(value: unknown): value is ItemSourceFeedbackReceipt {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const row = value as ItemSourceFeedbackReceipt;
  return Object.keys(row).sort().join() === "granted,holding,sourceId,status" &&
    typeof row.sourceId === "string" && /^[a-z][a-z0-9_.-]{0,127}$/iu.test(row.sourceId) && isItemSourceStatus(row.status) &&
    Number.isSafeInteger(row.granted) && row.granted >= 0 && row.granted <= 999999 &&
    Number.isSafeInteger(row.holding) && row.holding >= row.granted && (row.status === "granted") === (row.granted > 0);
}

export function formatItemSourceFeedback(cue: ItemFeedbackCue, itemName: string, values: Pick<ItemSourceFeedbackReceipt, "granted" | "holding">): ItemFeedbackCue {
  const tokens: Readonly<Record<string, string>> = { 道具: itemName, 发放数量: String(values.granted), 持有数量: String(values.holding) };
  const replace = (text: string) => text.replace(/\{(道具|发放数量|持有数量)\}/gu, (_, token: string) => tokens[token]!);
  const look = cue.look;
  return { ...cue, message: replace(cue.message), ...(look ? { look: { ...look,
    ...(look.title ? { title: replace(look.title) } : {}),
    ...(look.dialogue ? { dialogue: { ...look.dialogue, replies: look.dialogue.replies.map(row => ({ ...row, text: replace(row.text) })) } } : {}),
  } } : {}) };
}
