import type { JsonObject } from "./types";
import { isStableId } from "./stable-id";

export interface WebRouteGuide extends JsonObject {
  readonly action: "place" | "return";
  readonly message?: string;
  readonly placedPrompt?: string;
  readonly beforeLeaving?: {
    readonly option?: { readonly choiceId: string; readonly optionId: string };
    readonly prompt?: string;
  };
  readonly complete?: {
    readonly choiceId: string;
    readonly optionId: string;
    readonly prompt: string;
  };
}

export interface WebRouteMapMarker extends JsonObject {
  readonly guide?: WebRouteGuide;
  readonly sceneId: string;
  readonly title?: string;
}

export interface WebRouteMapBookmarks extends JsonObject {
  readonly name: string;
  readonly limit: number;
  readonly afterReturn: "keep" | "release";
  readonly onlyBookmarks: boolean;
}

export interface WebReadingLogSettings extends JsonObject {
  readonly pageSize: number;
  readonly readOnly: boolean;
  readonly showWaits: boolean;
  /** Omission preserves immediate navigation in existing projects. */
  readonly confirmation?: "items" | "always";
  readonly returnPrompt?: string;
}
export const defaultWebReadingLog: WebReadingLogSettings = { pageSize: 40, readOnly: false, showWaits: false };
export const readingLogPageSizes: readonly number[] = [5, 10, 20, 40];

export interface WebRouteMapSettings extends JsonObject {
  /** Also applies when the route tab is switched off. */
  readonly readingLog?: WebReadingLogSettings;
  readonly enabled: boolean;
  readonly presentation?: "chart";
  readonly openFirst?: boolean;
  readonly title: string;
  readonly accent: string;
  readonly branches: "parallel" | "stacked";
  readonly markers: readonly WebRouteMapMarker[];
  readonly bookmarks?: WebRouteMapBookmarks;
}

export const defaultWebRouteMap: WebRouteMapSettings = {
  enabled: false, title: "路线图", accent: "#e7bf74", branches: "parallel", markers: [],
};
export const routeMapMarkerLimit = 80;
export const routeMapBookmarkLimit = 6;
export const defaultWebRouteMapBookmarks: WebRouteMapBookmarks = {
  name: "标记", limit: 2, afterReturn: "release", onlyBookmarks: false,
};

function object(value: unknown): value is JsonObject {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function title(value: unknown): value is string {
  return typeof value === "string" && !!value.trim() && value.length <= 48 && !/[\r\n]/u.test(value);
}

export function isWebRouteMapSettings(value: unknown): value is WebRouteMapSettings {
  if (!object(value) || typeof value.enabled !== "boolean" || !title(value.title) ||
    (value.presentation !== undefined && value.presentation !== "chart") ||
    (value.openFirst !== undefined && typeof value.openFirst !== "boolean") ||
    typeof value.accent !== "string" || !/^#[\da-f]{6}$/iu.test(value.accent) ||
    (value.branches !== "parallel" && value.branches !== "stacked") || !Array.isArray(value.markers) ||
    value.markers.length > routeMapMarkerLimit) return false;
  if (value.readingLog !== undefined) {
    const log = value.readingLog;
    if (!object(log) || typeof log.pageSize !== "number" || !readingLogPageSizes.includes(log.pageSize) ||
      typeof log.readOnly !== "boolean" || typeof log.showWaits !== "boolean" ||
      (log.confirmation !== undefined && (log.readOnly || (log.confirmation !== "items" && log.confirmation !== "always"))) ||
      (log.returnPrompt !== undefined && (!log.confirmation || !title(log.returnPrompt)))) return false;
  }
  if (value.bookmarks !== undefined) {
    const bookmarks = value.bookmarks;
    if (!object(bookmarks) || !title(bookmarks.name) || bookmarks.name.length > 12 ||
      typeof bookmarks.limit !== "number" || !Number.isInteger(bookmarks.limit) || bookmarks.limit < 1 ||
      bookmarks.limit > routeMapBookmarkLimit || typeof bookmarks.onlyBookmarks !== "boolean" ||
      (bookmarks.afterReturn !== "keep" && bookmarks.afterReturn !== "release")) return false;
  }
  const used = new Set<string>();
  return value.markers.every(marker => {
    if (!object(marker) || typeof marker.sceneId !== "string" || !isStableId(marker.sceneId) ||
      used.has(marker.sceneId) || (marker.title !== undefined && !title(marker.title))) return false;
    if (marker.guide !== undefined) {
      const guide = marker.guide;
      if (!object(guide) || (guide.action !== "place" && guide.action !== "return") ||
          (guide.placedPrompt !== undefined && (guide.action !== "place" || !title(guide.placedPrompt))) ||
          (guide.message !== undefined && !title(guide.message))) return false;
      const reminder = guide.beforeLeaving;
      if (reminder !== undefined) {
        if (guide.action !== "place" || !object(reminder) ||
            (reminder.prompt !== undefined && !title(reminder.prompt))) return false;
        const option = reminder.option;
        if (option !== undefined && (!object(option) ||
            typeof option.choiceId !== "string" || !isStableId(option.choiceId) ||
            typeof option.optionId !== "string" || !isStableId(option.optionId))) return false;
      }
      const complete = guide.complete;
      if (complete !== undefined && (guide.action !== "place" || !object(complete) ||
          typeof complete.choiceId !== "string" || !isStableId(complete.choiceId) ||
          typeof complete.optionId !== "string" || !isStableId(complete.optionId) || !title(complete.prompt))) return false;
    }
    used.add(marker.sceneId);
    return true;
  });
}
