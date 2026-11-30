import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { createProjectTemplate, saveProject, type ProjectLifecycleSession } from '@world-studio/project-domain';
import { ProjectHome, type ProjectHomeActions } from './project-home';
import type { ProjectArchiveImportOptions } from './project-archive-import-protocol';
const project = createProjectTemplate('等待验证', 'opening-feedback'), reference = { referenceId: 'waiting', hostKind: 'web-indexeddb' as const, displayLocation: 'test', permissionKey: 'test' };
const session: ProjectLifecycleSession = { project, projectId: project.manifest.projectId, title: project.manifest.title, schemaVersion: 1, reference, hostVersion: '1', baseHash: 'hash', baseFiles: saveProject(project), dirty: false, recovery: 'clean', access: 'editable' };
const recent = [{ reference, projectId: session.projectId, title: session.title, lastOpenedAtMs: 1 }];
const commands = (openRecent: ProjectHomeActions['openRecent']): ProjectHomeActions => ({ create: async () => session, openDirectory: async () => session, openRecent, openExample: async () => session, openN23Benchmark: async () => session, openN42MediaStage: async () => session, importArchive: async () => session, exportArchive: vi.fn() });
it('returns immediately during a pending open and ignores its late progress/result while a new request finishes', async () => {
  const enter = vi.fn(); let oldOptions: ProjectArchiveImportOptions | undefined, oldDone: (value: ProjectLifecycleSession) => void = () => {}, nextDone = oldDone;
  const open = vi.fn<ProjectHomeActions['openRecent']>().mockImplementationOnce(async (_item, options) => { oldOptions = options; options?.onProgress?.('compiling'); return new Promise(resolve => { oldDone = resolve; }); }).mockImplementationOnce(async (_item, options) => { options?.onProgress?.('checking'); return new Promise(resolve => { nextDone = resolve; }); });
  render(<ProjectHome recent={recent} actions={commands(open)} onEnter={enter} />);
  fireEvent.click(screen.getByRole('button', { name: '打开项目：等待验证' })); expect(screen.getByRole('status', { name: '正在打开：等待验证' })).toHaveTextContent('正在整理故事');
  fireEvent.click(screen.getByRole('button', { name: '返回项目列表' })); expect(oldOptions?.signal?.aborted).toBe(true); expect(screen.getByRole('button', { name: '打开项目：等待验证' })).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: '打开项目：等待验证' })); await act(async () => { oldOptions?.onProgress?.('opening'); oldDone(session); });
  expect(screen.getByRole('button', { name: '返回项目列表' })).toBeEnabled(); expect(enter).not.toHaveBeenCalled();
  await act(async () => nextDone(session)); expect(enter).toHaveBeenCalledExactlyOnceWith(session);
});
it('keeps a named failure with retry and backup recovery, then retries the same project', async () => {
  const enter = vi.fn(), open = vi.fn<ProjectHomeActions['openRecent']>().mockRejectedValueOnce(Error('目录授权已失效')).mockResolvedValueOnce(session);
  render(<ProjectHome recent={recent} actions={commands(open)} onEnter={enter} />); fireEvent.click(screen.getByRole('button', { name: '打开项目：等待验证' }));
  const alert = await screen.findByRole('alert', { name: '无法打开：等待验证' }); expect(alert).toHaveTextContent('目录授权已失效'); expect(screen.getByRole('button', { name: '改用工程 ZIP' })).toBeEnabled();
  await waitFor(() => expect(screen.getByRole('heading', { name: '暂时无法打开 · 等待验证' })).toHaveFocus()); fireEvent.click(screen.getByRole('button', { name: '重试打开' }));
  await waitFor(() => expect(enter).toHaveBeenCalledExactlyOnceWith(session)); expect(open.mock.calls.map(call => call[0])).toEqual([recent[0], recent[0]]);
});
it('does not cancel an open after protected local writes start', async () => {
  let done: (value: ProjectLifecycleSession) => void = () => {};
  const enter = vi.fn(); render(<ProjectHome recent={recent} actions={commands(async (_item, options) => { options?.onProgress?.('writing'); return new Promise(resolve => { done = resolve; }); })} onEnter={enter} />);
  fireEvent.click(screen.getByRole('button', { name: '打开项目：等待验证' })); expect(screen.getByRole('button', { name: '返回项目列表' })).toBeDisabled();
  await act(async () => done(session)); expect(enter).toHaveBeenCalledOnce();
});
