import type { JsonObject } from "./types";
import { isWebLayoutComponent, WEB_LAYOUT_SURFACE_LABELS, type WebLayoutComponent, type WebLayoutSurface } from "./web-player-layout";

export const WEB_LAYOUT_TEMPLATE_LIMIT = 24;
export interface WebLayoutComponentTemplate extends JsonObject {
  readonly id: string;
  readonly name: string;
  readonly surface: WebLayoutSurface;
  readonly component: WebLayoutComponent;
}
export function isWebLayoutComponentTemplates(value: unknown): value is readonly WebLayoutComponentTemplate[] {
  return Array.isArray(value) && value.length <= WEB_LAYOUT_TEMPLATE_LIMIT && value.every(row =>
    row && typeof row === "object" && !Array.isArray(row) && Object.keys(row).sort().join(",") === "component,id,name,surface" &&
    typeof row.id === "string" && /^component_[A-Za-z0-9_-]{1,48}$/u.test(row.id) &&
    typeof row.name === "string" && row.name.trim().length > 0 && row.name.length <= 60 &&
    typeof row.surface === "string" && Object.hasOwn(WEB_LAYOUT_SURFACE_LABELS, row.surface) && isWebLayoutComponent(row.component, row.surface as WebLayoutSurface)) &&
    new Set(value.map(row => row.id)).size === value.length && new Set(value.map(row => row.name.trim().toLocaleLowerCase())).size === value.length;
}
