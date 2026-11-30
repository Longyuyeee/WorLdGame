import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import './styles/production-entry.css';
import { DEFAULT_PRODUCTION_ENTRY_VIEW, type ProductionEntryView } from './production-view-state';
import { WorkspaceDialog } from './WorkspaceDialog';
import { StudioIcon, type StudioIconName } from './studio-icon';

export interface ProductionEntry { readonly id: string; readonly title: string; readonly editorTitle?: string; readonly subtitle?: string; readonly badge?: string; readonly group?: string; readonly search?: string; readonly icon?: StudioIconName; }
export function ProductionEntryWorkspace({ label, entries, selectedId, onSelect, disabled = false, blockedReason = "请先绑定或放弃当前文件选择", compactDialog = false, alwaysDialog = false, request, filters, emptyByGroup, children, view, onViewChange }: {
  label: string; entries: readonly ProductionEntry[]; selectedId: string | null; onSelect(id: string | null): void;
  disabled?: boolean; blockedReason?: string; request?: object | undefined; filters?: readonly { id: string; label: string }[];
  children: ReactNode | ((closeEditor: () => void) => ReactNode);
  compactDialog?: boolean;
  alwaysDialog?: boolean;
  view?: ProductionEntryView; onViewChange?: (patch: Partial<ProductionEntryView>) => void;
  emptyByGroup?: Readonly<Record<string, string>>;
}) {
  const [localView, setLocalView] = useState(DEFAULT_PRODUCTION_ENTRY_VIEW);
  const { query, group, limit } = view ?? localView;
  const update = (patch: Partial<ProductionEntryView>) => onViewChange ? onViewChange(patch) : setLocalView(previous => ({ ...previous, ...patch }));
  const root = useRef<HTMLDivElement>(null), pendingFocus = useRef<'editor' | 'list' | null>(null);
  const searchField = useRef<HTMLInputElement>(null);
  const listRows = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState(() => compactDialog && (globalThis.matchMedia?.("(max-width: 850px)").matches ?? false));
  const opensInDialog = alwaysDialog || compact;
  const [dialogOpen, setDialogOpen] = useState(false);
  const dialogTrigger = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (!compactDialog || !globalThis.matchMedia) return;
    const viewport = matchMedia("(max-width: 850px)");
    const update = () => setCompact(viewport.matches);
    update();
    if (typeof viewport.addEventListener === "function") {
      viewport.addEventListener("change", update);
      return () => viewport.removeEventListener("change", update);
    }
    viewport.addListener?.(update);
    return () => viewport.removeListener?.(update);
  }, [compactDialog]);
  useEffect(() => { if (request) update({ query: '', group: '', limit: 20 }); }, [request]);
  useLayoutEffect(() => { if (request && opensInDialog) setDialogOpen(true); }, [request, opensInDialog]);
  useEffect(() => {
    const destination = pendingFocus.current; pendingFocus.current = null;
    if (!destination) return;
    const frame = requestAnimationFrame(() => {
      const target = root.current?.querySelector<HTMLElement>(destination === 'editor' ? '.production-entry__editor h4' : '.production-entry__list input');
      target?.focus({ preventScroll: true });
      if (!compactDialog && !alwaysDialog) {
        const scrollTarget = destination === 'editor' ? root.current?.querySelector<HTMLElement>('.production-entry__editor') : target;
        scrollTarget?.scrollIntoView?.({ block: 'start' });
      }
      if (destination === 'editor' && dialogOpen) {
        root.current?.querySelector(alwaysDialog ? '.collections-editor-body' : '.localization-entry-dialog .writer-dialog-body')?.scrollTo?.({ top: 0 });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [selectedId, dialogOpen, compactDialog, alwaysDialog]);
  const term = query.trim().toLocaleLowerCase();
  const rows = entries.filter(row => (!group || row.group === group) && (!term || `${row.title}\n${row.subtitle ?? ''}\n${row.search ?? ''}`.toLocaleLowerCase().includes(term)));
  const selected = entries.find(row => row.id === selectedId);
  const matches = new Set(rows.map(row => row.id)), selectedIndex = entries.findIndex(row => row.id === selectedId);
  const previous = entries.slice(0, Math.max(0, selectedIndex)).reverse().find(row => matches.has(row.id));
  const next = selectedIndex < 0 ? undefined : entries.slice(selectedIndex + 1).find(row => matches.has(row.id));
  const position = rows.findIndex(row => row.id === selectedId);
  const select = (id: string) => { pendingFocus.current = 'editor'; onSelect(id); };
  const closeEditor = () => {
    setDialogOpen(false);
    const trigger = dialogTrigger.current;
    dialogTrigger.current = null;
    requestAnimationFrame(() => {
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
      else root.current?.querySelector<HTMLInputElement>('.production-entry__list input')?.focus({ preventScroll: true });
    });
  };
  const shown = rows.slice(0, limit);
  if (selected && !shown.some(row => row.id === selected.id) && rows.some(row => row.id === selected.id)) shown.unshift(selected);
  const changeFilter = (patch: Partial<Pick<ProductionEntryView, 'query' | 'group'>>) => {
    update({ ...patch, limit: 20 });
    onSelect(null);
    if (listRows.current) listRows.current.scrollTop = 0;
  };
  const search = <input ref={searchField} aria-label={`搜索${label}`} placeholder={alwaysDialog ? "搜索条目名称或 ID" : "输入名称或内容"}
    value={query} maxLength={160} disabled={disabled} onChange={event => changeFilter({ query: event.target.value })} />;
  const positionNav = <nav aria-label={`${label}逐项编辑`}>
    <button type="button" aria-label={`上一项${label}`} disabled={disabled || !previous} onClick={() => previous && select(previous.id)}>←{!alwaysDialog && ' 上一项'}</button>
    <small aria-live="polite">{position >= 0 ? `${position + 1} / ${rows.length}` : `筛选余 ${rows.length} 项`}</small>
    <button type="button" aria-label={`下一项${label}`} disabled={disabled || !next} onClick={() => next && select(next.id)}>{!alwaysDialog && '下一项 '}→</button>
  </nav>;
  return <div ref={root} className="production-entry" data-editing={!!selected} data-compact-dialog={compactDialog || alwaysDialog} data-always-dialog={alwaysDialog || undefined}>
    <aside className="production-entry__list" aria-label={`${label}条目`}>
      {alwaysDialog && filters ? <div className="production-entry__filterbar">
        <label className="production-entry__search"><span className="sr-only">查找条目</span><StudioIcon name="search" />{search}</label>
        <nav aria-label={`筛选${label}`}>
          {[{ id: '', label: '全部' }, ...filters].map(filter => <button key={filter.id} type="button" aria-pressed={group === filter.id}
            disabled={disabled} onClick={() => { if (group !== filter.id) changeFilter({ group: filter.id }); }}>
            {filter.label}<small>{filter.id ? entries.filter(row => row.group === filter.id).length : entries.length}</small>
          </button>)}
        </nav>
      </div> : <>
        <label>查找条目{search}</label>
        {filters && <label>筛选<select aria-label={`筛选${label}`} value={group} disabled={disabled} onChange={event => changeFilter({ group: event.target.value })}><option value="">全部</option>{filters.map(filter => <option key={filter.id} value={filter.id}>{filter.label}</option>)}</select></label>}
      </>}
      {(!alwaysDialog || term) && <small role={alwaysDialog ? 'status' : undefined}>{rows.length} 项{term || group ? '符合筛选' : '可编辑'}</small>}
      <div ref={listRows} className="production-entry__rows">{shown.map(row => <button key={row.id} type="button" disabled={disabled} data-group={row.icon ? row.group : undefined} aria-pressed={selectedId === row.id} aria-haspopup={opensInDialog ? "dialog" : undefined} aria-label={`编辑${label}：${row.title}`} onClick={event => {
        if (opensInDialog) { dialogTrigger.current = event.currentTarget; setDialogOpen(true); }
        else if (row.id === selectedId) {
          root.current?.querySelector<HTMLElement>('.production-entry__editor h4')?.focus({ preventScroll: true });
          return;
        }
        select(row.id);
      }}>{row.icon ? <>
        <span className="production-entry__row-icon"><StudioIcon name={row.icon} /></span>
        <span className="production-entry__row-caption"><strong>{row.title}</strong><small>{[row.subtitle, row.badge].filter(Boolean).join(' · ')}</small></span>
        <span className="production-entry__row-action">编辑</span>
      </> : <><strong>{row.title}</strong>{row.subtitle && <span>{row.subtitle}</span>}{row.badge && <small>{row.badge}</small>}</>}</button>)}</div>
      {!rows.length && <div className="production-entry__no-results"><p role="status">{!term && emptyByGroup?.[group] || '没有找到条目。'}</p>
        {alwaysDialog && term && <button type="button" disabled={disabled} onClick={() => {
          changeFilter({ query: '' }); searchField.current?.focus({ preventScroll: true });
        }}>清除搜索</button>}
      </div>}
      {rows.length > limit && <button type="button" disabled={disabled} onClick={() => update({ limit: limit + 20 })}>显示更多 · 余 {rows.length - limit} 项</button>}
    </aside>
    {(!opensInDialog || dialogOpen && selected) && <WorkspaceDialog inline={!dialogOpen} title={`${label}编辑`} location={selected?.subtitle ?? label} className={`localization-dialog localization-entry-dialog${alwaysDialog ? " production-entry-dialog" : ""}`} closeLabel="返回条目列表" blocked={disabled} blockedReason={blockedReason} onClose={closeEditor}>
    <section className="production-entry__editor" aria-label={`${label}编辑`}>
      {selected ? <>
        {alwaysDialog ? <header className="production-entry__editor-bar">
          <h4 tabIndex={-1}>{selected.editorTitle ?? selected.title}</h4>{positionNav}
        </header> : <>
          <div className="production-entry__navigation">{!dialogOpen && <button type="button" className="production-entry__back" disabled={disabled} onClick={() => { pendingFocus.current = 'list'; onSelect(null); }}>{compactDialog ? '关闭编辑' : '返回条目列表'}</button>}{positionNav}</div>
          <header>{!dialogOpen && <small>{selected.subtitle ?? label}</small>}<h4 tabIndex={-1}>{selected.editorTitle ?? selected.title}</h4></header>
        </>}
        {position < 0 && <p className="production-entry__outside">当前条目已不符合筛选条件，仍可继续编辑，或转到相邻的匹配条目。</p>}
        {typeof children === 'function' ? children(closeEditor) : children}
      </> : <div className="production-entry__empty"><span aria-hidden="true">✦</span><h4>选择一项，开始编辑</h4><p>先在列表中找到要处理的内容，再调整它的设置。</p></div>}
    </section>
    </WorkspaceDialog>}
  </div>;
}
