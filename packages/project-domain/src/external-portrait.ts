import type { JsonObject } from "./types";

export const EXTERNAL_PORTRAIT_MAX_BYTES = 32 * 1024 * 1024;
export const EXTERNAL_PORTRAIT_MIME = "application/vnd.world-studio.live2d+zip";
export const EXTERNAL_PORTRAIT_MIMES = {
  live2d: EXTERNAL_PORTRAIT_MIME,
  spine: "application/vnd.world-studio.spine+zip",
} as const;
export type ExternalPortraitEngine = keyof typeof EXTERNAL_PORTRAIT_MIMES;
export const EXTERNAL_PORTRAIT_ENGINE_LABELS = { live2d: "Live2D", spine: "Spine" } as const;

export interface ExternalPortraitPerformance extends JsonObject {
  readonly idle: string;
  readonly entry: string;
  readonly expression: string;
  readonly parameter: string;
  readonly parameterValue: number;
  readonly skin?: string;
  readonly mixMilliseconds?: number;
}

export interface ExternalPortrait extends JsonObject {
  readonly schemaVersion: 1;
  readonly engine: ExternalPortraitEngine;
  readonly bodyAssetId: string;
  readonly modelAssetId: string;
  readonly fallbackAssetId: string;
  readonly width: number;
  readonly height: number;
  readonly performance: ExternalPortraitPerformance;
}

const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const id = (value: unknown): value is string => typeof value === "string" && /^[A-Za-z][A-Za-z0-9._-]{0,127}$/u.test(value);
const size = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 1024;
const text = (value: unknown): value is string => typeof value === "string" && value.length <= 240;

export const DEFAULT_EXTERNAL_PORTRAIT_PERFORMANCE: ExternalPortraitPerformance = {
  idle: "", entry: "", expression: "", parameter: "", parameterValue: 0,
};

export function isExternalPortrait(value: unknown): value is ExternalPortrait {
  if (!object(value) || value.schemaVersion !== 1 || (value.engine !== "live2d" && value.engine !== "spine") || !id(value.bodyAssetId)
    || !id(value.modelAssetId) || !id(value.fallbackAssetId) || !size(value.width) || !size(value.height) || !object(value.performance)) return false;
  const { idle, entry, expression, parameter, parameterValue, skin, mixMilliseconds } = value.performance;
  if (!text(idle) || !text(entry)) return false;
  if (value.engine === "spine") return expression === "" && parameter === "" && parameterValue === 0
    && text(skin) && typeof mixMilliseconds === "number" && Number.isInteger(mixMilliseconds) && mixMilliseconds >= 0 && mixMilliseconds <= 1000;
  return text(expression) && (parameter === "" || id(parameter))
    && typeof parameterValue === "number" && Number.isFinite(parameterValue) && Math.abs(parameterValue) <= 10000
    && skin === undefined && mixMilliseconds === undefined;
}

export function isExternalPortraitMime(value: unknown): boolean {
  return value === EXTERNAL_PORTRAIT_MIMES.live2d || value === EXTERNAL_PORTRAIT_MIMES.spine;
}

export function externalPortraitOf(asset: JsonObject): ExternalPortrait | undefined {
  const metadata = asset.assetIndexMetadata;
  const value = object(metadata) ? metadata.externalPortrait : undefined;
  return isExternalPortrait(value) ? value : undefined;
}
