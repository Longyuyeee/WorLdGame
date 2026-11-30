import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { DeliveryRestoreWorkspace } from './DeliveryRestoreWorkspace';
import { reviewTaskNotes, reviewTaskProject } from './playtest-review-task-fixture';
import { writePlaytestNotes, type PlaytestNote } from './playtest-notes';
import { writePlaytestProgress } from './playtest-progress';

afterEach(() => vi.restoreAllMocks());
function fixture() {
  const project = reviewTaskProject(), notes = reviewTaskNotes();
  return { project, notes: [], notesRaw: writePlaytestNotes(project.manifest.projectId, notes), notesError: '', progressRaw: writePlaytestProgress(project.manifest.projectId, []), progress: { completions: [], error: '', retry: vi.fn(), merge: vi.fn(() => ({ ok: true as const, count: 0 })) }, disabled: false, onMergeNotes: vi.fn(() => true), onKeepNotes: vi.fn(), onMergeProgress: vi.fn(), onKeepProgress: vi.fn() };
}
it('keeps materials pending when closed and protects the opener during an unapplied draft', async () => {
  const props = fixture(), view = render(<DeliveryRestoreWorkspace {...props} />);
  expect(screen.queryByRole('dialog')).toBeNull(); expect(screen.getByRole('region', { name: '交付包资料恢复' })).toHaveTextContent('校订记录 2 条 · 试玩进度 0 条');
  fireEvent.click(screen.getByRole('button', { name: '核对附带资料' }));
  expect(screen.getByRole('dialog', { name: '恢复制作资料' })).toHaveTextContent('新增 2 条');
  fireEvent.click(screen.getByRole('button', { name: '稍后处理，继续创作' }));
  await waitFor(() => expect(screen.getByRole('button', { name: '核对附带资料' })).toHaveFocus());
  expect(props.onKeepNotes).not.toHaveBeenCalled(); expect(props.onKeepProgress).not.toHaveBeenCalled();
  view.rerender(<DeliveryRestoreWorkspace {...props} disabled />);
  expect(screen.getByRole('button', { name: '核对附带资料' })).toBeDisabled();
});
it('requires an explicit conflict choice and keeps the preview when consuming staged data fails', () => {
  const props = fixture(), first = reviewTaskNotes()[0]!, local = { ...first, text: '本机新意见' }, onMergeNotes = vi.fn((_value: readonly PlaytestNote[]) => { throw Error('待恢复提示保存失败'); });
  render(<DeliveryRestoreWorkspace {...props} notes={[local]} onMergeNotes={onMergeNotes} />);
  fireEvent.click(screen.getByRole('button', { name: '核对附带资料' }));
  expect(screen.getByRole('button', { name: '合并校订记录' })).toBeDisabled();
  fireEvent.click(screen.getByText(first.sceneTitle, { exact: true }).closest('summary')!);
  fireEvent.click(screen.getByLabelText(`${first.id} 使用包内版本`));
  fireEvent.click(screen.getByRole('button', { name: '合并校订记录' }));
  expect(onMergeNotes.mock.calls[0]![0]).toEqual(reviewTaskNotes());
  expect(screen.getByRole('alert')).toHaveTextContent('待恢复提示保存失败'); expect(screen.getByRole('dialog')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: /^试玩进度/u }));
  expect(screen.getByRole('region', { name: '交付包试玩进度' })).toHaveTextContent('当前版本 0 条');
});
