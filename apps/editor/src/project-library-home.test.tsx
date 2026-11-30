import { useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ProjectHome, type ProjectHomeActions } from './project-home';
import type { ProjectLifecycleSession, RecentProject } from '@world-studio/project-domain';
const old: RecentProject = { projectId: 'project_shared', title: '旧入口', lastOpenedAtMs: 1, reference: { referenceId: 'old', hostKind: 'web-opfs', displayLocation: 'old', permissionKey: 'old' } };
const current = { ...old, title: '当前作品', reference: { ...old.reference, referenceId: 'current' } };
function harness(fail = false) {
  const archive = vi.fn<(item: RecentProject) => Promise<void>>();
  function Library() {
    const [recent, setRecent] = useState<readonly RecentProject[]>([old, current]), [archived, setArchived] = useState<readonly RecentProject[]>([]);
    archive.mockImplementation(async item => { if (fail && archive.mock.calls.length === 1) throw Error('暂时无法写入入口记录'); setRecent(items => items.filter(row => row.reference.referenceId !== item.reference.referenceId)); setArchived(items => [...items, item]); });
    const empty = async (): Promise<ProjectLifecycleSession> => { throw Error('not used'); };
    const actions: ProjectHomeActions = { create: empty, openDirectory: empty, openRecent: empty, openExample: empty, openN23Benchmark: empty, openN42MediaStage: empty, importArchive: empty, exportArchive: vi.fn(), archiveRecent: archive, restoreRecent: async item => { setArchived(items => items.filter(row => row.reference.referenceId !== item.reference.referenceId)); setRecent(items => [item, ...items]); } };
    return <ProjectHome recent={recent} archived={archived} actions={actions} onEnter={vi.fn()} />;
  }
  render(<Library />); return archive;
}
const archiveOld = () => { fireEvent.click(screen.getByLabelText('旧入口的更多选项')); fireEvent.click(screen.getByRole('button', { name: '归档项目：旧入口' })); };
it('archives from any project card, offers undo, searches the archive and restores to the project list', async () => {
  harness(); archiveOld(); await screen.findByText('“旧入口”已归档，工程和素材仍保留。'); expect(screen.queryByRole('button', { name: '打开项目：旧入口' })).toBeNull();
  await waitFor(() => expect(screen.getByRole('button', { name: '撤销归档' })).toHaveFocus()); fireEvent.click(screen.getByRole('button', { name: '撤销归档' })); await screen.findByRole('button', { name: '打开项目：旧入口' });
  archiveOld(); await screen.findByRole('button', { name: '已归档 · 1' }); fireEvent.click(screen.getByRole('button', { name: '已归档 · 1' }));
  fireEvent.change(screen.getByLabelText('搜索归档项目'), { target: { value: '不存在' } }); expect(screen.queryByRole('button', { name: '恢复项目：旧入口' })).toBeNull();
  fireEvent.change(screen.getByLabelText('搜索归档项目'), { target: { value: '旧' } }); fireEvent.click(screen.getByRole('button', { name: '恢复项目：旧入口' })); await screen.findByText('“旧入口”已恢复到我的项目。');
  fireEvent.click(screen.getByRole('button', { name: '查看恢复的项目' })); await waitFor(() => expect(screen.getByRole('button', { name: '打开项目：旧入口' })).toHaveFocus());
});
it('keeps the original card on a failed archive and provides an explicit retry', async () => {
  const archive = harness(true); archiveOld(); expect(await screen.findByRole('alert')).toHaveTextContent('暂时无法写入入口记录'); expect(screen.getByRole('button', { name: '打开项目：旧入口' })).toBeEnabled(); expect(screen.queryByRole('button', { name: '撤销归档' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: '重试整理' })); await screen.findByRole('button', { name: '撤销归档' }); expect(archive).toHaveBeenCalledTimes(2); expect(screen.queryByRole('alert')).toBeNull();
});
