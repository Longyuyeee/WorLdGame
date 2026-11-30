import type { CanonicalProject, RecentProject } from '@world-studio/project-domain';
import { assetBlobPath, parseAssetIndex, type AssetIndex, type BlobDigest } from '@world-studio/project-persistence';
import { browserBlobDigest } from './browser-blob-digest';
import type { BrowserDirectoryHandle } from './browser-project-workspace';
import { IndexedDbAssetRepository } from './indexeddb-asset-repository';
import { IndexedDbProjectFileStore } from './indexeddb-project-store';
import { IMPORT_OWNER_PATH } from './project-import-identity';
import type { ImportedStudioArchive } from './project-archive-import-protocol';

export async function projectIdentityOwner(factory: IDBFactory, projectId: string): Promise<string | null> {
  const source = await new IndexedDbProjectFileStore(factory, projectId).read(IMPORT_OWNER_PATH);
  if (source === null) return null;
  try { const value: unknown = JSON.parse(source); if (value && typeof value === 'object' && 'referenceId' in value && typeof value.referenceId === 'string' && value.referenceId) return value.referenceId; } catch { /* Explain a corrupt association instead of choosing a different owner. */ }
  throw Error('本机工程身份记录无法读取，请保留原文件并从工程 ZIP 导入独立副本。');
}

export function projectOpenConflict(recent: readonly RecentProject[], projectId: string, referenceId: string, owner: string | null, directory = false) {
  const peers = recent.filter(item => item.projectId === projectId);
  const existing = peers.find(item => item.reference.referenceId === owner) ?? (owner === null ? [...peers].sort((a, b) => b.lastOpenedAtMs - a.lastOpenedAtMs)[0] : undefined);
  return { existing, conflict: owner !== null ? owner !== referenceId : directory ? peers.length > 0 : peers.length > 1 };
}

export async function claimProjectIdentity(factory: IDBFactory, projectId: string, referenceId: string) {
  const owner = await projectIdentityOwner(factory, projectId);
  if (owner === referenceId) return;
  if (owner !== null) throw Error('本机工程已关联其他入口，请返回项目列表核对后建立独立副本。');
  const files = new IndexedDbProjectFileStore(factory, projectId);
  const acquisition = await files.acquire(`identity-${crypto.randomUUID()}`, Date.now(), 30_000);
  if (acquisition.status !== 'acquired') throw Error('另一个窗口正在使用这份工程，请保存并返回项目列表后重试。');
  files.activateWriterLease(acquisition.lease);
  try {
    const current = await projectIdentityOwner(factory, projectId);
    if (current !== null && current !== referenceId) throw Error('工程入口已在其他窗口改变，请返回项目列表重新打开。');
    await files.write(IMPORT_OWNER_PATH, JSON.stringify({ referenceId }));
  } finally { files.activateWriterLease(null); await files.release(acquisition.lease).catch(() => false); }
}

/** Reconstruct the selected source's metadata, never the other entry's live index. */
export function sourceProjectAssetIndex(project: CanonicalProject): AssetIndex {
  const assets = project.assets.assets.filter(asset => asset.source !== undefined).map(asset => ({
    assetId: asset.assetId ?? asset.id, kind: asset.kind, displayName: asset.displayName,
    source: asset.source, tags: asset.tags ?? [],
    ...(asset.assetIndexMetadata === undefined ? {} : { preservedFields: asset.assetIndexMetadata })
  }));
  try { return parseAssetIndex(JSON.stringify({ schemaVersion: 1, indexRevision: assets.length ? 1 : 0, assets })); }
  catch { throw Error('源工程的素材信息不完整，无法建立可靠副本。请先导入原样导出的工程 ZIP。'); }
}

async function directoryBlob(directory: BrowserDirectoryHandle, digest: BlobDigest): Promise<Uint8Array | null> {
  const segments = ['.world-assets', ...assetBlobPath(digest).split('/')], name = segments.pop()!;
  try {
    let current = directory;
    for (const segment of segments) current = await current.getDirectoryHandle(segment);
    const file = await (await current.getFileHandle(name)).getFile();
    if (!Number.isSafeInteger(file.size) || file.size < 0 || file.size > 64 * 1024 * 1024 || !file.arrayBuffer) throw Error('素材文件无法读取或超过64 MB限制。');
    return new Uint8Array(await file.arrayBuffer());
  } catch (error) { if (error instanceof DOMException && error.name === 'NotFoundError') return null; throw error; }
}

export async function prepareWorkspaceSource(project: CanonicalProject, factory: IDBFactory, directory?: BrowserDirectoryHandle, signal?: AbortSignal): Promise<ImportedStudioArchive> {
  const index = sourceProjectAssetIndex(project), source = new IndexedDbAssetRepository(factory, project.manifest.projectId), blobs = new Map<BlobDigest, Uint8Array>();
  let total = 0;
  for (const entry of index.assets) {
    signal?.throwIfAborted();
    if (blobs.has(entry.source.digest)) { if (blobs.get(entry.source.digest)!.byteLength !== entry.source.byteLength) throw Error('源工程重复素材的大小不一致。'); continue; }
    if (entry.source.byteLength > 64 * 1024 * 1024 || (total += entry.source.byteLength) > 512 * 1024 * 1024) throw Error('工程素材超过单项64 MB或合计512 MB的恢复限制。');
    const bytes = (directory ? await directoryBlob(directory, entry.source.digest) : null) ?? await source.read(entry.source.digest);
    signal?.throwIfAborted();
    if (!bytes || bytes.byteLength !== entry.source.byteLength || await browserBlobDigest(bytes) !== entry.source.digest) throw Error(`所选源工程的素材“${entry.displayName}”缺失或不完整。请从原工程 ZIP 恢复，未建立副本或替换本机素材。`);
    blobs.set(entry.source.digest, bytes);
  }
  return { project, index, blobs, legacyTextOnly: false, reviewNotes: null, playtestProgress: null };
}
