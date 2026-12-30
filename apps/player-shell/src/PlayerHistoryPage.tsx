import {NativeContent} from './NativeObjectStructure';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { defaultWebReadingLog } from '@world-studio/project-domain';
import { revealHistoryRow, type HistoryLogView } from './history-log-view';

/** Bound the visible history without trimming the authoritative session. */
export function PlayerHistoryPage<T extends { readonly entryId: string }>({ entries, currentEntryId, label, children, pageSize = defaultWebReadingLog.pageSize, view }: {
  readonly entries: readonly T[];
  readonly currentEntryId?: string | undefined;
  readonly label: string;
  readonly pageSize?: number;
  readonly view?: HistoryLogView;
  readonly children: (visible: readonly T[]) => ReactNode;
}) {
  const lastPage = Math.max(0, Math.ceil(entries.length / pageSize) - 1);
  const anchor = currentEntryId === undefined ? -1 : entries.findIndex(entry => entry.entryId === currentEntryId);
  const currentPage = anchor < 0 ? lastPage : Math.floor(anchor / pageSize);
  const [selectedPage, setSelectedPage] = useState(() => view?.pages.get(label) ?? currentPage);
  const [scrollRequest, setScrollRequest] = useState(0);
  const locate = useRef<HTMLButtonElement>(null);
  const moveTo = (next: number) => {
    // Focus would otherwise fall back to the document as the edge button disables.
    if (next === 0 || next === lastPage) locate.current?.focus({ preventScroll: true });
    view?.pages.set(label, next);
    setSelectedPage(next);
    setScrollRequest(value => value + 1);
  };
  const page = Math.min(selectedPage, lastPage), start = page * pageSize;
  const records = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    // Readonly archives must not steal the initial scroll from the active line.
    if (scrollRequest === 0 && (view || currentEntryId === undefined)) return;
    const target = page === currentPage
      ? records.current?.querySelector('[data-history-position="current"]') ?? records.current?.querySelector('li:last-child')
      : records.current?.querySelector('li');
    if (target instanceof HTMLElement) {
      if (view) {
        const archive = target.closest<HTMLElement>('[data-archive-id]')?.dataset.archiveId;
        view.anchor = { entry: target.dataset.historyEntry!, ...(archive ? { archive } : {}), offset: 0 };
      }
      revealHistoryRow(target, view);
    }
  }, [page, currentPage, currentEntryId, entries.length, scrollRequest, view]);
  return <>
    {lastPage > 0 && <nav className="player-history-pages" aria-label={`${label}分页`}>
      <span role="status">{start + 1}–{Math.min(start + pageSize, entries.length)} / {entries.length}</span>
      <div>
        <button type="button" aria-label={`${label}：较早记录`} disabled={page === 0} onClick={() => moveTo(page - 1)}>← 较早</button>
        <button type="button" ref={locate} aria-label={currentEntryId === undefined ? '最新记录' : '定位当前记录'} onClick={() => moveTo(currentPage)}>{currentEntryId === undefined ? '最新' : '当前句'}</button>
        <button type="button" aria-label={`${label}：较后记录`} disabled={page === lastPage} onClick={() => moveTo(page + 1)}>较后 →</button>
      </div>
    </nav>}
    <div ref={records} className="player-history-page-records"><NativeContent surface='history'>{children(entries.slice(start, start + pageSize))}</NativeContent></div>
  </>;
}
