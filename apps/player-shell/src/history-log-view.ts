import { useLayoutEffect, useRef } from 'react';

// This belongs to one open history dialog. Never put a search or a cursor in a save.
export interface HistoryLogView {
  query: string;
  appliedTop?: number;
  showWaits?: boolean;
  pages: Map<string, number>;
  anchor?: { entry: string; archive?: string; offset: number };
}
export function createHistoryLogView(): HistoryLogView {
  return { query: '', pages: new Map() };
}

function topInset(row: HTMLElement) {
  const nav = row.closest('section')?.querySelector<HTMLElement>('.player-history-pages');
  return nav && getComputedStyle(nav).position === 'sticky' ? nav.getBoundingClientRect().height : 0;
}

function align(body: HTMLElement, row: HTMLElement, offset?: number) {
  const bounds = body.getBoundingClientRect(), rect = row.getBoundingClientRect();
  if (!bounds.height || !body.offsetHeight) return;
  const scale = bounds.height / body.offsetHeight;
  const inset = topInset(row);
  const space = Math.max(0, bounds.height - inset - rect.height);
  const top = rect.top - bounds.top - inset;
  // Keep the whole row in view when it fits. A long paragraph starts at the
  // top unless the reader has intentionally scrolled into it.
  const target = offset === undefined ? Math.max(0, Math.min(space, top))
    : Math.max(Math.min(0, 8 - rect.height), Math.min(space, offset * scale));
  if (Math.abs(top - target) >= .75) body.scrollTop += (top - target) / scale;
}

export function revealHistoryRow(row: HTMLElement, view?: HistoryLogView) {
  const body = row.closest<HTMLElement>('.player-history-panel-body');
  if (body) {
    align(body, row, 0);
    if (view) view.appliedTop = body.scrollTop;
  } else row.scrollIntoView?.({ block: 'nearest' });
}

export function useHistoryViewport(view: HistoryLogView, filter: string) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const body = ref.current;
    if (!body) return;
    const rows = () => body.querySelectorAll<HTMLElement>('[data-history-entry]');
    let width = 0, height = 0;
    const restore = () => {
      width = body.clientWidth;
      height = body.clientHeight;
      const saved = view.anchor;
      const focused = document.activeElement?.closest<HTMLElement>('[data-history-entry]');
      if (focused && body.contains(focused)) {
        align(body, focused);
      } else if (saved) {
        const row = Array.from(rows()).find(item => item.dataset.historyEntry === saved.entry &&
          item.closest<HTMLElement>('[data-archive-id]')?.dataset.archiveId === saved.archive);
        if (row) align(body, row, saved.offset);
      } else {
        const current = body.querySelector<HTMLElement>('[data-history-position="current"]');
        if (current) align(body, current);
        else body.scrollTop = 0;
      }
      view.appliedTop = body.scrollTop;
    };
    const remember = () => {
      if (view.appliedTop !== undefined && Math.abs(body.scrollTop - view.appliedTop) < .75) return;
      // Chromium may clamp the old scroll position and dispatch scroll
      // before ResizeObserver delivers the new panel dimensions. That is
      // not a reader choosing a different row.
      if (width !== body.clientWidth || height !== body.clientHeight) return;
      delete view.appliedTop;
      const bounds = body.getBoundingClientRect();
      if (!bounds.height || !body.offsetHeight) return;
      const scale = bounds.height / body.offsetHeight;
      for (const row of rows()) {
        const rect = row.getBoundingClientRect();
        if (rect.bottom <= bounds.top || rect.top >= bounds.bottom) continue;
        const offset = rect.top - bounds.top - topInset(row);
        if (offset + rect.height < 8) continue;
        const archive = row.closest<HTMLElement>('[data-archive-id]')?.dataset.archiveId;
        view.anchor = { entry: row.dataset.historyEntry!, ...(archive ? { archive } : {}), offset: offset / scale };
        return;
      }
    };
    restore();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(restore);
    if (!observer) window.addEventListener('resize', restore);
    observer?.observe(body);
    body.querySelectorAll('.player-history-panel__section').forEach(section => observer?.observe(section));
    body.addEventListener('scroll', remember);
    return () => {
      observer?.disconnect();
      if (!observer) window.removeEventListener('resize', restore);
      body.removeEventListener('scroll', remember);
    };
  }, [view, filter]);
  return ref;
}
