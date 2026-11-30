import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { assetBlobPath, createBlobDigest, type AssetIndex } from '@world-studio/project-persistence';
import { createProjectTemplate, saveProject } from '@world-studio/project-domain';
import { projectCanonicalWithAssetIndex } from './canonical-project-adapter';
import { StudioLauncher } from './studio-launcher';
import * as registryApi from './browser-project-registry';
import { BrowserDirectoryProjectWorkspace } from './browser-project-workspace';
import { IndexedDbAssetRepository } from './indexeddb-asset-repository';
import media from '../../../fixtures/projects/media/media-golden.json';

class FileHandle {
  readonly kind = 'file' as const;
  constructor(public bytes: Uint8Array = new Uint8Array()) {}
  async getFile() { return { size: this.bytes.length, lastModified: 1, text: async () => new TextDecoder().decode(this.bytes), arrayBuffer: async () => new Uint8Array(this.bytes).buffer }; }
  async createWritable() { return { write: async (value: string) => { this.bytes = new TextEncoder().encode(value); }, close: async () => {} }; }
}
class DirectoryHandle {
  readonly kind = 'directory' as const; readonly children = new Map<string, DirectoryHandle | FileHandle>();
  constructor(readonly name: string) {}
  async *entries(): AsyncIterableIterator<[string, DirectoryHandle | FileHandle]> { yield* this.children; }
  async getDirectoryHandle(name: string, options?: { create?: boolean }): Promise<DirectoryHandle> { const found = this.children.get(name); if (found instanceof DirectoryHandle) return found; if (!options?.create) throw new DOMException('missing', 'NotFoundError'); const child = new DirectoryHandle(name); this.children.set(name, child); return child; }
  async getFileHandle(name: string, options?: { create?: boolean }): Promise<FileHandle> { const found = this.children.get(name); if (found instanceof FileHandle) return found; if (!options?.create) throw new DOMException('missing', 'NotFoundError'); const child = new FileHandle(); this.children.set(name, child); return child; }
  async removeEntry(name: string) { this.children.delete(name); }
  async put(path: string, bytes: Uint8Array) { const pieces = path.split('/'), name = pieces.pop()!; let target: DirectoryHandle = this; for (const piece of pieces) target = await target.getDirectoryHandle(piece, { create: true }); target.children.set(name, new FileHandle(bytes)); }
}
afterEach(() => { localStorage.clear(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
async function fixture(name: string, withBlob: boolean) {
  const factory = new IDBFactory(), root = new DirectoryHandle('原工程文件夹'); vi.stubGlobal('indexedDB', factory); vi.stubGlobal('showDirectoryPicker', async () => root);
  const saveHandle = vi.spyOn(registryApi, 'saveDirectoryHandle').mockResolvedValue(); vi.spyOn(registryApi, 'loadDirectoryHandle').mockResolvedValue(root);
  const bytes = Uint8Array.from(atob(media.assets[0]!.base64), c => c.charCodeAt(0)), digest = createBlobDigest(bytes);
  const index: AssetIndex = { schemaVersion: 1, indexRevision: 1, assets: [{ assetId: 'background', kind: 'background', displayName: '目录中的背景', source: { digest, byteLength: bytes.length, mimeType: 'image/png' }, tags: [], preservedFields: { inspection: { status: 'pass' } } }] };
  const project = projectCanonicalWithAssetIndex(createProjectTemplate(name, 'directory-fixture-' + name), index), workspace = new BrowserDirectoryProjectWorkspace(root, 'fixture');
  await workspace.writeFiles(saveProject(project), null);
  if (withBlob) await root.put('.world-assets/' + assetBlobPath(digest), bytes);
  return { factory, root, saveHandle, project, workspace, bytes, digest };
}
it('opens a complete directory with verified media, cancels reselect without another handle, and forks without rewriting the folder', async () => {
  const f = await fixture('目录源工程', true), registry = new registryApi.BrowserRecentProjectStore(); render(<StudioLauncher />);
  fireEvent.click(screen.getByRole('button', { name: '打开工程目录' })); await screen.findByRole('heading', { name: '目录源工程' });
  expect((await new IndexedDbAssetRepository(f.factory, f.project.manifest.projectId).loadIndex()).assets[0]?.displayName).toBe('目录中的背景');
  const back = async () => { fireEvent.click(screen.getByLabelText('项目菜单')); fireEvent.click(screen.getByRole('button', { name: /所有项目/u })); await screen.findByRole('main', { name: '项目首页' }); };
  await back(); const before = await f.workspace.readFiles();
  fireEvent.click(screen.getByRole('button', { name: '打开工程目录' })); await screen.findByRole('dialog', { name: '选择工程打开方式' }); fireEvent.click(screen.getByRole('button', { name: '取消，返回项目' })); await screen.findByText('已取消打开；现有项目未更改。');
  expect(f.saveHandle).toHaveBeenCalledOnce(); expect(await registry.load()).toHaveLength(1); expect(await f.workspace.readFiles()).toEqual(before);
  fireEvent.click(screen.getByRole('button', { name: '打开工程目录' })); await screen.findByRole('dialog', { name: '选择工程打开方式' }); fireEvent.change(screen.getByLabelText('副本工程名称'), { target: { value: '目录独立副本' } }); fireEvent.click(screen.getByRole('button', { name: '创建独立副本' }));
  await screen.findByRole('heading', { name: '目录独立副本' });
  const copy = (await registry.load()).find(row => row.title === '目录独立副本')!;
  expect(copy.reference.hostKind).toBe('web-indexeddb'); expect(copy.projectId).not.toBe(f.project.manifest.projectId);
  expect(await new IndexedDbAssetRepository(f.factory, copy.projectId).read(f.digest)).toEqual(f.bytes);
  expect(await f.workspace.readFiles()).toEqual(before); expect(f.saveHandle).toHaveBeenCalledOnce();
}, 30000);
it('refuses a directory with missing declared media before associating it or registering a project', async () => {
  const f = await fixture('目录缺失验证', false), before = await f.workspace.readFiles(); render(<StudioLauncher />);
  fireEvent.click(screen.getByRole('button', { name: '打开工程目录' })); expect(await screen.findByRole('alert')).toHaveTextContent(/原工程 ZIP 恢复/);
  expect(await new registryApi.BrowserRecentProjectStore().load()).toHaveLength(0); expect(f.saveHandle).not.toHaveBeenCalled(); expect(await f.workspace.readFiles()).toEqual(before);
});
