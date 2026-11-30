import { useState } from "react";
import { StudioIcon } from "./studio-icon";
import { WorkspaceDialog } from "./WorkspaceDialog";

export function ProjectMenu({ title, disabled, blockedReason, onStructure, onHome, onExport, onBackups, backupsDisabled = false }: {
  readonly title: string;
  readonly disabled: boolean;
  readonly blockedReason?: string;
  readonly onStructure: () => void | Promise<void>;
  readonly onHome?: () => void | Promise<void>;
  readonly onExport?: () => void | Promise<void>;
  readonly onBackups?: () => void;
  readonly backupsDisabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (action: () => void | Promise<void>) => {
    setWorking(true); setError(null);
    try { await action(); setOpen(false); }
    catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)); }
    finally { setWorking(false); }
  };
  return <div className="project-switcher">
    <h1 aria-label={title}><button type="button" className="project-menu-trigger" aria-label="项目菜单" aria-haspopup="dialog" title={title} onClick={() => { setError(null); setOpen(true); }}><span>{title}</span><StudioIcon name="chevron" /></button></h1>
    {open && <WorkspaceDialog title="项目操作" location={title} className="project-menu-dialog" blocked={working} blockedReason="正在完成项目操作" onClose={() => setOpen(false)}>
      <div className="project-switcher__panel">
        {onHome && <button type="button" disabled={disabled || working} onClick={() => void run(onHome)}><span className="project-menu-icon" data-color="blue"><StudioIcon name="folder" /></span><span>所有项目<small>保存并返回项目列表</small></span><StudioIcon name="arrow" /></button>}
        <button type="button" disabled={disabled || working} onClick={() => void run(onStructure)}><span className="project-menu-icon" data-color="violet"><StudioIcon name="story" /></span><span>章节与角色<small>管理场景、角色和变量</small></span></button>
        {onExport && <button type="button" disabled={disabled || working} onClick={() => void run(onExport)}><span className="project-menu-icon" data-color="teal"><StudioIcon name="import" /></span><span>导出工程 ZIP<small>用于备份或在另一台电脑继续创作</small></span></button>}
        {onBackups && <button type="button" disabled={working || backupsDisabled} onClick={() => { setOpen(false); onBackups(); }}><span className="project-menu-icon" data-color="amber"><StudioIcon name="checks" /></span><span>备份与恢复<small>查看本机保存的历史版本</small></span></button>}
        {working ? <p role="status">正在保存项目…</p> : disabled ? <p className="project-switcher__hint">{blockedReason ?? "请先应用或放弃当前输入，再切换项目。"}</p> : null}
        {error && <p className="project-switcher__error" role="alert">{error}</p>}
      </div>
    </WorkspaceDialog>}
  </div>;
}
