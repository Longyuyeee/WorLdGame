import { expect, it } from 'vitest';
import { BrowserRecentProjectStore, RECENT_PROJECTS_KEY } from './browser-project-registry';
import { projectOpenConflict } from './project-open-identity';
import type { RecentProject } from '@world-studio/project-domain';

const item = (id: string): RecentProject => ({ projectId: 'project_shared', title: id, lastOpenedAtMs: 1, reference: { referenceId: id, hostKind: 'web-indexeddb', displayLocation: id, permissionKey: id } });
function fixture() { const values = new Map<string, string>(), storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); } }; return { values, storage, store: new BrowserRecentProjectStore(storage) }; }
it('archives metadata only and retains shared identity after reload, then restores the exact reference', async () => {
  const { store, storage } = fixture(), first = item('first'), second = item('second'); await store.save([first, second]);
  await store.archive('first'); expect(await store.load()).toEqual([second]);
  const reloaded = new BrowserRecentProjectStore(storage), library = await reloaded.loadLibrary();
  expect(library.archived[0]).toMatchObject(first); expect(library.archived[0]?.archivedAtMs).toBeGreaterThan(0);
  expect(projectOpenConflict(await reloaded.loadAll(), 'project_shared', 'second', 'first')).toMatchObject({ conflict: true, existing: first });
  await reloaded.restore('first'); expect(await reloaded.load()).toEqual([first, second]); expect((await reloaded.loadLibrary()).archived).toEqual([]);
});
it('keeps entries that fall outside the recent limit and preserves archives when remembering an opened project', async () => {
  const { store } = fixture(), originals = Array.from({ length: 21 }, (_, i) => item(`ref-${i}`)); await store.save(originals);
  expect(await store.load()).toHaveLength(20); expect((await store.loadLibrary()).archived[0]?.reference.referenceId).toBe('ref-20');
  await store.archive('ref-0'); await store.save([item('new'), ...await store.load()]);
  expect((await store.loadLibrary()).archived.map(row => row.reference.referenceId)).toEqual(expect.arrayContaining(['ref-0', 'ref-20']));
  await store.restore('ref-20'); expect((await store.load())[0]?.reference.referenceId).toBe('ref-20'); expect(await store.loadAll()).toHaveLength(22);
});
it('does not lose or move an entry when the single metadata write fails; damaged metadata is not overwritten', async () => {
  const { store, storage, values } = fixture(); await store.save([item('one')]); const before = values.get(RECENT_PROJECTS_KEY);
  const fail = new BrowserRecentProjectStore({ ...storage, setItem: () => { throw new DOMException('full', 'QuotaExceededError'); } });
  await expect(fail.archive('one')).rejects.toThrow(); expect(values.get(RECENT_PROJECTS_KEY)).toBe(before);
  await store.archive('one'); const archived = values.get(RECENT_PROJECTS_KEY); await expect(fail.restore('one')).rejects.toThrow(); expect(values.get(RECENT_PROJECTS_KEY)).toBe(archived);
  values.set(RECENT_PROJECTS_KEY, 'broken'); await expect(store.archive('one')).rejects.toThrow(/暂未修改列表/); expect(values.get(RECENT_PROJECTS_KEY)).toBe('broken');
});
