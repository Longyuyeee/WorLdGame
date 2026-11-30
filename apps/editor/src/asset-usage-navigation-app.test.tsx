import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { createProjectTemplate, DEFAULT_WEB_PLAYER_APPEARANCE } from '@world-studio/project-domain';
import media from '../../../fixtures/projects/media/media-golden.json';
import { App } from './App';
import { updateAdditionalContentCatalogOverride } from '@world-studio/project-compiler';

vi.mock('./player-skin-preview', () => ({ PlayerSkinPreview: () => <aside>静音外观预览</aside> }));
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); localStorage.clear(); });
const editStage = () => {
  fireEvent.click(screen.getByRole('button', { name: /^文件信息与维护/ }));
  const files = within(screen.getByRole('dialog', { name: '文件信息与维护' }));
  fireEvent.click(files.getByRole('button', { name: '编辑资源：stage' }));
};
const closeVault = () => {
  for (const name of ['改名或替换文件', '文件信息与维护']) {
    const dialog = screen.queryByRole('dialog', { name });
    if (dialog) fireEvent.click(within(dialog).getByRole('button', { name: '关闭' }));
  }
  fireEvent.click(screen.getByRole('button', { name: '关闭资源保险库' }));
};
const openUsage = () => {
  fireEvent.click(screen.getByRole('button', { name: '查看使用位置' }));
  return within(screen.getByRole('dialog', { name: '素材使用位置' }));
};
async function setup() {
  vi.stubGlobal('indexedDB', new IDBFactory());
  const base = createProjectTemplate('素材定位', '018f08d8-71a1-7bc2-a627-2f4a843ee428'), scene = base.scenes[0]!;
  const project = { ...base, ui: { ...base.ui, preservedFields: { webPlayerAppearance: { ...DEFAULT_WEB_PLAYER_APPEARANCE, coverAssetId: 'stage' } } }, scripts: { ...base.scripts, [scene.id]: { ...base.scripts[scene.id]!, statements: [{ id: 'stage_cue', kind: 'direction', command: 'background', summary: 'action=set asset=stage' }, ...base.scripts[scene.id]!.statements] } } };
  const canonical = updateAdditionalContentCatalogOverride({ ...project, manifest: { ...project.manifest, preservedFields: { webPublication: { iconAssetId: 'stage' } } } }, 'replay', scene.id, { coverAssetId: 'stage', title: '窗边回想' });
  render(<App initialProject={canonical} autosaveDebounceMs={60000} />);
  await waitFor(() => expect(screen.getByRole('button', { name: '保存到本机' })).toBeEnabled());
  fireEvent.click(within(screen.getByRole('navigation', { name: '主要功能' })).getByRole('button', { name: '素材' }));
  fireEvent.click(screen.getByRole('button', { name: '导入与管理素材' }));
  const png = media.assets.find(asset => asset.mimeType === 'image/png')!;
  fireEvent.change(screen.getByLabelText('选择资源文件'), { target: { files: [new File([Uint8Array.from(atob(png.base64), c => c.charCodeAt(0))], 'stage.png', { type: 'image/png' })] } });
  fireEvent.change(screen.getByLabelText('资源类型'), { target: { value: 'background' } });
  fireEvent.click(screen.getByRole('button', { name: '导入到资源保险库' }));
  await screen.findByText('资源导入完成');
  editStage();
  return scene;
}
const background = () => screen.getByRole('dialog', { name: '编辑页面背景' });
const openBackgroundAssets = () => {
  fireEvent.click(screen.getByRole('button', { name: '编辑页面背景' }));
  fireEvent.click(within(background()).getByRole('button', { name: '导入背景与按钮素材' }));
};
const openFromAppearance = () => {
  closeVault();
  fireEvent.click(within(screen.getByRole('navigation', { name: '主要功能' })).getByRole('button', { name: '游戏外观' }));
  openBackgroundAssets();
  editStage();
};
it('opens the exact cover field, then returns from an appearance-owned asset dialog to the referenced story step', async () => {
  const scene = await setup();
  fireEvent.click(openUsage().getByRole('button', { name: /标题画面 · 标题封面/ }));
  await waitFor(() => expect(screen.getByLabelText('标题封面')).toHaveFocus());
  expect(screen.getByLabelText('标题封面')).toHaveValue('stage');
  openBackgroundAssets();
  editStage();
  fireEvent.click(openUsage().getByRole('button', { name: `${scene.title} · 第 1 步` }));
  expect(screen.queryByRole('heading', { name: '游戏外观与体验' })).toBeNull();
  expect(screen.getByTestId('workspace-shell')).toHaveAttribute('data-settings-open', 'false');
  expect(await screen.findByRole('heading', { name: scene.title })).toBeVisible();
  expect(document.getElementById('statement-card-stage_cue')).not.toBeNull();
}, 15000);
it('blocks jumps while appearance or asset-name edits are pending, retaining both drafts', async () => {
  await setup();
  fireEvent.change(screen.getByLabelText('资源显示名称'), { target: { value: '新名称' } });
  let usage = openUsage();
  expect(usage.getByRole('button', { name: /标题画面 · 标题封面/ })).toBeDisabled();
  fireEvent.click(usage.getByRole('button', { name: '关闭' }));
  fireEvent.click(screen.getByRole('button', { name: '仅保存资源名称' }));
  await waitFor(() => expect(screen.getByRole('button', { name: '查看使用位置' })).toBeEnabled());
  usage = openUsage();
  await waitFor(() => expect(usage.getByRole('button', { name: /标题画面 · 标题封面/ })).toBeEnabled());
  fireEvent.click(usage.getByRole('button', { name: '关闭' }));
  openFromAppearance();
  closeVault();
  fireEvent.click(within(background()).getByRole('button', { name: '取消' }));
  fireEvent.change(screen.getByLabelText('开始按钮文字'), { target: { value: '未应用的开始文字' } });
  openBackgroundAssets();
  editStage();
  usage = openUsage();
  expect(usage.getByRole('button', { name: /标题画面 · 标题封面/ })).toBeDisabled();
  fireEvent.click(usage.getByRole('button', { name: '关闭' }));
  closeVault();
  expect(screen.getByLabelText('开始按钮文字')).toHaveValue('未应用的开始文字');
}, 15000);

it('locates a collection cover and publication icon, returning to the same asset after each visit', async () => {
  const scene = await setup();
  const detail = () => within(screen.getByRole('region', { name: '当前素材预览' }));
  fireEvent.click(openUsage().getByRole('button', { name: '场景回想 · 窗边回想 · 封面' }));
  await waitFor(() => expect(screen.getByLabelText(`${scene.id} 的封面`)).toHaveFocus());
  fireEvent.click(screen.getByRole('button', { name: '返回素材：stage' }));
  expect(detail().getByRole('heading', { name: 'stage' })).toBeVisible();
  fireEvent.click(openUsage().getByRole('button', { name: '发布 · 游戏图标' }));
  await waitFor(() => expect(screen.getByRole('button', { name: '选择发布图标' })).toHaveFocus());
  expect(within(screen.getByRole('region', { name: '发布图标' })).getByText('stage')).toBeVisible();
  fireEvent.change(screen.getByLabelText('发布名称'), { target: { value: '未应用' } });
  expect(screen.getByRole('button', { name: '返回素材：stage' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: '放弃修改' }));
  fireEvent.click(screen.getByRole('button', { name: '返回素材：stage' }));
  expect(detail().getByRole('heading', { name: 'stage' })).toBeVisible();
}, 15000);

it('explains replacement scope before committing and blocks usage jumps until the file is handled', async () => {
  await setup();
  const png = media.assets.find(asset => asset.mimeType === 'image/png')!;
  fireEvent.change(screen.getByLabelText('选择资源文件'), { target: { files: [new File([Uint8Array.from(atob(png.base64), c => c.charCodeAt(0))], 'new-day.png', { type: 'image/png' })] } });
  expect(screen.queryByRole('region', { name: '替换影响范围' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: '查看替换影响' }));
  const review = screen.getByRole('region', { name: '替换影响范围' });
  const replacement = within(review);
  expect(replacement.getByText('new-day.png')).toBeVisible();
  expect(review).toHaveTextContent('共 4 处配置引用');
  expect(replacement.getByRole('option', { name: '故事演出 · 1' })).toBeInTheDocument();
  expect(replacement.getByRole('option', { name: '游戏界面与字体 · 1' })).toBeInTheDocument();
  expect(replacement.getByRole('option', { name: '附加内容与语言 · 1' })).toBeInTheDocument();
  const references = replacement.getByRole('region', { name: '引用位置清单' });
  fireEvent.change(replacement.getByRole('combobox', { name: '筛选使用范围' }), { target: { value: 'publication' } });
  expect(references).toHaveTextContent('发布 · 游戏图标');
  expect(within(references).queryByText('标题画面 · 标题封面')).toBeNull();
  const usageSearch = replacement.getByRole('searchbox', { name: '搜索使用位置' });
  fireEvent.change(usageSearch, { target: { value: '不存在' } });
  expect(references).toHaveTextContent('没有匹配的使用位置');
  fireEvent.keyDown(usageSearch, { key: 'Escape' });
  expect(usageSearch).toHaveValue('');
  expect(references).toHaveTextContent('发布 · 游戏图标');
  fireEvent.click(within(screen.getByRole('dialog', { name: '替换影响' })).getByRole('button', { name: '返回' }));
  let usage = openUsage();
  expect(usage.getByRole('button', { name: '发布 · 游戏图标' })).toBeDisabled();
  fireEvent.click(usage.getByRole('button', { name: '关闭' }));
  fireEvent.click(screen.getByRole('button', { name: '更新此资源' }));
  await waitFor(() => expect(screen.getByLabelText('选择资源文件')).toBeEnabled());
  usage = openUsage();
  await waitFor(() => expect(usage.getByRole('button', { name: '发布 · 游戏图标' })).toBeEnabled());
}, 15000);

it('keeps the result of another asset operation out of the selected asset detail', async () => {
  await setup();
  fireEvent.click(within(screen.getByRole('dialog', { name: '改名或替换文件' })).getByRole('button', { name: '关闭' }));
  fireEvent.click(within(screen.getByRole('dialog', { name: '文件信息与维护' })).getByRole('button', { name: '关闭' }));
  const png = media.assets.find(asset => asset.mimeType === 'image/png')!;
  fireEvent.change(screen.getByLabelText('选择资源文件'), { target: { files: [new File([Uint8Array.from(atob(png.base64), c => c.charCodeAt(0))], 'other.png', { type: 'image/png' })] } });
  fireEvent.click(screen.getByRole('button', { name: '导入到资源保险库' }));
  await screen.findByText('资源导入完成');
  expect(screen.getByText('操作对象：other')).toBeVisible();
  editStage();
  expect(screen.queryByText('操作对象：other')).toBeNull();
  expect(screen.queryByText('资源导入完成')).toBeNull();
  expect(within(screen.getByRole('dialog', { name: '改名或替换文件' })).getByText('stage', { exact: true })).toBeVisible();
}, 15000);
