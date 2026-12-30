import { browserBlobDigest } from './browser-blob-digest';
import {
  AssetBlobError,
  ASSET_RESTORE_INTENT_RECORD_ID,
  assetIndexContentDigest,
  assetRestoreRecoveryRoot,
  assetBackupProtectionRoot,
  assetBackupRecordId,
  auditAssetLifecycle,
  assertBlobDigest,
  auditAssetIndex,
  createAssetBackupSnapshot,
  createAssetBackupRestoreIntent,
  createAssetLifecycleManifest,
  createAssetIndex,
  createBlobDigest,
  createLosslessDicingPngDeliveryRecipeDigest,
  DEFAULT_ASSET_LIFECYCLE_POLICY,
  eligibleAssetGarbage,
  expiredTrashDigests,
  inspectUntrustedMedia,
  markAssetGarbageTrashed,
  markAssetTrashPurged,
  parseAssetBackupSnapshot,
  parseAssetBackupRestoreIntent,
  parseAssetIndex,
  parseAssetLifecycleManifest,
  evaluateLosslessDicingEncodedDecision,
  parseLosslessDicingPngDeliveryManifest,
  planAssetGarbageCollection,
  prepareAssetMetadataSidecar,
  protectAssetRoot,
  removeAssetProtectionRoot,
  registerAssetDerivative,
  reconstructLosslessDicingAtlasImage,
  replaceAssetBackupRoots,
  prepareAssetImport,
  restoreTrashedAsset,
  serializeAssetLifecycleManifest,
  serializeAssetBackupSnapshot,
  serializeAssetBackupRestoreIntent,
  serializeAssetIndex,
  serializeLosslessDicingPngDeliveryManifest,
  updateAssetLifecycleForIndex,
  type AssetBlobErrorCode,
  type AssetBlobOperation,
  type AssetBlobStore,
  type AssetImportInput,
  type AssetImportOptions,
  type AssetImportResult,
  type AssetBackupSnapshot,
  type AssetBackupRestoreIntent,
  type AssetIndex,
  type AssetIndexAuditReport,
  type AssetLifecycleAuditReport,
  type AssetLifecycleManifest,
  type AssetLifecyclePolicy,
  type BlobDigest,
  type LosslessDicingAtlasPage,
  type LosslessDicingEncodedDecision,
  type ProjectBackup,
  type ProjectWriterLease
} from "@world-studio/project-persistence";
import {
  ASSET_BACKUP_STORE_NAME,
  ASSET_BLOB_STORE_NAME,
  ASSET_INDEX_STORE_NAME,
  ASSET_LIFECYCLE_STORE_NAME,
  ASSET_TRASH_STORE_NAME,
  PROJECT_FILE_STORE_NAME,
  indexedDbRequestResult,
  indexedDbTransactionDone,
  matchesLiveWriterLease,
  openWorldStudioDatabase,
  readWriterLeaseState,
  writerLeaseKey
} from "./indexeddb-project-store";

export type IndexedDbAssetImportPhase = "blob-ready" | "index-publishing";

export interface IndexedDbAssetImportOptions extends AssetImportOptions {
  readonly signal?: AbortSignal;
  readonly onPhase?: (phase: IndexedDbAssetImportPhase) => void;
}

export interface IndexedDbAssetRepositoryOptions {
  readonly now?: () => number;
}

export interface AssetGarbageCollectionResult {
  readonly manifest: AssetLifecycleManifest;
  readonly audit: AssetLifecycleAuditReport;
  readonly affectedDigests: readonly BlobDigest[];
}

export interface IndexedDbAssetImportResult extends AssetImportResult {
  readonly lifecycle: AssetLifecycleManifest;
}

export interface PortableAssetBundleImportResult {
  readonly index: AssetIndex;
  readonly lifecycle: AssetLifecycleManifest;
  readonly createdBlobCount: number;
  readonly existingBlobCount: number;
}

export interface AssetBackupReconciliationResult {
  readonly manifest: AssetLifecycleManifest;
  readonly linkedRecordIds: readonly string[];
  readonly unlinkedRecordIds: readonly string[];
}

export interface AssetDerivativeBuildResult {
  readonly manifest: AssetLifecycleManifest;
  readonly digest: BlobDigest;
  readonly blobStatus: "created" | "existing";
}

export interface AssetThumbnailPublication {
  readonly bytes: Uint8Array;
  readonly width: number;
  readonly height: number;
  readonly mimeType: "image/png";
  readonly recipeName: string;
  readonly recipeDigest: BlobDigest;
}

export interface AssetDicingAtlasPublication {
  readonly groupId: string;
  readonly expectedPlanDigest: BlobDigest;
  readonly sources: readonly { readonly assetId: string; readonly sourceDigest: BlobDigest }[];
  readonly deliveryManifestJson: string;
  readonly pages: readonly (LosslessDicingAtlasPage & { readonly encoded: Uint8Array })[];
}

export interface AssetDicingAtlasPublicationResult {
  readonly manifest: AssetLifecycleManifest;
  readonly manifestDigest: BlobDigest;
  readonly pageDigests: readonly BlobDigest[];
  readonly createdBlobCount: number;
  readonly blobStatus: "created" | "existing";
  readonly decision: LosslessDicingEncodedDecision;
}

export interface AssetDicingRuntimePublication {
  readonly deliveryManifestJson: string;
  readonly manifestDigest: BlobDigest;
  readonly encodedPages: readonly { readonly pageId: string; readonly digest: BlobDigest; readonly bytes: Uint8Array }[];
}

export interface AssetBackupRestoreResult {
  readonly status: "none" | "aborted" | "completed";
  readonly index: AssetIndex;
  readonly manifest: AssetLifecycleManifest;
  readonly intent?: AssetBackupRestoreIntent;
}

function cancelled(subject: string): AssetBlobError {
  return new AssetBlobError("CANCELLED", "index", subject, "Asset import was cancelled");
}

function assertNotCancelled(signal: AbortSignal | undefined, subject: string): void {
  if (signal?.aborted === true) throw cancelled(subject);
}

function storedBytes(value: unknown): Uint8Array | null {
  if (value instanceof Uint8Array) return value;
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (ArrayBuffer.isView(value)) {
    return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  }
  return null;
}

export function normalizeIndexedDbAssetError(
  error: unknown,
  operation: AssetBlobOperation,
  subject: string,
  signal?: AbortSignal
): AssetBlobError {
  if (error instanceof AssetBlobError) return error;
  if (signal?.aborted === true) return cancelled(subject);
  const projectCode = typeof error === "object" && error !== null && "code" in error
    ? String(error.code)
    : undefined;
  if (projectCode === "LEASE_REQUIRED" || projectCode === "LEASE_LOST") {
    return new AssetBlobError(projectCode, operation, subject, "Writer lease is required for asset publication");
  }
  const name = typeof error === "object" && error !== null && "name" in error
    ? String(error.name)
    : "";
  const code: AssetBlobErrorCode = name === "QuotaExceededError"
    ? "NO_SPACE"
    : name === "NotAllowedError" || name === "SecurityError"
      ? "PERMISSION_DENIED"
      : name === "AbortError" || name === "TransactionInactiveError"
          ? "BUSY"
          : name === "InvalidStateError" || name === "VersionError"
            ? "UNAVAILABLE"
            : "IO_FAILURE";
  return new AssetBlobError(code, operation, subject, `IndexedDB asset ${operation} failed (${name || projectCode || "unknown"})`);
}

/**
 * Project-scoped Web repository. Blob publication and Asset Index publication share
 * one fenced IndexedDB transaction, so cancellation or failure rolls both back.
 */
export class IndexedDbAssetRepository implements AssetBlobStore {
  readonly capabilities = {
    backend: "indexeddb",
    immutableWrites: true,
    verifiedReads: true,
    durability: "browser-managed",
    workspaceScope: "origin-private"
  } as const;
  private readonly database: Promise<IDBDatabase>;
  private readonly now: () => number;
  private activeLease: ProjectWriterLease | null = null;

  constructor(
    indexedDb: IDBFactory,
    private readonly projectId: string,
    options: IndexedDbAssetRepositoryOptions = {}
  ) {
    this.database = openWorldStudioDatabase(indexedDb);
    this.now = options.now ?? Date.now;
  }

  activateWriterLease(lease: ProjectWriterLease | null): void {
    this.activeLease = lease;
  }

  async loadIndex(): Promise<AssetIndex> {
    try {
      const database = await this.database;
      const transaction = database.transaction(ASSET_INDEX_STORE_NAME, "readonly");
      const source = await indexedDbRequestResult(transaction.objectStore(ASSET_INDEX_STORE_NAME).get(this.projectId));
      await indexedDbTransactionDone(transaction);
      if (source === undefined) return createAssetIndex();
      if (typeof source !== "string") {
        throw new AssetBlobError("INVALID_ASSET", "index", this.projectId, "Stored asset index is not UTF-8 JSON text");
      }
      return parseAssetIndex(source);
    } catch (error) {
      throw normalizeIndexedDbAssetError(error, "index", this.projectId);
    }
  }

  async loadLifecycle(): Promise<AssetLifecycleManifest> {
    try {
      const database = await this.database;
      const transaction = database.transaction([ASSET_INDEX_STORE_NAME, ASSET_LIFECYCLE_STORE_NAME], "readonly");
      const indexSource = await indexedDbRequestResult(transaction.objectStore(ASSET_INDEX_STORE_NAME).get(this.projectId));
      const index = indexSource === undefined ? createAssetIndex() : typeof indexSource === "string"
        ? parseAssetIndex(indexSource)
        : (() => { throw new AssetBlobError("INVALID_ASSET", "index", this.projectId, "Stored asset index is invalid"); })();
      const source = await indexedDbRequestResult(transaction.objectStore(ASSET_LIFECYCLE_STORE_NAME).get(this.projectId));
      await indexedDbTransactionDone(transaction);
      const manifest = source === undefined ? createAssetLifecycleManifest(index, this.now()) : typeof source === "string"
        ? parseAssetLifecycleManifest(source)
        : (() => { throw new AssetBlobError("INVALID_ASSET", "index", this.projectId, "Stored lifecycle manifest is invalid"); })();
      const audit = auditAssetLifecycle(manifest, index, this.now());
      if (audit.status === "fail") throw new AssetBlobError("INVALID_ASSET", "index", this.projectId, audit.findings[0] ?? "Lifecycle audit failed");
      return manifest;
    } catch (error) {
      throw normalizeIndexedDbAssetError(error, "index", this.projectId);
    }
  }

  async importAsset(
    input: AssetImportInput,
    options: IndexedDbAssetImportOptions
  ): Promise<IndexedDbAssetImportResult> {
    assertNotCancelled(options.signal, input.assetId);
    const loadedIndex = await this.loadIndex();
    assertNotCancelled(options.signal, input.assetId);
    const prepared = prepareAssetImport(loadedIndex, input, options);
    const database = await this.database;
    const transaction = database.transaction(
      [PROJECT_FILE_STORE_NAME, ASSET_BLOB_STORE_NAME, ASSET_INDEX_STORE_NAME, ASSET_LIFECYCLE_STORE_NAME],
      "readwrite",
      { durability: "strict" }
    );
    const cancelTransaction = () => {
      try { transaction.abort(); } catch { /* Transaction already completed. */ }
    };
    options.signal?.addEventListener("abort", cancelTransaction, { once: true });
    try {
      await this.assertActiveLease(transaction.objectStore(PROJECT_FILE_STORE_NAME), "index", input.assetId);
      const indexStore = transaction.objectStore(ASSET_INDEX_STORE_NAME);
      const persistedSource = await indexedDbRequestResult(indexStore.get(this.projectId));
      const persistedIndex = persistedSource === undefined
        ? createAssetIndex()
        : typeof persistedSource === "string"
          ? parseAssetIndex(persistedSource)
          : (() => { throw new AssetBlobError("INVALID_ASSET", "index", this.projectId, "Stored asset index is invalid"); })();
      if (persistedIndex.indexRevision !== options.expectedIndexRevision ||
          serializeAssetIndex(persistedIndex) !== serializeAssetIndex(loadedIndex)) {
        throw new AssetBlobError(
          "STALE_INDEX_REVISION",
          "index",
          input.assetId,
          `Asset index changed before publication; expected r${options.expectedIndexRevision}, current r${persistedIndex.indexRevision}`
        );
      }
      const lifecycleStore = transaction.objectStore(ASSET_LIFECYCLE_STORE_NAME);
      const lifecycleSource = await indexedDbRequestResult(lifecycleStore.get(this.projectId));
      const lifecycle = lifecycleSource === undefined
        ? createAssetLifecycleManifest(persistedIndex, this.now())
        : typeof lifecycleSource === "string"
          ? parseAssetLifecycleManifest(lifecycleSource)
          : (() => { throw new AssetBlobError("INVALID_ASSET", "index", this.projectId, "Stored lifecycle manifest is invalid"); })();
      const lifecycleAudit = auditAssetLifecycle(lifecycle, persistedIndex, this.now());
      if (lifecycleAudit.status === "fail") throw new AssetBlobError("INVALID_ASSET", "index", this.projectId, lifecycleAudit.findings[0] ?? "Lifecycle audit failed");
      assertNotCancelled(options.signal, input.assetId);
      const blobStore = transaction.objectStore(ASSET_BLOB_STORE_NAME);
      const key = this.blobKey(prepared.digest);
      const existingValue = await indexedDbRequestResult(blobStore.get(key));
      let blobStatus: "created" | "existing";
      if (existingValue === undefined) {
        blobStore.put(input.bytes.slice(), key);
        blobStatus = "created";
      } else {
        const existing = storedBytes(existingValue);
        if (existing === null || createBlobDigest(existing) !== prepared.digest) {
          throw new AssetBlobError("CORRUPT_BLOB", "put", prepared.digest, "Existing IndexedDB blob failed SHA-256 verification");
        }
        blobStatus = "existing";
      }
      options.onPhase?.("blob-ready");
      assertNotCancelled(options.signal, input.assetId);
      options.onPhase?.("index-publishing");
      indexStore.put(serializeAssetIndex(prepared.index), this.projectId);
      const nextLifecycle = updateAssetLifecycleForIndex(lifecycle, persistedIndex, prepared.index, this.now());
      lifecycleStore.put(serializeAssetLifecycleManifest(nextLifecycle), this.projectId);
      await indexedDbTransactionDone(transaction);
      return { index: prepared.index, entry: prepared.entry, blobStatus, lifecycle: nextLifecycle };
    } catch (error) {
      cancelTransaction();
      throw normalizeIndexedDbAssetError(error, "index", input.assetId, options.signal);
    } finally {
      options.signal?.removeEventListener("abort", cancelTransaction);
    }
  }

  /** Small, additive imports publish all blobs/index/lifecycle together. Never replace an existing ID. */
  async importNewAssets(inputs: readonly AssetImportInput[], options: IndexedDbAssetImportOptions): Promise<{ readonly index: AssetIndex; readonly lifecycle: AssetLifecycleManifest }> {
    if (inputs.length > 24 || inputs.reduce((sum, input) => sum + input.bytes.byteLength, 0) > 64 * 1024 * 1024 || new Set(inputs.map(input => input.assetId)).size !== inputs.length) throw new AssetBlobError("RESOURCE_LIMIT", "index", this.projectId, "批次最多 24 项 / 64 MB，素材标识不能重复。");
    const snapshot = inputs.map(input => ({ ...input, bytes: input.bytes.slice() }));
    assertNotCancelled(options.signal, this.projectId);
    const loaded = await this.loadIndex();
    assertNotCancelled(options.signal, this.projectId);
    let nextIndex = loaded;
    const prepared = snapshot.map(input => {
      if (loaded.assets.some(entry => entry.assetId === input.assetId)) throw new AssetBlobError("INVALID_ASSET", "index", input.assetId, "素材标识已存在，未覆盖当前工程素材。");
      const next = prepareAssetImport(nextIndex, input, { ...options, expectedIndexRevision: nextIndex.indexRevision });
      nextIndex = next.index; return next;
    });
    const database = await this.database;
    assertNotCancelled(options.signal, this.projectId);
    const transaction = database.transaction([PROJECT_FILE_STORE_NAME, ASSET_BLOB_STORE_NAME, ASSET_INDEX_STORE_NAME, ASSET_LIFECYCLE_STORE_NAME], "readwrite", { durability: "strict" });
    const abort = () => { try { transaction.abort(); } catch { /* Already completed. */ } };
    options.signal?.addEventListener("abort", abort, { once: true });
    try {
      await this.assertActiveLease(transaction.objectStore(PROJECT_FILE_STORE_NAME), "index", this.projectId);
      const store = transaction.objectStore(ASSET_INDEX_STORE_NAME), raw = await indexedDbRequestResult(store.get(this.projectId));
      const current = raw === undefined ? createAssetIndex() : typeof raw === "string" ? parseAssetIndex(raw) : null;
      if (!current || current.indexRevision !== options.expectedIndexRevision || serializeAssetIndex(current) !== serializeAssetIndex(loaded)) throw new AssetBlobError("STALE_INDEX_REVISION", "index", this.projectId, "素材库已变化，请重新检查并预览皮肤。");
      const lifecycleStore = transaction.objectStore(ASSET_LIFECYCLE_STORE_NAME), rawLifecycle = await indexedDbRequestResult(lifecycleStore.get(this.projectId));
      const lifecycle = rawLifecycle === undefined ? createAssetLifecycleManifest(current, this.now()) : typeof rawLifecycle === "string" ? parseAssetLifecycleManifest(rawLifecycle) : null;
      if (!lifecycle || auditAssetLifecycle(lifecycle, current, this.now()).status === "fail") throw new AssetBlobError("INVALID_ASSET", "index", this.projectId, "资源生命周期记录需要先修复。");
      const blobs = transaction.objectStore(ASSET_BLOB_STORE_NAME);
      for (const [i, input] of snapshot.entries()) {
        assertNotCancelled(options.signal, input.assetId);
        const digest = prepared[i]!.digest, key = this.blobKey(digest), previous = await indexedDbRequestResult(blobs.get(key));
        if (previous === undefined) blobs.put(input.bytes, key);
        else { const bytes = storedBytes(previous); if (!bytes || createBlobDigest(bytes) !== digest) throw new AssetBlobError("CORRUPT_BLOB", "put", digest, "已有素材文件损坏，整批未提交。"); }
      }
      options.onPhase?.("blob-ready"); assertNotCancelled(options.signal, this.projectId);
      options.onPhase?.("index-publishing"); assertNotCancelled(options.signal, this.projectId);
      const nextLifecycle = updateAssetLifecycleForIndex(lifecycle, current, nextIndex, this.now());
      store.put(serializeAssetIndex(nextIndex), this.projectId); lifecycleStore.put(serializeAssetLifecycleManifest(nextLifecycle), this.projectId);
      await indexedDbTransactionDone(transaction);
      return { index: nextIndex, lifecycle: nextLifecycle };
    } catch (error) { abort(); throw normalizeIndexedDbAssetError(error, "index", this.projectId, options.signal); }
    finally { options.signal?.removeEventListener("abort", abort); }
  }

  async replaceFromPortableBundle(
    targetIndex: AssetIndex,
    blobs: ReadonlyMap<BlobDigest, Uint8Array>,
    expectedIndexRevision = 0
  ): Promise<PortableAssetBundleImportResult> {
    const index = parseAssetIndex(serializeAssetIndex(targetIndex));
    const expectedDigests = new Set(index.assets.map((entry) => entry.source.digest));
    if (expectedDigests.size !== blobs.size) {
      throw new AssetBlobError("INVALID_ASSET", "index", this.projectId, "Portable bundle Blob inventory does not match its Asset Index");
    }
    // Snapshot before the first await: callers cannot mutate a validated payload
    // while asynchronous hashing is pending. Hash each shared digest only once.
    const verifiedBlobs = new Map<BlobDigest, Uint8Array>();
    for (const digest of expectedDigests) {
      const bytes = blobs.get(digest);
      if (bytes === undefined || index.assets.some(entry => entry.source.digest === digest && bytes.byteLength !== entry.source.byteLength)) throw new AssetBlobError('CORRUPT_BLOB', 'put', digest, 'Portable bundle Blob has the wrong size');
      verifiedBlobs.set(digest, new Uint8Array(bytes));
    }
    for (const [digest, bytes] of verifiedBlobs) {
      if (await browserBlobDigest(bytes) !== digest) throw new AssetBlobError('CORRUPT_BLOB', 'put', digest, 'Portable bundle Blob failed SHA-256 verification');
    }
    const database = await this.database;
    const transaction = database.transaction(
        [PROJECT_FILE_STORE_NAME, ASSET_BLOB_STORE_NAME, ASSET_INDEX_STORE_NAME, ASSET_LIFECYCLE_STORE_NAME],
        "readwrite",
        { durability: "strict" }
    );
    try {
      await this.assertActiveLease(transaction.objectStore(PROJECT_FILE_STORE_NAME), "index", this.projectId);
      const indexStore = transaction.objectStore(ASSET_INDEX_STORE_NAME);
      const currentSource = await indexedDbRequestResult(indexStore.get(this.projectId));
      const currentIndex = currentSource === undefined ? createAssetIndex() : typeof currentSource === "string"
        ? parseAssetIndex(currentSource)
        : (() => { throw new AssetBlobError("INVALID_ASSET", "index", this.projectId, "Stored asset index is invalid"); })();
      const exactExistingIndex = serializeAssetIndex(currentIndex) === serializeAssetIndex(index);
      if (currentIndex.indexRevision !== expectedIndexRevision && !exactExistingIndex) {
        throw new AssetBlobError("STALE_INDEX_REVISION", "index", this.projectId, `Expected empty import target r${expectedIndexRevision}, current r${currentIndex.indexRevision}`);
      }
      const blobStore = transaction.objectStore(ASSET_BLOB_STORE_NAME);
      let createdBlobCount = 0;
      let existingBlobCount = 0;
      for (const [digest, bytes] of verifiedBlobs) {
        const key = this.blobKey(digest);
        const existingValue = await indexedDbRequestResult(blobStore.get(key));
        if (existingValue === undefined) {
          blobStore.put(bytes, key);
          createdBlobCount += 1;
        } else {
          const existing = storedBytes(existingValue);
          if (existing === null || createBlobDigest(existing) !== digest) {
            throw new AssetBlobError("CORRUPT_BLOB", "put", digest, "Existing IndexedDB blob failed SHA-256 verification");
          }
          existingBlobCount += 1;
        }
      }
      const lifecycle = createAssetLifecycleManifest(index, this.now());
      indexStore.put(serializeAssetIndex(index), this.projectId);
      transaction.objectStore(ASSET_LIFECYCLE_STORE_NAME).put(serializeAssetLifecycleManifest(lifecycle), this.projectId);
      await indexedDbTransactionDone(transaction);
      return { index, lifecycle, createdBlobCount, existingBlobCount };
    } catch (error) {
      try { transaction.abort(); } catch { /* Transaction already completed. */ }
      throw normalizeIndexedDbAssetError(error, "index", this.projectId);
    }
  }

  async put(digest: BlobDigest, bytes: Uint8Array): Promise<"created" | "existing"> {
    assertBlobDigest(digest, "put");
    if (createBlobDigest(bytes) !== digest) {
      throw new AssetBlobError("DIGEST_MISMATCH", "put", digest, "Input bytes do not match the claimed digest");
    }
    try {
      const database = await this.database;
      const transaction = database.transaction(
        [PROJECT_FILE_STORE_NAME, ASSET_BLOB_STORE_NAME],
        "readwrite",
        { durability: "strict" }
      );
      await this.assertActiveLease(transaction.objectStore(PROJECT_FILE_STORE_NAME), "put", digest);
      const store = transaction.objectStore(ASSET_BLOB_STORE_NAME);
      const key = this.blobKey(digest);
      const existingValue = await indexedDbRequestResult(store.get(key));
      if (existingValue !== undefined) {
        const existing = storedBytes(existingValue);
        if (existing === null || createBlobDigest(existing) !== digest) {
          transaction.abort();
          throw new AssetBlobError("CORRUPT_BLOB", "put", digest, "Existing IndexedDB blob failed SHA-256 verification");
        }
        await indexedDbTransactionDone(transaction);
        return "existing";
      }
      store.put(bytes.slice(), key);
      await indexedDbTransactionDone(transaction);
      return "created";
    } catch (error) {
      throw normalizeIndexedDbAssetError(error, "put", digest);
    }
  }

  async close(): Promise<void> {
    (await this.database).close();
  }

  async read(digest: BlobDigest): Promise<Uint8Array | null> {
    assertBlobDigest(digest, "read");
    try {
      const database = await this.database;
      const transaction = database.transaction(ASSET_BLOB_STORE_NAME, "readonly");
      const value = await indexedDbRequestResult(transaction.objectStore(ASSET_BLOB_STORE_NAME).get(this.blobKey(digest)));
      await indexedDbTransactionDone(transaction);
      if (value === undefined) return null;
      const bytes = storedBytes(value);
      if (bytes === null || await browserBlobDigest(bytes) !== digest) {
        throw new AssetBlobError("CORRUPT_BLOB", "read", digest, "Stored IndexedDB blob failed SHA-256 verification");
      }
      return bytes.slice();
    } catch (error) {
      throw normalizeIndexedDbAssetError(error, "read", digest);
    }
  }

  async list(): Promise<readonly BlobDigest[]> {
    try {
      const database = await this.database;
      const transaction = database.transaction(ASSET_BLOB_STORE_NAME, "readonly");
      const keys = await indexedDbRequestResult(transaction.objectStore(ASSET_BLOB_STORE_NAME).getAllKeys());
      await indexedDbTransactionDone(transaction);
      const prefix = `${this.projectId}/`;
      const digests = keys
        .filter((key): key is string => typeof key === "string" && key.startsWith(prefix))
        .map((key) => key.slice(prefix.length) as BlobDigest);
      for (const digest of digests) assertBlobDigest(digest, "read");
      return digests.sort();
    } catch (error) {
      throw normalizeIndexedDbAssetError(error, "read", this.projectId);
    }
  }

  async audit(): Promise<AssetIndexAuditReport> {
    return auditAssetIndex(this, await this.loadIndex());
  }

  async auditLifecycle(): Promise<AssetLifecycleAuditReport> {
    return auditAssetLifecycle(await this.loadLifecycle(), await this.loadIndex(), this.now());
  }

  async stageBackupSnapshot(
    slot: number,
    sourceStorageRevision: number,
    createdAtMs: number
  ): Promise<{ readonly snapshot: AssetBackupSnapshot; readonly manifest: AssetLifecycleManifest }> {
    try {
      const database = await this.database;
      const transaction = database.transaction(
        [PROJECT_FILE_STORE_NAME, ASSET_INDEX_STORE_NAME, ASSET_LIFECYCLE_STORE_NAME, ASSET_BACKUP_STORE_NAME],
        "readwrite", { durability: "strict" }
      );
      await this.assertActiveLease(transaction.objectStore(PROJECT_FILE_STORE_NAME), "index", "asset-backup-stage");
      const indexSource = await indexedDbRequestResult(transaction.objectStore(ASSET_INDEX_STORE_NAME).get(this.projectId));
      const index = indexSource === undefined ? createAssetIndex() : typeof indexSource === "string" ? parseAssetIndex(indexSource)
        : (() => { throw new AssetBlobError("INVALID_ASSET", "index", this.projectId, "Stored asset index is invalid"); })();
      const lifecycleStore = transaction.objectStore(ASSET_LIFECYCLE_STORE_NAME);
      const lifecycleSource = await indexedDbRequestResult(lifecycleStore.get(this.projectId));
      const lifecycle = lifecycleSource === undefined ? createAssetLifecycleManifest(index, createdAtMs) : typeof lifecycleSource === "string"
        ? parseAssetLifecycleManifest(lifecycleSource)
        : (() => { throw new AssetBlobError("INVALID_ASSET", "index", this.projectId, "Stored lifecycle manifest is invalid"); })();
      const audit = auditAssetLifecycle(lifecycle, index, createdAtMs);
      if (audit.status === "fail") throw new AssetBlobError("INVALID_ASSET", "index", this.projectId, audit.findings[0] ?? "Lifecycle audit failed");
      const snapshot = createAssetBackupSnapshot(index, slot, sourceStorageRevision, createdAtMs);
      const manifest = protectAssetRoot(lifecycle, assetBackupProtectionRoot(snapshot), lifecycle.lifecycleRevision);
      transaction.objectStore(ASSET_BACKUP_STORE_NAME).put(
        serializeAssetBackupSnapshot(snapshot),
        this.backupKey(snapshot.slot, snapshot.sourceStorageRevision)
      );
      lifecycleStore.put(serializeAssetLifecycleManifest(manifest), this.projectId);
      await indexedDbTransactionDone(transaction);
      return { snapshot, manifest };
    } catch (error) {
      throw normalizeIndexedDbAssetError(error, "index", "asset-backup-stage");
    }
  }

  async reconcileBackupSnapshots(
    backups: readonly Pick<ProjectBackup, "slot" | "sourceStorageRevision">[]
  ): Promise<AssetBackupReconciliationResult> {
    const nowMs = this.now();
    try {
      const database = await this.database;
      const transaction = database.transaction(
        [PROJECT_FILE_STORE_NAME, ASSET_INDEX_STORE_NAME, ASSET_LIFECYCLE_STORE_NAME, ASSET_BACKUP_STORE_NAME],
        "readwrite", { durability: "strict" }
      );
      await this.assertActiveLease(transaction.objectStore(PROJECT_FILE_STORE_NAME), "index", "asset-backup-reconcile");
      const indexSource = await indexedDbRequestResult(transaction.objectStore(ASSET_INDEX_STORE_NAME).get(this.projectId));
      const index = indexSource === undefined ? createAssetIndex() : typeof indexSource === "string" ? parseAssetIndex(indexSource)
        : (() => { throw new AssetBlobError("INVALID_ASSET", "index", this.projectId, "Stored asset index is invalid"); })();
      const lifecycleStore = transaction.objectStore(ASSET_LIFECYCLE_STORE_NAME);
      const lifecycleSource = await indexedDbRequestResult(lifecycleStore.get(this.projectId));
      const lifecycle = lifecycleSource === undefined ? createAssetLifecycleManifest(index, nowMs) : typeof lifecycleSource === "string"
        ? parseAssetLifecycleManifest(lifecycleSource)
        : (() => { throw new AssetBlobError("INVALID_ASSET", "index", this.projectId, "Stored lifecycle manifest is invalid"); })();
      const backupStore = transaction.objectStore(ASSET_BACKUP_STORE_NAME);
      const keysRequest = backupStore.getAllKeys();
      const valuesRequest = backupStore.getAll();
      const [keys, values] = await Promise.all([
        indexedDbRequestResult(keysRequest),
        indexedDbRequestResult(valuesRequest)
      ]);
      const prefix = `${this.projectId}/`;
      const records = new Map<string, AssetBackupSnapshot>();
      keys.forEach((key, item) => {
        if (typeof key !== "string" || !key.startsWith(prefix)) return;
        if (key === this.restoreIntentKey()) return;
        const source = values[item];
        if (typeof source !== "string") throw new AssetBlobError("INVALID_ASSET", "index", key, "Stored asset backup is invalid");
        const snapshot = parseAssetBackupSnapshot(source);
        const recordId = assetBackupRecordId(snapshot.slot, snapshot.sourceStorageRevision);
        if (key !== `${prefix}${recordId}` || records.has(recordId)) {
          throw new AssetBlobError("INVALID_ASSET", "index", key, "Asset backup key does not match its envelope");
        }
        records.set(recordId, snapshot);
      });
      const linked: AssetBackupSnapshot[] = [];
      const linkedRecordIds: string[] = [];
      const unlinkedRecordIds: string[] = [];
      const activeRecordIds = new Set(backups.map((backup) => assetBackupRecordId(backup.slot, backup.sourceStorageRevision)));
      for (const recordId of activeRecordIds) {
        const snapshot = records.get(recordId);
        if (snapshot === undefined) unlinkedRecordIds.push(recordId);
        else { linked.push(snapshot); linkedRecordIds.push(recordId); }
      }
      for (const [recordId, snapshot] of records) {
        if (!activeRecordIds.has(recordId)) backupStore.delete(this.backupKey(snapshot.slot, snapshot.sourceStorageRevision));
      }
      const manifest = replaceAssetBackupRoots(lifecycle, linked, lifecycle.lifecycleRevision, nowMs);
      lifecycleStore.put(serializeAssetLifecycleManifest(manifest), this.projectId);
      await indexedDbTransactionDone(transaction);
      return {
        manifest,
        linkedRecordIds: linkedRecordIds.sort(),
        unlinkedRecordIds: unlinkedRecordIds.sort()
      };
    } catch (error) {
      throw normalizeIndexedDbAssetError(error, "index", "asset-backup-reconcile");
    }
  }

  async prepareBackupRestore(
    slot: number,
    targetSourceStorageRevision: number,
    headBeforeRevision: number
  ): Promise<AssetBackupRestoreIntent> {
    const createdAtMs = this.now();
    try {
      const database = await this.database;
      const transaction = database.transaction(
        [PROJECT_FILE_STORE_NAME, ASSET_BLOB_STORE_NAME, ASSET_INDEX_STORE_NAME, ASSET_LIFECYCLE_STORE_NAME, ASSET_BACKUP_STORE_NAME],
        "readwrite", { durability: "strict" }
      );
      await this.assertActiveLease(transaction.objectStore(PROJECT_FILE_STORE_NAME), "index", "asset-restore-prepare");
      const backupStore = transaction.objectStore(ASSET_BACKUP_STORE_NAME);
      const existingIntent = await indexedDbRequestResult(backupStore.get(this.restoreIntentKey()));
      if (existingIntent !== undefined) throw new AssetBlobError("BUSY", "index", "asset-restore", "A backup restore intent is already pending");
      const snapshotSource = await indexedDbRequestResult(backupStore.get(this.backupKey(slot, targetSourceStorageRevision)));
      if (typeof snapshotSource !== "string") throw new AssetBlobError("INVALID_ASSET", "index", "asset-restore", "The selected backup has no linked Asset Index snapshot");
      const snapshot = parseAssetBackupSnapshot(snapshotSource);
      const indexStore = transaction.objectStore(ASSET_INDEX_STORE_NAME);
      const indexSource = await indexedDbRequestResult(indexStore.get(this.projectId));
      const index = indexSource === undefined ? createAssetIndex() : typeof indexSource === "string" ? parseAssetIndex(indexSource)
        : (() => { throw new AssetBlobError("INVALID_ASSET", "index", this.projectId, "Stored asset index is invalid"); })();
      const lifecycleStore = transaction.objectStore(ASSET_LIFECYCLE_STORE_NAME);
      const lifecycleSource = await indexedDbRequestResult(lifecycleStore.get(this.projectId));
      let lifecycle = lifecycleSource === undefined ? createAssetLifecycleManifest(index, createdAtMs) : typeof lifecycleSource === "string"
        ? parseAssetLifecycleManifest(lifecycleSource)
        : (() => { throw new AssetBlobError("INVALID_ASSET", "index", this.projectId, "Stored lifecycle manifest is invalid"); })();
      const audit = auditAssetLifecycle(lifecycle, index, createdAtMs);
      if (audit.status === "fail") throw new AssetBlobError("INVALID_ASSET", "index", this.projectId, audit.findings[0] ?? "Lifecycle audit failed");
      const protectedSourceDigests = [...new Set([
        ...index.assets.map((entry) => entry.source.digest),
        ...snapshot.index.assets.map((entry) => entry.source.digest)
      ])];
      const blobStore = transaction.objectStore(ASSET_BLOB_STORE_NAME);
      for (const digest of snapshot.index.assets.map((entry) => entry.source.digest)) {
        const bytes = storedBytes(await indexedDbRequestResult(blobStore.get(this.blobKey(digest))));
        if (bytes === null || createBlobDigest(bytes) !== digest) {
          throw new AssetBlobError("CORRUPT_BLOB", "read", digest, "Backup restore source is missing or corrupt");
        }
      }
      const intent = createAssetBackupRestoreIntent({
        intentId: `s${headBeforeRevision + 1}-${createdAtMs}`,
        targetSlot: slot,
        targetSourceStorageRevision,
        headBeforeRevision,
        restoredProjectRevision: headBeforeRevision + 1,
        previousIndexDigest: assetIndexContentDigest(index),
        targetIndexDigest: snapshot.indexDigest,
        targetIndex: snapshot.index,
        protectedSourceDigests,
        createdAtMs
      });
      lifecycle = protectAssetRoot(lifecycle, assetRestoreRecoveryRoot(
        intent,
        createdAtMs + DEFAULT_ASSET_LIFECYCLE_POLICY.recoveryRootMs
      ), lifecycle.lifecycleRevision);
      backupStore.put(serializeAssetBackupRestoreIntent(intent), this.restoreIntentKey());
      lifecycleStore.put(serializeAssetLifecycleManifest(lifecycle), this.projectId);
      await indexedDbTransactionDone(transaction);
      return intent;
    } catch (error) {
      throw normalizeIndexedDbAssetError(error, "index", "asset-restore-prepare");
    }
  }

  async commitBackupRestore(currentStorageRevision: number): Promise<AssetBackupRestoreResult> {
    return this.resolveBackupRestoreIntent(currentStorageRevision, true);
  }

  async resolveBackupRestoreIntent(
    currentStorageRevision: number,
    requirePending = false
  ): Promise<AssetBackupRestoreResult> {
    const nowMs = this.now();
    try {
      const database = await this.database;
      const transaction = database.transaction(
        [PROJECT_FILE_STORE_NAME, ASSET_BLOB_STORE_NAME, ASSET_INDEX_STORE_NAME, ASSET_LIFECYCLE_STORE_NAME, ASSET_BACKUP_STORE_NAME],
        "readwrite", { durability: "strict" }
      );
      await this.assertActiveLease(transaction.objectStore(PROJECT_FILE_STORE_NAME), "index", "asset-restore-resolve");
      const backupStore = transaction.objectStore(ASSET_BACKUP_STORE_NAME);
      const intentSource = await indexedDbRequestResult(backupStore.get(this.restoreIntentKey()));
      const indexStore = transaction.objectStore(ASSET_INDEX_STORE_NAME);
      const indexSource = await indexedDbRequestResult(indexStore.get(this.projectId));
      const index = indexSource === undefined ? createAssetIndex() : typeof indexSource === "string" ? parseAssetIndex(indexSource)
        : (() => { throw new AssetBlobError("INVALID_ASSET", "index", this.projectId, "Stored asset index is invalid"); })();
      const lifecycleStore = transaction.objectStore(ASSET_LIFECYCLE_STORE_NAME);
      const lifecycleSource = await indexedDbRequestResult(lifecycleStore.get(this.projectId));
      let lifecycle = lifecycleSource === undefined ? createAssetLifecycleManifest(index, nowMs) : typeof lifecycleSource === "string"
        ? parseAssetLifecycleManifest(lifecycleSource)
        : (() => { throw new AssetBlobError("INVALID_ASSET", "index", this.projectId, "Stored lifecycle manifest is invalid"); })();
      if (intentSource === undefined) {
        await indexedDbTransactionDone(transaction);
        if (requirePending) throw new AssetBlobError("INVALID_ASSET", "index", "asset-restore", "Prepared restore intent is missing");
        return { status: "none", index, manifest: lifecycle };
      }
      if (typeof intentSource !== "string") throw new AssetBlobError("INVALID_ASSET", "index", "asset-restore", "Stored restore intent is invalid");
      const intent = parseAssetBackupRestoreIntent(intentSource);
      if (currentStorageRevision === intent.headBeforeRevision) {
        lifecycle = removeAssetProtectionRoot(lifecycle, `recovery:restore:${intent.intentId}`, lifecycle.lifecycleRevision);
        lifecycleStore.put(serializeAssetLifecycleManifest(lifecycle), this.projectId);
        backupStore.delete(this.restoreIntentKey());
        await indexedDbTransactionDone(transaction);
        if (requirePending) throw new AssetBlobError("BUSY", "index", "asset-restore", "Project restore did not commit; the asset restore intent was safely aborted");
        return { status: "aborted", index, manifest: lifecycle, intent };
      }
      if (currentStorageRevision !== intent.restoredProjectRevision) {
        throw new AssetBlobError("STALE_INDEX_REVISION", "index", "asset-restore", `Restore intent expects project s${intent.restoredProjectRevision}, current is s${currentStorageRevision}`);
      }
      if (assetIndexContentDigest(index) !== intent.previousIndexDigest) {
        throw new AssetBlobError("STALE_INDEX_REVISION", "index", "asset-restore", "Asset Index changed after restore preparation");
      }
      const blobStore = transaction.objectStore(ASSET_BLOB_STORE_NAME);
      for (const entry of intent.targetIndex.assets) {
        const bytes = storedBytes(await indexedDbRequestResult(blobStore.get(this.blobKey(entry.source.digest))));
        if (bytes === null || createBlobDigest(bytes) !== entry.source.digest) {
          throw new AssetBlobError("CORRUPT_BLOB", "read", entry.source.digest, "Restored Asset Index source is missing or corrupt");
        }
      }
      lifecycle = updateAssetLifecycleForIndex(lifecycle, index, intent.targetIndex, nowMs);
      const audit = auditAssetLifecycle(lifecycle, intent.targetIndex, nowMs);
      if (audit.status === "fail") throw new AssetBlobError("INVALID_ASSET", "index", "asset-restore", audit.findings[0] ?? "Restored lifecycle audit failed");
      indexStore.put(serializeAssetIndex(intent.targetIndex), this.projectId);
      lifecycleStore.put(serializeAssetLifecycleManifest(lifecycle), this.projectId);
      backupStore.delete(this.restoreIntentKey());
      await indexedDbTransactionDone(transaction);
      return { status: "completed", index: intent.targetIndex, manifest: lifecycle, intent };
    } catch (error) {
      throw normalizeIndexedDbAssetError(error, "index", "asset-restore-resolve");
    }
  }

  async buildMetadataSidecar(assetId: string): Promise<AssetDerivativeBuildResult> {
    const nowMs = this.now();
    try {
      const database = await this.database;
      const transaction = database.transaction(
        [PROJECT_FILE_STORE_NAME, ASSET_BLOB_STORE_NAME, ASSET_INDEX_STORE_NAME, ASSET_LIFECYCLE_STORE_NAME],
        "readwrite", { durability: "strict" }
      );
      await this.assertActiveLease(transaction.objectStore(PROJECT_FILE_STORE_NAME), "index", assetId);
      const indexSource = await indexedDbRequestResult(transaction.objectStore(ASSET_INDEX_STORE_NAME).get(this.projectId));
      const index = indexSource === undefined ? createAssetIndex() : typeof indexSource === "string" ? parseAssetIndex(indexSource)
        : (() => { throw new AssetBlobError("INVALID_ASSET", "index", this.projectId, "Stored asset index is invalid"); })();
      const entry = index.assets.find((candidate) => candidate.assetId === assetId);
      if (entry === undefined) throw new AssetBlobError("INVALID_ASSET", "index", assetId, "Asset does not exist");
      const lifecycleStore = transaction.objectStore(ASSET_LIFECYCLE_STORE_NAME);
      const lifecycleSource = await indexedDbRequestResult(lifecycleStore.get(this.projectId));
      let lifecycle = lifecycleSource === undefined ? createAssetLifecycleManifest(index, nowMs) : typeof lifecycleSource === "string"
        ? parseAssetLifecycleManifest(lifecycleSource)
        : (() => { throw new AssetBlobError("INVALID_ASSET", "index", this.projectId, "Stored lifecycle manifest is invalid"); })();
      const audit = auditAssetLifecycle(lifecycle, index, nowMs);
      if (audit.status === "fail") throw new AssetBlobError("INVALID_ASSET", "index", this.projectId, audit.findings[0] ?? "Lifecycle audit failed");
      const prepared = prepareAssetMetadataSidecar(entry);
      const blobStore = transaction.objectStore(ASSET_BLOB_STORE_NAME);
      const sourceValue = await indexedDbRequestResult(blobStore.get(this.blobKey(prepared.parentDigest)));
      const sourceBytes = storedBytes(sourceValue);
      if (sourceBytes === null || createBlobDigest(sourceBytes) !== prepared.parentDigest) {
        throw new AssetBlobError("CORRUPT_BLOB", "read", prepared.parentDigest, "Derivative source is missing or corrupt");
      }
      const outputKey = this.blobKey(prepared.digest);
      const outputValue = await indexedDbRequestResult(blobStore.get(outputKey));
      let blobStatus: "created" | "existing" = "existing";
      if (outputValue === undefined) {
        blobStore.put(prepared.bytes.slice(), outputKey);
        blobStatus = "created";
      } else {
        const outputBytes = storedBytes(outputValue);
        if (outputBytes === null || createBlobDigest(outputBytes) !== prepared.digest) {
          throw new AssetBlobError("CORRUPT_BLOB", "put", prepared.digest, "Existing derivative Blob is corrupt");
        }
      }
      if (!lifecycle.nodes.some((node) => node.digest === prepared.digest)) {
        lifecycle = registerAssetDerivative(lifecycle, {
          digest: prepared.digest,
          byteLength: prepared.byteLength,
          mimeType: prepared.mimeType,
          parents: [prepared.parentDigest],
          recipeDigest: prepared.recipeDigest,
          recipeName: prepared.recipeName,
          createdAtMs: nowMs
        }, lifecycle.lifecycleRevision);
      }
      const rootId = `build:sidecar:${assetId}`;
      const existingRoot = lifecycle.roots.find((root) => root.rootId === rootId);
      if (existingRoot?.kind !== "build" || existingRoot.digests.length !== 1 || existingRoot.digests[0] !== prepared.digest) {
        lifecycle = protectAssetRoot(lifecycle, {
          rootId,
          kind: "build",
          digests: [prepared.digest],
          createdAtMs: nowMs
        }, lifecycle.lifecycleRevision);
      }
      lifecycleStore.put(serializeAssetLifecycleManifest(lifecycle), this.projectId);
      await indexedDbTransactionDone(transaction);
      return { manifest: lifecycle, digest: prepared.digest, blobStatus };
    } catch (error) {
      throw normalizeIndexedDbAssetError(error, "index", assetId);
    }
  }

  async publishThumbnail(
    assetId: string,
    expectedSourceDigest: BlobDigest,
    output: AssetThumbnailPublication
  ): Promise<AssetDerivativeBuildResult> {
    assertBlobDigest(expectedSourceDigest, "index");
    const nowMs = this.now();
    const digest = createBlobDigest(output.bytes);
    try {
      const database = await this.database;
      const transaction = database.transaction(
        [PROJECT_FILE_STORE_NAME, ASSET_BLOB_STORE_NAME, ASSET_INDEX_STORE_NAME, ASSET_LIFECYCLE_STORE_NAME],
        "readwrite", { durability: "strict" }
      );
      await this.assertActiveLease(transaction.objectStore(PROJECT_FILE_STORE_NAME), "index", assetId);
      const indexSource = await indexedDbRequestResult(transaction.objectStore(ASSET_INDEX_STORE_NAME).get(this.projectId));
      const index = indexSource === undefined ? createAssetIndex() : typeof indexSource === "string" ? parseAssetIndex(indexSource)
        : (() => { throw new AssetBlobError("INVALID_ASSET", "index", this.projectId, "Stored asset index is invalid"); })();
      const entry = index.assets.find((candidate) => candidate.assetId === assetId);
      if (entry === undefined || entry.source.digest !== expectedSourceDigest) {
        throw new AssetBlobError("STALE_INDEX_REVISION", "index", assetId, "Thumbnail source changed before publication");
      }
      if (output.mimeType !== "image/png" || !Number.isSafeInteger(output.width) || output.width < 1 ||
          !Number.isSafeInteger(output.height) || output.height < 1 || output.bytes.byteLength < 1 || output.bytes.byteLength > 4 * 1024 * 1024) {
        throw new AssetBlobError("INVALID_ASSET", "index", assetId, "Thumbnail output metadata exceeds the publication contract");
      }
      const inspection = inspectUntrustedMedia(output.bytes, output.mimeType, "ui");
      if (inspection.status !== "pass" || inspection.width !== output.width || inspection.height !== output.height) {
        throw new AssetBlobError("INVALID_ASSET", "index", assetId, "Thumbnail bytes do not match the Worker output envelope");
      }
      const blobStore = transaction.objectStore(ASSET_BLOB_STORE_NAME);
      const sourceBytes = storedBytes(await indexedDbRequestResult(blobStore.get(this.blobKey(expectedSourceDigest))));
      if (sourceBytes === null || createBlobDigest(sourceBytes) !== expectedSourceDigest) {
        throw new AssetBlobError("CORRUPT_BLOB", "read", expectedSourceDigest, "Thumbnail source is missing or corrupt");
      }
      const outputKey = this.blobKey(digest);
      const existingValue = await indexedDbRequestResult(blobStore.get(outputKey));
      let blobStatus: "created" | "existing" = "existing";
      if (existingValue === undefined) {
        blobStore.put(output.bytes.slice(), outputKey);
        blobStatus = "created";
      } else {
        const existingBytes = storedBytes(existingValue);
        if (existingBytes === null || createBlobDigest(existingBytes) !== digest) {
          throw new AssetBlobError("CORRUPT_BLOB", "put", digest, "Existing thumbnail Blob is corrupt");
        }
      }
      const lifecycleStore = transaction.objectStore(ASSET_LIFECYCLE_STORE_NAME);
      const lifecycleSource = await indexedDbRequestResult(lifecycleStore.get(this.projectId));
      let lifecycle = lifecycleSource === undefined ? createAssetLifecycleManifest(index, nowMs) : typeof lifecycleSource === "string"
        ? parseAssetLifecycleManifest(lifecycleSource)
        : (() => { throw new AssetBlobError("INVALID_ASSET", "index", this.projectId, "Stored lifecycle manifest is invalid"); })();
      const audit = auditAssetLifecycle(lifecycle, index, nowMs);
      if (audit.status === "fail") throw new AssetBlobError("INVALID_ASSET", "index", this.projectId, audit.findings[0] ?? "Lifecycle audit failed");
      if (!lifecycle.nodes.some((node) => node.digest === digest)) {
        lifecycle = registerAssetDerivative(lifecycle, {
          digest,
          byteLength: output.bytes.byteLength,
          mimeType: output.mimeType,
          parents: [expectedSourceDigest],
          recipeDigest: output.recipeDigest,
          recipeName: output.recipeName,
          createdAtMs: nowMs
        }, lifecycle.lifecycleRevision);
      }
      const rootId = `build:thumbnail:${assetId}`;
      const root = lifecycle.roots.find((candidate) => candidate.rootId === rootId);
      if (root?.kind !== "build" || root.digests.length !== 1 || root.digests[0] !== digest) {
        lifecycle = protectAssetRoot(lifecycle, { rootId, kind: "build", digests: [digest], createdAtMs: nowMs }, lifecycle.lifecycleRevision);
      }
      lifecycleStore.put(serializeAssetLifecycleManifest(lifecycle), this.projectId);
      await indexedDbTransactionDone(transaction);
      return { manifest: lifecycle, digest, blobStatus };
    } catch (error) {
      throw normalizeIndexedDbAssetError(error, "index", assetId);
    }
  }

  async publishDicingAtlas(publication: AssetDicingAtlasPublication): Promise<AssetDicingAtlasPublicationResult> {
    const nowMs = this.now();
    const deliveryManifest = parseLosslessDicingPngDeliveryManifest(publication.deliveryManifestJson);
    const manifest = deliveryManifest.layoutManifest;
    const canonicalManifestBytes = new TextEncoder().encode(serializeLosslessDicingPngDeliveryManifest(deliveryManifest));
    const manifestDigest = createBlobDigest(canonicalManifestBytes);
    assertBlobDigest(publication.expectedPlanDigest, "index");
    const sourceIds = new Set(publication.sources.map((source) => source.assetId));
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,95}$/.test(publication.groupId) || sourceIds.size !== publication.sources.length ||
        publication.sources.length < 1 || manifest.images.length !== publication.sources.length ||
        manifest.sourcePlanDigest !== publication.expectedPlanDigest || manifest.images.some((image) => !sourceIds.has(image.assetId)) ||
        publication.pages.length !== manifest.pages.length) {
      throw new AssetBlobError("INVALID_ASSET", "index", publication.groupId, "Dicing Atlas publication envelope is invalid");
    }
    for (const source of publication.sources) assertBlobDigest(source.sourceDigest, "index");
    for (const image of manifest.images) reconstructLosslessDicingAtlasImage(manifest, publication.pages, image.assetId);
    const pageOutputs = publication.pages.map((page) => ({ page, digest: createBlobDigest(page.encoded) }));
    for (const descriptor of deliveryManifest.pages) {
      const output = pageOutputs.find((candidate) => candidate.page.pageId === descriptor.pageId);
      if (output === undefined || output.digest !== descriptor.encodedDigest || output.page.encoded.byteLength !== descriptor.encodedByteLength ||
          output.page.encoded.byteLength < 8 || ![137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => output.page.encoded[index] === byte)) {
        throw new AssetBlobError("INVALID_ASSET", "index", descriptor.pageId, "Encoded Atlas Page does not match the Delivery Manifest");
      }
      const inspection = inspectUntrustedMedia(output.page.encoded, "image/png", "cg");
      if (inspection.format !== "PNG" || inspection.width !== descriptor.width || inspection.height !== descriptor.height) {
        throw new AssetBlobError("INVALID_ASSET", "index", descriptor.pageId, "Encoded Atlas PNG dimensions do not match the Delivery Manifest");
      }
    }
    const recipeDigest = createLosslessDicingPngDeliveryRecipeDigest(deliveryManifest);
    let publicationTransaction: IDBTransaction | undefined;
    try {
      const database = await this.database;
      const transaction = database.transaction(
        [PROJECT_FILE_STORE_NAME, ASSET_BLOB_STORE_NAME, ASSET_INDEX_STORE_NAME, ASSET_LIFECYCLE_STORE_NAME],
        "readwrite", { durability: "strict" }
      );
      publicationTransaction = transaction;
      await this.assertActiveLease(transaction.objectStore(PROJECT_FILE_STORE_NAME), "index", publication.groupId);
      const indexSource = await indexedDbRequestResult(transaction.objectStore(ASSET_INDEX_STORE_NAME).get(this.projectId));
      const index = indexSource === undefined ? createAssetIndex() : typeof indexSource === "string" ? parseAssetIndex(indexSource)
        : (() => { throw new AssetBlobError("INVALID_ASSET", "index", this.projectId, "Stored asset index is invalid"); })();
      const expectedSources = new Map(publication.sources.map((source) => [source.assetId, source.sourceDigest]));
      for (const [assetId, expectedDigest] of expectedSources) {
        const entry = index.assets.find((candidate) => candidate.assetId === assetId);
        if (entry?.source.digest !== expectedDigest) {
          throw new AssetBlobError("STALE_INDEX_REVISION", "index", assetId, "Dicing source changed before Atlas publication");
        }
      }
      const blobStore = transaction.objectStore(ASSET_BLOB_STORE_NAME);
      let sourceEncodedBytes = 0;
      const countedSourceDigests = new Set<BlobDigest>();
      for (const source of publication.sources) {
        const sourceBytes = storedBytes(await indexedDbRequestResult(blobStore.get(this.blobKey(source.sourceDigest))));
        if (sourceBytes === null || createBlobDigest(sourceBytes) !== source.sourceDigest) {
          throw new AssetBlobError("CORRUPT_BLOB", "read", source.sourceDigest, "Dicing source is missing or corrupt");
        }
        if (!countedSourceDigests.has(source.sourceDigest)) {
          countedSourceDigests.add(source.sourceDigest);
          sourceEncodedBytes += sourceBytes.byteLength;
        }
      }
      const decision = evaluateLosslessDicingEncodedDecision(deliveryManifest, sourceEncodedBytes);
      if (decision.decision !== "adopt") {
        throw new AssetBlobError("INVALID_ASSET", "put", publication.groupId, "Encoded Atlas has no positive net savings; Original must remain active");
      }
      const lifecycleStore = transaction.objectStore(ASSET_LIFECYCLE_STORE_NAME);
      const lifecycleSource = await indexedDbRequestResult(lifecycleStore.get(this.projectId));
      let lifecycle = lifecycleSource === undefined ? createAssetLifecycleManifest(index, nowMs) : typeof lifecycleSource === "string"
        ? parseAssetLifecycleManifest(lifecycleSource)
        : (() => { throw new AssetBlobError("INVALID_ASSET", "index", this.projectId, "Stored lifecycle manifest is invalid"); })();
      const audit = auditAssetLifecycle(lifecycle, index, nowMs);
      if (audit.status === "fail") throw new AssetBlobError("INVALID_ASSET", "index", this.projectId, audit.findings[0] ?? "Lifecycle audit failed");
      let createdBlobCount = 0;
      const putVerified = async (digest: BlobDigest, bytes: Uint8Array): Promise<void> => {
        const key = this.blobKey(digest);
        const existing = await indexedDbRequestResult(blobStore.get(key));
        if (existing === undefined) {
          blobStore.put(bytes.slice(), key);
          createdBlobCount += 1;
          return;
        }
        const existingBytes = storedBytes(existing);
        if (existingBytes === null || createBlobDigest(existingBytes) !== digest) {
          throw new AssetBlobError("CORRUPT_BLOB", "put", digest, "Existing Dicing derivative Blob is corrupt");
        }
      };
      const parentDigests = [...expectedSources.values()].sort();
      for (const output of pageOutputs) {
        await putVerified(output.digest, output.page.encoded);
        if (!lifecycle.nodes.some((node) => node.digest === output.digest)) {
          lifecycle = registerAssetDerivative(lifecycle, {
            digest: output.digest,
            byteLength: output.page.encoded.byteLength,
            mimeType: "image/png",
            parents: parentDigests,
            recipeDigest,
            recipeName: "dicing-atlas/web-png-page-v1",
            createdAtMs: nowMs
          }, lifecycle.lifecycleRevision);
        }
      }
      await putVerified(manifestDigest, canonicalManifestBytes);
      if (!lifecycle.nodes.some((node) => node.digest === manifestDigest)) {
        lifecycle = registerAssetDerivative(lifecycle, {
          digest: manifestDigest,
          byteLength: canonicalManifestBytes.byteLength,
          mimeType: "application/vnd.world-studio.dicing-delivery+json",
          parents: [...parentDigests, ...pageOutputs.map((output) => output.digest)],
          recipeDigest,
          recipeName: "dicing-atlas/png-delivery-manifest-v1",
          createdAtMs: nowMs
        }, lifecycle.lifecycleRevision);
      }
      const rootId = `build:dicing:${publication.groupId}`;
      const rootDigests = [manifestDigest, ...pageOutputs.map((output) => output.digest)].sort();
      const root = lifecycle.roots.find((candidate) => candidate.rootId === rootId);
      if (root?.kind !== "build" || root.digests.length !== rootDigests.length || root.digests.some((digest, index) => digest !== rootDigests[index])) {
        lifecycle = protectAssetRoot(lifecycle, { rootId, kind: "build", digests: rootDigests, createdAtMs: nowMs }, lifecycle.lifecycleRevision);
      }
      lifecycleStore.put(serializeAssetLifecycleManifest(lifecycle), this.projectId);
      await indexedDbTransactionDone(transaction);
      publicationTransaction = undefined;
      return { manifest: lifecycle, manifestDigest, pageDigests: pageOutputs.map((output) => output.digest), createdBlobCount,
        blobStatus: createdBlobCount === 0 ? "existing" : "created", decision };
    } catch (error) {
      try { publicationTransaction?.abort(); } catch { /* Transaction already completed. */ }
      throw normalizeIndexedDbAssetError(error, "index", publication.groupId);
    }
  }

  async loadDicingRuntimePublication(groupId: string): Promise<AssetDicingRuntimePublication | null> {
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,95}$/.test(groupId)) {
      throw new AssetBlobError("INVALID_ASSET", "read", groupId, "Dicing runtime group ID is invalid");
    }
    const lifecycle = await this.loadLifecycle();
    const root = lifecycle.roots.find((candidate) => candidate.rootId === `build:dicing:${groupId}` && candidate.kind === "build");
    if (root === undefined) return null;
    const rootedNodes = root.digests.map((digest) => lifecycle.nodes.find((node) => node.digest === digest));
    const manifestNodes = rootedNodes.filter((node) => node?.mimeType === "application/vnd.world-studio.dicing-delivery+json");
    const pageNodes = rootedNodes.filter((node) => node?.mimeType === "image/png");
    if (manifestNodes.length !== 1 || pageNodes.length < 1 || rootedNodes.some((node) => node === undefined)) {
      throw new AssetBlobError("CORRUPT_BLOB", "read", groupId, "Dicing build root has an invalid lineage envelope");
    }
    const manifestNode = manifestNodes[0]!;
    const manifestBytes = await this.read(manifestNode.digest);
    if (manifestBytes === null) throw new AssetBlobError("CORRUPT_BLOB", "read", manifestNode.digest, "Dicing Delivery Manifest is missing");
    const deliveryManifestJson = new TextDecoder("utf-8", { fatal: true }).decode(manifestBytes);
    const manifest = parseLosslessDicingPngDeliveryManifest(deliveryManifestJson);
    const pageNodeByDigest = new Map(pageNodes.map((node) => [node!.digest, node!]));
    const encodedPages = [] as Array<{ pageId: string; digest: BlobDigest; bytes: Uint8Array }>;
    for (const descriptor of manifest.pages) {
      const node = pageNodeByDigest.get(descriptor.encodedDigest);
      if (node === undefined || node.byteLength !== descriptor.encodedByteLength) {
        throw new AssetBlobError("CORRUPT_BLOB", "read", descriptor.pageId, "Dicing PNG lineage does not match the Delivery Manifest");
      }
      const bytes = await this.read(descriptor.encodedDigest);
      if (bytes === null) throw new AssetBlobError("CORRUPT_BLOB", "read", descriptor.encodedDigest, "Dicing PNG Page is missing");
      encodedPages.push({ pageId: descriptor.pageId, digest: descriptor.encodedDigest, bytes });
    }
    if (encodedPages.length !== pageNodes.length) throw new AssetBlobError("CORRUPT_BLOB", "read", groupId, "Dicing build root contains undeclared PNG Pages");
    return { deliveryManifestJson, manifestDigest: manifestNode.digest, encodedPages };
  }

  async planGarbageCollection(
    policy: AssetLifecyclePolicy = DEFAULT_ASSET_LIFECYCLE_POLICY
  ): Promise<AssetGarbageCollectionResult> {
    const nowMs = this.now();
    try {
      const database = await this.database;
      const transaction = database.transaction(
        [PROJECT_FILE_STORE_NAME, ASSET_BLOB_STORE_NAME, ASSET_INDEX_STORE_NAME, ASSET_LIFECYCLE_STORE_NAME],
        "readwrite", { durability: "strict" }
      );
      await this.assertActiveLease(transaction.objectStore(PROJECT_FILE_STORE_NAME), "index", "asset-gc-plan");
      const indexSource = await indexedDbRequestResult(transaction.objectStore(ASSET_INDEX_STORE_NAME).get(this.projectId));
      const index = indexSource === undefined ? createAssetIndex() : typeof indexSource === "string" ? parseAssetIndex(indexSource)
        : (() => { throw new AssetBlobError("INVALID_ASSET", "index", this.projectId, "Stored asset index is invalid"); })();
      const lifecycleStore = transaction.objectStore(ASSET_LIFECYCLE_STORE_NAME);
      const lifecycleSource = await indexedDbRequestResult(lifecycleStore.get(this.projectId));
      const lifecycle = lifecycleSource === undefined ? createAssetLifecycleManifest(index, nowMs) : typeof lifecycleSource === "string"
        ? parseAssetLifecycleManifest(lifecycleSource)
        : (() => { throw new AssetBlobError("INVALID_ASSET", "index", this.projectId, "Stored lifecycle manifest is invalid"); })();
      const audit = auditAssetLifecycle(lifecycle, index, nowMs);
      if (audit.status === "fail") throw new AssetBlobError("INVALID_ASSET", "index", this.projectId, audit.findings[0] ?? "Lifecycle audit failed");
      const prefix = `${this.projectId}/`;
      const keys = await indexedDbRequestResult(transaction.objectStore(ASSET_BLOB_STORE_NAME).getAllKeys());
      const digests = keys.filter((key): key is string => typeof key === "string" && key.startsWith(prefix))
        .map((key) => key.slice(prefix.length) as BlobDigest);
      const existingQuarantine = new Set(lifecycle.quarantine.map((entry) => entry.digest));
      const planned = planAssetGarbageCollection(lifecycle, digests, nowMs, policy);
      lifecycleStore.put(serializeAssetLifecycleManifest(planned), this.projectId);
      await indexedDbTransactionDone(transaction);
      return {
        manifest: planned,
        audit: auditAssetLifecycle(planned, index, nowMs),
        affectedDigests: planned.quarantine.filter((entry) => !existingQuarantine.has(entry.digest)).map((entry) => entry.digest)
      };
    } catch (error) {
      throw normalizeIndexedDbAssetError(error, "index", "asset-gc-plan");
    }
  }

  async sweepGarbageCollection(
    policy: AssetLifecyclePolicy = DEFAULT_ASSET_LIFECYCLE_POLICY
  ): Promise<AssetGarbageCollectionResult> {
    const nowMs = this.now();
    try {
      const database = await this.database;
      const transaction = database.transaction(
        [PROJECT_FILE_STORE_NAME, ASSET_BLOB_STORE_NAME, ASSET_INDEX_STORE_NAME, ASSET_LIFECYCLE_STORE_NAME, ASSET_TRASH_STORE_NAME],
        "readwrite", { durability: "strict" }
      );
      await this.assertActiveLease(transaction.objectStore(PROJECT_FILE_STORE_NAME), "index", "asset-gc-sweep");
      const indexSource = await indexedDbRequestResult(transaction.objectStore(ASSET_INDEX_STORE_NAME).get(this.projectId));
      const index = indexSource === undefined ? createAssetIndex() : typeof indexSource === "string" ? parseAssetIndex(indexSource)
        : (() => { throw new AssetBlobError("INVALID_ASSET", "index", this.projectId, "Stored asset index is invalid"); })();
      const lifecycleStore = transaction.objectStore(ASSET_LIFECYCLE_STORE_NAME);
      const lifecycleSource = await indexedDbRequestResult(lifecycleStore.get(this.projectId));
      const lifecycle = lifecycleSource === undefined ? createAssetLifecycleManifest(index, nowMs) : typeof lifecycleSource === "string"
        ? parseAssetLifecycleManifest(lifecycleSource)
        : (() => { throw new AssetBlobError("INVALID_ASSET", "index", this.projectId, "Stored lifecycle manifest is invalid"); })();
      const audit = auditAssetLifecycle(lifecycle, index, nowMs);
      if (audit.status === "fail") throw new AssetBlobError("INVALID_ASSET", "index", this.projectId, audit.findings[0] ?? "Lifecycle audit failed");
      const eligible = eligibleAssetGarbage(lifecycle, nowMs);
      const blobStore = transaction.objectStore(ASSET_BLOB_STORE_NAME);
      const trashStore = transaction.objectStore(ASSET_TRASH_STORE_NAME);
      const moved: Array<{ digest: BlobDigest; byteLength: number }> = [];
      for (const digest of eligible) {
        const key = this.blobKey(digest);
        const value = await indexedDbRequestResult(blobStore.get(key));
        const bytes = storedBytes(value);
        if (bytes === null || createBlobDigest(bytes) !== digest) throw new AssetBlobError("CORRUPT_BLOB", "read", digest, "GC candidate is missing or corrupt");
        trashStore.put(bytes.slice(), key);
        blobStore.delete(key);
        moved.push({ digest, byteLength: bytes.byteLength });
      }
      const next = markAssetGarbageTrashed(lifecycle, moved, nowMs, policy);
      lifecycleStore.put(serializeAssetLifecycleManifest(next), this.projectId);
      await indexedDbTransactionDone(transaction);
      return { manifest: next, audit: auditAssetLifecycle(next, index, nowMs), affectedDigests: eligible };
    } catch (error) {
      throw normalizeIndexedDbAssetError(error, "index", "asset-gc-sweep");
    }
  }

  async restoreTrash(
    digest: BlobDigest,
    policy: AssetLifecyclePolicy = DEFAULT_ASSET_LIFECYCLE_POLICY
  ): Promise<AssetLifecycleManifest> {
    assertBlobDigest(digest, "read");
    const nowMs = this.now();
    try {
      const database = await this.database;
      const transaction = database.transaction(
        [PROJECT_FILE_STORE_NAME, ASSET_BLOB_STORE_NAME, ASSET_LIFECYCLE_STORE_NAME, ASSET_TRASH_STORE_NAME],
        "readwrite", { durability: "strict" }
      );
      await this.assertActiveLease(transaction.objectStore(PROJECT_FILE_STORE_NAME), "index", digest);
      const lifecycleStore = transaction.objectStore(ASSET_LIFECYCLE_STORE_NAME);
      const source = await indexedDbRequestResult(lifecycleStore.get(this.projectId));
      if (typeof source !== "string") throw new AssetBlobError("TRASH_NOT_FOUND", "read", digest, "Lifecycle manifest has no trash entry");
      const lifecycle = parseAssetLifecycleManifest(source);
      const trashStore = transaction.objectStore(ASSET_TRASH_STORE_NAME);
      const value = await indexedDbRequestResult(trashStore.get(this.blobKey(digest)));
      const bytes = storedBytes(value);
      if (bytes === null || createBlobDigest(bytes) !== digest) throw new AssetBlobError("CORRUPT_BLOB", "read", digest, "Recoverable trash content is missing or corrupt");
      transaction.objectStore(ASSET_BLOB_STORE_NAME).put(bytes.slice(), this.blobKey(digest));
      trashStore.delete(this.blobKey(digest));
      const next = restoreTrashedAsset(lifecycle, digest, nowMs, policy);
      lifecycleStore.put(serializeAssetLifecycleManifest(next), this.projectId);
      await indexedDbTransactionDone(transaction);
      return next;
    } catch (error) {
      throw normalizeIndexedDbAssetError(error, "read", digest);
    }
  }

  async purgeExpiredTrash(): Promise<readonly BlobDigest[]> {
    const nowMs = this.now();
    try {
      const database = await this.database;
      const transaction = database.transaction(
        [PROJECT_FILE_STORE_NAME, ASSET_LIFECYCLE_STORE_NAME, ASSET_TRASH_STORE_NAME],
        "readwrite", { durability: "strict" }
      );
      await this.assertActiveLease(transaction.objectStore(PROJECT_FILE_STORE_NAME), "index", "asset-trash-purge");
      const lifecycleStore = transaction.objectStore(ASSET_LIFECYCLE_STORE_NAME);
      const source = await indexedDbRequestResult(lifecycleStore.get(this.projectId));
      if (typeof source !== "string") { await indexedDbTransactionDone(transaction); return []; }
      const lifecycle = parseAssetLifecycleManifest(source);
      const expired = expiredTrashDigests(lifecycle, nowMs);
      if (expired.length === 0) { await indexedDbTransactionDone(transaction); return []; }
      const trashStore = transaction.objectStore(ASSET_TRASH_STORE_NAME);
      for (const digest of expired) trashStore.delete(this.blobKey(digest));
      lifecycleStore.put(serializeAssetLifecycleManifest(markAssetTrashPurged(lifecycle, expired, nowMs)), this.projectId);
      await indexedDbTransactionDone(transaction);
      return expired;
    } catch (error) {
      throw normalizeIndexedDbAssetError(error, "index", "asset-trash-purge");
    }
  }

  private blobKey(digest: BlobDigest): string {
    return `${this.projectId}/${digest}`;
  }

  private backupKey(slot: number, sourceStorageRevision: number): string {
    return `${this.projectId}/${assetBackupRecordId(slot, sourceStorageRevision)}`;
  }

  private restoreIntentKey(): string {
    return `${this.projectId}/${ASSET_RESTORE_INTENT_RECORD_ID}`;
  }

  private async assertActiveLease(
    store: IDBObjectStore,
    operation: AssetBlobOperation,
    subject: string
  ): Promise<void> {
    const active = this.activeLease;
    if (active === null) {
      throw new AssetBlobError("LEASE_REQUIRED", operation, subject, "A writer lease is required for asset publication");
    }
    const state = readWriterLeaseState(await indexedDbRequestResult(store.get(writerLeaseKey(this.projectId))));
    if (!matchesLiveWriterLease(state.holder, active, this.now())) {
      this.activeLease = null;
      throw new AssetBlobError("LEASE_LOST", operation, subject, "Writer lease was lost before asset publication");
    }
  }
}
