import { useRef, useEffect, useMemo, useState } from "react";
import type { CanonicalProject } from "@world-studio/project-domain";
import { NOTE_CATEGORIES, noteReviewState, type PlaytestNote, type PlaytestNoteCategory, type PlaytestNoteLocation, type PlaytestNoteStatus } from "./playtest-notes";
import { StudioIcon } from "./studio-icon";
import { DEFAULT_REVIEW_LIST, defaultReviewRange, reviewLocationExists, visibleReviewNotes, type ReviewListView } from "./playtest-review-task";
import { TrialReviewImport } from "./TrialReview";
import { WorkspaceDialog } from "./WorkspaceDialog";

const NOTES_PER_PAGE = 8;
const STATUS_LABEL = { open: "待修改", fixed: "待复核", verified: "已复核", recheck: "内容已变 · 需复核" } as const;
const DEFAULT_SEARCH: Pick<ReviewListView, "query" | "category"> = { query: "", category: "all" };
type InspectionPanel = "detail" | "actions" | "delete";

function ReviewSourceActions({ note, disabled, onOpen, onReplay, primary = false }: {
  note: PlaytestNote;
  disabled: boolean;
  onOpen: () => void;
  onReplay: () => void;
  primary?: boolean;
}) {
  const replayLabel = defaultReviewRange(note) === "scene" ? "从场景开头复测" : "从此处复测";
  return <>
    <button type="button" className="review-source-action" disabled={disabled} onClick={onOpen}>定位原文</button>
    <button type="button" className={primary ? "review-source-action studio-primary" : "review-source-action"}
      disabled={disabled} aria-label={replayLabel} title={replayLabel} onClick={onReplay}>{primary ? replayLabel : "复测"}</button>
  </>;
}

export function PlaytestNoteDialog({ location, note, error, onSave, onClose }: {
  readonly location: PlaytestNoteLocation;
  readonly note: PlaytestNote | null;
  readonly error: string;
  readonly onSave: (text: string, category: PlaytestNoteCategory) => void;
  readonly onClose: () => void;
}) {
  const [text, setText] = useState(note?.text ?? "");
  const [category, setCategory] = useState(note?.category ?? "text");
  return <WorkspaceDialog title={note ? "编辑校订记录" : "记录试玩问题"} location={location.sceneTitle}
    className="checks-dialog review-form-dialog review-note-editor" initialFocusLabel="校订问题描述" onClose={onClose}>
    <form className="checks-dialog-form" onSubmit={event => { event.preventDefault(); if (text.trim()) onSave(text.trim(), category); }}>
      <div className="review-form-content">
        <label>需要修改什么<textarea aria-label="校订问题描述" rows={4} maxLength={2000} value={text}
          onChange={event => setText(event.target.value)} placeholder="例如，配音与下一句之间需要停顿。" /></label>
        <label>问题类型<select aria-label="校订问题类型" value={category} onChange={event => setCategory(event.target.value as PlaytestNoteCategory)}>
          {Object.entries(NOTE_CATEGORIES).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></label>
        {location.excerpt && <blockquote>{location.excerpt}</blockquote>}
        {error && <p role="alert">{error}</p>}
      </div>
      <footer><button type="button" onClick={onClose}>取消</button><button type="submit" className="studio-primary" disabled={!text.trim()}>保存校订记录</button></footer>
    </form>
  </WorkspaceDialog>;
}

export function PlaytestReviewBoard({ project, notes, sourceHash, blocked, error, onOpen, onReplay, onEdit, onStatus, onDelete, onExport, onImport, onCommitTrial, view, onViewChange, focusNoteId }: {
  readonly view?: ReviewListView;
  readonly onViewChange?: (view: ReviewListView) => void;
  readonly focusNoteId?: string;
  readonly project: CanonicalProject;
  readonly notes: readonly PlaytestNote[];
  readonly sourceHash: string;
  readonly blocked: boolean;
  readonly error: string;
  readonly onOpen: (note: PlaytestNote) => void;
  readonly onReplay: (note: PlaytestNote) => void;
  readonly onEdit: (note: PlaytestNote) => void;
  readonly onStatus: (note: PlaytestNote, status: PlaytestNoteStatus) => boolean;
  readonly onDelete: (note: PlaytestNote) => boolean;
  readonly onExport: () => void;
  readonly onImport: (file: File) => void;
  readonly onCommitTrial?: (next: readonly PlaytestNote[]) => boolean;
}) {
  const [localView, setLocalView] = useState(DEFAULT_REVIEW_LIST);
  const list = view ?? localView;
  const [filterDraft, setFilterDraft] = useState<Pick<ReviewListView, "query" | "category"> | null>(null);
  const [filesOpen, setFilesOpen] = useState(false);
  const [inspection, setInspection] = useState<{ noteId: string; panel: InspectionPanel } | null>(null);
  const closeInspection = () => setInspection(null);
  const openInspectionPanel = (panel: InspectionPanel) => setInspection(current => current && { ...current, panel });
  const board = useRef<HTMLElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const searchTrigger = useRef<HTMLButtonElement>(null);
  const pendingFocus = useRef<string | null>(null);
  const sceneTitles = useMemo(() => new Map(project.scenes.map(scene => [scene.id, scene.title])), [project.scenes]);
  const shown = useMemo(() => visibleReviewNotes(notes, sourceHash, list, sceneTitles), [notes, sourceHash, list, sceneTitles]);
  const pending = notes.filter(note => noteReviewState(note, sourceHash) !== "verified").length;
  const inspectedNote = notes.find(note => note.id === inspection?.noteId);
  const inspectedState = inspectedNote && noteReviewState(inspectedNote, sourceHash);
  const query = list.query.trim();
  const categoryLabel = list.category === "all" ? "" : NOTE_CATEGORIES[list.category as PlaytestNoteCategory];
  const hasSearch = Boolean(query || categoryLabel);
  const filterSummary = hasSearch ? `筛选条件 · ${[query ? `「${query}」` : "", categoryLabel].filter(Boolean).join(" · ")}` : "";
  const pages = Math.max(1, Math.ceil(shown.length / NOTES_PER_PAGE));
  const current = Math.min(list.page, pages - 1);
  const inspectedScene = inspectedNote ? sceneTitles.get(inspectedNote.sceneId) ?? inspectedNote.sceneTitle : "";
  const inspectedLocationExists = !!inspectedNote && reviewLocationExists(project, inspectedNote);

  const update = (patch: Partial<ReviewListView>) => (onViewChange ?? setLocalView)({ ...list, ...patch });
  const updateAndScrollToTop = (patch: Partial<ReviewListView>) => {
    update(patch);
    if (results.current) results.current.scrollTop = 0;
  };
  const movePage = (page: number) => {
    updateAndScrollToTop({ page });
    results.current?.focus({ preventScroll: true });
  };
  const focusBoard = () => requestAnimationFrame(() => board.current?.focus({ preventScroll: true }));
  const clearSearch = () => {
    searchTrigger.current?.focus({ preventScroll: true });
    updateAndScrollToTop({ ...DEFAULT_SEARCH, page: 0 });
  };
  const saveStatus = (note: PlaytestNote, status: PlaytestNoteStatus) => {
    if (!onStatus(note, status)) return;
    closeInspection();
    if (status === "verified" && list.filter === "pending") focusBoard();
  };

  useEffect(() => {
    if (!focusNoteId) return;
    const index = shown.findIndex(note => note.id === focusNoteId);
    if (index < 0) { board.current?.focus({ preventScroll: true }); return; }
    pendingFocus.current = focusNoteId;
    const targetPage = Math.floor(index / NOTES_PER_PAGE);
    if (targetPage !== current) update({ page: targetPage });
  }, [focusNoteId]);
  useEffect(() => {
    if (!pendingFocus.current) return;
    const row = [...(results.current?.querySelectorAll<HTMLElement>("[data-review-id]") ?? [])].find(item => item.dataset.reviewId === pendingFocus.current);
    if (row) { row.focus({ preventScroll: true }); row.scrollIntoView?.({ block: "nearest", inline: "nearest" }); pendingFocus.current = null; }
  });

  return <section ref={board} tabIndex={-1} className="playtest-review-board" aria-labelledby="review-board-title">
    <header className="review-toolbar">
      <h2 id="review-board-title">试玩校订清单</h2>
      <div className="review-filter" role="group" aria-label="校订状态">
        <button type="button" aria-pressed={list.filter === "pending"} onClick={() => { if (list.filter !== "pending") updateAndScrollToTop({ filter: "pending", page: 0 }); }}>{pending} 待跟进</button>
        <button type="button" aria-pressed={list.filter === "all"} onClick={() => { if (list.filter !== "all") updateAndScrollToTop({ filter: "all", page: 0 }); }}>全部 {notes.length}</button>
      </div>
      <button ref={searchTrigger} className="review-search-trigger" type="button" aria-haspopup="dialog" data-filtered={hasSearch}
        onClick={() => setFilterDraft({ query: list.query, category: list.category })}><StudioIcon name="search" />筛选与搜索</button>
      <button className="review-files-trigger" type="button" aria-haspopup="dialog" onClick={() => setFilesOpen(true)}><StudioIcon name="folder" />记录文件</button>
    </header>
    <div className="review-list-panel">
      {error && <p className="review-storage-notice" role={filesOpen || inspectedNote ? undefined : "alert"}>{error}</p>}
      <div ref={results} className="review-results" role="region" aria-label="校订记录" tabIndex={0}>
        {shown.length === 0 ? <p className="review-empty">{hasSearch ? "没有匹配的问题，可调整或清除筛选。" : notes.length ? "当前记录均已复核。" : "试玩时点击「记录问题」，即可在这里找到校订记录。"}</p> :
          <div className="review-note-list">{shown.slice(current * NOTES_PER_PAGE, (current + 1) * NOTES_PER_PAGE).map(note => {
            const state = noteReviewState(note, sourceHash);
            const exists = reviewLocationExists(project, note);
            return <article key={note.id} tabIndex={-1} data-review-id={note.id} data-current-review={note.id === focusNoteId}>
              <div className="review-note-copy">
                <header><span data-review-status={state}>{STATUS_LABEL[state]}</span><small>{NOTE_CATEGORIES[note.category]} · {sceneTitles.get(note.sceneId) ?? note.sceneTitle}</small></header>
                <p className="review-note-text review-note-excerpt">{note.text}</p>
                {!exists && <p className="review-location-missing">原内容已删除，记录仍保留。</p>}
              </div>
              <div className="review-note-actions">
                <ReviewSourceActions note={note} disabled={blocked || !exists} onOpen={() => onOpen(note)} onReplay={() => onReplay(note)} />
                <button type="button" aria-haspopup="dialog" aria-label="记录详情" onClick={() => setInspection({ noteId: note.id, panel: "detail" })}>详情</button>
              </div>
            </article>;
          })}</div>}
      </div>
    </div>
    <footer className="review-pagination">
      {hasSearch && <div className="review-active-search">
        <span title={filterSummary}>{filterSummary}</span>
        <button type="button" onClick={clearSearch}>清除筛选</button>
      </div>}
      <div className="review-page-controls">
        {pages > 1 && <button type="button" aria-label="上一页记录" disabled={current === 0} onClick={() => movePage(current - 1)}>上一页</button>}
        <span role="status">{pages > 1 ? `${current + 1} / ${pages} 页 · ` : ""}{shown.length} 条记录</span>
        {pages > 1 && <button type="button" aria-label="下一页记录" disabled={current === pages - 1} onClick={() => movePage(current + 1)}>下一页</button>}
      </div>
    </footer>

    {filterDraft && <WorkspaceDialog title="筛选与搜索" className="checks-dialog review-form-dialog" initialFocusLabel="搜索校订记录" onClose={() => setFilterDraft(null)}>
      <form className="checks-dialog-form" onSubmit={event => {
        event.preventDefault();
        const nextQuery = filterDraft.query.trim();
        if (nextQuery !== query || filterDraft.category !== list.category) updateAndScrollToTop({ ...filterDraft, query: nextQuery, page: 0 });
        setFilterDraft(null);
      }}>
        <div className="review-form-content">
          <label>搜索问题<input type="search" aria-label="搜索校订记录" maxLength={120} value={filterDraft.query} onChange={event => setFilterDraft({ ...filterDraft, query: event.target.value })} placeholder="问题、场景或记录时的内容"
            onKeyDown={event => {
              if (event.key !== "Escape" || event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
              event.preventDefault();
              setFilterDraft(null);
            }} /></label>
          <label>问题类型<select aria-label="筛选校订问题类型" value={filterDraft.category} onChange={event => setFilterDraft({ ...filterDraft, category: event.target.value })}>
            <option value="all">全部类型</option>{Object.entries(NOTE_CATEGORIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select></label>
        </div>
        <footer><button type="button" onClick={() => setFilterDraft(DEFAULT_SEARCH)}>清除筛选</button><button type="submit" className="studio-primary">应用筛选</button></footer>
      </form>
    </WorkspaceDialog>}

    {filesOpen && <WorkspaceDialog title="校订记录文件" className="checks-dialog review-form-dialog review-files" onClose={() => setFilesOpen(false)}>
      <div className="checks-dialog-form">
        <div className="review-form-content">
          <p>本机共有 {notes.length} 条校订记录。可导出备份，也可从同一工程的文件导入。</p>
          {error && <p role="alert">{error}</p>}
          {onCommitTrial && <TrialReviewImport project={project} notes={notes} sourceHash={sourceHash} blocked={blocked} error={error}
            onCommit={(next, first) => {
              if (!onCommitTrial(next)) return false;
              pendingFocus.current = first;
              updateAndScrollToTop(DEFAULT_REVIEW_LIST);
              setFilesOpen(false);
              return true;
            }} />}
        </div>
        <footer>
          <button type="button" disabled={blocked} onClick={onExport}>导出校订记录</button>
          <label className="review-import" aria-disabled={blocked}>导入记录<input type="file" accept=".worldreview,.json,application/json" aria-label="导入校订记录"
            disabled={blocked} onChange={event => { const file = event.target.files?.[0]; event.target.value = ""; if (file) onImport(file); }} /></label>
        </footer>
      </div>
    </WorkspaceDialog>}

    {inspection && inspectedNote && inspectedState && <WorkspaceDialog title="校订记录详情"
      location={`${inspectedScene} · ${NOTE_CATEGORIES[inspectedNote.category]} · ${STATUS_LABEL[inspectedState]}`}
      className="checks-dialog review-note-detail" onClose={closeInspection}>
      <div className="review-note-detail__content" tabIndex={0} role="region" aria-label="记录正文">
        <p className="review-note-text">{inspectedNote.text}</p>
        {inspectedNote.excerpt && <div><strong>记录时的内容</strong><blockquote>{inspectedNote.excerpt}</blockquote></div>}
        {!inspectedLocationExists && <p className="review-location-missing">原内容已删除，记录仍保留。</p>}
        {error && inspection.panel === "detail" && <p className="review-storage-notice" role="alert">{error}</p>}
      </div>
      <footer className="review-detail-actions">
        <button type="button" className="review-manage-trigger" aria-haspopup="dialog" disabled={blocked} onClick={() => openInspectionPanel("actions")}>处理记录</button>
        <ReviewSourceActions note={inspectedNote} disabled={blocked || !inspectedLocationExists} primary
          onOpen={() => { closeInspection(); onOpen(inspectedNote); }}
          onReplay={() => { closeInspection(); onReplay(inspectedNote); }} />
      </footer>
      {inspection.panel !== "detail" && <WorkspaceDialog title="处理校订记录" location={STATUS_LABEL[inspectedState]} closeLabel="返回详情"
        className="checks-dialog review-management-dialog" onClose={() => openInspectionPanel("detail")}>
        <div className="review-record-management" role="group" aria-label="记录操作">
          <button type="button" disabled={blocked} aria-haspopup="dialog" onClick={() => onEdit(inspectedNote)}>编辑记录</button>
          {inspectedState !== "open" && <button type="button" disabled={blocked} onClick={() => saveStatus(inspectedNote, "open")}>重新打开</button>}
          {inspectedState !== "fixed" && <button type="button" disabled={blocked} onClick={() => saveStatus(inspectedNote, "fixed")}>标记已修改</button>}
          {inspectedState !== "verified" && <button type="button" disabled={blocked} onClick={() => saveStatus(inspectedNote, "verified")}>确认已复核</button>}
          <button type="button" className="review-delete-trigger" disabled={blocked} aria-haspopup="dialog" onClick={() => openInspectionPanel("delete")}>删除记录</button>
        </div>
        {error && inspection.panel === "actions" && <p className="review-storage-notice" role="alert">{error}</p>}
      </WorkspaceDialog>}
      {inspection.panel === "delete" && <WorkspaceDialog title="删除校订记录" location={inspectedScene} closeLabel="返回处理" className="checks-dialog review-delete-dialog"
        onClose={() => openInspectionPanel("actions")}>
        <div className="checks-dialog-form">
          <p>删除后将从校订清单中移除这条记录。</p>
          {error && <p role="alert">{error}</p>}
          <footer>
            <button type="button" onClick={() => openInspectionPanel("actions")}>保留记录</button>
            <button type="button" className="review-delete-confirm" disabled={blocked} onClick={() => {
              if (onDelete(inspectedNote)) { closeInspection(); focusBoard(); }
            }}>确认删除记录</button>
          </footer>
        </div>
      </WorkspaceDialog>}
    </WorkspaceDialog>}
  </section>;
}
