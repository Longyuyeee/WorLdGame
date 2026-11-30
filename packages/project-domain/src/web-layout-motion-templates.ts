import type { JsonObject } from "./types";
import { isWebLayoutComponentMotion, type WebLayoutMotionCue, type WebLayoutMotionPhase } from "./web-layout-component-motion";

export const WEB_LAYOUT_MOTION_TEMPLATE_LIMIT = 32;
/** Visual content only. Trigger, loop and stop policy belong to the destination object. */
export interface WebLayoutMotionTemplate extends JsonObject {
  readonly id: string; readonly name: string; readonly phase: WebLayoutMotionPhase; readonly cue: WebLayoutMotionCue;
}
export function isWebLayoutMotionTemplates(value: unknown): value is readonly WebLayoutMotionTemplate[] {
  return Array.isArray(value) && value.length <= WEB_LAYOUT_MOTION_TEMPLATE_LIMIT && value.every(row =>
    row && typeof row === "object" && !Array.isArray(row) && Object.keys(row).sort().join(",") === "cue,id,name,phase" &&
    typeof row.id === "string" && /^motion_[A-Za-z0-9_-]{1,48}$/u.test(row.id) && typeof row.name === "string" && row.name.trim().length > 0 && row.name.length <= 60 &&
    typeof row.phase === "string" && row.cue && typeof row.cue === "object" && !["loop", "trigger", "stopOn", "retrigger", "condition"].some(key => Object.hasOwn(row.cue, key)) &&
    isWebLayoutComponentMotion({ [row.phase]: row.cue }, true)) &&
    new Set(value.map(row => row.id)).size === value.length && new Set(value.map(row => row.name.trim().toLocaleLowerCase())).size === value.length;
}
