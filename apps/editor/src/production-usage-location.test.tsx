import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { createAssetLifecycleManifest, type AssetIndex } from '@world-studio/project-persistence';
import { projectCanonicalFromStory } from './canonical-project-adapter';
import { addLocalizationTarget } from './localization-production';
import { ProductionWorkspace } from './ProductionWorkspace';

function fixture() {
  const base = addLocalizationTarget(projectCanonicalFromStory({ schemaVersion: 0, id: 'usage-location', title: '位置', entrySceneId: 'entry', characters: [], scenes: [{ id: 'entry', title: '开始', statements: [{ id: 'line', kind: 'narration', textId: 'words', text: '第一句' }, { id: 'end', kind: 'end', endingName: '完成' }] }] }, 'usage-location'), 'zh-Hans', 'en');
  const image = { kind: 'background' as const, source: { digest: `sha256:${'a'.repeat(64)}` as const, byteLength: 24, mimeType: 'image/png' }, tags: [], preservedFields: { inspection: { status: 'pass' } } };
  const assets = [{ ...image, assetId: 'base', displayName: '基础图' }, { ...image, assetId: 'variant', displayName: '英文图' }, { assetId: 'voice', kind: 'audio' as const, displayName: '英文配音', source: { digest: `sha256:${'b'.repeat(64)}` as const, byteLength: 24, mimeType: 'audio/wav' }, tags: [], preservedFields: { inspection: { status: 'pass' } } }];
  const project = { ...base, assets: { ...base.assets, assets: assets.map(asset => ({ assetId: asset.assetId, kind: asset.kind, displayName: asset.displayName, source: asset.source, ...(asset.assetId === 'voice' ? { locale: 'en', voiceTextId: 'words' } : asset.assetId === 'variant' ? { locale: 'en', localeVariantOf: 'base' } : {}) })) } };
  const index: AssetIndex = { schemaVersion: 1, indexRevision: 1, assets };
  return { project, onProjectChange: vi.fn(), onDraftChange: vi.fn(), index, lifecycle: createAssetLifecycleManifest(index, 0), dicingReport: null, storageStatus: 'ready' as const, onOpenPipeline: () => {} };
}
it('selects the bound language and exact voice/visual field, supporting repeated jumps without editing the project', async () => {
  const props = fixture();
  const view = render(<ProductionWorkspace {...props} section="localization" location={{ section: 'localization', locale: 'en', binding: 'voice', entryId: 'words' }} />);
  await waitFor(() => expect(screen.getByLabelText('words 的 en 配音资源')).toHaveFocus());
  expect(screen.getByLabelText('媒体与配音语言')).toHaveValue('en');
  view.rerender(<ProductionWorkspace {...props} section="localization" location={{ section: 'localization', locale: 'en', binding: 'visual', entryId: 'base' }} />);
  await waitFor(() => expect(screen.getByLabelText('base 的 en 语言资源')).toHaveFocus());
  fireEvent.click(screen.getByRole('button', { name: '返回条目列表' }));
  fireEvent.change(screen.getByLabelText('媒体与配音语言'), { target: { value: 'zh-Hans' } });
  fireEvent.change(screen.getByLabelText('媒体与配音语言'), { target: { value: 'en' } });
  expect(screen.queryByRole('dialog', { name: '语言画面编辑' })).toBeNull();
  view.rerender(<ProductionWorkspace {...props} section="localization" location={{ section: 'localization', locale: 'en', binding: 'visual', entryId: 'base' }} />);
  await waitFor(() => expect(screen.getByLabelText('base 的 en 语言资源')).toHaveFocus());
  expect(props.onProjectChange).not.toHaveBeenCalled();
});
it('locates the exact catalog cover and gives a recoverable notice for missing entries', async () => {
  const props = fixture();
  const view = render(<ProductionWorkspace {...props} section="collections" location={{ section: 'collections', catalog: 'replay', entryId: 'entry' }} />);
  await waitFor(() => expect(screen.getByLabelText('entry 的封面')).toHaveFocus());
  view.rerender(<ProductionWorkspace {...props} section="collections" location={{ section: 'collections', catalog: 'replay', entryId: 'removed' }} />);
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('该使用位置已不存在'));
  expect(screen.getByRole('heading', { name: '附加内容' })).toHaveFocus();
  expect(props.onProjectChange).not.toHaveBeenCalled();
});
it('reports unbound media choices as drafts and clears the guard when the original file is restored', async () => {
  const props = fixture();
  render(<ProductionWorkspace {...props} section="localization" location={{ section: 'localization', locale: 'en', binding: 'visual', entryId: 'base' }} />);
  await waitFor(() => expect(screen.getByLabelText('base 的 en 语言资源')).toHaveFocus());
  fireEvent.change(screen.getByLabelText('base 的 en 语言资源'), { target: { value: '' } });
  expect(props.onDraftChange).toHaveBeenLastCalledWith(true);
  expect(screen.getByText(/选择尚未绑定/u)).toBeVisible();
  fireEvent.change(screen.getByLabelText('base 的 en 语言资源'), { target: { value: 'variant' } });
  expect(props.onDraftChange).toHaveBeenLastCalledWith(false);
  expect(props.onProjectChange).not.toHaveBeenCalled();
});
