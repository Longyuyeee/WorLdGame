import { useEffect, useRef, useState } from 'react';
import type { ProjectImportChoice, ProjectImportConflict } from './project-archive-import-protocol';
import { StudioIcon } from './studio-icon';
import './styles/project-import-conflict.css';

export function ProjectImportConflictDialog({ conflict, onChoose }: { conflict: ProjectImportConflict; onChoose(choice: ProjectImportChoice): void }) {
  const dialog = useRef<HTMLDialogElement>(null), [title, setTitle] = useState(conflict.suggestedTitle);
  const opening = conflict.context === 'directory' || conflict.context === 'legacy';
  useEffect(() => { const element = dialog.current; element?.showModal(); return () => element?.close(); }, []);
  return <dialog ref={dialog} className="project-import-conflict" aria-label={opening ? '选择工程打开方式' : '选择备份导入方式'} onCancel={event => { event.preventDefault(); onChoose({ kind: 'cancel' }); }}>
    <header><span><StudioIcon name="folder" /></span><div><small>{opening ? '工程身份需要核对' : '发现同一工程'}</small><h2>{opening ? '怎样继续这份工程？' : '怎样继续这份备份？'}</h2></div><button type="button" aria-label={opening ? '取消工程打开' : '取消备份导入'} onClick={() => onChoose({ kind: 'cancel' })}>×</button></header>
    {opening ? <p>“{conflict.title}”与本机保存使用了同一工程身份{conflict.sourceLocation ? `（所选：${conflict.sourceLocation}）` : ''}。{conflict.existing ? '旧入口可能共用最后一次本机保存；请选择继续本机版本，或从所选源文件创建独立副本。' : '项目列表中没有可直接打开的本机入口，请从所选源文件创建独立副本，分别保存和编辑。'}</p> : <p>{conflict.existing ? `“${conflict.title}”已在本机保存或打开。请选择继续已有工程，或把备份作为独立副本导入。` : `本机留有“${conflict.title}”的资料，但项目列表中没有可直接打开的入口。请将备份导入为独立副本，分别保存和编辑。`}</p>}
    {conflict.existing && <section><h3>{opening ? '继续本机保存版本' : '继续本机工程'}</h3><p>{conflict.existing.title} · 最近打开 {new Date(conflict.existing.lastOpenedAtMs).toLocaleString()}</p>{conflict.existingArchived && <p>这个入口已归档，打开后会恢复到“我的项目”。</p>}<button type="button" onClick={() => onChoose({ kind: 'open' })}>{opening ? '继续本机版本' : '打开已有工程'}</button></section>}
    <section className="project-import-conflict__copy"><h3>{opening ? '从所选源文件创建副本' : '从备份创建独立副本'}</h3><p>{opening ? '使用这个入口或文件夹中已保存的剧情和素材信息。本机共用的校订与试玩记录来源不明确，暂不带入；明确附带在此工程中的待恢复资料会保留。' : '副本的剧情、素材和校订记录独立保存，可以与本机工程分别编辑。'}</p><label>副本工程名称<input autoFocus aria-label="副本工程名称" maxLength={100} value={title} onChange={event => setTitle(event.target.value)} /></label><small>副本作为新作品管理；附带试玩记录保留为历史记录，需要在副本中重新试玩。原作品的玩家存档不与副本共用。</small><button type="button" className="studio-primary" disabled={!title.trim()} onClick={() => onChoose({ kind: 'copy', title: title.trim() })}>{opening ? '创建独立副本' : '导入独立副本'}</button></section>
    <footer><span>{opening ? '原工程、文件夹和本机记录会保留。' : '本机工程与所选备份文件保持原样。'}</span><button type="button" onClick={() => onChoose({ kind: 'cancel' })}>取消，返回项目</button></footer>
  </dialog>;
}
