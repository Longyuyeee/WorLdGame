import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { createBlobDigest, type AssetIndex } from '@world-studio/project-persistence';
import { projectCanonicalFromStory, projectCanonicalWithAssetIndex } from './canonical-project-adapter';
import { exportPortableCanonicalProject } from './portable-project-bundle';
import { StudioLauncher } from './studio-launcher';
import { BrowserRecentProjectStore } from './browser-project-registry';
import { IndexedDbAssetRepository } from './indexeddb-asset-repository';
import media from '../../../fixtures/projects/media/media-golden.json';

afterEach(() => { localStorage.clear(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
const nav = (name: string) => fireEvent.click(within(screen.getByRole('navigation', { name: '主要功能' })).getByRole('button', { name }));
async function rename(value: string, current: string) {
  nav('素材'); fireEvent.click(screen.getByRole('button', { name: '导入与管理素材' }));
  await waitFor(() => expect(screen.getByLabelText('选择资源文件')).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: /^文件信息与维护/ }));
  const files = within(screen.getByRole('dialog', { name: '文件信息与维护' }));
  expect(files.getByText(current)).toBeVisible();
  fireEvent.click(files.getByRole('button', { name: '编辑资源：background' }));
  fireEvent.change(screen.getByLabelText('资源显示名称'), { target: { value } });
  fireEvent.click(screen.getByRole('button', { name: '仅保存资源名称' }));
  await waitFor(() => expect(files.getByText(value)).toBeVisible());
  fireEvent.click(within(screen.getByRole('dialog', { name: '改名或替换文件' })).getByRole('button', { name: '关闭' }));
  fireEvent.click(files.getByRole('button', { name: '关闭' }));
  fireEvent.click(screen.getByRole('button', { name: '关闭资源保险库' }));
}
async function home() {
  fireEvent.click(screen.getByLabelText('项目菜单')); fireEvent.click(screen.getByRole('button', { name: /所有项目/u }));
  await screen.findByRole('main', { name: '项目首页' });
}
it('cancels duplicate imports without extra cards, opens the existing source, and edits an isolated media copy after reopen', async () => {
  const factory = new IDBFactory(); vi.stubGlobal('indexedDB', factory);
  const bytes = Uint8Array.from(atob(media.assets[0]!.base64), c => c.charCodeAt(0)), digest = createBlobDigest(bytes);
  const index: AssetIndex = { schemaVersion: 1, indexRevision: 1, assets: [{ assetId: 'background', kind: 'background', displayName: '旧备份背景', source: { digest, byteLength: bytes.length, mimeType: 'image/png' }, tags: [], preservedFields: { inspection: { status: 'pass' } } }] };
  const project = projectCanonicalWithAssetIndex(projectCanonicalFromStory({ schemaVersion: 0, id: 'import-source', title: '备份隔离测试', entrySceneId: 'entry', characters: [], scenes: [{ id: 'entry', title: '开场', statements: [{ id: 'line', kind: 'narration', textId: 'text', text: '原文保持。' }, { id: 'end', kind: 'end', endingName: '完成' }] }] }, 'isolation-fixture'), index);
  const archive = await exportPortableCanonicalProject(project, index, { read: async () => bytes });
  const file = new File([new Uint8Array(archive)], 'old-project.zip', { type: 'application/zip' }); Object.defineProperty(file, 'arrayBuffer', { value: async () => archive.slice().buffer });
  const upload = () => fireEvent.change(screen.getByLabelText('导入工程 ZIP'), { target: { files: [file] } });
  const view = render(<StudioLauncher />); upload(); await screen.findByRole('button', { name: '素材' });
  await rename('本机新版背景', '旧备份背景'); await home(); upload();
  await screen.findByRole('dialog', { name: '选择备份导入方式' }); fireEvent.click(screen.getByRole('button', { name: '取消，返回项目' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  const registry = new BrowserRecentProjectStore(); expect(await registry.load()).toHaveLength(1);
  expect((await new IndexedDbAssetRepository(factory, project.manifest.projectId).loadIndex()).assets[0]?.displayName).toBe('本机新版背景');
  upload(); await screen.findByRole('dialog', { name: '选择备份导入方式' }); fireEvent.click(screen.getByRole('button', { name: '打开已有工程' }));
  await screen.findByRole('button', { name: '素材' }); await home(); expect(await registry.load()).toHaveLength(1);
  upload(); await screen.findByRole('dialog', { name: '选择备份导入方式' });
  fireEvent.change(screen.getByLabelText('副本工程名称'), { target: { value: '独立备份副本' } }); fireEvent.click(screen.getByRole('button', { name: '导入独立副本' }));
  await screen.findByRole('heading', { name: '独立备份副本' });
  const cards = await registry.load(), copy = cards.find(card => card.title === '独立备份副本')!;
  expect(cards).toHaveLength(2); expect(copy.projectId).not.toBe(project.manifest.projectId);
  expect((await new IndexedDbAssetRepository(factory, copy.projectId).loadIndex()).assets[0]?.displayName).toBe('旧备份背景');
  await rename('副本自己的背景', '旧备份背景'); await home();
  view.unmount(); render(<StudioLauncher />); fireEvent.click(await screen.findByRole('button', { name: '打开项目：独立备份副本' }));
  await screen.findByRole('heading', { name: '独立备份副本' });
  expect((await new IndexedDbAssetRepository(factory, copy.projectId).loadIndex()).assets[0]?.displayName).toBe('副本自己的背景');
  expect((await new IndexedDbAssetRepository(factory, project.manifest.projectId).loadIndex()).assets[0]?.displayName).toBe('本机新版背景');
}, 30000);
