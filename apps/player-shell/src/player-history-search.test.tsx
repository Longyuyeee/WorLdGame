import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { defaultWebRouteMap, isWebRouteMapSettings, loadProject, migrateS0Project } from '@world-studio/project-domain';
import { createHistoryLogView, useHistoryViewport } from './history-log-view';
import { withProjectSettings } from '@world-studio/gal-settings';
import { advancePlayerCore, backPlayerCore, compactPlayerCoreHistoryV1, createPlayerCore, createPlayerCoreSnapshotV1, startPlayerCore } from '@world-studio/player-core';
import { historyItemChanges } from './HistoryReturnDialog';
import { PlayerHistoryContent } from './PlayerHistoryContent';
import { PlayerShell } from './PlayerShell';

function fixture(count = 6) {
  const base = loadProject(migrateS0Project({ schemaVersion: 0, id: 'history_search', title: '查找故事', entrySceneId: 'main', characters: [], scenes: [{ id: 'main', title: '主线', statements: [
    { id: 'ruby', kind: 'narration', textId: 'ruby_text', text: '明天｜再会《さいかい》。 ABC' },
    ...Array.from({ length: count - 1 }, (_, index) => ({ id: `line_${index}`, kind: 'narration' as const, textId: `text_${index}`, text: `旧信段落 ${index + 2}` })),
    { id: 'end', kind: 'end', endingName: '重逢' }
  ] }] }).files);
  return { ...base, settings: withProjectSettings(base.settings, { text: { revealMode: 'instant' } }) };
}
function progressed(count = 6) { const project = fixture(count); let state = startPlayerCore(createPlayerCore(project), project); for (let index = 1; index < count; index++) state = advancePlayerCore(state); return state; }
function content(state = progressed(), onNavigate = vi.fn()) {
  const snapshot = createPlayerCoreSnapshotV1(state); if (!snapshot.history) throw Error('fixture');
  return { state, onNavigate, ...render(<PlayerHistoryContent history={snapshot.history} locale="zh-CN" canNavigate onNavigate={onNavigate} renderText={text => text} />) };
}
const search = (text: string) => fireEvent.change(screen.getByRole('searchbox', { name: '查找已记录的剧情' }), { target: { value: text } });

it('accepts standalone reading preferences and rejects invalid counts and switches', () => {
  const readingLog = { pageSize: 5, readOnly: true, showWaits: false };
  expect(isWebRouteMapSettings({ ...defaultWebRouteMap, readingLog })).toBe(true);
  const editable = { ...readingLog, readOnly: false, confirmation: 'items', returnPrompt: '道具也会回到当时。' };
  expect(isWebRouteMapSettings({ ...defaultWebRouteMap, readingLog: editable })).toBe(true);
  for (const invalid of [{ confirmation: 'sometimes' }, { confirmation: undefined }, { returnPrompt: ' ' },
    { returnPrompt: '字'.repeat(49) }, { readOnly: true }]) {
    expect(isWebRouteMapSettings({ ...defaultWebRouteMap, readingLog: { ...editable, ...invalid } })).toBe(false);
  }
  for (const invalid of [{ pageSize: 0 }, { pageSize: 5.5 }, { showWaits: 'false' }, { readOnly: 1 }]) {
    expect(isWebRouteMapSettings({ ...defaultWebRouteMap, readingLog: { ...readingLog, ...invalid } })).toBe(false);
  }
});

it('shows visible inventory count changes, not internal verification or unknown items', () => {
  const item = { id: 'map', name: '地图', detail: '', image: '', stock: 'maps', limit: 8 };
  const items = [item, { ...item, stock: 'water', name: '水' }, { ...item, stock: 'verified', caseKey: 'case' }];
  expect(historyItemChanges(items, { maps: 2, water: 0, verified: 2, other: 8 }, { water: 1, verified: 1 }))
    .toEqual([{ name: '地图', from: 2, to: 0 }, { name: '水', from: 0, to: 1 }]);
});

it('does not interrupt an unchanged inventory but fails closed if rollback cannot be previewed', () => {
  const state = progressed(), history = createPlayerCoreSnapshotV1(state).history!;
  const snapshot = { session: state.historySession, runtime: state.runtimeState, changes: [] };
  const onNavigate = vi.fn(), preview = vi.fn().mockReturnValueOnce(null).mockReturnValueOnce(snapshot);
  render(<PlayerHistoryContent history={history} locale="zh-CN" canNavigate onNavigate={onNavigate} renderText={text => text}
    settings={{ pageSize: 10, readOnly: false, showWaits: false, confirmation: 'items' }} previewReturn={preview} />);
  expect(preview).not.toHaveBeenCalled();
  const button = screen.getByRole('button', { name: '回退到：旧信段落 2' });
  fireEvent.click(button);
  expect(screen.getByRole('alert')).toHaveTextContent('进度未变');
  expect(onNavigate).not.toHaveBeenCalled();
  fireEvent.click(button);
  expect(onNavigate).toHaveBeenCalledExactlyOnceWith(history.activeEntries[1]!.entryId, snapshot);
  expect(screen.queryByRole('alert')).toBeNull();
});

it.each(['always', 'items'] as const)('keeps the target pending until confirmation in %s mode', mode => {
  const state = progressed(), history = createPlayerCoreSnapshotV1(state).history!;
  const changes = mode === 'items' ? [{ name: '水', from: 2, to: 0 }] : [];
  const preview = { session: state.historySession, runtime: state.runtimeState, changes };
  const onNavigate = vi.fn().mockReturnValue(false);
  render(<PlayerHistoryContent history={history} locale="zh-CN" canNavigate renderText={text => text}
    settings={{ pageSize: 10, readOnly: false, showWaits: false, confirmation: mode, returnPrompt: '也可以只重读。' }}
    previewReturn={() => preview} onNavigate={onNavigate} />);
  search('旧信段落 2');
  const trigger = screen.getByRole('button', { name: '回退到：旧信段落 2' });
  fireEvent.click(trigger);
  const modal = screen.getByRole('dialog', { name: '回到这一句？' });
  expect(modal).toHaveTextContent('也可以只重读。');
  expect(modal.querySelectorAll('dd')).toHaveLength(changes.length);
  const cancel = within(modal).getByRole('button', { name: '留在记录' });
  expect(cancel).toHaveFocus();
  fireEvent.click(cancel);
  expect(onNavigate).not.toHaveBeenCalled();
  expect(screen.getByRole('searchbox')).toHaveValue('旧信段落 2');
  fireEvent.click(trigger);
  fireEvent.click(screen.getByRole('button', { name: '确认回退' }));
  expect(onNavigate).toHaveBeenCalledExactlyOnceWith(history.activeEntries[1]!.entryId, preview);
  expect(screen.getByRole('alert')).toHaveTextContent('进度未变');
  expect(trigger).toBeEnabled();
});

it('keeps a read-only search and page across route tabs, and discards them for a new dialog', () => {
  const history = createPlayerCoreSnapshotV1(progressed(13)).history!;
  const open = (view = createHistoryLogView()) => render(<PlayerHistoryContent history={history} locale="zh-CN" canNavigate
    settings={{ pageSize: 5, readOnly: true, showWaits: false }} view={view} onNavigate={vi.fn()} renderText={text => text} />);
  const view = createHistoryLogView();
  const first = open(view);
  search('旧信');
  fireEvent.click(screen.getByRole('button', { name: '当前主线：较早记录' }));
  expect(screen.getAllByRole('listitem')).toHaveLength(5);
  expect(screen.queryByRole('button', { name: /回退到/ })).not.toBeInTheDocument();
  first.unmount();
  const returned = open(view);
  expect(screen.getByRole('searchbox')).toHaveValue('旧信');
  expect(screen.getByText('旧信段落 7')).toBeInTheDocument();
  expect(screen.queryByText('旧信段落 13')).not.toBeInTheDocument();
  returned.unmount();
  open();
  expect(screen.getByRole('searchbox')).toHaveValue('');
  expect(screen.getByText('旧信段落 13')).toBeInTheDocument();
});

it('finds displayed ruby text, annotations and full-width/case-equivalent text without changing Core', () => {
  const data = content(), before = JSON.stringify(data.state);
  for (const query of ['明天再会', 'さいかい', 'ａｂｃ']) {
    search(query); expect(screen.getByRole('status')).toHaveTextContent('找到 1 条记录'); expect(screen.getAllByRole('listitem')).toHaveLength(1);
  }
  expect(JSON.stringify(data.state)).toBe(before); expect(data.onNavigate).not.toHaveBeenCalled();
});
it('keeps archived and future matches read-only while allowing safe past navigation', () => {
  const state = progressed(), backed = backPlayerCore(state); const first = content(backed);
  search('旧信段落 6'); expect(screen.getByText('旁白 · 前方 · 不可回退')).toBeInTheDocument(); expect(screen.queryByRole('button', { name: /回退到/ })).not.toBeInTheDocument();
  search('旧信段落 2'); fireEvent.click(screen.getByRole('button', { name: '回退到：旧信段落 2' })); expect(first.onNavigate).toHaveBeenCalledExactlyOnceWith(backed.historySession!.entries[1]!.entryId);
  first.unmount(); content(compactPlayerCoreHistoryV1(state, 2)); search('明天再会');
  expect(screen.getByRole('status')).toHaveTextContent('找到 1 条记录'); expect(screen.getByText(/只读，不支持回滚/)).toBeInTheDocument(); expect(screen.queryByRole('button', { name: /回退到/ })).not.toBeInTheDocument();
});
it('bounds matching rows and returns to the current page after clearing an empty result', () => {
  content(progressed(85)); search('旧信'); expect(screen.getAllByRole('listitem').length).toBeLessThanOrEqual(40);
  search('没有这样的句子'); expect(screen.getByText(/没有找到匹配记录/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '清除查找' })); expect(screen.getByRole('searchbox')).toHaveFocus();
  expect(screen.getByText('旧信段落 85')).toBeInTheDocument(); expect(screen.getByText(/查找当前主线与只读归档/)).toBeInTheDocument();
});
it('lets a reader find an earlier line, return to it and continue reading; Escape clears before closing', async () => {
  const view = render(<PlayerShell project={fixture()} />); fireEvent.click(screen.getByRole('button', { name: /开始故事/ }));
  for (let index = 0; index < 4; index++) fireEvent.click(screen.getByRole('button', { name: '继续下一句' }));
  fireEvent.click(screen.getByRole('button', { name: '打开阅读菜单' })); fireEvent.click(screen.getByRole('button', { name: '打开剧情历史' }));
  const dialog = screen.getByRole('dialog', { name: '剧情历史' }); search('不存在');
  fireEvent.keyDown(screen.getByRole('searchbox'), { key: 'Escape' }); expect(dialog).toBeInTheDocument(); expect(screen.getByRole('searchbox')).toHaveValue('');
  search('旧信段落 2'); fireEvent.click(within(dialog).getByRole('button', { name: '回退到：旧信段落 2' }));
  expect(screen.queryByRole('dialog', { name: '剧情历史' })).not.toBeInTheDocument(); expect(view.container.querySelector('main')).toHaveAttribute('data-history-cursor', '2');
  fireEvent.click(screen.getByRole('button', { name: '继续下一句' })); expect(view.container.querySelector('main')).toHaveAttribute('data-history-cursor', '3');
});

it('ignores a browser scroll clamp before the new height is delivered, but remembers manual scrolling', () => {
  const view = createHistoryLogView();
  let resize = () => {};
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback: () => void) { resize = callback; }
    observe() {}
    disconnect() {}
  });
  function History() {
    const ref = useHistoryViewport(view, '');
    return <div ref={ref}><div data-history-entry="past">之前</div>
      <div data-history-entry="now" data-history-position="current">现在</div></div>;
  }
  try {
    const { container, unmount } = render(<History />);
    const body = container.firstElementChild as HTMLElement;
    let height = 270;
    for (const key of ['offsetHeight', 'clientHeight']) Object.defineProperty(body, key, { get: () => height });
    body.getBoundingClientRect = () => new DOMRect(0, 0, 400, height);
    screen.getByText('之前').getBoundingClientRect = () => new DOMRect(0, -body.scrollTop, 400, 246);
    screen.getByText('现在').getBoundingClientRect = () => new DOMRect(0, 246 - body.scrollTop, 400, 94);
    resize();
    expect(body.scrollTop).toBe(70);
    height = 233;
    body.scrollTop = 44;
    fireEvent.scroll(body);
    resize();
    expect(body.scrollTop).toBe(107);
    body.scrollTop = 36;
    fireEvent.scroll(body);
    height = 240;
    resize();
    expect(body.scrollTop).toBe(36);
    unmount();
  } finally { vi.unstubAllGlobals(); }
});
