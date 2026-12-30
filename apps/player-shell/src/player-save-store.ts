import { packPlayerStorageRecord, unpackPlayerStorageRecord, readPlayerStorageMetadata, PlayerStorageWriteQueue } from "./player-storage-packing";
import { canonicalPlayerDataStringifyV1 } from "@world-studio/player-core";
import { isReadingEventUsage, type ReadingEventUsage } from "@world-studio/project-domain";
import { isSavedScenePlaybackPosition, type ScenePlaybackPosition } from "./scene-playback-position";
import { isPlayerRouteBookmarks, type PlayerRouteBookmark } from "./player-route-bookmarks";

export const WORLD_PLAYER_SAVE_STORE_VERSION = "3.0.0" as const;
export const WORLD_PLAYER_SAVE_DATABASE_NAME = "world-player-saves";
export const WORLD_PLAYER_SAVE_DATABASE_VERSION = 4;
export const WORLD_PLAYER_SAVE_STORE_NAME = "save-slots";
export const WORLD_PLAYER_SAVE_PREVIEW_STORE_NAME = "save-previews";
export const WORLD_PLAYER_RECOVERY_STORE_NAME = "recovery-sessions";
export const WORLD_PLAYER_SAVE_PREVIEW_MAXIMUM_BYTES = 512 * 1024;
export const WORLD_PLAYER_SAVE_PREVIEW_MAXIMUM_WIDTH = 512;
export const WORLD_PLAYER_SAVE_PREVIEW_MAXIMUM_HEIGHT = 512;
const MAX_SERIALIZED_SESSION_SAVE_BYTES = 64 * 1024 * 1024;
const idPattern = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/u;
const hashPattern = /^[0-9a-f]{64}$/u;
const slotV1Keys = ["buildId", "format", "kind", "presentationKind", "previewImage", "projectId", "runtimeStateHash", "savedAtEpochMilliseconds", "sceneId", "schemaVersion", "serializedSessionSave", "sessionArtifactHash", "slotId", "title"] as const;
const slotV2Keys = ["buildId", "chapterId", "chapterTitle", "customMetadata", "format", "kind", "migratedFromSchemaVersion", "presentationKind", "preview", "projectId", "route", "runtimeStateHash", "savedAtEpochMilliseconds", "sceneId", "sceneTitle", "schemaVersion", "serializedSessionSave", "sessionArtifactHash", "slotId", "title"] as const;
const slotV3Keys = ["buildId", "chapterId", "chapterTitle", "checkpointStepId", "customMetadata", "format", "kind", "migratedFromSchemaVersion", "presentationKind", "preview", "projectId", "route", "runtimeStateHash", "savedAtEpochMilliseconds", "sceneId", "sceneTitle", "schemaVersion", "serializedSessionSave", "sessionArtifactHash", "slotId", "title"] as const;

export interface WorldPlayerSaveSlotSourceV1 {
  readonly slotId: string;
  readonly projectId: string;
  readonly buildId: string;
  readonly savedAtEpochMilliseconds: number;
  readonly title: string;
  readonly sceneId: string;
  readonly presentationKind: string;
  readonly runtimeStateHash: string;
  readonly sessionArtifactHash: string;
  readonly serializedSessionSave: string;
}

export interface WorldPlayerSaveSlotV1 extends WorldPlayerSaveSlotSourceV1 {
  readonly schemaVersion: 1;
  readonly format: "world.player-save-slot";
  readonly kind: "manual";
  readonly previewImage: null;
}

export type WorldPlayerSavePreviewV2 =
  | { readonly status: "available"; readonly mimeType: "image/webp" | "image/png"; readonly width: number; readonly height: number; readonly byteLength: number; readonly sha256: string }
  | { readonly status: "unavailable"; readonly reason: "capture-unavailable" | "capture-failed" | "capture-invalid" | "legacy-v1" };

export type WorldPlayerSaveKindV2 = "manual" | "auto" | "quick";

export interface WorldPlayerSaveSlotSourceV2 extends WorldPlayerSaveSlotSourceV1 {
  readonly kind: WorldPlayerSaveKindV2;
  readonly chapterId: string | null;
  readonly chapterTitle: string | null;
  readonly sceneTitle: string;
  readonly route: null;
  readonly customMetadata: Readonly<Record<string, never>>;
  readonly preview: WorldPlayerSavePreviewV2;
  readonly migratedFromSchemaVersion?: 1 | null;
}

export interface WorldPlayerSaveSlotV2 extends WorldPlayerSaveSlotSourceV2 {
  readonly schemaVersion: 2;
  readonly format: "world.player-save-slot";
  readonly migratedFromSchemaVersion: 1 | null;
}

export type WorldPlayerSaveKindV3 = WorldPlayerSaveKindV2 | "checkpoint";

export interface WorldPlayerSaveSlotSourceV3 extends WorldPlayerSaveSlotSourceV1 {
  readonly readingExcerpt?: string;
  readonly kind: WorldPlayerSaveKindV3;
  readonly chapterId: string | null;
  readonly chapterTitle: string | null;
  readonly sceneTitle: string;
  readonly route: null;
  readonly customMetadata: { readonly readingEventUsage?: ReadingEventUsage; readonly scenePlayback?: ScenePlaybackPosition;
    readonly routeBookmarks?: readonly PlayerRouteBookmark[] };
  readonly preview: WorldPlayerSavePreviewV2;
  readonly checkpointStepId: string | null;
  readonly migratedFromSchemaVersion?: 1 | 2 | null;
}

export interface WorldPlayerSaveSlotV3 extends WorldPlayerSaveSlotSourceV3 {
  readonly schemaVersion: 3;
  readonly format: "world.player-save-slot";
  readonly migratedFromSchemaVersion: 1 | 2 | null;
}

/** Display metadata only; a summary is never an accepted Runtime save. */
export type WorldPlayerSaveSummaryV3 = Omit<WorldPlayerSaveSlotV3, "serializedSessionSave">;

export function worldPlayerSaveSummaryV3(slot: WorldPlayerSaveSlotV3): WorldPlayerSaveSummaryV3 {
  const { serializedSessionSave: _serialized, ...summary } = slot;
  return summary;
}

export interface WorldPlayerSaveStoreV3 {
  readonly version: typeof WORLD_PLAYER_SAVE_STORE_VERSION;
  readonly backend: string;
  /** Optional negative host capability; does not change the save-file format. */
  readonly previewStorage?: 'unknown' | 'unavailable';
  list(projectId: string): Promise<readonly WorldPlayerSaveSlotV3[]>;
  listSummaries?(projectId: string): Promise<readonly WorldPlayerSaveSummaryV3[]>;
  read(projectId: string, slotId: string): Promise<WorldPlayerSaveSlotV3 | null>;
  readPreview(projectId: string, slotId: string): Promise<Blob | null>;
  write(slot: WorldPlayerSaveSlotV1 | WorldPlayerSaveSlotV2 | WorldPlayerSaveSlotV3, preview?: Blob): Promise<void>;
  /** Atomic comparison and replacement, required for manual saves and backup imports.
   * null expects an absent slot; false means no write. Legacy hosts keep reads and quick/auto saves. */
  writeIfUnchanged?(slot: WorldPlayerSaveSlotV3, expected: WorldPlayerSaveSummaryV3 | null, preview?: Blob): Promise<boolean>;
}

export async function listWorldPlayerSaveSummariesV3(store: WorldPlayerSaveStoreV3, projectId: string): Promise<readonly WorldPlayerSaveSummaryV3[]> {
  return store.listSummaries === undefined ? (await store.list(projectId)).map(worldPlayerSaveSummaryV3) : store.listSummaries(projectId);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasExactKeys(value: Record<string, unknown>, keys: readonly string[]): boolean {
  return Object.keys(value).sort().join("\0") === [...keys].sort().join("\0");
}

function validId(value: unknown): value is string {
  return typeof value === "string" && idPattern.test(value);
}

function validNullableId(value: unknown): value is string | null {
  return value === null || validId(value);
}

function validCommonMetadata(value: Record<string, unknown>): boolean {
  return validId(value.slotId) && validId(value.projectId) && typeof value.buildId === "string" && hashPattern.test(value.buildId) &&
    Number.isSafeInteger(value.savedAtEpochMilliseconds) && (value.savedAtEpochMilliseconds as number) >= 0 && (value.savedAtEpochMilliseconds as number) <= 8_640_000_000_000_000 &&
    typeof value.title === "string" && value.title.length > 0 && value.title.length <= 256 &&
    typeof value.sceneId === "string" && value.sceneId.length > 0 && value.sceneId.length <= 256 &&
    typeof value.presentationKind === "string" && value.presentationKind.length > 0 && value.presentationKind.length <= 64 &&
    typeof value.runtimeStateHash === "string" && hashPattern.test(value.runtimeStateHash) &&
    typeof value.sessionArtifactHash === "string" && hashPattern.test(value.sessionArtifactHash);
}

function validPayload(value: Record<string, unknown>): boolean {
  return typeof value.serializedSessionSave === "string" && new TextEncoder().encode(value.serializedSessionSave).length <= MAX_SERIALIZED_SESSION_SAVE_BYTES;
}

function validSlotV1(value: unknown): value is WorldPlayerSaveSlotV1 {
  if (!isRecord(value) || !hasExactKeys(value, slotV1Keys)) return false;
  return validPayload(value) && validV1Fields(value);
}

function validV1Fields(value: Record<string, unknown>): boolean {
  return value.schemaVersion === 1 && value.format === "world.player-save-slot" && value.kind === "manual" && value.previewImage === null && validCommonMetadata(value);
}

function validPreviewMetadata(value: unknown): value is WorldPlayerSavePreviewV2 {
  if (!isRecord(value) || typeof value.status !== "string") return false;
  if (value.status === "unavailable") {
    return hasExactKeys(value, ["reason", "status"]) && ["capture-unavailable", "capture-failed", "capture-invalid", "legacy-v1"].includes(String(value.reason));
  }
  return value.status === "available" && hasExactKeys(value, ["byteLength", "height", "mimeType", "sha256", "status", "width"]) &&
    (value.mimeType === "image/webp" || value.mimeType === "image/png") &&
    Number.isSafeInteger(value.width) && (value.width as number) > 0 && (value.width as number) <= WORLD_PLAYER_SAVE_PREVIEW_MAXIMUM_WIDTH &&
    Number.isSafeInteger(value.height) && (value.height as number) > 0 && (value.height as number) <= WORLD_PLAYER_SAVE_PREVIEW_MAXIMUM_HEIGHT &&
    Number.isSafeInteger(value.byteLength) && (value.byteLength as number) > 0 && (value.byteLength as number) <= WORLD_PLAYER_SAVE_PREVIEW_MAXIMUM_BYTES &&
    typeof value.sha256 === "string" && hashPattern.test(value.sha256);
}

function validSlotV2(value: unknown): value is WorldPlayerSaveSlotV2 {
  return isRecord(value) && hasExactKeys(value, slotV2Keys) && validPayload(value) && validV2Fields(value);
}

function validV2Fields(value: Record<string, unknown>): boolean {
  if (!validCommonMetadata(value)) return false;
  const validSlotIdentity = value.kind === "manual" && /^manual-(?:[1-9]|1[0-2])$/u.test(String(value.slotId)) ||
    value.kind === "auto" && /^auto-[1-5]$/u.test(String(value.slotId)) || value.kind === "quick" && value.slotId === "quick-1";
  return value.schemaVersion === 2 && value.format === "world.player-save-slot" && validSlotIdentity &&
    validNullableId(value.chapterId) && (value.chapterTitle === null || typeof value.chapterTitle === "string" && value.chapterTitle.length > 0 && value.chapterTitle.length <= 256) &&
    typeof value.sceneTitle === "string" && value.sceneTitle.length > 0 && value.sceneTitle.length <= 256 && value.route === null &&
    isRecord(value.customMetadata) && Object.keys(value.customMetadata).length === 0 && validPreviewMetadata(value.preview) &&
    (value.migratedFromSchemaVersion === null || value.migratedFromSchemaVersion === 1);
}

function validSlotV3(value: unknown): value is WorldPlayerSaveSlotV3 {
  return isRecord(value) && hasExactKeys(value, "readingExcerpt" in value ? [...slotV3Keys, "readingExcerpt"] : slotV3Keys) && validPayload(value) && validV3Fields(value);
}

export function readWorldPlayerSaveSlotV3(value: unknown): WorldPlayerSaveSlotV3 {
  if (!validSlotV3(value)) throw new TypeError("WORLD_PLAYER_SAVE_CORRUPT");
  return value;
}

function validV3Fields(value: Record<string, unknown>): boolean {
  if (!validCommonMetadata(value)) return false;
  if ("readingExcerpt" in value && (typeof value.readingExcerpt !== "string" || value.readingExcerpt.length === 0 || Array.from(value.readingExcerpt).length > 160)) return false;
  const kind = value.kind;
  const validSlotIdentity = kind === "manual" && /^manual-(?:[1-9]|1[0-2])$/u.test(String(value.slotId)) ||
    kind === "auto" && /^auto-[1-5]$/u.test(String(value.slotId)) || kind === "quick" && value.slotId === "quick-1" ||
    kind === "checkpoint" && /^checkpoint-[1-3]$/u.test(String(value.slotId));
  const validCheckpointIdentity = kind === "checkpoint" ? validId(value.checkpointStepId) : value.checkpointStepId === null;
  const metadata = value.customMetadata;
  const validMetadata = isRecord(metadata) && Object.keys(metadata).every(key=>key==="readingEventUsage"||key==="scenePlayback"||key==="routeBookmarks")
    && (!Object.hasOwn(metadata,"readingEventUsage")||isReadingEventUsage(metadata.readingEventUsage))
    && (!Object.hasOwn(metadata,"routeBookmarks")||isPlayerRouteBookmarks(metadata.routeBookmarks))
    && (!Object.hasOwn(metadata,"scenePlayback")||isSavedScenePlaybackPosition(metadata.scenePlayback)&&metadata.scenePlayback.sceneId===value.sceneId);
  return value.schemaVersion === 3 && value.format === "world.player-save-slot" && validSlotIdentity && validCheckpointIdentity &&
    validNullableId(value.chapterId) && (value.chapterTitle === null || typeof value.chapterTitle === "string" && value.chapterTitle.length > 0 && value.chapterTitle.length <= 256) &&
    typeof value.sceneTitle === "string" && value.sceneTitle.length > 0 && value.sceneTitle.length <= 256 && value.route === null &&
    validMetadata && validPreviewMetadata(value.preview) &&
    (value.migratedFromSchemaVersion === null || value.migratedFromSchemaVersion === 1 || value.migratedFromSchemaVersion === 2);
}

export function createWorldPlayerSaveSlotV1(source: WorldPlayerSaveSlotSourceV1): WorldPlayerSaveSlotV1 {
  const slot: WorldPlayerSaveSlotV1 = { schemaVersion: 1, format: "world.player-save-slot", kind: "manual", previewImage: null, ...source };
  if (!validSlotV1(slot)) throw new TypeError("WORLD_PLAYER_SAVE_SLOT_INVALID");
  return slot;
}

export function createWorldPlayerSaveSlotV2(source: WorldPlayerSaveSlotSourceV2): WorldPlayerSaveSlotV2 {
  const slot: WorldPlayerSaveSlotV2 = { ...source, schemaVersion: 2, format: "world.player-save-slot", migratedFromSchemaVersion: source.migratedFromSchemaVersion ?? null };
  if (!validSlotV2(slot)) throw new TypeError("WORLD_PLAYER_SAVE_SLOT_INVALID");
  return slot;
}

export function createWorldPlayerSaveSlotV3(source: WorldPlayerSaveSlotSourceV3): WorldPlayerSaveSlotV3 {
  const slot: WorldPlayerSaveSlotV3 = { ...source, schemaVersion: 3, format: "world.player-save-slot", migratedFromSchemaVersion: source.migratedFromSchemaVersion ?? null };
  if (!validSlotV3(slot)) throw new TypeError("WORLD_PLAYER_SAVE_SLOT_INVALID");
  return slot;
}

function normalizeSlot(value: unknown): WorldPlayerSaveSlotV3 {
  if (validSlotV3(value)) return value;
  if (validSlotV2(value)) return createWorldPlayerSaveSlotV3({
    kind: value.kind, slotId: value.slotId, projectId: value.projectId, buildId: value.buildId, savedAtEpochMilliseconds: value.savedAtEpochMilliseconds,
    title: value.title, sceneId: value.sceneId, presentationKind: value.presentationKind, runtimeStateHash: value.runtimeStateHash,
    sessionArtifactHash: value.sessionArtifactHash, serializedSessionSave: value.serializedSessionSave,
    chapterId: value.chapterId, chapterTitle: value.chapterTitle, sceneTitle: value.sceneTitle, route: null, customMetadata: {}, preview: value.preview,
    checkpointStepId: null, migratedFromSchemaVersion: 2
  });
  if (validSlotV1(value)) return createWorldPlayerSaveSlotV3({
    kind: "manual", slotId: value.slotId, projectId: value.projectId, buildId: value.buildId, savedAtEpochMilliseconds: value.savedAtEpochMilliseconds,
    title: value.title, sceneId: value.sceneId, presentationKind: value.presentationKind, runtimeStateHash: value.runtimeStateHash,
    sessionArtifactHash: value.sessionArtifactHash, serializedSessionSave: value.serializedSessionSave,
    chapterId: null, chapterTitle: null, sceneTitle: value.sceneId, route: null, customMetadata: {},
    preview: { status: "unavailable", reason: "legacy-v1" }, checkpointStepId: null, migratedFromSchemaVersion: 1
  });
  throw new TypeError("WORLD_PLAYER_SAVE_CORRUPT");
}

function key(projectId: string, slotId: string): string {
  if (!validId(projectId) || !validId(slotId)) throw new TypeError("WORLD_PLAYER_SAVE_ID_INVALID");
  return `${projectId}\0${slotId}`;
}

function normalizeSummary(record: unknown): WorldPlayerSaveSummaryV3 {
  const value = readPlayerStorageMetadata(record);
  const fields = (keys: readonly string[]) => hasExactKeys(value, keys.filter(name => name !== "serializedSessionSave"));
  if (fields("readingExcerpt" in value ? [...slotV3Keys, "readingExcerpt"] : slotV3Keys) && validV3Fields(value)) return value as unknown as WorldPlayerSaveSummaryV3;
  if (fields(slotV2Keys) && validV2Fields(value)) return { ...value, schemaVersion: 3, checkpointStepId: null, migratedFromSchemaVersion: 2 } as unknown as WorldPlayerSaveSummaryV3;
  if (fields(slotV1Keys) && validV1Fields(value)) {
    const { previewImage: _preview, ...metadata } = value;
    return { ...metadata, schemaVersion: 3, chapterId: null, chapterTitle: null, sceneTitle: value.sceneId,
      route: null, customMetadata: {}, preview: { status: "unavailable", reason: "legacy-v1" }, checkpointStepId: null,
      migratedFromSchemaVersion: 1 } as unknown as WorldPlayerSaveSummaryV3;
  }
  throw new TypeError("WORLD_PLAYER_SAVE_CORRUPT");
}

async function projectRecords(database: IDBDatabase, projectId: string): Promise<readonly { readonly recordKey: IDBValidKey; readonly record: unknown }[]> {
  if (!validId(projectId)) throw new TypeError("WORLD_PLAYER_SAVE_ID_INVALID");
  const transaction = database.transaction(WORLD_PLAYER_SAVE_STORE_NAME, "readonly");
  const done = transactionDone(transaction);
  const store = transaction.objectStore(WORLD_PLAYER_SAVE_STORE_NAME);
  // Other projects' payloads must never be cloned or decoded just to list this one.
  const records = new Promise<readonly { recordKey: IDBValidKey; record: unknown }[]>((resolve, reject) => {
    const request = store.getAllKeys();
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const selected = request.result.filter(recordKey => typeof recordKey === "string" && recordKey.startsWith(`${projectId}\0`));
      Promise.all(selected.map(async recordKey => ({ recordKey, record: await requestResult(store.get(recordKey)) }))).then(resolve, reject);
    };
  });
  return (await Promise.all([records, done]))[0];
}

function checkedRecordIdentity(slot: WorldPlayerSaveSummaryV3, projectId: string, recordKey: IDBValidKey): void {
  if (slot.projectId !== projectId || key(slot.projectId, slot.slotId) !== recordKey) throw new TypeError("WORLD_PLAYER_SAVE_CORRUPT");
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.addEventListener("success", () => resolve(request.result), { once: true });
    request.addEventListener("error", () => reject(request.error ?? new Error("WORLD_PLAYER_SAVE_IO_FAILURE")), { once: true });
  });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.addEventListener("complete", () => resolve(), { once: true });
    transaction.addEventListener("abort", () => reject(transaction.error ?? new Error("WORLD_PLAYER_SAVE_IO_FAILURE")), { once: true });
    transaction.addEventListener("error", () => reject(transaction.error ?? new Error("WORLD_PLAYER_SAVE_IO_FAILURE")), { once: true });
  });
}

function openDatabase(factory: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = factory.open(WORLD_PLAYER_SAVE_DATABASE_NAME, WORLD_PLAYER_SAVE_DATABASE_VERSION);
    request.addEventListener("upgradeneeded", () => {
      if (!request.result.objectStoreNames.contains(WORLD_PLAYER_SAVE_STORE_NAME)) request.result.createObjectStore(WORLD_PLAYER_SAVE_STORE_NAME);
      if (!request.result.objectStoreNames.contains(WORLD_PLAYER_SAVE_PREVIEW_STORE_NAME)) request.result.createObjectStore(WORLD_PLAYER_SAVE_PREVIEW_STORE_NAME);
      if (!request.result.objectStoreNames.contains(WORLD_PLAYER_RECOVERY_STORE_NAME)) request.result.createObjectStore(WORLD_PLAYER_RECOVERY_STORE_NAME);
    });
    request.addEventListener("success", () => {
      request.result.addEventListener("versionchange", () => request.result.close());
      resolve(request.result);
    }, { once: true });
    request.addEventListener("error", () => reject(request.error ?? new Error("WORLD_PLAYER_SAVE_UNAVAILABLE")), { once: true });
    request.addEventListener("blocked", () => reject(new Error("WORLD_PLAYER_SAVE_BLOCKED")), { once: true });
  });
}

function checkedWrite(slot: WorldPlayerSaveSlotV1 | WorldPlayerSaveSlotV2 | WorldPlayerSaveSlotV3): WorldPlayerSaveSlotV3 {
  if (!validSlotV1(slot) && !validSlotV2(slot) && !validSlotV3(slot)) throw new TypeError("WORLD_PLAYER_SAVE_SLOT_INVALID");
  return normalizeSlot(slot);
}

function validPreviewBlobShape(slot: WorldPlayerSaveSlotV3, preview: Blob | undefined): boolean {
  if (slot.preview.status === "unavailable") return preview === undefined;
  return preview !== undefined && preview.type === slot.preview.mimeType && preview.size === slot.preview.byteLength && preview.size <= WORLD_PLAYER_SAVE_PREVIEW_MAXIMUM_BYTES;
}

export async function worldPlayerSavePreviewSha256V1(blob: Blob, subtle: SubtleCrypto = crypto.subtle): Promise<string> {
  const digest = await subtle.digest("SHA-256", await blob.arrayBuffer());
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export class IndexedDbWorldPlayerSaveStoreV3 implements WorldPlayerSaveStoreV3 {
  readonly version = WORLD_PLAYER_SAVE_STORE_VERSION;
  readonly backend = "indexeddb";
  private readonly database: Promise<IDBDatabase>;
  private readonly subtle: SubtleCrypto;
  private readonly writes = new PlayerStorageWriteQueue();
  private previewBlobsUnsupported = false;
  private previewBlobsSupported = false;
  get previewStorage(): 'unknown' | 'unavailable' { return this.previewBlobsUnsupported ? 'unavailable' : 'unknown'; }

  constructor(factory: IDBFactory = indexedDB, subtle: SubtleCrypto = crypto.subtle) {
    this.database = openDatabase(factory);
    this.subtle = subtle;
  }

  async list(projectId: string): Promise<readonly WorldPlayerSaveSlotV3[]> {
    const records = await projectRecords(await this.database, projectId);
    // Decode sequentially: listing many long saves must not inflate them all at once.
    const slots: WorldPlayerSaveSlotV3[] = [];
    for (const { recordKey, record } of records) {
      const slot = normalizeSlot(await unpackPlayerStorageRecord(record, this.subtle));
      checkedRecordIdentity(slot, projectId, recordKey); slots.push(slot);
    }
    return slots.sort((left, right) => left.slotId.localeCompare(right.slotId));
  }

  async listSummaries(projectId: string): Promise<readonly WorldPlayerSaveSummaryV3[]> {
    const records = await projectRecords(await this.database, projectId);
    return records.map(({ recordKey, record }) => {
      const summary = normalizeSummary(record);
      checkedRecordIdentity(summary, projectId, recordKey);
      return summary;
    }).sort((left, right) => left.slotId.localeCompare(right.slotId));
  }

  async read(projectId: string, slotId: string): Promise<WorldPlayerSaveSlotV3 | null> {
    const database = await this.database;
    const transaction = database.transaction(WORLD_PLAYER_SAVE_STORE_NAME, "readonly");
    const done = transactionDone(transaction);
    const record = await requestResult(transaction.objectStore(WORLD_PLAYER_SAVE_STORE_NAME).get(key(projectId, slotId)));
    await done;
    if (record === undefined) return null;
    const slot = normalizeSlot(await unpackPlayerStorageRecord(record, this.subtle));
    if (slot.projectId !== projectId || slot.slotId !== slotId) throw new TypeError("WORLD_PLAYER_SAVE_CORRUPT");
    return slot;
  }

  async readPreview(projectId: string, slotId: string): Promise<Blob | null> {
    const database = await this.database;
    const transaction = database.transaction([WORLD_PLAYER_SAVE_STORE_NAME, WORLD_PLAYER_SAVE_PREVIEW_STORE_NAME], "readonly");
    const done = transactionDone(transaction);
    const recordKey = key(projectId, slotId);
    const [metadataRecord, record] = await Promise.all([
      requestResult(transaction.objectStore(WORLD_PLAYER_SAVE_STORE_NAME).get(recordKey)),
      requestResult(transaction.objectStore(WORLD_PLAYER_SAVE_PREVIEW_STORE_NAME).get(recordKey))
    ]);
    await done;
    if (metadataRecord === undefined && record === undefined) return null;
    if (metadataRecord === undefined) throw new TypeError("WORLD_PLAYER_SAVE_CORRUPT");
    const slot = normalizeSummary(metadataRecord);
    if (slot.projectId !== projectId || slot.slotId !== slotId) throw new TypeError("WORLD_PLAYER_SAVE_CORRUPT");
    if (slot.preview.status === "unavailable") {
      if (record !== undefined) throw new TypeError("WORLD_PLAYER_SAVE_CORRUPT");
      return null;
    }
    if (record === undefined) throw new TypeError("WORLD_PLAYER_SAVE_CORRUPT");
    if (!(record instanceof Blob) && (!isRecord(record) || typeof record.size !== "number" || typeof record.type !== "string")) {
      throw new TypeError("WORLD_PLAYER_SAVE_CORRUPT");
    }
    const blob = record as Blob;
    if (blob.type !== slot.preview.mimeType || blob.size !== slot.preview.byteLength || await worldPlayerSavePreviewSha256V1(blob, this.subtle) !== slot.preview.sha256) {
      throw new TypeError("WORLD_PLAYER_SAVE_CORRUPT");
    }
    return blob;
  }

  async write(slot: WorldPlayerSaveSlotV1 | WorldPlayerSaveSlotV2 | WorldPlayerSaveSlotV3, preview?: Blob): Promise<void> {
    await this.writeRecord(slot, preview);
  }

  async writeIfUnchanged(slot: WorldPlayerSaveSlotV3, expected: WorldPlayerSaveSummaryV3 | null, preview?: Blob): Promise<boolean> {
    if (expected !== null && (expected.projectId !== slot.projectId || expected.slotId !== slot.slotId)) throw new TypeError("WORLD_PLAYER_SAVE_EXPECTATION_INVALID");
    return this.writeRecord(slot, preview, expected);
  }

  private async writeRecord(slot: WorldPlayerSaveSlotV1 | WorldPlayerSaveSlotV2 | WorldPlayerSaveSlotV3, preview?: Blob, expected?: WorldPlayerSaveSummaryV3 | null): Promise<boolean> {
    const checked = structuredClone(checkedWrite(slot));
    const expectation = expected === undefined ? undefined : structuredClone(expected);
    return this.writes.run(async () => {
      if (!validPreviewBlobShape(checked, preview)) throw new TypeError("WORLD_PLAYER_SAVE_PREVIEW_INVALID");
      if (checked.preview.status === "available" && preview !== undefined && await worldPlayerSavePreviewSha256V1(preview, this.subtle) !== checked.preview.sha256) {
        throw new TypeError("WORLD_PLAYER_SAVE_PREVIEW_INVALID");
      }
      const database = await this.database;
      const recordKey = key(checked.projectId, checked.slotId);
      const commit = async (value: WorldPlayerSaveSlotV3, image: Blob | undefined): Promise<boolean> => {
        const packed = await packPlayerStorageRecord(value, this.subtle);
        const transaction = database.transaction([WORLD_PLAYER_SAVE_STORE_NAME, WORLD_PLAYER_SAVE_PREVIEW_STORE_NAME], "readwrite", { durability: "strict" });
        // Request errors bubble before rollback has finished. Only final
        // completion/abort may release this transaction or start a retry.
        const done = new Promise<void>((resolve, reject) => {
          transaction.addEventListener('complete', () => resolve(), { once: true });
          transaction.addEventListener('abort', () => reject(transaction.error ?? new Error('WORLD_PLAYER_SAVE_IO_FAILURE')), { once: true });
        });
        transaction.addEventListener('error', event => {
          // Own rollback once, rather than race the failed request's implicit
          // abort (some WebKit hosts otherwise never deliver the final event).
          event.preventDefault();
          try { transaction.abort(); } catch { /* Already aborting/inactive. */ }
        });
        let previewFailure: unknown;
        try {
          if (expectation !== undefined) {
            const record = await requestResult(transaction.objectStore(WORLD_PLAYER_SAVE_STORE_NAME).get(recordKey));
            const actual = record === undefined ? null : normalizeSummary(record);
            if (canonicalPlayerDataStringifyV1(actual) !== canonicalPlayerDataStringifyV1(expectation)) { await done; return false; }
          }
          transaction.objectStore(WORLD_PLAYER_SAVE_STORE_NAME).put(packed, recordKey);
          if (image === undefined) transaction.objectStore(WORLD_PLAYER_SAVE_PREVIEW_STORE_NAME).delete(recordKey);
          else {
            try {
              const request = transaction.objectStore(WORLD_PLAYER_SAVE_PREVIEW_STORE_NAME).put(image, recordKey);
              request.addEventListener('error', () => { previewFailure = request.error; }, { once: true });
            } catch (error) { previewFailure = error; throw error; }
          }
          await done;
          return true;
        } catch (error) {
          try { transaction.abort(); } catch { /* A request failure may have aborted it already. */ }
          await done.catch(() => undefined);
          if (image && isRecord(previewFailure) && ['UnknownError', 'DataCloneError'].includes(String(previewFailure.name))) throw new PreviewBlobStorageError();
          throw error;
        }
      };
      const withoutPreview: WorldPlayerSaveSlotV3 = { ...checked, preview: { status: 'unavailable', reason: 'capture-unavailable' } };
      if (this.previewBlobsUnsupported && preview) return commit(withoutPreview, undefined);
      if (preview && !this.previewBlobsSupported) {
        // Probe in one store, with no slot metadata at risk. Windows WebKit
        // can fail Blob preparation without finishing a multi-store abort.
        if (await probePreviewBlobStorage(database, preview)) this.previewBlobsSupported = true;
        else {
          const written = await commit(withoutPreview, undefined);
          if (written) this.previewBlobsUnsupported = true;
          return written;
        }
      }
      try { return await commit(checked, preview); }
      catch (error) {
        if (!(error instanceof PreviewBlobStorageError)) throw error;
        // The first transaction is fully aborted. Retry only optional Blob
        // rejection, with the same CAS expectation checked again atomically.
        const written = await commit(withoutPreview, undefined);
        if (written) this.previewBlobsUnsupported = true;
        return written;
      }
    });
  }
}

class PreviewBlobStorageError extends Error {}

/** A reserved, non-slot key is always rolled back, even on supported hosts. */
function probePreviewBlobStorage(database: IDBDatabase, preview: Blob): Promise<boolean> {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(WORLD_PLAYER_SAVE_PREVIEW_STORE_NAME, 'readwrite');
    let supported = false, failure: unknown;
    transaction.addEventListener('complete', () => reject(new Error('WORLD_PLAYER_SAVE_PREVIEW_PROBE_NOT_ABORTED')), { once: true });
    transaction.addEventListener('abort', () => {
      if (supported && failure === undefined) resolve(true);
      else if (isRecord(failure) && ['UnknownError', 'DataCloneError'].includes(String(failure.name))) resolve(false);
      else reject(failure ?? transaction.error ?? new Error('WORLD_PLAYER_SAVE_IO_FAILURE'));
    }, { once: true });
    try {
      const request = transaction.objectStore(WORLD_PLAYER_SAVE_PREVIEW_STORE_NAME).put(preview, '\0preview-capability');
      request.addEventListener('success', () => { supported = true; transaction.abort(); }, { once: true });
      // Let a single-store request finish its natural abort before continuing.
      request.addEventListener('error', () => { failure = request.error; }, { once: true });
    } catch (error) { failure = error; transaction.abort(); }
  });
}
