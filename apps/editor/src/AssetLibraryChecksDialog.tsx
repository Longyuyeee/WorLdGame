import { useRef, useState } from "react";
import type { AssetIndex } from "@world-studio/project-persistence";
import { ASSET_KIND_LABELS } from "./asset-library-card";
import { formatBytes } from "./format-bytes";
import { assetInspectionPassed, PHASE_STATE_LABEL, type ProductionStorageStatus, type ProductionWorkspaceModel } from "./production-workspace";
import { StudioIcon } from "./studio-icon";
import { WorkspaceDialog } from "./WorkspaceDialog";
import "./styles/asset-library-checks.css";

type ChecksView = "overview" | "details";

export function AssetLibraryChecksDialog({ index, lifecycleRevision, model, storageStatus, onClose, onManage, onInspect }: {
  index: AssetIndex;
  lifecycleRevision: number;
  model: ProductionWorkspaceModel;
  storageStatus: ProductionStorageStatus;
  onClose: () => void;
  onManage: () => void;
  onInspect: (assetId: string) => void;
}) {
  const [view, setView] = useState<ChecksView>("overview");
  const body = useRef<HTMLDivElement>(null);
  const pending = index.assets.filter(entry => !assetInspectionPassed(entry));
  const canImport = storageStatus === "ready" || storageStatus === "success" || storageStatus === "cancelled";
  const summary = storageStatus === "loading" ? { title: "正在读取素材库", tone: "neutral" }
    : storageStatus === "importing" ? { title: "正在导入素材", tone: "neutral" }
    : storageStatus === "unavailable" || storageStatus === "error" ? { title: "素材状态暂不可用", tone: "attention" }
    : model.assetCount === 0 ? { title: "先导入素材", tone: "neutral" }
    : pending.length > 0 ? { title: "有素材待检查", tone: "attention" }
    : { title: "全部素材已通过文件检查", tone: "success" };

  const showView = (next: ChecksView) => {
    setView(next);
    if (body.current) body.current.scrollTop = 0;
  };

  return <WorkspaceDialog title="素材处理进度与检查" className="asset-checks-dialog" onClose={onClose}>
    <nav className="asset-checks-tabs" aria-label="素材检查视图">
      <button type="button" aria-pressed={view === "overview"} onClick={() => showView("overview")}>检查概览</button>
      <button type="button" aria-pressed={view === "details"} onClick={() => showView("details")}>处理明细</button>
    </nav>
    <div ref={body} className="asset-checks-content" role="region" aria-label={view === "overview" ? "检查概览" : "处理明细"} tabIndex={0}>
      {view === "overview" ? <div className="asset-checks-overview">
        <section className="asset-checks-summary" data-tone={summary.tone} aria-label="检查结果">
          <h3 aria-live="polite"><StudioIcon name="checks" />{summary.title}</h3>
          <dl>
            <div><dt>素材总数</dt><dd>{model.assetCount}</dd></div>
            <div><dt>已通过</dt><dd>{model.inspectedCount}</dd></div>
            <div><dt>待检查</dt><dd>{pending.length}</dd></div>
          </dl>
        </section>
        <section className="asset-checks-pending" aria-labelledby="asset-checks-pending-heading">
          <h3 id="asset-checks-pending-heading">待检查素材</h3>
          {pending.length === 0 ? <p>{model.assetCount === 0 ? "导入后可在这里查看文件检查结果。" : "当前没有待检查的素材。"}</p>
            : <ul>{pending.map(entry => <li key={entry.assetId}>
              <button type="button" aria-haspopup="dialog" onClick={() => onInspect(entry.assetId)}>
                <span><strong>{entry.displayName}</strong><small>{ASSET_KIND_LABELS[entry.kind]} · {entry.assetId}</small></span>
                <StudioIcon name="arrow" />
              </button>
            </li>)}</ul>}
        </section>
      </div> : <>
        <ol className="asset-checks-stages" aria-label="素材处理阶段">
          {model.phases.map(phase => <li key={phase.id} data-state={phase.state}>
            <div><strong>{phase.label}</strong><p>{phase.detail}</p></div>
            <span>{PHASE_STATE_LABEL[phase.state]}</span>
          </li>)}
        </ol>
        <p className="asset-checks-metrics">
          <span>Index r{index.indexRevision}</span><span>Lifecycle r{lifecycleRevision}</span>
          <span>{model.sourceCount} 项源文件 · {model.derivativeCount} 项衍生文件</span>
          <span>{model.dicingGroupCount} 个相似组 · 估算节省 {formatBytes(model.projectedSavingsBytes)}</span>
        </p>
      </>}
    </div>
    <footer className="asset-checks-actions">
      <button type="button" className="studio-primary" aria-haspopup="dialog" onClick={onManage}>
        {model.assetCount === 0 && canImport ? "导入素材" : "打开素材管理"}
      </button>
    </footer>
  </WorkspaceDialog>;
}
