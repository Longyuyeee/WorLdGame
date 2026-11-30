import { useId, useMemo, useRef, useState } from "react";
import { ProjectArchiveError, readWebSaveCompatibility, verifyWebSaveCompatibility, withoutWebSaveCompatibility, type CanonicalProject, type JsonObject } from "@world-studio/project-domain";
import type { BlobDigest } from "@world-studio/project-persistence";
import { importPortableProjectBundle } from "./portable-project-bundle";
import { WorkspaceDialog } from "./WorkspaceDialog";

export function WebSaveCompatibilitySettings({ project, dirty, onChange }: {
  project: CanonicalProject; dirty: boolean; onChange: (project: CanonicalProject) => void;
}) {
  const status = useMemo(() => readWebSaveCompatibility(project), [project]);
  const displayVersions = [...status.versions].sort((left, right) => left.localeCompare(right, "en", { numeric: true }));
  const currentProject = useRef(project); currentProject.current = project;
  const helpId = useId();
  const [feedback, setFeedback] = useState<{ state: "checking" | "verified" | "failed" | "cleared"; message: string }>();
  const busy = feedback?.state === "checking";
  const [open, setOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const statusLabel = status.status === "verified" ? "已核对" : status.status === "unchecked" ? "未核对" : "需要重新核对";
  const checkArchive = async (file: File) => {
    const captured = project;
    setFeedback({ state: "checking", message: "正在核对上一版工程和素材…" });
    try {
      if (file.size > 512 * 1024 * 1024) throw new Error("工程 ZIP 超过 512 MiB，请检查文件。");
      let previous: ReturnType<typeof importPortableProjectBundle>;
      try {
        previous = importPortableProjectBundle(new Uint8Array(await file.arrayBuffer()));
      } catch (error) {
        if (error instanceof ProjectArchiveError && error.code === "SIZE_LIMIT") throw new Error("上一版工程超出核对大小上限。");
        throw new Error("无法读取工程 ZIP。请重新选择从上一版项目菜单导出的完整工程 ZIP。");
      }
      for (const asset of previous.project.assets.assets) {
        const source = asset.source as JsonObject | undefined;
        const bytes = typeof source?.digest === "string" ? previous.blobs.get(source.digest as BlobDigest) : undefined;
        if (!bytes || bytes.byteLength !== source?.byteLength) throw new Error("上一版素材不完整，请使用项目菜单导出的完整工程 ZIP。");
      }
      const updated = verifyWebSaveCompatibility(captured, previous.project);
      if (currentProject.current !== captured) throw new Error("当前工程已变化，请重新核对上一版。");
      onChange(updated);
      setFeedback({ state: "verified", message: "核对通过。请保存工程并重新生成游戏，玩家就可以在新版继续旧档。" });
    } catch (error) {
      setFeedback({ state: "failed", message: error instanceof Error ? error.message : "工程 ZIP 无法核对，请检查完整性。" });
    }
  };
  return <>
    <button type="button" aria-haspopup="dialog" disabled={dirty} onClick={() => { setFeedback(undefined); setOpen(true); }}>旧版存档兼容 · {statusLabel}</button>
    {open && <WorkspaceDialog title="旧版存档兼容" className="publication-dialog publication-compatibility" blocked={busy}
      blockedReason="正在核对工程 ZIP" onClose={() => setOpen(false)}>
      <div className="publication-compatibility__status" data-status={status.status}><strong>存档兼容 · {statusLabel}</strong></div>
      <div className="publication-compatibility__body">
        <label className="publication-compatibility__source">
          <strong>上一版工程 ZIP</strong>
          <small id={helpId}>先在上一版应用发布信息，再从项目菜单导出完整工程 ZIP。</small>
          <input type="file" accept=".zip,application/zip" aria-label="核对上一版工程 ZIP" aria-describedby={helpId} disabled={dirty || busy}
            onChange={event => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (file) void checkArchive(file);
            }} />
        </label>
        <div className="publication-compatibility__feedback" data-state={feedback?.state}>
          <strong>本次核对</strong>
          <p role="status">{feedback?.message ?? (dirty ? "请先应用或放弃正在编辑的内容。" : "选择文件后会自动核对。")}</p>
        </div>
        {status.status === "verified" && <p>已核对版本 {displayVersions.join("、")}</p>}
        {(status.status === "stale" || status.status === "invalid") && <p>之前的核对已失效。请重新核对，或为玩家保留原版入口。</p>}
      </div>
      <footer className="publication-dialog-actions">
        <button type="button" aria-haspopup="dialog" disabled={busy} onClick={() => setRulesOpen(true)}>查看兼容规则</button>
        {status.status !== "unchecked" && <button type="button" disabled={busy || dirty} onClick={() => {
          onChange(withoutWebSaveCompatibility(project));
          setFeedback({ state: "cleared", message: "兼容核对已移除，请保存工程并重新生成游戏。" });
        }}>移除兼容核对</button>}
      </footer>
    </WorkspaceDialog>}
    {open && rulesOpen && <WorkspaceDialog title="存档兼容规则" closeLabel="返回" className="publication-dialog publication-compatibility-rules" onClose={() => setRulesOpen(false)}>
      <dl>
        <dt>版本更新</dt><dd>只改版本号时可以兼容旧档。正文、分支、设置、素材或发布名称有变化时，请为玩家保留原版入口。</dd>
        <dt>素材来源和致谢</dt><dd>内部来源台账不影响存档兼容。公开致谢属于作品内容，修改后可能需要重新核对。</dd>
        <dt>旧存档读取与覆盖</dt><dd>读取旧档会保留原槽位的文件。玩家继续保存时，仍需按原规则确认覆盖。</dd>
      </dl>
    </WorkspaceDialog>}
  </>;
}
