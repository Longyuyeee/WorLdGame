import { useRef, useState } from 'react';
import { activeSourceSession, type StudioSession } from './studio-session';
import { createTextReplacePlan, findTextReplacements, type TextReplaceMatch, type TextReplacePlan, type TextReplaceQuery } from './project-text-replace';
import { WorkspaceDialog } from './WorkspaceDialog';
import './styles/text-replace.css';

const PAGE_SIZE = 12;
const TYPES = [
  ['all', '全部文字'], ['dialogue', '角色对白'], ['narration', '旁白'],
  ['choice', '选择提示与选项'], ['end', '结局名称'],
] as const;
type Scope = Pick<TextReplaceQuery, 'sceneId' | 'kind' | 'caseSensitive'>;
const DEFAULT_SCOPE: Scope = { sceneId: '', kind: 'all', caseSensitive: true };

function excerpts(row: TextReplaceMatch): [string, string] {
  let start = 0;
  while (start < row.before.length && start < row.after.length && row.before[start] === row.after[start]) start++;
  start = Math.max(0, start - 50);
  return [row.before, row.after].map(text =>
    `${start ? '…' : ''}${text.slice(start, start + 240)}${text.length > start + 240 ? '…' : ''}`) as [string, string];
}

function TextComparison({ before, after }: { before: string; after: string }) {
  return <div className="text-replace-comparison">
    <div><small>修改前</small><p>{before}</p></div>
    <div><small>修改后</small><p>{after}</p></div>
  </div>;
}

export function TextReplaceDialog({ session, onApply, onHistory, onLocate, onClose }: {
  session: StudioSession;
  onApply: (plan: TextReplacePlan) => string | null;
  onHistory: (direction: 'undo' | 'redo') => string | null;
  onLocate: (row: TextReplaceMatch) => void;
  onClose: () => void;
}) {
  const results = useRef<HTMLDivElement>(null);
  const fullContent = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState<TextReplaceQuery>({ find: '', replacement: '', ...DEFAULT_SCOPE });
  const [preview, setPreview] = useState<(ReturnType<typeof findTextReplacements> & { project: StudioSession['project']; query: string }) | null>(null);
  const [selection, setSelection] = useState<ReadonlySet<string>>(new Set());
  const [page, setPage] = useState(0);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [scopeDraft, setScopeDraft] = useState<Scope | null>(null);
  const [fullText, setFullText] = useState<TextReplaceMatch | null>(null);
  const [fullVersion, setFullVersion] = useState<'before' | 'after'>('before');
  const stale = !!preview && (preview.project !== session.project || preview.query !== JSON.stringify(query));
  const selected = preview?.matches.filter(row => selection.has(row.key)) ?? [];
  const source = activeSourceSession(session);
  const pages = Math.max(1, Math.ceil((preview?.matches.length ?? 0) / PAGE_SIZE));
  const sceneLabel = query.sceneId ? session.project.scenes.find(scene => scene.id === query.sceneId)?.title ?? query.sceneId : '全部场景';
  const typeLabel = TYPES.find(([value]) => value === query.kind)?.[1] ?? '全部文字';
  const scopeLabel = `${sceneLabel} · ${typeLabel}${query.caseSensitive ? '' : ' · 忽略大小写'}`;
  const allSelected = !!preview?.matches.length && selection.size === preview.matches.length;
  const feedback = error || message || (stale ? '查找条件或原文已变化，请重新预览。' :
    preview?.truncated ? '匹配超过 200 条，仅展示前 200 条。请缩小范围后再替换。' : '');
  const scrollToTop = () => { if (results.current) results.current.scrollTop = 0; };

  const patch = (value: Partial<TextReplaceQuery>) => {
    setQuery(current => ({ ...current, ...value }));
    setError('');
    setMessage('');
  };
  const runPreview = () => {
    setError('');
    setMessage('');
    scrollToTop();
    try {
      const result = findTextReplacements(session.project, query);
      setPreview({ ...result, project: session.project, query: JSON.stringify(query) });
      setSelection(new Set(result.matches.map(row => row.key)));
      setPage(0);
    } catch (failure) {
      setError((failure as Error).message);
      setPreview(null);
    }
  };
  const changePage = (next: number) => {
    setPage(next);
    scrollToTop();
  };
  const updateSelection = (key: string, checked: boolean) => {
    setSelection(current => {
      const next = new Set(current);
      if (checked) next.add(key);
      else next.delete(key);
      return next;
    });
  };
  const showFullText = (row: TextReplaceMatch) => {
    setFullVersion('before');
    setFullText(row);
  };
  const showFullVersion = (version: 'before' | 'after') => {
    if (version === fullVersion) return;
    setFullVersion(version);
    if (fullContent.current) fullContent.current.scrollTop = 0;
  };
  const changeHistory = (direction: 'undo' | 'redo') => {
    const failure = onHistory(direction);
    setError(failure ?? '');
    if (failure) return;
    setPreview(null);
    setMessage(direction === 'undo' ? '已撤销，相关场景已一起恢复。' : '已重做，相关场景已一起更新。');
    scrollToTop();
  };
  const apply = () => {
    try {
      const failure = onApply(createTextReplacePlan(session, selected));
      if (failure) { setError(failure); return; }
      setPreview(null);
      setError('');
      setMessage(`已替换 ${selected.length} 条文字，可一次撤销。`);
      scrollToTop();
    } catch (failure) {
      setError((failure as Error).message);
    }
  };

  return <WorkspaceDialog title="查找与替换" className="text-replace-dialog" initialFocusLabel="查找文字" onClose={onClose}>
    <form className="text-replace-search" onSubmit={event => { event.preventDefault(); runPreview(); }}>
      <label>查找文字<input aria-label="查找文字" maxLength={200} value={query.find}
        onChange={event => patch({ find: event.target.value })} placeholder="输入要查找的文字" /></label>
      <label>替换为<input aria-label="替换为" maxLength={2000} value={query.replacement}
        onChange={event => patch({ replacement: event.target.value })} placeholder="留空会删除匹配文字" /></label>
      <button className="text-replace-scope-trigger" type="button" aria-haspopup="dialog" title={scopeLabel} onClick={() => setScopeDraft({
        sceneId: query.sceneId, kind: query.kind, caseSensitive: query.caseSensitive,
      })}><strong>查找范围</strong><small>{scopeLabel}</small></button>
      <button type="submit" className="studio-primary" disabled={!query.find}>预览替换</button>
    </form>

    <section className="text-replace-preview" aria-label="替换预览">
      <header className="text-replace-results-bar">
        <div className="text-replace-counts">
          <strong>{preview ? `${preview.total} 条文字 · ${preview.occurrences} 处匹配` : '替换预览'}</strong>
          <small role={error ? 'alert' : 'status'} className={error || (feedback && !message) ? 'text-replace-error' : message ? 'text-replace-success' : undefined}>
            {feedback || (preview ? `勾选 ${selected.length} 条 · ${new Set(selected.map(row => row.sceneId)).size} 个场景` : '核对修改前后，再应用替换。')}
          </small>
        </div>
        {preview && preview.matches.length > 0 && <div className="text-replace-results-actions">
          <button type="button" disabled={stale} onClick={() => setSelection(allSelected ? new Set() : new Set(preview.matches.map(row => row.key)))}>
            {allSelected ? '取消全选' : '全选结果'}
          </button>
          {pages > 1 && <nav aria-label="替换结果分页">
            <button type="button" aria-label="上一页结果" title="上一页结果" disabled={page === 0} onClick={() => changePage(page - 1)}>‹</button>
            <span>{page + 1} / {pages}</span>
            <button type="button" aria-label="下一页结果" title="下一页结果" disabled={page === pages - 1} onClick={() => changePage(page + 1)}>›</button>
          </nav>}
        </div>}
      </header>
      <div ref={results} className="text-replace-results" tabIndex={0} aria-label="替换结果">
        {!preview ? <p className="text-replace-empty">{message ? '可继续预览下一轮替换。' : '输入查找文字后，点击「预览替换」。'}</p> :
          preview.total === 0 ? <p className="text-replace-empty">没有需要改变的文字，可调整查找条件或替换内容。</p> :
            preview.matches.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map((row, index) => {
              const [before, after] = excerpts(row);
              return <article key={row.key} data-replace-target={row.targetId} data-replace-scene={row.sceneId}>
                <header>
                  <label><input type="checkbox" aria-label={`选择第 ${page * PAGE_SIZE + index + 1} 条文字`} checked={selection.has(row.key)}
                    disabled={stale} onChange={event => updateSelection(row.key, event.target.checked)} />
                    <span>{row.sceneTitle} · {row.label} <small>· {row.occurrences} 处</small></span>
                  </label>
                  <div>
                    <button type="button" aria-haspopup="dialog" onClick={() => showFullText(row)}>查看完整文字</button>
                    <button type="button" disabled={stale} onClick={() => onLocate(row)}>定位原文</button>
                  </div>
                </header>
                <TextComparison before={before} after={after} />
              </article>;
            })}
      </div>
    </section>

    <footer className="text-replace-footer">
      <div className="text-replace-history">
        <button type="button" disabled={!source.history.length} onClick={() => changeHistory('undo')}>撤销</button>
        <button type="button" disabled={!source.future.length} onClick={() => changeHistory('redo')}>重做</button>
      </div>
      <button type="button" className="studio-primary" disabled={!preview || stale || preview.truncated || !selected.length} onClick={apply}>
        替换选中的 {selected.length} 条
      </button>
    </footer>

    {scopeDraft && <WorkspaceDialog title="查找范围" className="text-replace-scope-dialog" closeLabel="返回替换"
      initialFocusLabel="替换场景范围" onClose={() => setScopeDraft(null)}>
      <form className="text-replace-scope-form" onSubmit={event => { event.preventDefault(); patch(scopeDraft); setScopeDraft(null); }}>
        <label>场景<select aria-label="替换场景范围" value={scopeDraft.sceneId} onChange={event => setScopeDraft({ ...scopeDraft, sceneId: event.target.value })}>
          <option value="">全部场景</option>{session.project.scenes.map(scene => <option value={scene.id} key={scene.id}>{scene.title}</option>)}
        </select></label>
        <label>文字类型<select aria-label="替换文字类型" value={scopeDraft.kind} onChange={event => setScopeDraft({ ...scopeDraft, kind: event.target.value })}>
          {TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
        <label className="text-replace-case"><input type="checkbox" checked={scopeDraft.caseSensitive}
          onChange={event => setScopeDraft({ ...scopeDraft, caseSensitive: event.target.checked })} />区分英文大小写</label>
        <footer><button type="button" onClick={() => setScopeDraft(DEFAULT_SCOPE)}>恢复默认</button>
          <button type="submit" className="studio-primary">应用范围</button></footer>
      </form>
    </WorkspaceDialog>}

    {fullText && <WorkspaceDialog title="替换全文对照" location={`${fullText.sceneTitle} · ${fullText.label}`}
      className="text-replace-full-dialog" closeLabel="返回结果" onClose={() => setFullText(null)}>
      <div className="text-replace-full-tabs" role="group" aria-label="全文版本">
        <button type="button" aria-pressed={fullVersion === 'before'} onClick={() => showFullVersion('before')}>修改前</button>
        <button type="button" aria-pressed={fullVersion === 'after'} onClick={() => showFullVersion('after')}>修改后</button>
      </div>
      <div ref={fullContent} className="text-replace-full-content" data-version={fullVersion} tabIndex={0} aria-label="完整文字">
        <TextComparison before={fullText.before} after={fullText.after} />
      </div>
    </WorkspaceDialog>}
  </WorkspaceDialog>;
}
