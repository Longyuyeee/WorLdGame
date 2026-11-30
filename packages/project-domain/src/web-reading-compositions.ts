import type { JsonObject } from "./types";
import { isWebReadingRevealPartStyle, type WebReadingRevealPartStyle } from "./web-player-reading-objects";

/** Story ordered groups, with sentence-independent offsets. No phrase text or IDs travel. */
export interface WebReadingCompositionGroup extends JsonObject { readonly offset: number; readonly style: WebReadingRevealPartStyle; }
export interface WebReadingComposition extends JsonObject { readonly version: 1; readonly groups: readonly WebReadingCompositionGroup[]; }
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
export function isWebReadingComposition(value: unknown): value is WebReadingComposition {
  return record(value) && Object.keys(value).length === 2 && value.version === 1 && Array.isArray(value.groups) && value.groups.length > 0 && value.groups.length <= 24 && value.groups.some(row => row?.offset === 0) && value.groups.every(row => record(row) && Object.keys(row).length === 2 && Number.isInteger(row.offset) && Number(row.offset) >= 0 && Number(row.offset) <= 24000 && isWebReadingRevealPartStyle(row.style) && !Object.hasOwn(row.style, "at"));
}
