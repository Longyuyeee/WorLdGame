import { useState } from 'react';
import type { CanonicalProject } from '@world-studio/project-domain';
import { WorkspaceDialog } from './WorkspaceDialog';
import { initialTestimony, testimonyProblem, type TestimonyDraft } from './testimony-chapter';
import './styles/testimony-chapter.css';

type Section = 'lines' | 'evidence' | 'rules';
const tabs = [{ id: 'lines', name: '证词与追问' }, { id: 'evidence', name: '证物册' }, { id: 'rules', name: '规则与去向' }] as const;

export function TestimonyChapterDialog({ project, error, onApply, onClose }: {
  project: CanonicalProject; error: string | null; onApply: (draft: TestimonyDraft) => void; onClose: () => void;
}) {
  const [draft, setDraft] = useState(() => {
    const entry = project.scripts[project.manifest.entrySceneId]?.statements;
    const blank = project.scenes.length === 1 && entry?.length === 1 && entry[0]?.kind === 'end';
    return initialTestimony(blank);
  });
  const [section, setSection] = useState<Section>('lines');
  const [lineId, setLineId] = useState(draft.lines[0]!.id);
  const [itemId, setItemId] = useState(draft.evidence[0]!.id);
  const [issue, setIssue] = useState('');
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [dirty, setDirty] = useState(false);
  const line = draft.lines.find(row => row.id === lineId)!;
  const item = draft.evidence.find(row => row.id === itemId)!;
  const patch = (values: Partial<TestimonyDraft>) => {
    setDraft(previous => ({ ...previous, ...values })); setDirty(true); setIssue(''); setConfirmDiscard(false);
  };
  const editLine = (values: Partial<typeof line>) => patch({ lines: draft.lines.map(row => row.id === lineId ? { ...row, ...values } : row) });
  const editItem = (values: Partial<typeof item>) => patch({ evidence: draft.evidence.map(row => row.id === itemId ? { ...row, ...values } : row) });
  const close = () => { if (dirty && !confirmDiscard) setConfirmDiscard(true); else onClose(); };
  const addLine = () => {
    const id = crypto.randomUUID(); patch({ lines: [...draft.lines, { id, text: '', press: '', evidenceId: '' }] }); setLineId(id);
  };
  const addItem = () => {
    const id = crypto.randomUUID(); patch({ evidence: [...draft.evidence, { id, name: '', detail: '' }] }); setItemId(id);
  };
  const removeLine = () => {
    const lines = draft.lines.filter(row => row.id !== lineId); patch({ lines }); setLineId(lines[0]!.id);
  };
  const removeItem = () => {
    const evidence = draft.evidence.filter(row => row.id !== itemId); patch({ evidence }); setItemId(evidence[0]!.id);
  };
  const itemInUse = draft.lines.some(row => row.evidenceId === itemId);
  const apply = () => {
    const problem = testimonyProblem(draft, project.scenes.map(scene => scene.id));
    if (problem) { setIssue(problem); return; }
    onApply(draft);
  };
  return <WorkspaceDialog title="添加证词盘问" className="testimony-chapter-dialog" onClose={close}>
    <nav className="testimony-tabs" aria-label="盘问设置">{tabs.map(tab => <button key={tab.id} type="button"
      aria-pressed={section === tab.id} onClick={() => setSection(tab.id)}>{tab.name}</button>)}</nav>
    <div className="testimony-body">
      <label>盘问名称<input value={draft.title} onChange={e => patch({ title: e.target.value })} /></label>
      {section === 'lines' && <section aria-label="证词与追问">
        <div className="testimony-row"><label>正在编辑的证词<select aria-label="正在编辑的证词" value={lineId} onChange={e => setLineId(e.target.value)}>
          {draft.lines.map((row, i) => <option key={row.id} value={row.id}>证词 {i + 1} · {row.text.trim().slice(0, 16) || '待填写'}</option>)}</select></label>
          <button type="button" onClick={addLine}>添加证词</button></div>
        <label>证词正文<textarea aria-label="证词正文" rows={2} value={line.text} onChange={e => editLine({ text: e.target.value })} /></label>
        <label>追问后补充<textarea aria-label="追问后补充" rows={2} value={line.press} onChange={e => editLine({ press: e.target.value })} /></label>
        <label>可指出矛盾的证物<select aria-label="可指出矛盾的证物" value={line.evidenceId} onChange={e => editLine({ evidenceId: e.target.value })}>
          <option value="">这句没有矛盾</option>{draft.evidence.map(row => <option key={row.id} value={row.id}>{row.name || '未命名证物'}</option>)}</select></label>
        <div><button type="button" disabled={draft.lines.length === 1} onClick={removeLine}>移除当前证词</button></div>
      </section>}
      {section === 'evidence' && <section aria-label="证物册">
        <div className="testimony-row"><label>正在编辑的证物<select aria-label="正在编辑的证物" value={itemId} onChange={e => setItemId(e.target.value)}>
          {draft.evidence.map(row => <option key={row.id} value={row.id}>{row.name || '未命名证物'}</option>)}</select></label>
          <button type="button" onClick={addItem}>添加证物</button></div>
        <label>证物名称<input value={item.name} onChange={e => editItem({ name: e.target.value })} /></label>
        <label>查阅时显示的详情<textarea aria-label="查阅时显示的详情" rows={3} value={item.detail} onChange={e => editItem({ detail: e.target.value })} /></label>
        <div><button type="button" disabled={draft.evidence.length === 1 || itemInUse} onClick={removeItem}>移除当前证物</button></div>
        <small>{itemInUse ? '这件证物已用于证词判定。移除前请先修改对应证词。' : '玩家进入本轮盘问时即可查阅这件证物。'}</small>
      </section>}
      {section === 'rules' && <section aria-label="规则与去向">
        <label>错误出示上限<select aria-label="错误出示上限" value={draft.chances} onChange={e => patch({ chances: Number(e.target.value) })}>
          <option value={0}>不限次数</option>{Array.from({ length: 9 }, (_, i) => <option key={i} value={i + 1}>{i + 1} 次，耗尽后可重新盘问</option>)}</select></label>
        <label>错误出示的反馈<textarea aria-label="错误出示的反馈" rows={2} value={draft.wrong} onChange={e => patch({ wrong: e.target.value })} /></label>
        <label>指出矛盾的反馈<textarea aria-label="指出矛盾的反馈" rows={2} value={draft.success} onChange={e => patch({ success: e.target.value })} /></label>
        <label>成功后前往<select aria-label="成功后前往" value={draft.successScene} onChange={e => patch({ successScene: e.target.value })}>
          <option value="">以本章结案结束游戏</option>{project.scenes.map(scene => <option key={scene.id} value={scene.id}>{scene.title}</option>)}</select></label>
        <label className="testimony-check"><input type="checkbox" checked={draft.makeEntry} onChange={e => patch({ makeEntry: e.target.checked })} />设为游戏开场</label>
      </section>}
      {(issue || error) && <p role="alert">{issue || error}</p>}
    </div>
    <footer className="testimony-footer">
      {confirmDiscard ? <><span>放弃这次填写的盘问？</span><button type="button" onClick={() => setConfirmDiscard(false)}>继续填写</button><button type="button" onClick={onClose}>放弃草稿</button></> :
        <><small>{draft.makeEntry ? '从盘问开场' : '保留原开场，可用剧情分支接入'} · {draft.lines.length} 句证词 · {draft.evidence.length} 件证物</small>
          <button className="studio-primary" type="button" onClick={apply}>加入作品</button></>}
    </footer>
  </WorkspaceDialog>;
}
