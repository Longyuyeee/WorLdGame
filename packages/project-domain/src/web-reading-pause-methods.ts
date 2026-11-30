import type { JsonObject } from "./types";
import { isWebReadingSequencePauses, type WebReadingSequencePause } from "./web-player-reading-objects";

/** Independent snapshots: editing a source effect never changes an already saved method. */
export interface WebReadingPauseMethod extends JsonObject {
  readonly id: string;
  readonly name: string;
  readonly version: 1;
  readonly mode: "merge" | "replace";
  readonly entrance?: readonly WebReadingSequencePause[];
  readonly exit?: readonly WebReadingSequencePause[];
}
export function isWebReadingPauseMethods(value: unknown): value is readonly WebReadingPauseMethod[] {
  return Array.isArray(value) && value.length <= 12 && new Set(value.map(row => row?.id)).size === value.length && [...value].every(row => {
    if (!row || typeof row !== "object" || Array.isArray(row)) return false;
    const keys = Object.keys(row);
    return ["id", "name", "version", "mode"].every(key => Object.hasOwn(row, key)) && keys.every(key => ["id", "name", "version", "mode", "entrance", "exit"].includes(key))
      && typeof row.id === "string" && /^readingpause_[a-zA-Z0-9_-]{1,80}$/u.test(row.id) && typeof row.name === "string" && row.name.trim().length > 0 && row.name.length <= 48 && row.version === 1 && ["merge", "replace"].includes(row.mode)
      && ["entrance", "exit"].some(key => Object.hasOwn(row, key)) && ["entrance", "exit"].every(key => !Object.hasOwn(row, key) || isWebReadingSequencePauses(row[key]) && row[key].length > 0);
  });
}
