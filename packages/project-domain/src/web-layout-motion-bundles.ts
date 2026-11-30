import type { JsonObject } from "./types";
import { isWebLayoutComponentMotion, type WebLayoutComponentMotion } from "./web-layout-component-motion";
export const WEB_LAYOUT_MOTION_BUNDLE_LIMIT = 32;
/** Independent visual snapshots; trigger, looping and stop rules stay with each destination. */
export interface WebLayoutMotionBundle extends JsonObject { readonly id: string; readonly name: string; readonly motion: WebLayoutComponentMotion; }
export function isWebLayoutMotionBundles(value: unknown): value is readonly WebLayoutMotionBundle[] {
  return Array.isArray(value) && value.length <= WEB_LAYOUT_MOTION_BUNDLE_LIMIT && value.every(row => row && typeof row === "object" && !Array.isArray(row) && Object.keys(row).sort().join(",") === "id,motion,name" && typeof row.id === "string" && /^motionbundle_[A-Za-z0-9_-]{1,48}$/u.test(row.id) && typeof row.name === "string" && !!row.name.trim() && row.name.length <= 60 && isWebLayoutComponentMotion(row.motion, true) && Object.keys(row.motion).length > 0 && Object.values(row.motion).every(cue => !!cue && typeof cue === "object" && !["loop", "trigger", "stopOn", "retrigger", "condition"].some(key => Object.hasOwn(cue, key)))) && new Set(value.map(row => row.id)).size === value.length && new Set(value.map(row => row.name.trim().toLocaleLowerCase())).size === value.length;
}
