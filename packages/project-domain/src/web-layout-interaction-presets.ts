import type { JsonObject } from "./types";
import { isWebLayoutConditionGroup, type WebLayoutConditionGroup } from "./web-layout-component-conditions";
import { isWebLayoutInteraction, type WebLayoutInteraction } from "./web-layout-variable-actions";

export const WEB_LAYOUT_INTERACTION_PRESET_LIMIT = 32;
export type WebLayoutInteractionPreset =
  | (JsonObject & { readonly id: string; readonly name: string; readonly kind: "condition"; readonly group: WebLayoutConditionGroup })
  | (JsonObject & { readonly id: string; readonly name: string; readonly kind: "actions"; readonly interaction: WebLayoutInteraction });
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
export function isWebLayoutInteractionPresets(value: unknown): value is readonly WebLayoutInteractionPreset[] {
  return Array.isArray(value) && value.length <= WEB_LAYOUT_INTERACTION_PRESET_LIMIT && value.every(row => object(row) &&
    typeof row.id === "string" && /^interaction_[A-Za-z0-9_-]{1,48}$/u.test(row.id) && typeof row.name === "string" && !!row.name.trim() && row.name.length <= 60 &&
    (row.kind === "condition" ? Object.keys(row).sort().join(",") === "group,id,kind,name" && isWebLayoutConditionGroup(row.group) : row.kind === "actions" && Object.keys(row).sort().join(",") === "id,interaction,kind,name" && isWebLayoutInteraction(row.interaction))) &&
    new Set(value.map(row => row.id)).size === value.length && new Set(value.map(row => row.name.trim().toLocaleLowerCase())).size === value.length;
}
