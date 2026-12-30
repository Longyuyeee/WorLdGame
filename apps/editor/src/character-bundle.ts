import {
  DEFAULT_EXTERNAL_PORTRAIT_PERFORMANCE, EXTERNAL_PORTRAIT_MIMES, exportProjectBinaryZip, externalPortraitOf,
  importProjectBinaryZip, isExternalPortrait, isLayeredPortrait, isExternalPortraitMime, layeredPortraitOf, portraitLayerSource,
  type CanonicalProject, type ExternalPortrait, type JsonObject, type LayeredPortrait,
} from "@world-studio/project-domain";
import { readExternalModelPackage } from "@world-studio/player-shell";
import type { AssetImportInput, BlobDigest } from "@world-studio/project-persistence";
import type { AssetLibraryReader } from "./asset-library-card";
import { browserBlobDigest } from "./browser-blob-digest";
import { inspectAssetBytes, mediaInspectionToJson } from "./media-inspection-client";
import { validateMotionPreset, type MotionPreset } from "./motion-presets";

const mediaLimit = 64 * 1024 * 1024, descriptorLimit = 256 * 1024, maxFiles = 24;
export const CHARACTER_BUNDLE_MAX_BYTES = mediaLimit + descriptorLimit;
const descriptor = "character.json";
const path = (digest: string) => `blobs/${digest.slice(7)}`;
const raster = ["image/png", "image/jpeg", "image/webp"];
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const id = (value: unknown): value is string => typeof value === "string" && /^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/u.test(value) && value.length <= 128;
const title = (value: unknown): value is string => typeof value === "string" && !!value.trim() && value.length <= 200;
const assetId = (value: JsonObject) => String(value.assetId ?? value.id);
const assetName = (value: JsonObject) => String(value.displayName ?? assetId(value));
const portableSpeaker = "bundle_speaker";

interface BundleAsset {
  readonly assetId: string;
  readonly displayName: string;
  readonly kind: "character" | "other";
  readonly digest: BlobDigest;
  readonly mimeType: string;
  readonly byteLength: number;
}
type BundleLook = {
  readonly assetId: string;
  readonly layered?: LayeredPortrait;
  readonly external?: ExternalPortrait;
};
export interface CharacterBundle {
  readonly name: string;
  readonly look?: BundleLook;
  readonly motion?: MotionPreset;
  readonly assets: readonly BundleAsset[];
  readonly files: Readonly<Record<string, Uint8Array>>;
}
export interface CharacterBundleChoices {
  readonly appearance: boolean;
  readonly performance: boolean;
  readonly performanceParts?: readonly CharacterBundlePerformancePart[];
  readonly motion: boolean;
  readonly speaker: string;
}
type CharacterBundlePerformancePart = "blink" | "mouth" | "fade" | "idle" | "entry" | "mix" | "parameter";
interface PerformanceOption {
  readonly id: CharacterBundlePerformancePart;
  readonly label: string;
  readonly detail: string;
}
export interface CharacterBundlePlan {
  readonly baseProjectId: string;
  readonly baseAssets: string;
  readonly inputs: readonly AssetImportInput[];
  readonly project: CanonicalProject;
  readonly reader: AssetLibraryReader;
  readonly assetId?: string;
  readonly motion?: MotionPreset;
  readonly fade?: number;
  readonly reused: number;
}

function assetRecord(asset: JsonObject): BundleAsset {
  const source = asset.source as JsonObject | undefined;
  return { assetId: assetId(asset), displayName: assetName(asset).slice(0, 200),
    kind: asset.kind === "other" ? "other" : "character", digest: String(source?.digest) as BlobDigest,
    mimeType: String(source?.mimeType), byteLength: Number(source?.byteLength) };
}

function validAsset(row: unknown): row is BundleAsset {
  return object(row) && id(row.assetId) && title(row.displayName)
    && typeof row.digest === "string" && /^sha256:[a-f0-9]{64}$/u.test(row.digest)
    && typeof row.byteLength === "number" && Number.isSafeInteger(row.byteLength) && row.byteLength > 0 && row.byteLength <= 32 * 1024 * 1024
    && typeof row.mimeType === "string" && (row.kind === "character" && raster.includes(row.mimeType) || row.kind === "other" && isExternalPortraitMime(row.mimeType));
}

export function characterBundlePerformanceOptions(bundle: CharacterBundle): readonly PerformanceOption[] {
  const face = bundle.look?.layered?.performance;
  const model = bundle.look?.external?.performance;
  const options: PerformanceOption[] = [];
  if (face?.blink) options.push({ id: "blink", label: "眨眼", detail: `间隔 ${face.blink.intervalMs} ms` });
  if (face?.mouth) {
    const rhythm = { voice: "按配音驱动", text: "按文字节奏", reveal: "随台词显示" }[face.mouth.source];
    options.push({ id: "mouth", label: "口型", detail: `${rhythm} · ${face.mouth.cadenceMs} ms` });
  }
  if (face) options.push({ id: "fade", label: "表情淡变", detail: `${face.fadeMs} ms` });
  if (model?.idle) options.push({ id: "idle", label: "待机动作", detail: model.idle });
  if (model?.entry) options.push({ id: "entry", label: "登场动作", detail: model.entry });
  if (model?.mixMilliseconds) options.push({ id: "mix", label: "模型过渡", detail: `${model.mixMilliseconds} ms` });
  if (model?.parameter) options.push({ id: "parameter", label: "固定参数", detail: `${model.parameter} · ${model.parameterValue}` });
  return options;
}

function remapLayered(portrait: LayeredPortrait, map: (id: string) => string, performance: boolean, speaker: string,
  parts?: readonly CharacterBundlePerformancePart[]): LayeredPortrait {
  const source = performance ? portrait.performance : undefined;
  const blink = parts?.includes("blink") !== false ? source?.blink : undefined;
  const mouth = speaker && parts?.includes("mouth") !== false ? source?.mouth : undefined;
  const fade = parts?.includes("fade") !== false ? source?.fadeMs : undefined;
  return {
    schemaVersion: 1, bodyAssetId: map(portrait.bodyAssetId),
    layers: portrait.layers.map(({ layerId, assetId, role, x, y, width, anchorX, anchorY, opacity, visible }) =>
      ({ layerId, assetId: map(assetId), role, x, y, width, anchorX, anchorY, opacity, visible })),
    ...(blink || mouth || fade !== undefined ? { performance: {
      fadeMs: fade ?? 0,
      ...(blink ? { blink: { layerId: blink.layerId, imageAssetId: map(blink.imageAssetId),
        intervalMs: blink.intervalMs, variationMs: blink.variationMs, closedMs: blink.closedMs } } : {}),
      ...(mouth ? { mouth: { layerId: mouth.layerId, imageAssetId: map(mouth.imageAssetId), speakerId: speaker,
        source: mouth.source, cadenceMs: mouth.cadenceMs, sensitivity: mouth.sensitivity } } : {}),
    } } : {}),
  };
}

function remapExternal(portrait: ExternalPortrait, map: (id: string) => string, performance: boolean,
  parts?: readonly CharacterBundlePerformancePart[]): ExternalPortrait {
  const { engine, width, height } = portrait, source = portrait.performance;
  const use = (part: CharacterBundlePerformancePart) => performance && parts?.includes(part) !== false;
  const defaults = DEFAULT_EXTERNAL_PORTRAIT_PERFORMANCE;
  return {
    schemaVersion: 1, engine, width, height,
    bodyAssetId: map(portrait.bodyAssetId), modelAssetId: map(portrait.modelAssetId), fallbackAssetId: map(portrait.fallbackAssetId),
    performance: { idle: use("idle") ? source.idle : defaults.idle, entry: use("entry") ? source.entry : defaults.entry, expression: source.expression,
      parameter: use("parameter") ? source.parameter : defaults.parameter, parameterValue: use("parameter") ? source.parameterValue : defaults.parameterValue,
      ...(engine === "spine" ? { skin: source.skin ?? "", mixMilliseconds: use("mix") ? source.mixMilliseconds ?? 0 : 0 } : {}) },
  };
}

function dependencies(look: BundleLook): string[] {
  const { layered, external } = look;
  return [...new Set([look.assetId, ...(layered ? layered.layers.map(layer => layer.assetId) : []),
    ...(layered?.performance?.blink ? [layered.performance.blink.imageAssetId] : []),
    ...(layered?.performance?.mouth ? [layered.performance.mouth.imageAssetId] : []),
    ...(external ? [external.bodyAssetId, external.modelAssetId, external.fallbackAssetId] : [])])];
}

function checkManifest(look: BundleLook | undefined, assets: readonly BundleAsset[]) {
  const wanted = look ? dependencies(look) : [];
  if (look?.layered?.layers.some(layer => layer.assetId === look.assetId || !id(layer.layerId))
    || look?.external?.bodyAssetId === look?.assetId && look?.external !== undefined
    || wanted.length !== assets.length || new Set(assets.map(row => row.assetId)).size !== assets.length
    || assets.some(row => !wanted.includes(row.assetId) || (row.assetId === look?.external?.modelAssetId
      ? row.kind !== "other" || row.mimeType !== EXTERNAL_PORTRAIT_MIMES[look.external.engine] : row.kind !== "character"))
    || assets.reduce((sum, row) => sum + row.byteLength, 0) > mediaLimit) throw Error("角色包的素材清单与外观不一致，或素材超过 64 MiB。");
}

async function readBytes(row: BundleAsset, bytes: Uint8Array | null | undefined) {
  if (!bytes || bytes.length !== row.byteLength || await browserBlobDigest(bytes) !== row.digest) throw Error(`素材「${row.displayName}」缺失或损坏。`);
  return bytes;
}

export function bundleAppearanceLabel(kind: JsonObject | BundleLook) {
  if ("assetId" in kind && (kind as BundleLook).external) return (kind as BundleLook).external!.engine === "spine" ? "Spine" : "Live2D";
  if ("assetId" in kind && (kind as BundleLook).layered) return "分层立绘";
  const asset = kind as JsonObject, external = externalPortraitOf(asset);
  return external ? external.engine === "spine" ? "Spine" : "Live2D" : layeredPortraitOf(asset) ? "分层立绘" : "静态立绘";
}

export async function exportCharacterBundle(project: CanonicalProject, reader: AssetLibraryReader, name: string, appearance: string,
  motion: MotionPreset | undefined, signal?: AbortSignal): Promise<Uint8Array> {
  if (!title(name) || !appearance && !motion || motion && (motion.target !== "character" || !validateMotionPreset(motion))) throw Error("请填写角色包名称并选择可用的外观或动作。");
  const byId = new Map(project.assets.assets.map(asset => [assetId(asset), asset]));
  let look: BundleLook | undefined;
  let assets: BundleAsset[] = [];
  if (appearance) {
    const asset = byId.get(appearance);
    if (!asset) throw Error("所选外观已从素材库移除。");
    const layered = layeredPortraitOf(asset), external = externalPortraitOf(asset);
    if (!layered && !external && !portraitLayerSource(asset)) throw Error("请选择可打包的静态、分层或外部动态立绘。");
    look = { assetId: appearance,
      ...(layered ? { layered: remapLayered(layered, id => id, true, portableSpeaker) } : {}),
      ...(external ? { external: remapExternal(external, id => id === external.fallbackAssetId && !byId.has(id) ? appearance : id, true) } : {}) };
    assets = dependencies(look).map(id => {
      const row = byId.get(id);
      if (!row || row.kind !== "character" && row.kind !== "other") throw Error(`外观依赖的素材「${id}」不在工程中。`);
      return assetRecord(row);
    });
    if (assets.length > maxFiles || !assets.every(validAsset)) throw Error("角色包内有不支持或过大的素材。");
    checkManifest(look, assets);
  }
  const files: Record<string, Uint8Array> = {};
  for (const row of assets) {
    signal?.throwIfAborted();
    const location = path(row.digest);
    if (!files[location]) files[location] = await readBytes(row, await reader.read(row.digest));
  }
  files[descriptor] = new TextEncoder().encode(JSON.stringify({ format: "world-character-bundle", schemaVersion: 1, name: name.trim(), look, motion, assets }));
  signal?.throwIfAborted();
  if (files[descriptor].length > descriptorLimit) throw Error("角色包说明过大。请减少舞台动作的关键帧。");
  const result = exportProjectBinaryZip(files);
  if (result.length > CHARACTER_BUNDLE_MAX_BYTES) throw Error("角色包超过大小上限。");
  return result;
}

export function readCharacterBundle(bytes: Uint8Array): CharacterBundle {
  if (bytes.length > CHARACTER_BUNDLE_MAX_BYTES) throw Error("角色包最大 64 MiB 素材加 256 KiB 说明。");
  const files = importProjectBinaryZip(bytes, { maxEntries: maxFiles + 1, maxEntryBytes: 32 * 1024 * 1024, maxTotalBytes: CHARACTER_BUNDLE_MAX_BYTES });
  const info = files[descriptor];
  if (!info || info.length > descriptorLimit) throw Error("请选择本应用导出的 .worldcharacter.zip。");
  let value: unknown;
  try { value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(info)); }
  catch { throw Error("无法读取角色包说明。"); }
  if (!object(value) || value.format !== "world-character-bundle" || value.schemaVersion !== 1 || !title(value.name)
    || !Array.isArray(value.assets) || value.assets.length > maxFiles || !value.assets.every(validAsset)
    || value.look === undefined && value.motion === undefined
    || value.motion !== undefined && (!validateMotionPreset(value.motion) || value.motion.target !== "character")) throw Error("角色包格式或动作参数不受支持。");
  const rawLook = value.look;
  let look: BundleLook | undefined;
  if (rawLook !== undefined) {
    if (!object(rawLook) || !id(rawLook.assetId) || rawLook.layered !== undefined && rawLook.external !== undefined
      || rawLook.layered !== undefined && !isLayeredPortrait(rawLook.layered)
      || rawLook.external !== undefined && !isExternalPortrait(rawLook.external)) throw Error("角色包内的外观设置有误。");
    look = { assetId: rawLook.assetId, ...(rawLook.layered ? { layered: rawLook.layered } : {}),
      ...(rawLook.external ? { external: rawLook.external } : {}) };
  }
  checkManifest(look, value.assets);
  return { name: value.name, ...(look ? { look } : {}), ...(value.motion ? { motion: value.motion } : {}), assets: value.assets, files };
}

export async function prepareCharacterBundle(bundle: CharacterBundle, project: CanonicalProject, reader: AssetLibraryReader,
  choices: CharacterBundleChoices, createId: (prefix: string) => string, signal?: AbortSignal): Promise<CharacterBundlePlan> {
  const look = choices.appearance ? bundle.look : undefined, motion = choices.motion ? bundle.motion : undefined;
  if (!look && !motion) throw Error("至少选择一项要取用的内容。");
  const parts = choices.performanceParts;
  if (choices.performance && parts?.includes("mouth") !== false && look?.layered?.performance?.mouth && choices.speaker
    && !project.characters.characters.some(row => row.id === choices.speaker)) throw Error("口型对应的角色已从当前工程移除。");
  const kept = look && { assetId: look.assetId,
    ...(look.layered ? { layered: remapLayered(look.layered, id => id, choices.performance, choices.speaker, parts) } : {}),
    ...(look.external ? { external: remapExternal(look.external, id => id, choices.performance, parts) } : {}) };
  const wanted = kept ? dependencies(kept) : [];
  const rows = wanted.map(id => bundle.assets.find(row => row.assetId === id)!);
  const existing = new Set(project.assets.assets.map(assetId)), mapped = new Map<string, string>();
  const bytesByDigest = new Map<BlobDigest, Uint8Array>(), inputs: AssetImportInput[] = [], additions: JsonObject[] = [];
  let reused = 0;
  for (const row of rows) {
    signal?.throwIfAborted();
    const bytes = await readBytes(row, bundle.files[path(row.digest)]);
    const derivative = row.assetId === kept?.assetId && (kept.layered || kept.external);
    const match = !derivative && project.assets.assets.find(a => {
      const candidate = assetRecord(a);
      return candidate.mimeType === row.mimeType && candidate.digest === row.digest && a.kind === row.kind
        && (row.kind === "other" || portraitLayerSource(a));
    });
    if (match && await reader.read(row.digest).then(data => readBytes(row, data).then(() => true)).catch(() => false)) {
      mapped.set(row.assetId, assetId(match)); reused++; continue;
    }
    let next = createId("character_pack");
    while (existing.has(next)) next = createId("character_pack");
    existing.add(next);
    mapped.set(row.assetId, next);
    bytesByDigest.set(row.digest, bytes);
  }
  const map = (id: string) => mapped.get(id) ?? id;
  for (const row of rows) {
    signal?.throwIfAborted();
    const next = map(row.assetId), bytes = bytesByDigest.get(row.digest);
    if (!bytes || project.assets.assets.some(asset => assetId(asset) === next)) continue;
    let metadata: JsonObject = {};
    if (row.kind === "other" && kept?.external) readExternalModelPackage(bytes, kept.external.engine);
    if (row.kind === "character") {
      const checked = await inspectAssetBytes(bytes.slice(), row.mimeType, "character", signal);
      if (checked.report.detectedMimeType !== row.mimeType || await browserBlobDigest(checked.bytes) !== row.digest) throw Error(`素材「${row.displayName}」的文件类型与角色包不符。`);
      metadata = { inspection: mediaInspectionToJson(checked.report) };
    }
    if (row.assetId === kept?.assetId) {
      if (kept.layered) metadata = { ...metadata, layeredPortrait: remapLayered(kept.layered, map, true, choices.speaker) };
      if (kept.external) metadata = { ...metadata, externalPortrait: remapExternal(kept.external, map, true) };
    }
    const displayName = row.displayName, tags = ["角色包"];
    inputs.push({ assetId: next, displayName, kind: row.kind, mimeType: row.mimeType, bytes, tags, preservedFields: metadata });
    additions.push({ assetId: next, displayName, kind: row.kind, tags, assetIndexMetadata: metadata,
      source: { digest: row.digest, byteLength: row.byteLength, mimeType: row.mimeType } });
  }
  const fade = choices.performance && parts?.includes("fade") !== false ? kept?.layered?.performance?.fadeMs : undefined;
  return { baseProjectId: project.manifest.projectId, baseAssets: JSON.stringify(project.assets), inputs,
    project: { ...project, assets: { ...project.assets, assets: [...project.assets.assets, ...additions] } },
    reader: { read: digest => Promise.resolve(bytesByDigest.get(digest) ?? reader.read(digest)) },
    ...(kept ? { assetId: map(kept.assetId) } : {}), ...(motion ? { motion } : {}), ...(fade === undefined ? {} : { fade }), reused };
}
