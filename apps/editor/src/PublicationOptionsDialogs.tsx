import { useState, type ComponentProps } from "react";
import type { CanonicalProject } from "@world-studio/project-domain";
import { AtlasExportSettings } from "./AtlasExportSettings";
import { atlasExportGroups, setAtlasExportGroups } from "./atlas-export";
import { losslessExportEnabled, setLosslessExport } from "./export-optimization";
import { nativeAtlasEnabled, setNativeAtlas } from "./native-atlas-export";
import { PublicationOptimizationReport, type OptimizationBuild } from "./PublicationOptimizationReport";
import { WorkspaceDialog } from "./WorkspaceDialog";
import { StudioIcon } from "./studio-icon";

interface DeliveryOptions {
  readonly includeProductionBundle: boolean;
  readonly includeReviewNotes: boolean;
  readonly includePlaytestProgress: boolean;
}

export function PublicationMaterialsDialog({ current, noteCount, progressCount, notesError, progressError, onApply, onClose }: {
  current: DeliveryOptions;
  noteCount: number;
  progressCount?: number | undefined;
  notesError: string;
  progressError?: string | undefined;
  onApply: (value: DeliveryOptions) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<DeliveryOptions>(() => ({
    includeProductionBundle: current.includeProductionBundle,
    includeReviewNotes: current.includeReviewNotes,
    includePlaytestProgress: current.includePlaytestProgress,
  }));
  return <WorkspaceDialog title="制作交付包" className="publication-dialog publication-options-dialog publication-option-workspace" onClose={onClose}
    initialFocusLabel="生成制作交付包">
    <div className="publication-dialog-form publication-option-content" role="region" aria-label="交付选项" tabIndex={0}>
      <label className="publication-option">
        <input type="checkbox" aria-label="生成制作交付包" checked={draft.includeProductionBundle} onChange={event => setDraft({ ...draft, includeProductionBundle: event.target.checked })} />
        <span><strong>同时生成制作交付包</strong><small>保留可编辑工程、游戏文件和交付清单。</small></span>
      </label>
      <fieldset className="publication-materials-options" disabled={!draft.includeProductionBundle}>
        <legend className="sr-only">随包附带的作者资料</legend>
        <label className="publication-option">
          <input type="checkbox" aria-label="附带校订记录" checked={draft.includeReviewNotes} onChange={event => setDraft({ ...draft, includeReviewNotes: event.target.checked })} />
          <span><strong>附带校订记录（{noteCount} 条）</strong><small role={draft.includeProductionBundle && draft.includeReviewNotes && notesError ? "alert" : undefined}>{notesError ? "校订记录暂不可完整导出，请到检查页核对原记录，或取消附带。" : "保留反馈、处理状态与原文位置。"}</small></span>
        </label>
        <label className="publication-option">
          <input type="checkbox" aria-label="附带试玩进度" checked={draft.includePlaytestProgress} disabled={progressCount === undefined} onChange={event => setDraft({ ...draft, includePlaytestProgress: event.target.checked })} />
          <span><strong>{progressCount === undefined ? "附带试玩进度" : `附带试玩进度（${progressCount} 条）`}</strong><small role={draft.includeProductionBundle && draft.includePlaytestProgress && progressError ? "alert" : undefined}>{progressError ? "试玩进度暂不可完整导出，请到检查页重试保存，或取消附带。" : progressCount === undefined ? "试玩进度暂不可用。" : "保留当前稿与旧稿的结局到达记录。"}</small></span>
        </label>
      </fieldset>
      <p className="publication-option-note">作者资料只会随制作交付包下载。</p>
    </div>
    <footer className="publication-dialog-actions"><button type="button" onClick={onClose}>取消</button><button type="button" className="studio-primary" onClick={() => onApply(draft)}>应用交付设置</button></footer>
  </WorkspaceDialog>;
}

type AtlasReader = ComponentProps<typeof AtlasExportSettings>["reader"];

function PublicationAtlasDialog({ project, reader, onConfirm, onClose }: {
  project: CanonicalProject;
  reader: AtlasReader;
  onConfirm: (project: CanonicalProject) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(project);
  const [help, setHelp] = useState(false);
  return <>
    <WorkspaceDialog title="Atlas 图集设置" className="publication-dialog publication-options-dialog publication-option-workspace publication-atlas-dialog" onClose={onClose}>
      <AtlasExportSettings project={draft} reader={reader} disabled={false} onChange={setDraft} />
      <footer className="publication-dialog-actions">
        <button type="button" className="publication-atlas-help-button" aria-haspopup="dialog" onClick={() => setHelp(true)}>图集说明</button>
        <button type="button" onClick={onClose}>取消</button>
        <button type="button" className="studio-primary" onClick={() => onConfirm(draft)}>确认图集设置</button>
      </footer>
    </WorkspaceDialog>
    {help && <WorkspaceDialog title="图集导出说明" className="publication-dialog publication-atlas-help-dialog" closeLabel="返回图集" onClose={() => setHelp(false)}>
      <dl>
        <dt>兼容普通纹理</dt><dd>关闭原生绘制时，生成只采用像素一致且更小的 PNG。重建文件不会复制元数据。</dd>
        <dt>原生图集与回退</dt><dd>生成时把图集和回退文件一起计入成本。若大小没有收益或图集缺失，游戏继续使用原素材。</dd>
      </dl>
    </WorkspaceDialog>}
  </>;
}

export function PublicationOptimizationDialog({ project, reader, build, onApply, onClose }: {
  project: CanonicalProject;
  reader: AtlasReader;
  build: OptimizationBuild | null;
  onApply: (value: CanonicalProject) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(project);
  const [panel, setPanel] = useState<"atlas" | "report" | null>(null);
  const png = losslessExportEnabled(draft), nativeAtlas = nativeAtlasEnabled(draft), groups = atlasExportGroups(draft);
  const dirty = png !== losslessExportEnabled(project) || nativeAtlas !== nativeAtlasEnabled(project) || JSON.stringify(groups) !== JSON.stringify(atlasExportGroups(project));
  return <WorkspaceDialog title="素材优化与高级交付设置" className="publication-dialog publication-options-dialog publication-option-workspace" onClose={onClose}>
    <div className="publication-dialog-form publication-option-content" role="region" aria-label="素材优化选项" tabIndex={0}>
      <label className="publication-option">
        <input type="checkbox" aria-label="安全 PNG 无损导出优化" checked={png} onChange={event => setDraft(setLosslessExport(draft, event.target.checked))} />
        <span><strong>安全 PNG 无损导出优化</strong><small>校验通过且文件变小时，使用优化结果。</small></span>
      </label>
      <div className="publication-option-entry">
        <span className="publication-tool__icon" data-tone="violet"><StudioIcon name="assets" /></span>
        <div><strong>Atlas 图集</strong><small>{groups.length === 0 ? "未选图集" : `已选 ${groups.length} 组`}{nativeAtlas ? " · 已启用原生绘制" : groups.length > 0 ? " · 兼容普通纹理" : ""}</small></div>
        <button type="button" aria-haspopup="dialog" onClick={() => setPanel("atlas")}>配置图集</button>
      </div>
      {build && <div className="publication-option-entry">
        <span className="publication-tool__icon" data-tone="teal"><StudioIcon name="checks" /></span>
        <div><strong>上次生成的优化报告</strong><small>查看实际采用和回退情况。</small></div>
        <button type="button" aria-haspopup="dialog" onClick={() => setPanel("report")}>查看优化报告</button>
      </div>}
      <p className="publication-option-note">生成时会核对当前图片，源工程保留原文件。</p>
    </div>
    <footer className="publication-dialog-actions">
      <button type="button" className="publication-reset-optimization" disabled={!nativeAtlas && !png && groups.length === 0} onClick={() => setDraft(setNativeAtlas(setAtlasExportGroups(setLosslessExport(draft, false), []), false))}>恢复原素材导出</button>
      <button type="button" onClick={onClose}>取消</button>
      <button type="button" className="studio-primary" disabled={!dirty} onClick={() => onApply(setNativeAtlas(setAtlasExportGroups(setLosslessExport(project, png), groups), nativeAtlas))}>应用素材优化设置</button>
    </footer>
    {panel === "atlas" && <PublicationAtlasDialog project={draft} reader={reader} onConfirm={next => { setDraft(next); setPanel(null); }} onClose={() => setPanel(null)} />}
    {panel === "report" && build && <PublicationOptimizationReport build={build} onClose={() => setPanel(null)} />}
  </WorkspaceDialog>;
}

