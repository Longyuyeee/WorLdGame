import type { CanonicalProject, JsonObject } from "./types";
import { isPortraitPerformance, type PortraitPerformance } from "./layered-performance";
import { externalPortraitOf } from "./external-portrait";

export const PORTRAIT_LAYER_ROLES = {
  body: "身体", expression: "表情", brow: "眉毛", eyes: "眼睛",
  mouth: "嘴型", clothing: "服饰", accessory: "附件",
} as const;
export type PortraitLayerRole = keyof typeof PORTRAIT_LAYER_ROLES;
export interface PortraitLayer extends JsonObject {
  readonly layerId: string;
  readonly role: PortraitLayerRole;
  readonly assetId: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly anchorX: number;
  readonly anchorY: number;
  readonly opacity: number;
  readonly visible: boolean;
}
export interface LayeredPortrait extends JsonObject {
  readonly schemaVersion: 1;
  readonly bodyAssetId: string;
  readonly layers: readonly PortraitLayer[];
  readonly performance?: PortraitPerformance;
}
export const PORTRAIT_LAYER_LIMIT = 16;
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const id = (value: unknown): value is string => typeof value === "string" && /^[A-Za-z][A-Za-z0-9._-]{0,127}$/u.test(value);
const number = (value: unknown, min: number, max: number) =>
  typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;

export function isLayeredPortrait(value: unknown): value is LayeredPortrait {
  if (!object(value) || value.schemaVersion !== 1 || !id(value.bodyAssetId) || !Array.isArray(value.layers)
    || value.layers.length < 1 || value.layers.length > PORTRAIT_LAYER_LIMIT) return false;
  const layers = value.layers;
  if (!layers.every(row => object(row) && id(row.layerId) && id(row.assetId) && typeof row.role === "string"
    && Object.hasOwn(PORTRAIT_LAYER_ROLES, row.role) && number(row.x, -100, 200) && number(row.y, -100, 200)
    && number(row.width, 1, 240) && number(row.anchorX, 0, 100) && number(row.anchorY, 0, 100)
    && number(row.opacity, 0, 100) && typeof row.visible === "boolean")) return false;
  const bodies = layers.filter(row => row.role === "body");
  return bodies.length === 1 && bodies[0]!.assetId === value.bodyAssetId
    && new Set(layers.map(row => row.layerId)).size === layers.length
    && (value.performance === undefined || isPortraitPerformance(value.performance, layers));
}

export function layeredPortraitOf(asset: JsonObject): LayeredPortrait | undefined {
  const metadata = asset.assetIndexMetadata;
  const value = object(metadata) ? metadata.layeredPortrait : undefined;
  return isLayeredPortrait(value) ? value : undefined;
}

export function portraitLayerSource(asset: JsonObject): boolean {
  return asset.kind === "character" && !layeredPortraitOf(asset) && !externalPortraitOf(asset) && object(asset.source) &&
    ["image/png", "image/jpeg", "image/webp"].includes(String(asset.source.mimeType));
}

export interface LayeredPortraitBinding extends JsonObject {
  readonly bodyAssetId: string;
  readonly assetId: string;
  readonly sceneId?: string;
}

export function layeredPortraitBindings(project: CanonicalProject): readonly LayeredPortraitBinding[] {
  const raw = project.characters.preservedFields?.layeredPortraitBindings;
  if (!Array.isArray(raw) || !raw.length) return [];
  const assets = new Map(project.assets.assets.map(asset => [String(asset.assetId ?? asset.id), asset]));
  const scenes = new Set(project.scenes.map(scene => scene.id));
  const bindings: LayeredPortraitBinding[] = [];
  const taken = new Set<string>();
  for (const entry of raw) {
    if (!object(entry) || !id(entry.bodyAssetId) || !id(entry.assetId)
      || (entry.sceneId !== undefined && (typeof entry.sceneId !== "string" || !scenes.has(entry.sceneId)))) continue;
    const { bodyAssetId, assetId, sceneId } = entry, key = JSON.stringify([bodyAssetId, sceneId]);
    const body = assets.get(bodyAssetId), portrait = assets.get(assetId);
    if (!taken.has(key) && body && portrait && portraitLayerSource(body)
      && (layeredPortraitOf(portrait) ?? externalPortraitOf(portrait))?.bodyAssetId === bodyAssetId) {
      bindings.push({ bodyAssetId, assetId, ...(sceneId === undefined ? {} : { sceneId }) });
      taken.add(key);
    }
  }
  return bindings;
}

export function layeredPortraitDefaults(bindings: readonly LayeredPortraitBinding[], sceneId?: string): ReadonlyMap<string, string> {
  const defaults = new Map(bindings.filter(row => row.sceneId === undefined).map(row => [row.bodyAssetId, row.assetId]));
  for (const row of bindings) if (row.sceneId !== undefined && row.sceneId === sceneId) defaults.set(row.bodyAssetId, row.assetId);
  return defaults;
}

export function writeLayeredPortraitDefault(project: CanonicalProject, bodyAssetId: string, assetId: string, enabled: boolean, sceneId?: string): CanonicalProject {
  const bindings = layeredPortraitBindings(project);
  const current = bindings.find(row => row.bodyAssetId === bodyAssetId && row.sceneId === sceneId);
  if (enabled) {
    const portrait = project.assets.assets.find(asset => (asset.assetId ?? asset.id) === assetId);
    if (!portrait || (layeredPortraitOf(portrait) ?? externalPortraitOf(portrait))?.bodyAssetId !== bodyAssetId
      || sceneId !== undefined && !project.scenes.some(scene => scene.id === sceneId)) {
      throw Error("外观对应的身体底图或场景已变化。");
    }
    if (current?.assetId === assetId) return project;
  }
  if (!enabled && current?.assetId !== assetId) return project;
  const remaining = bindings.filter(row => row !== current);
  return { ...project, characters: { ...project.characters, preservedFields: {
    ...project.characters.preservedFields,
    layeredPortraitBindings: enabled ? [...remaining, { bodyAssetId, assetId, ...(sceneId === undefined ? {} : { sceneId }) }] : remaining,
  } } };
}
