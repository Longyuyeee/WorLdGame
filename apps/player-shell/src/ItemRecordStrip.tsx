import {listStyle, useListLayout} from "./VariableList";
import { useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import type { SharedItem } from "@world-studio/project-domain";

export function ItemRecordStrip({ items, selectedId, label, fillSlots, rows = 1, preferredColumns, renderItem, onSelect }: {
  items: readonly SharedItem[];
  selectedId: string | undefined;
  label: string;
  fillSlots?: boolean;
  rows?: 1 | 2;
  preferredColumns?: number;
  renderItem: (item: SharedItem) => ReactNode;
  onSelect: (id: string) => void;
}) {
  const layout=useListLayout("records");
  if(layout)rows=layout.rows===2 ? 2 : 1;
  const nav = useRef<HTMLElement>(null);
  const pendingFocus = useRef<string | undefined>(undefined);
  const [measured, setColumns] = useState(6);
  const columns = layout?.columns ?? measured;
  const capacity = columns * rows;
  useLayoutEffect(() => {
    const element = nav.current;
    if (!element || layout) return;
    // Reserve space for two page buttons, even on the last page.
    const measure = () => setColumns(Math.max(1, Math.min(preferredColumns || (rows === 2 ? 9 : 10), Math.floor((element.clientWidth - 92) / 62))));
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [rows, preferredColumns, layout]);
  const selectedIndex = items.findIndex(row => row.id === selectedId);
  const page = Math.floor(Math.max(0, selectedIndex) / capacity);
  const start = page * capacity;
  const pageCount = Math.ceil(items.length / capacity);
  useLayoutEffect(() => {
    if (!pendingFocus.current) return;
    const button = Array.from(nav.current?.querySelectorAll<HTMLButtonElement>("[data-item-tile]") ?? [])
      .find(node => node.dataset.itemTile === pendingFocus.current);
    button?.focus({ preventScroll: true });
    pendingFocus.current = undefined;
  }, [selectedId, page]);
  function select(index: number) {
    const row = items[index];
    if (!row) return;
    pendingFocus.current = row.id;
    onSelect(row.id);
  }
  function navigate(event: KeyboardEvent<HTMLElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>("button[data-item-tile]");
    if (!button) return;
    const index = items.findIndex(row => row.id === button.dataset.itemTile);
    let next: number;
    switch (event.key) {
      case "ArrowLeft": next = index - 1; break;
      case "ArrowRight": next = index + 1; break;
      case "ArrowUp":
        if (rows === 1 && fillSlots && page + 1 < pageCount) next = Math.min(items.length - 1, index + capacity);
        else if (rows === 2 && index - start >= columns) next = index - columns;
        else return;
        break;
      case "ArrowDown":
        if (rows === 1 && fillSlots && page > 0) next = index - capacity;
        else if (rows === 2 && index - start < columns) next = index + columns;
        else return;
        break;
      case "PageDown": next = page + 1 < pageCount ? Math.min(items.length - 1, index + capacity) : index; break;
      case "PageUp": next = page ? index - capacity : index; break;
      case "Home": next = 0; break;
      case "End": next = items.length - 1; break;
      default: return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (next < 0 || next >= items.length || next === index) return;
    if (items[next]?.id === selectedId) {
      // Previewed and keyboard-focused entries can differ, even on a single page.
      nav.current?.querySelectorAll<HTMLButtonElement>("button[data-item-tile]")[next-start]?.focus({preventScroll:true});
    } else select(next);
  }
  const pageItems = items.slice(start, start + capacity);
  return <nav className="player-record-strip" ref={nav} data-vl-record={layout && ""} style={layout && listStyle(layout)} aria-label={label} onKeyDown={navigate}>
    {pageCount > 1 && <button type="button" aria-label="上一页道具" disabled={!page} onClick={() => select(start - capacity)}>‹</button>}
    <div className="player-record-strip__slots" data-double-row={rows === 2 || undefined} style={{ "--record-columns": columns } as CSSProperties}>
      {pageItems.map(row => renderItem(row))}
      {fillSlots && Array.from({ length: capacity - pageItems.length }, (_, index) =>
        <span key={index} className="player-record-strip__empty" aria-hidden="true"/>)}
    </div>
    {pageCount > 1 && <>
      <small aria-label="当前页">{page + 1} / {pageCount}</small>
      <button type="button" aria-label="下一页道具" disabled={page + 1 >= pageCount} onClick={() => select(start + capacity)}>›</button>
    </>}
  </nav>;
}
