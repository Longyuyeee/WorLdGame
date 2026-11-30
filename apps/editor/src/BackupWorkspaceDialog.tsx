import { useState } from "react";
import { assetBackupRecordId, type ProjectBackup } from "@world-studio/project-persistence";
import { StudioIcon } from "./studio-icon";
import { WorkspaceDialog } from "./WorkspaceDialog";

export function BackupWorkspaceDialog({ projectTitle, revision, backups, linkedIds, loading, loadError, blocked, onRestore, onClose }: {
  projectTitle: string;
  revision: number;
  backups: readonly ProjectBackup[];
  linkedIds: readonly string[];
  loading: boolean;
  loadError: string | null;
  blocked: boolean;
  onRestore: (backup: ProjectBackup) => Promise<void>;
  onClose: () => void;
}) {
  const [selection, setSelection] = useState<ProjectBackup | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const includesAssets = (backup: ProjectBackup) => linkedIds.includes(assetBackupRecordId(backup.slot, backup.sourceStorageRevision));
  const confirm = async () => {
    if (!selection || blocked || restoring) return;
    setRestoring(true); setRestoreError(null);
    try { await onRestore(selection); onClose(); }
    catch (reason) { setRestoreError(reason instanceof Error ? reason.message : String(reason)); }
    finally { setRestoring(false); }
  };
  return <WorkspaceDialog title="备份与恢复" location={projectTitle} className="backup-workspace-dialog" blocked={restoring} blockedReason="正在恢复备份" onClose={onClose}>
    <p className="backup-summary">当前保存版本 s{revision}。恢复会创建新的工程版本。</p>
    {blocked && !restoring && <p className="backup-summary" role="status">请先处理未应用的编辑或等待保存完成，再恢复备份。</p>}
    {loading ? <p role="status">正在校验备份…</p> : loadError ? <p role="alert">{loadError}</p> : backups.length === 0 ? (
      <p className="backup-empty">完成第二次保存后，这里会出现第一份可恢复快照。</p>
    ) : <ul className="backup-workspace-list" aria-label="本机备份">{backups.map(backup => {
      const assets = includesAssets(backup);
      return <li key={assetBackupRecordId(backup.slot, backup.sourceStorageRevision)}>
        <span className="backup-version-icon" data-color={assets ? "teal" : "amber"}><StudioIcon name="checks" /></span>
        <div><strong>s{backup.sourceStorageRevision}</strong><small>{new Date(backup.createdAtMs).toLocaleString("zh-CN")}</small></div>
        <span className="backup-version-scope" data-assets={assets}>{assets ? "剧情与素材索引" : "仅剧情"}</span>
        <button type="button" disabled={blocked} aria-label={`查看备份 s${backup.sourceStorageRevision}`} onClick={() => { setRestoreError(null); setSelection(backup); }}>查看并恢复</button>
      </li>;
    })}</ul>}
    {selection && <WorkspaceDialog title={`恢复版本 s${selection.sourceStorageRevision}`} location={new Date(selection.createdAtMs).toLocaleString("zh-CN")}
      className="backup-confirm-dialog" onClose={() => setSelection(null)} blocked={restoring} blockedReason="正在恢复备份">
      <p>{includesAssets(selection) ? "将恢复该备份的剧情和素材索引。" : "这份旧备份仅恢复剧情，素材索引继续使用当前版本。"}恢复结果将保存为新版本，当前已保存的版本会进入轮换备份。</p>
      {restoring && <p role="status">正在恢复备份…</p>}
      {restoreError && <p role="alert">{restoreError}</p>}
      <footer><button type="button" disabled={restoring} onClick={() => setSelection(null)}>取消</button><button type="button" className="studio-primary" disabled={blocked || restoring} onClick={() => void confirm()}>确认恢复为新版本</button></footer>
    </WorkspaceDialog>}
  </WorkspaceDialog>;
}
