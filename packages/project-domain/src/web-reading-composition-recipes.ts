import type { JsonObject } from "./types";
import { WEB_READING_PART_FIELDS, type WebReadingPartField } from "./web-reading-part-reuse";

export interface WebReadingCompositionTimeScale extends JsonObject { readonly offsets: number; readonly entrance: number; readonly hold: number; readonly exit: number; }
export interface WebReadingCompositionTimeOverride extends JsonObject { readonly offsets?: number; readonly entrance?: number; readonly hold?: number; readonly exit?: number; }
export const DEFAULT_WEB_READING_COMPOSITION_TIME_SCALE: WebReadingCompositionTimeScale = { offsets: 100, entrance: 100, hold: 100, exit: 100 };
export const WEB_READING_COMPOSITION_TIME_SCALE_PARTS = { offsets: "组间时间", entrance: "入场节奏", hold: "整组停留", exit: "退出节奏" } as const;
export function isWebReadingCompositionTimeScale(value: unknown): value is WebReadingCompositionTimeScale {
  return record(value) && Object.keys(value).length === 4 && Object.keys(WEB_READING_COMPOSITION_TIME_SCALE_PARTS).every(key => Number.isInteger(value[key]) && Number(value[key]) >= 50 && Number(value[key]) <= 200);
}
export function isWebReadingCompositionTimeOverride(value: unknown): value is WebReadingCompositionTimeOverride {
  return record(value) && Object.keys(value).length > 0 && Object.keys(value).every(key => Object.hasOwn(WEB_READING_COMPOSITION_TIME_SCALE_PARTS, key) && Number.isInteger(value[key]) && Number(value[key]) >= 50 && Number(value[key]) <= 200);
}
export function isWebReadingCompositionTimeOverrides(value: unknown): value is readonly (WebReadingCompositionTimeOverride | null)[] {
  return Array.isArray(value) && value.length > 0 && value.length <= 24 && [...value].every(row => row === null || isWebReadingCompositionTimeOverride(row)) && value.some(row => row !== null);
}
interface RecipeBase extends JsonObject { readonly id: string; readonly name: string; readonly version: 1; readonly indices: readonly number[]; readonly fields: readonly WebReadingPartField[]; readonly relative: boolean; readonly timeScale?: WebReadingCompositionTimeScale; readonly targetTimeScales?: readonly (WebReadingCompositionTimeOverride | null)[]; }
export type WebReadingCompositionRecipe = RecipeBase & (
  | ({ readonly mode: "replace"; readonly keepUnset: boolean } & ({ readonly mapping: "ordered" | "repeat" } | { readonly mapping: "manual"; readonly assignments: readonly (number | null)[] }))
  | { readonly mode: "insert"; readonly position: "before" | "after" | "end"; readonly placement: "same" | "entrance" | "complete" }
);
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
export function isWebReadingCompositionRecipe(value: unknown): value is WebReadingCompositionRecipe {
  if (!record(value)) return false;
  if (Object.hasOwn(value, "timeScale") && !isWebReadingCompositionTimeScale(value.timeScale)) return false;
  if (Object.hasOwn(value, "targetTimeScales")) {
    if (!isWebReadingCompositionTimeOverrides(value.targetTimeScales)) return false;
    const count = value.mode === "insert" || value.mapping === "ordered" ? Array.isArray(value.indices) ? value.indices.length : -1 : value.mapping === "manual" ? Array.isArray(value.assignments) ? value.assignments.length : -1 : value.targetTimeScales.length;
    if (value.targetTimeScales.length !== count) return false;
  }
  const keys = ["id", "name", "version", "indices", "fields", "relative", "mode", ...(Object.hasOwn(value, "timeScale") ? ["timeScale"] : []), ...(Object.hasOwn(value, "targetTimeScales") ? ["targetTimeScales"] : []), ...(value.mode === "replace" ? ["mapping", "keepUnset", ...(value.mapping === "manual" ? ["assignments"] : [])] : ["position", "placement"])];
  const manual = value.mapping !== "manual" || Array.isArray(value.assignments) && value.assignments.length > 0 && value.assignments.length <= 24 && [...value.assignments].every(index => index === null || Number.isInteger(index) && Array.isArray(value.indices) && value.indices.includes(index)) && value.assignments.some(index => index !== null);
  return Object.keys(value).length === keys.length && Object.keys(value).every(key => keys.includes(key)) && value.version === 1 && typeof value.id === "string" && /^readingrecipe_[A-Za-z0-9_-]{1,80}$/u.test(value.id) && typeof value.name === "string" && value.name.trim().length > 0 && value.name.length <= 48 && Array.isArray(value.indices) && value.indices.length > 0 && value.indices.length <= 24 && new Set(value.indices).size === value.indices.length && [...value.indices].every(index => Number.isInteger(index) && index >= 0 && index < 24) && Array.isArray(value.fields) && value.fields.length <= 42 && new Set(value.fields).size === value.fields.length && [...value.fields].every(field => typeof field === "string" && field !== "at" && Object.hasOwn(WEB_READING_PART_FIELDS, field)) && typeof value.relative === "boolean" && (value.fields.length > 0 || value.relative) && (value.mode === "replace" ? ["ordered", "repeat", "manual"].includes(String(value.mapping)) && manual && (value.mapping !== "repeat" || value.indices.length === 1) && typeof value.keepUnset === "boolean" : value.mode === "insert" && ["before", "after", "end"].includes(String(value.position)) && ["same", "entrance", "complete"].includes(String(value.placement)));
}
/** Positional selections may become stale after source structure edits; loading never applies them automatically. */
export function isWebReadingCompositionRecipes(value: unknown): value is readonly WebReadingCompositionRecipe[] {
  return Array.isArray(value) && value.length <= 12 && [...value].every(isWebReadingCompositionRecipe) && new Set(value.map(row => row.id)).size === value.length && new Set(value.map(row => row.name)).size === value.length;
}
