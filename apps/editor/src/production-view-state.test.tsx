import { useState } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { createAssetLifecycleManifest, type AssetIndex } from '@world-studio/project-persistence';
import { projectCanonicalFromStory } from './canonical-project-adapter';
import { addLocalizationTarget } from './localization-production';
import { ProductionWorkspace } from './ProductionWorkspace';
import { TranslationEntryEditor } from './TranslationEntryEditor';
import { useProductionEntryView } from './production-view-state';

afterEach(() => { localStorage.clear(); vi.restoreAllMocks(); });
function fixture(id = 'work-position') {
  return addLocalizationTarget(addLocalizationTarget(projectCanonicalFromStory({ schemaVersion: 0, id, title: '接续', entrySceneId: 'scene', characters: [], scenes: [{ id: 'scene', title: '海边', statements: [
    { id: 'line_z', kind: 'narration', textId: 'text_z', text: '第一段明信片。' },
    { id: 'line_a', kind: 'narration', textId: 'text_a', text: '第二段明信片。' },
    { id: 'end', kind: 'end', endingName: '结束' }
  ] }] }, id), 'zh-CN', 'en'), 'zh-CN', 'ja');
}
it('keeps the task, target language, selected text and filters across task/page unmounts and a reopen', () => {
  const project = fixture(), onProjectChange = vi.fn();
  const index: AssetIndex = { schemaVersion: 1, indexRevision: 0, assets: [] };
  const props = { project, index, lifecycle: createAssetLifecycleManifest(index, 0), dicingReport: null, storageStatus: 'ready' as const, onProjectChange, onOpenPipeline: () => {} };
  const open = () => render(<ProductionWorkspace {...props} section="localization" />);
  const view = open();
  fireEvent.change(screen.getByLabelText('当前目标语言'), { target: { value: 'ja' } });
  fireEvent.change(screen.getByLabelText('搜索翻译'), { target: { value: '明信片' } });
  fireEvent.change(screen.getByLabelText('筛选翻译'), { target: { value: 'missing' } });
  expect(within(screen.getByRole('complementary', { name: '翻译条目' })).getAllByRole('button', { name: /^编辑翻译/u }).map(button => button.getAttribute('aria-label'))).toEqual(['编辑翻译：第一段明信片。', '编辑翻译：第二段明信片。']);
  fireEvent.click(screen.getByRole('button', { name: '编辑翻译：第二段明信片。' }));
  expect(screen.getByRole('dialog', { name: '翻译编辑' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: '返回条目列表' }));
  fireEvent.click(screen.getByRole('button', { name: '配音' }));
  fireEvent.change(screen.getByLabelText('媒体与配音语言'), { target: { value: 'en' } });
  fireEvent.change(screen.getByLabelText('搜索配音'), { target: { value: '第一段' } });
  fireEvent.click(screen.getByRole('button', { name: '编辑配音：第一段明信片。' }));
  view.unmount();
  const reopened = open();
  expect(screen.getByRole('button', { name: '配音' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByLabelText('搜索配音')).toHaveValue('第一段');
  expect(screen.queryByRole('dialog', { name: '配音编辑' })).toBeNull();
  const voiceRow = screen.getByRole('button', { name: '编辑配音：第一段明信片。' });
  expect(voiceRow).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(voiceRow);
  expect(screen.getByLabelText('text_z 的 en 配音资源')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: '返回条目列表' }));
  fireEvent.click(screen.getByRole('button', { name: '文字翻译' }));
  expect(screen.getByLabelText('当前目标语言')).toHaveValue('ja');
  expect(screen.getByLabelText('搜索翻译')).toHaveValue('明信片');
  expect(screen.getByLabelText('筛选翻译')).toHaveValue('missing');
  expect(screen.getByRole('button', { name: '编辑翻译：第二段明信片。' })).toHaveAttribute('aria-pressed', 'true');
  fireEvent.change(screen.getByLabelText('当前目标语言'), { target: { value: 'en' } });
  expect(screen.getByLabelText('搜索翻译')).toHaveValue('');
  expect(screen.queryByLabelText('text_a 的 en 翻译')).toBeNull();
  fireEvent.change(screen.getByLabelText('当前目标语言'), { target: { value: 'ja' } });
  fireEvent.click(screen.getByRole('button', { name: '编辑翻译：第二段明信片。' }));
  expect(screen.getByLabelText('text_a 的 ja 翻译')).toBeVisible();
  expect(onProjectChange).not.toHaveBeenCalled();
  reopened.unmount();
  render(<ProductionWorkspace {...props} project={fixture('another-project')} section="localization" />);
  expect(screen.getByLabelText('搜索翻译')).toHaveValue('');
  expect(screen.getByLabelText('当前目标语言')).toHaveValue('en');
});
it('moves through matching text in story order after a draft leaves the missing filter without approving it', () => {
  let changed = fixture();
  function Harness() { const [project, setProject] = useState(changed); return <TranslationEntryEditor project={project} locale="en" onChange={value => { changed = value; setProject(value); }} />; }
  render(<Harness />);
  fireEvent.change(screen.getByLabelText('搜索翻译'), { target: { value: '明信片' } });
  fireEvent.change(screen.getByLabelText('筛选翻译'), { target: { value: 'missing' } });
  fireEvent.click(screen.getByRole('button', { name: '编辑翻译：第一段明信片。' }));
  fireEvent.change(screen.getByLabelText('text_z 的 en 翻译'), { target: { value: 'First postcard draft.' } });
  expect(screen.getByText(/当前条目已不符合筛选条件/u)).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: '下一项翻译' }));
  expect(screen.getByLabelText('text_a 的 en 翻译')).toHaveValue('');
  expect(changed.localization.locales[0]?.entries).toEqual(expect.arrayContaining([expect.objectContaining({ key: 'text_z', translation: 'First postcard draft.', status: 'draft' })]));
});
it('ignores invalid navigation storage and keeps editing available when local storage rejects writes', () => {
  const key = 'world-studio:production-view:["broken","translation:en"]';
  localStorage.setItem(key, JSON.stringify({ selectedId: {}, query: ['bad'], group: false, limit: -1 }));
  function Probe({ projectId }: { projectId: string }) { const [view, setView] = useProductionEntryView(projectId, 'translation:en'); return <><output aria-label="位置">{JSON.stringify(view)}</output><button onClick={() => setView(previous => ({ ...previous, query: '继续' }))}>查找</button></>; }
  const view = render(<Probe projectId="broken" />);
  expect(screen.getByLabelText('位置')).toHaveTextContent('"selectedId":null,"query":"","group":"","limit":20');
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw Error('quota'); });
  fireEvent.click(screen.getByRole('button', { name: '查找' }));
  expect(screen.getByLabelText('位置')).toHaveTextContent('"query":"继续"');
  view.rerender(<Probe projectId="different" />);
  expect(screen.getByLabelText('位置')).toHaveTextContent('"query":""');
});
