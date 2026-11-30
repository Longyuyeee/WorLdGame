import { IDBFactory } from 'fake-indexeddb';
import { expect, it } from 'vitest';
import { createBlobDigest, type AssetIndex } from '@world-studio/project-persistence';
import { createProjectTemplate } from '@world-studio/project-domain';
import { claimProjectIdentity, prepareWorkspaceSource, projectIdentityOwner, projectOpenConflict, sourceProjectAssetIndex } from './project-open-identity';
import { projectCanonicalWithAssetIndex } from './canonical-project-adapter';
import { IndexedDbAssetRepository } from './indexeddb-asset-repository';
import { IndexedDbProjectFileStore } from './indexeddb-project-store';
import media from '../../../fixtures/projects/media/media-golden.json';

it('reads selected source metadata and exact old bytes independently of the live index; refuses missing files', async () => {
  const factory = new IDBFactory(), bytes = Uint8Array.from(atob(media.assets[0]!.base64), c => c.charCodeAt(0)), digest = createBlobDigest(bytes);
  const index: AssetIndex = { schemaVersion: 1, indexRevision: 1, assets: [{ assetId: 'background', kind: 'background', displayName: '旧源文件素材', source: { digest, byteLength: bytes.length, mimeType: 'image/png' }, tags: ['old'], preservedFields: { inspection: { status: 'pass' } } }] };
  const project = projectCanonicalWithAssetIndex(createProjectTemplate('source', 'selected-source'), index);
  const files = new IndexedDbProjectFileStore(factory, project.manifest.projectId), acquired = await files.acquire('seed', Date.now(), 30000);
  if (acquired.status !== 'acquired') throw Error('lease');
  const assets = new IndexedDbAssetRepository(factory, project.manifest.projectId); assets.activateWriterLease(acquired.lease);
  await assets.replaceFromPortableBundle({ ...index, assets: index.assets.map(a => ({ ...a, displayName: '另一入口的新名称' })) }, new Map([[digest, bytes]]));
  assets.activateWriterLease(null); await files.release(acquired.lease);
  const prepared = await prepareWorkspaceSource(project, factory);
  expect(prepared.index.assets[0]).toEqual(index.assets[0]); expect(prepared.blobs.get(digest)).toEqual(bytes);
  expect((await assets.loadIndex()).assets[0]?.displayName).toBe('另一入口的新名称');
  const missing = projectCanonicalWithAssetIndex(project, { ...index, assets: [{ ...index.assets[0]!, source: { ...index.assets[0]!.source, digest: createBlobDigest(new Uint8Array([1])) } }] });
  await expect(prepareWorkspaceSource(missing, factory)).rejects.toThrow(/原工程 ZIP 恢复/);
  const controller = new AbortController(); controller.abort(); await expect(prepareWorkspaceSource(project, factory, undefined, controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
});

it('claims one source reference and resolves legacy cards without silently switching an existing owner', async () => {
  const factory = new IDBFactory(), id = 'project_legacy_identity';
  const reference = (referenceId: string) => ({ referenceId, hostKind: 'web-indexeddb' as const, displayLocation: referenceId, permissionKey: referenceId });
  const recent = [{ projectId: id, title: 'old', lastOpenedAtMs: 1, reference: reference('old') }, { projectId: id, title: 'latest', lastOpenedAtMs: 2, reference: reference('latest') }];
  expect(projectOpenConflict(recent, id, 'old', null)).toMatchObject({ conflict: true, existing: recent[1] });
  await claimProjectIdentity(factory, id, 'latest'); expect(await projectIdentityOwner(factory, id)).toBe('latest');
  await claimProjectIdentity(factory, id, 'latest'); await expect(claimProjectIdentity(factory, id, 'old')).rejects.toThrow(/关联其他入口/);
  expect(projectOpenConflict(recent, id, 'latest', 'latest').conflict).toBe(false);
  expect(projectOpenConflict(recent, id, 'old', 'latest')).toMatchObject({ conflict: true, existing: recent[1] });
  expect(projectOpenConflict([recent[0]!], id, 'old', 'forgotten')).toEqual({ conflict: true, existing: undefined });
  expect(projectOpenConflict([recent[0]!], id, 'new-folder', null, true).conflict).toBe(true);
});

it('rejects malformed declared sources while leaving source-less legacy references for normal repair', () => {
  const project = createProjectTemplate('source', 'bad-source');
  expect(sourceProjectAssetIndex({ ...project, assets: { ...project.assets, assets: [{ assetId: 'builtin' }] } }).assets).toEqual([]);
  expect(() => sourceProjectAssetIndex({ ...project, assets: { ...project.assets, assets: [{ assetId: 'broken', source: { digest: 'invalid' } }] } })).toThrow(/原样导出的工程 ZIP/);
});
