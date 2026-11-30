import { useId, useLayoutEffect, useRef, useState } from 'react';
import { DEFAULT_WEB_CREDITS, applyWebCredits, hasWebCredits, parseWebCredits, readWebCredits, type CanonicalProject, type WebCreditEntry, type WebCredits } from '@world-studio/project-domain';
import { StudioIcon } from './studio-icon';
import { WorkspaceDialog } from './WorkspaceDialog';
import './styles/web-credits.css';

const sections = { people: '人员署名', team: '团队与网站', thanks: '鸣谢与版权' } as const;
type CreditsSection = keyof typeof sections;
const emptyEntry: WebCreditEntry = { role: '', name: '', url: '' };
const maxEntries = 80;

export function creditsSummary(project: CanonicalProject): string {
  try {
    const value = readWebCredits(project);
    return hasWebCredits(value) ? `${value.studio || '制作名单'} · ${value.entries.length} 条署名` : '尚未填写 · 可选';
  } catch {
    return '内容格式有误 · 请修复后生成';
  }
}

function CreditEntryDialog({ entry, onSave, onRemove, onClose }: {
  entry?: WebCreditEntry | undefined;
  onSave: (entry: WebCreditEntry) => void;
  onRemove?: (() => void) | undefined;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(entry ?? emptyEntry);
  const [error, setError] = useState('');
  const patch = (field: keyof WebCreditEntry, value: string) => {
    setDraft(current => ({ ...current, [field]: value }));
    setError('');
  };
  return <WorkspaceDialog title={entry ? '编辑署名' : '添加署名'} className="publication-dialog web-credit-entry-dialog"
    initialFocusLabel="职责" onClose={onClose}>
    <form className="web-credit-entry-form" onSubmit={event => {
      event.preventDefault();
      try {
        onSave(parseWebCredits({ ...DEFAULT_WEB_CREDITS, entries: [draft] }).entries[0]!);
      } catch (failure) {
        const field = !draft.role.trim() ? 'role' : !draft.name.trim() ? 'name' : 'url';
        setError(field === 'role' ? '请填写职责。' : field === 'name' ? '请填写姓名／名称。' : (failure as Error).message);
        event.currentTarget.querySelector<HTMLInputElement>(`[name="${field}"]`)?.focus();
      }
    }}>
      <div className="web-credit-entry-fields">
        <div className="web-credits-fields">
          <label>职责<input name="role" aria-label="职责" maxLength={80} value={draft.role} onChange={e => patch('role', e.target.value)} placeholder="例如编剧、美术、配音" /></label>
          <label>姓名／名称<input name="name" aria-label="姓名／名称" maxLength={200} value={draft.name} onChange={e => patch('name', e.target.value)} placeholder="填写玩家看到的名字" /></label>
          <label className="web-credit-link-field">相关链接（可选）<input name="url" maxLength={2048} value={draft.url} onChange={e => patch('url', e.target.value)} placeholder="https://…" /></label>
        </div>
      </div>
      <footer className="web-credit-entry-footer">
        <div className="web-credits-feedback" tabIndex={error ? 0 : undefined}>
          {error && <p className="web-credits-error" role="alert">{error}</p>}
        </div>
        <div className="web-credits-footer-actions">
          {onRemove && <button className="web-credit-remove" type="button" onClick={onRemove}>移除署名</button>}
          <button type="button" onClick={onClose}>取消</button>
          <button type="submit" className="studio-primary">{entry ? '保存署名' : '添加到名单'}</button>
        </div>
      </footer>
    </form>
  </WorkspaceDialog>;
}

export function WebCreditsDialog({ project, onApply, onClose }: { project: CanonicalProject; onApply: (project: CanonicalProject) => void; onClose: () => void }) {
  const [initial] = useState(() => {
    try { return { value: readWebCredits(project), error: '' }; }
    catch (error) { return { value: DEFAULT_WEB_CREDITS, error: `${(error as Error).message} 可以重新填写并应用，或取消保留原记录。` }; }
  });
  const [draft, setDraft] = useState<WebCredits>(initial.value);
  const [error, setError] = useState(initial.error);
  const [section, setSection] = useState<CreditsSection>('people');
  const [entryEditor, setEntryEditor] = useState<number | 'new' | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef(document.activeElement);
  const addButton = useRef<HTMLButtonElement>(null);
  const website = useRef<HTMLInputElement>(null);
  const id = useId();
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial.value);
  useLayoutEffect(() => {
    const modal = dialog.current;
    const trigger = opener.current;
    modal?.showModal();
    return () => {
      if (modal?.open) modal.close();
      requestAnimationFrame(() => {
        if (trigger instanceof HTMLElement && trigger.isConnected && dialog.current !== modal) trigger.focus({ preventScroll: true });
      });
    };
  }, []);
  const patch = (value: Partial<WebCredits>) => {
    setDraft(current => ({ ...current, ...value }));
    setError('');
  };
  const closeEntry = () => setEntryEditor(null);
  const focusEntry = (index: number) => {
    requestAnimationFrame(() => {
      const rowAction = dialog.current?.querySelector<HTMLElement>(`[data-credit-edit="${index}"]`);
      const target = rowAction ?? addButton.current;
      target?.focus({ preventScroll: true });
      rowAction?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    });
  };
  const moveEntry = (index: number, offset: number) => {
    const entries = [...draft.entries];
    const destination = index + offset;
    if (destination < 0 || destination >= entries.length) return;
    [entries[index], entries[destination]] = [entries[destination]!, entries[index]!];
    patch({ entries });
    focusEntry(destination);
  };
  const saveEntry = (entry: WebCreditEntry) => {
    patch({ entries: entryEditor === 'new' ? [...draft.entries, entry] : draft.entries.map((current, index) => index === entryEditor ? entry : current) });
    closeEntry();
  };
  const removeEntry = () => {
    if (typeof entryEditor !== 'number') return;
    const entries = draft.entries.filter((_, position) => position !== entryEditor);
    patch({ entries });
    closeEntry();
    focusEntry(Math.min(entryEditor, entries.length - 1));
  };
  return <dialog ref={dialog} className="web-credits-editor web-credits-roster" aria-labelledby={`${id}-title`} onCancel={event => {
    if (event.target !== event.currentTarget) return;
    event.preventDefault();
    if (dirty) setError('修改尚未应用，请应用或点击“放弃修改”关闭。');
    else onClose();
  }}>
    <form onSubmit={event => {
      event.preventDefault();
      try { onApply(applyWebCredits(project, draft)); onClose(); }
      catch (failure) {
        setError((failure as Error).message);
        setSection('team');
        requestAnimationFrame(() => website.current?.focus({ preventScroll: true }));
      }
    }}>
      <header className="web-credits-header">
        <span className="web-credits-mark"><StudioIcon name="characters" /></span>
        <div><h2 id={`${id}-title`}>制作名单与致谢</h2><p>玩家可在标题、阅读菜单和结局查看。</p></div>
      </header>
      <nav className="web-credits-sections" aria-label="制作名单分区">
        {(Object.keys(sections) as CreditsSection[]).map(key =>
          <button key={key} type="button" aria-pressed={section === key} aria-controls={`${id}-${key}`} onClick={() => setSection(key)}>{sections[key]}</button>
        )}
      </nav>
      <section id={`${id}-people`} className="web-credits-editor__body web-credits-people" aria-label="制作人员署名" hidden={section !== 'people'}>
        <header className="web-credits-list-header">
          <h3>{draft.entries.length} 条署名</h3>
          <button ref={addButton} type="button" aria-haspopup="dialog" disabled={draft.entries.length >= maxEntries} onClick={() => setEntryEditor('new')}>
            <StudioIcon name="plus" />添加署名
          </button>
        </header>
        {draft.entries.length === 0
          ? <p className="web-credits-empty">按职责添加编剧、美术、音乐和配音等人员。</p>
          : <ol className="web-credits-rows" aria-label="署名名单" tabIndex={0}>{draft.entries.map((entry, index) => <li key={index} className="web-credit-row">
            <div><strong>{entry.name}</strong><small>{entry.role}</small></div>
            <div className="web-credit-order">
              <button type="button" className="web-credit-move" disabled={index === 0} aria-label={`上移署名 ${index + 1}`} title="上移" onClick={() => moveEntry(index, -1)}>↑</button>
              <button type="button" className="web-credit-move" disabled={index === draft.entries.length - 1} aria-label={`下移署名 ${index + 1}`} title="下移" onClick={() => moveEntry(index, 1)}>↓</button>
              <button type="button" data-credit-edit={index} aria-haspopup="dialog" aria-label={`编辑署名 ${index + 1}：${entry.name}`} onClick={() => setEntryEditor(index)}>编辑</button>
            </div>
          </li>)}</ol>}
      </section>
      <section id={`${id}-team`} className="web-credits-editor__body" aria-label="团队与网站" hidden={section !== 'team'}>
        <div className="web-credits-fields">
          <label>制作团队<input maxLength={120} value={draft.studio} onChange={event => patch({ studio: event.target.value })} placeholder="个人、社团或工作室名称" /></label>
          <label>作品网站<input ref={website} maxLength={2048} value={draft.website} onChange={event => patch({ website: event.target.value })} placeholder="https://…（可选）" /></label>
        </div>
      </section>
      <section id={`${id}-thanks`} className="web-credits-editor__body web-credits-thanks" aria-label="鸣谢与版权" hidden={section !== 'thanks'}>
        <label>素材与特别鸣谢<textarea maxLength={12000} rows={5} value={draft.acknowledgements} onChange={event => patch({ acknowledgements: event.target.value })} placeholder="按行填写素材、来源、创作者及许可要求展示的说明。" /></label>
        <label>版权说明<textarea rows={2} maxLength={500} value={draft.copyright} onChange={event => patch({ copyright: event.target.value })} placeholder="填写作品自己的版权说明（可选）" /></label>
        <small>填写署名不会自动取得素材许可。</small>
      </section>
      <footer className="web-credits-footer">
        <div className="web-credits-feedback" tabIndex={error ? 0 : undefined}>
          {error ? <p className="web-credits-error" role="alert">{error}</p> : dirty && <p role="status">有未应用的修改</p>}
        </div>
        <div className="web-credits-footer-actions">
          <button type="button" onClick={onClose}>{dirty ? '放弃修改' : '取消'}</button>
          <button type="submit" className="studio-primary">应用制作名单</button>
        </div>
      </footer>
    </form>
    {entryEditor !== null && <CreditEntryDialog entry={typeof entryEditor === 'number' ? draft.entries[entryEditor] : undefined}
      onSave={saveEntry} onRemove={typeof entryEditor === 'number' ? removeEntry : undefined} onClose={closeEntry} />}
  </dialog>;
}
