import { useEffect, useMemo, useRef, useState } from 'react';
import type { CanonicalProject } from '@world-studio/project-domain';
import { NOTE_CATEGORIES, noteReviewState, type PlaytestNote } from './playtest-notes';
import { readPlaytestProgress } from './playtest-progress';
import { routeReviewSourceHash } from './route-review';
import { PlaytestProgressRestore } from './PlaytestProgressTransfer';
import type { PlaytestProgressState } from './use-playtest-progress';
import { deliveryReviewRows, deliveryReviewSignature, resolveDeliveryReviews, unresolvedDeliveryReviews, type DeliveryReviewChoices } from './delivery-review-merge';
import { StudioIcon } from './studio-icon';
import './styles/delivery-restore.css';

const status = { open: '待修改', fixed: '待复核', verified: '已复核', recheck: '内容已变 · 需复核' };
export function DeliveryRestoreWorkspace({ project, notesRaw, progressRaw, notes, notesError, progress, disabled, onMergeNotes, onKeepNotes, onMergeProgress, onKeepProgress }: {
  project: CanonicalProject; notesRaw: string | null; progressRaw: string | null; notes: readonly PlaytestNote[]; notesError: string;
  progress: PlaytestProgressState; disabled: boolean; onMergeNotes(notes: readonly PlaytestNote[]): boolean;
  onKeepNotes(): void; onMergeProgress(): void; onKeepProgress(): void;
}) {
  const [open, setOpen] = useState(false), [task, setTask] = useState<'notes' | 'progress'>('notes');
  const [query, setQuery] = useState(''), [page, setPage] = useState(0), [choices, setChoices] = useState<DeliveryReviewChoices>({}), [error, setError] = useState('');
  const dialog = useRef<HTMLDialogElement>(null), entry = useRef<HTMLButtonElement>(null), body = useRef<HTMLDivElement>(null);
  const sourceHash = useMemo(() => routeReviewSourceHash(project), [project]);
  const preview = useMemo(() => {
    try { return { rows: notesRaw === null ? [] : deliveryReviewRows(notesRaw, project.manifest.projectId, notes), error: '' }; }
    catch (reason) { return { rows: [], error: reason instanceof Error ? reason.message : '校订文件无法读取。' }; }
  }, [notesRaw, project.manifest.projectId, notes]);
  const progressCount = useMemo(() => { try { return progressRaw === null ? null : readPlaytestProgress(progressRaw, project.manifest.projectId).length; } catch { return null; } }, [progressRaw, project.manifest.projectId]);
  const pending = notesRaw !== null || progressRaw !== null;
  const active = task === 'notes' && notesRaw !== null || progressRaw === null ? 'notes' : 'progress';
  const focusReturn = () => requestAnimationFrame(() => (entry.current?.isConnected ? entry.current : document.querySelector<HTMLButtonElement>('.studio-task-nav button[aria-current="page"]'))?.focus({ preventScroll: true }));
  const close = () => { setOpen(false); focusReturn(); };
  useEffect(() => { if (!pending && open) close(); }, [pending, open]);
  useEffect(() => {
    const element = dialog.current;
    if (!open || !element) return;
    element.showModal();
    return () => { element.close(); focusReturn(); };
  }, [open]);
  useEffect(() => { setChoices({}); setPage(0); setQuery(''); setError(''); }, [notesRaw]);
  useEffect(() => { if (open && body.current) { body.current.scrollTop = 0; body.current.focus({ preventScroll: true }); } }, [active]);
  const remaining = unresolvedDeliveryReviews(preview.rows, choices);
  const shown = preview.rows.filter(row => `${row.incoming.sceneTitle}\n${row.incoming.text}\n${row.incoming.excerpt}\n${row.current?.text ?? ''}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const pages = Math.max(1, Math.ceil(shown.length / 8)), currentPage = Math.min(page, pages - 1);
  const run = (action: () => void) => { try { action(); setError(''); } catch (reason) { setError(reason instanceof Error ? reason.message : '操作未完成，包内资料仍保留，可稍后重试。'); } };
  const backup = (raw: string, name: string) => {
    const url = URL.createObjectURL(new Blob([raw], { type: 'application/json' })), anchor = document.createElement('a');
    anchor.href = url; anchor.download = name; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  if (!pending) return null;
  return <>
    <section className="delivery-restore-entry" aria-label="交付包资料恢复"><StudioIcon name="folder" /><div><strong>工程已恢复，可以继续创作</strong><span>{notesRaw !== null && `校订记录 ${preview.error ? '待核对' : `${preview.rows.length} 条`}`}{notesRaw !== null && progressRaw !== null && ' · '}{progressRaw !== null && `试玩进度 ${progressCount === null ? '待核对' : `${progressCount} 条`}`} · 附带资料尚未合并</span></div><button ref={entry} type="button" disabled={disabled} onClick={() => { setError(''); setOpen(true); }}>核对附带资料</button></section>
    {open && <dialog ref={dialog} className="delivery-restore-dialog" aria-label="恢复制作资料" onCancel={event => { event.preventDefault(); close(); }}>
      <header><div><small>继续制作</small><h2>恢复附带资料</h2><p>剧情、原素材和设置已恢复。先核对记录，再决定是否合并；稍后处理会保留资料。</p></div><button type="button" aria-label="关闭资料恢复" onClick={close}>×</button></header>
      <nav aria-label="附带资料类型">{notesRaw !== null && <button type="button" aria-pressed={active === 'notes'} onClick={() => { setTask('notes'); setError(''); }}><StudioIcon name="write" />校订记录 <span>{preview.rows.length}</span></button>}{progressRaw !== null && <button type="button" aria-pressed={active === 'progress'} onClick={() => { setTask('progress'); setError(''); }}><StudioIcon name="route" />试玩进度 <span>{progressCount ?? '—'}</span></button>}</nav>
      <div ref={body} tabIndex={-1} className="delivery-restore-dialog__body">
        {active === 'notes' && <section aria-label="交付包校订记录"><h3>核对校订记录</h3><p className="delivery-restore-summary">新增 {preview.rows.filter(row => row.kind === 'new').length} 条 · 相同 {preview.rows.filter(row => row.kind === 'same').length} 条 · 不同版本 {preview.rows.filter(row => row.kind === 'conflict').length} 条{remaining > 0 && `（${remaining} 条尚未选择）`}</p><p>相同记录不重复，其他本机记录保留。不同版本需要逐条选择；原交付 ZIP 保持不变。</p>
          <label className="delivery-restore-search">查找记录<input type="search" aria-label="搜索待恢复校订" value={query} maxLength={160} placeholder="输入问题、场景或原文" onChange={event => { setQuery(event.target.value); setPage(0); }} /></label>
          <div className="delivery-restore-notes">{shown.slice(currentPage * 8, (currentPage + 1) * 8).map(row => <details key={row.incoming.id} data-delivery-note={row.incoming.id} className="delivery-restore-note"><summary><span data-kind={row.kind}>{({ new: '新增', same: '相同', conflict: '需选择' })[row.kind]}</span><strong>{row.incoming.sceneTitle}</strong><StudioIcon name="chevron" /><span>{row.incoming.text}</span></summary><div className="delivery-restore-compare">{(row.kind === 'conflict' && row.current ? [{ title: '本机版本', note: row.current }, { title: '包内版本', note: row.incoming }] : [{ title: '包内版本', note: row.incoming }]).map(({ title, note }) => <article key={title}><h4>{title}</h4><small>{NOTE_CATEGORIES[note.category]} · {status[noteReviewState(note, sourceHash)]}</small><p>{note.text}</p>{note.excerpt && <blockquote>{note.excerpt}</blockquote>}<details className="delivery-restore-record-origin"><summary>记录时间与来源</summary><p>更新于 {new Date(note.updatedAt).toLocaleString()}<br />{note.sceneTitle} · {note.statementId}<br />记录时稿件：{note.sourceHash}<br />复核时稿件：{note.checkedSourceHash ?? '尚未复核'}</p></details></article>)}</div>{row.kind === 'conflict' && <fieldset><legend>这条记录保留哪个版本？</legend>{(['local', 'incoming'] as const).map(keep => <label key={keep}><input type="radio" name={`delivery-note-${row.incoming.id}`} aria-label={`${row.incoming.id} ${keep === 'local' ? '保留本机版本' : '使用包内版本'}`} checked={choices[row.incoming.id]?.signature === deliveryReviewSignature(row) && choices[row.incoming.id]?.keep === keep} onChange={() => setChoices(previous => ({ ...previous, [row.incoming.id]: { keep, signature: deliveryReviewSignature(row) } }))} />{keep === 'local' ? '保留本机版本' : '使用包内版本'}</label>)}</fieldset>}</details>)}</div>
          {!shown.length && !preview.error && <p>{preview.rows.length ? '没有匹配的记录，请调整搜索。' : '包内没有校订记录，不会改变本机清单。'}</p>}
          {pages > 1 && <div className="delivery-restore-pagination"><button type="button" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>上一页校订预览</button><span>{currentPage + 1} / {pages}</span><button type="button" disabled={currentPage === pages - 1} onClick={() => setPage(currentPage + 1)}>下一页校订预览</button></div>}
          {(preview.error || notesError) && <p role="alert">{preview.error || notesError}</p>}
        </section>}
        {active === 'progress' && progressRaw !== null && <><PlaytestProgressRestore raw={progressRaw} project={project} progress={progress} disabled={disabled} fromBundle onClose={onKeepProgress} onMerged={onMergeProgress} /><button type="button" onClick={() => run(() => backup(progressRaw, 'delivery-playtest-progress.worldplaytest'))}>另存包内试玩进度</button></>}
        {error && <p role="alert">{error}</p>}
      </div><footer><div className="delivery-restore-actions">{active === 'notes' && <><button type="button" className="studio-primary" disabled={disabled || !!preview.error || !!notesError || remaining > 0} onClick={() => run(() => { onMergeNotes(resolveDeliveryReviews(project.manifest.projectId, notes, preview.rows, choices)); })}>合并校订记录</button><button type="button" disabled={disabled} onClick={() => run(onKeepNotes)}>保留本机记录</button><button type="button" onClick={() => run(() => backup(notesRaw!, 'delivery-playtest-notes.worldreview'))}>另存包内校订</button></>}<button type="button" onClick={close}>稍后处理，继续创作</button></div><small>记录保存在当前浏览器。合并不会自动完成作品验收。</small></footer>
    </dialog>}
  </>;
}
