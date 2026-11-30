import { useEffect, useMemo, useRef, useState } from "react";
import { PlayerAppearanceSettings } from "./PlayerAppearanceSettings";
import type { ImportPlayerFont } from "./PlayerFontWorkspace";
import type { CommitSkinImport } from "./PlayerSkinBundleTools";
import type { AssetLibraryReader } from "./asset-library-card";
import type { AppearanceLocation, StoryAppearanceSource } from './appearance-navigation';
import type { SkinScopedTakeMemory } from "./skin-scoped-transfer";
import { WorkspaceDialog } from "./WorkspaceDialog";
import { StudioIcon } from "./studio-icon";
import {
  GAL_SETTING_DEFINITIONS,
  GAL_SETTINGS_PLATFORMS,
  createGalSettingsDocument,
  resolveGalSettings,
  searchGalSettingDefinitions,
  type GalSettingDefinition,
  type GalSettingPath,
  type GalSettingScalar,
  type GalSettingsCatalogMode,
  type GalSettingsEdit,
  type GalSettingsEditLayer,
  type GalSettingsPlatform
} from "@world-studio/gal-settings";
import {
  createProjectService,
  executeProjectCommand,
  redoProject,
  undoProject,
  type CanonicalProject,
  type ProjectServiceState
} from "@world-studio/project-domain";

export type SettingsSaveStatus = "loading" | "migrating" | "readonly" | "blocked" | "conflict" | "unavailable" | "unsaved" | "dirty" | "saving" | "autosaving" | "saved" | "autosaved" | "restored" | "degraded" | "error";

export interface SettingsWorkspaceProps {
  readonly appearanceLocation?: AppearanceLocation | undefined;
  readonly onImportSkin?: CommitSkinImport;
  readonly onOpenStorySource?: (source: StoryAppearanceSource) => boolean;
  readonly skinTakeMemory?: SkinScopedTakeMemory;
  readonly assetReader?: AssetLibraryReader | null;
  readonly onOpenAssets?: () => void;
  readonly onImportFont?: ImportPlayerFont;
  readonly onDraftChange?: (dirty: boolean) => void;
  readonly project: CanonicalProject;
  readonly saveStatus: SettingsSaveStatus;
  readonly saveDetail?: string;
  readonly onProjectChange: (project: CanonicalProject) => void;
  readonly onSave: () => void;
  readonly onClose: () => void;
}

type DraftEdit = Extract<GalSettingsEdit, { readonly type: "set" }> | Extract<GalSettingsEdit, { readonly type: "reset" }>;
type SettingsLayerId = "project" | GalSettingsPlatform;
interface ParameterScope {
  mode: GalSettingsCatalogMode;
  layerId: SettingsLayerId;
  previewPlatform: GalSettingsPlatform;
}
const LAYER_LABELS: Readonly<Record<SettingsLayerId, string>> = { project: "项目", web: "Web", windows: "Windows", android: "Android" };
const MODE_LABELS: Readonly<Record<GalSettingsCatalogMode, string>> = { basic: "基础", advanced: "高级" };
const SCOPE_LAYERS: Readonly<Record<GalSettingsCatalogMode, readonly SettingsLayerId[]>> = {
  basic: ["project", "web"], advanced: ["project", "web", "windows", "android"],
};

const SECTION_LABELS = {
  display: "显示与平台",
  text: "文本与消息窗",
  advance: "推进",
  history: "历史记录",
  audio: "音频",
  stage: "舞台默认策略",
  choice: "选项展示",
  ui: "界面展示",
  input: "输入",
  accessibility: "无障碍"
} as const;

const SOURCE_LABELS = {
  default: "默认值",
  project: "项目值",
  windows: "Windows 覆盖",
  web: "Web 覆盖",
  android: "Android 覆盖"
} as const;

const OPTION_LABELS: Readonly<Record<string, string>> = {
  landscape: "横屏",
  portrait: "竖屏",
  adaptive: "自适应",
  none: "不额外避让",
  system: "跟随系统安全区",
  low: "低",
  balanced: "均衡",
  high: "高",
  typewriter: "逐字显示",
  instant: "立即显示",
  linear: "线性",
  "ease-in": "缓入",
  "ease-out": "缓出",
  "ease-in-out": "缓入缓出",
  vertical: "纵向",
  "responsive-grid": "响应式网格",
  adv: "ADV 对话框",
  nvl: "NVL 文本框",
  bubble: "气泡对话框"
};

function layerFromId(id: SettingsLayerId): GalSettingsEditLayer {
  return id === "project" ? { kind: "project" } : { kind: "platform", platform: id };
}

function layerOverride(project: CanonicalProject, id: SettingsLayerId) {
  return id === "project" ? project.settings.project : project.settings.platforms[id];
}

function overrideFact(project: CanonicalProject, id: SettingsLayerId, path: GalSettingPath): { readonly present: boolean; readonly value: GalSettingScalar | null } {
  const [section, field] = path.split(".") as [keyof ReturnType<typeof resolveGalSettings>["values"], string];
  const sectionValue = layerOverride(project, id)[section] as Record<string, GalSettingScalar> | undefined;
  const present = Object.prototype.hasOwnProperty.call(sectionValue ?? {}, field);
  return { present, value: present ? sectionValue?.[field] ?? null : null };
}

type ParameterValues = ReturnType<typeof resolveGalSettings>["values"];
const defaultParameterValues = resolveGalSettings(createGalSettingsDocument(), "web").values;

function parameterValue(values: ParameterValues, path: GalSettingPath): GalSettingScalar {
  const [section, field] = path.split(".") as [keyof ParameterValues, string];
  return (values[section] as Record<string, GalSettingScalar>)[field] as GalSettingScalar;
}

function parameterFacts(project: CanonicalProject, layer: SettingsLayerId, resolved: ReturnType<typeof resolveGalSettings>, path: GalSettingPath, draft: DraftEdit | undefined) {
  const override = overrideFact(project, layer, path);
  const initial = parameterValue(defaultParameterValues, path);
  const inherited = layer === "project" ? initial : overrideFact(project, "project", path).value ?? initial;
  const current = override.value ?? inherited;
  return { override, inherited, current, effective: parameterValue(resolved.values, path), source: resolved.sources[path],
    value: draft?.type === "set" ? draft.value : draft?.type === "reset" ? inherited : current };
}

function draftKey(layer: SettingsLayerId, path: GalSettingPath): string {
  return `${layer}:${path}`;
}

function unitLabel(definition: GalSettingDefinition): string {
  if (definition.control.kind !== "number" || definition.control.unit === undefined) return "";
  if (definition.control.unit === "characters-per-second") return "字/秒";
  if (definition.control.unit === "ratio") return "×";
  return definition.control.unit;
}

function formatParameterValue(definition: GalSettingDefinition, value: GalSettingScalar) {
  if (typeof value === "boolean") return value ? "开启" : "关闭";
  if (typeof value === "string") return OPTION_LABELS[value] ?? value;
  return [value, unitLabel(definition)].filter(part => part !== "").join(" ");
}

function ParameterDetailDialog({ definition, layer, platform, facts, draft, onDiscard, onReset, onClose }: {
  definition: GalSettingDefinition;
  layer: SettingsLayerId;
  platform: GalSettingsPlatform;
  facts: ReturnType<typeof parameterFacts>;
  draft: DraftEdit | undefined;
  onDiscard: () => void;
  onReset: () => void;
  onClose: () => void;
}) {
  return <WorkspaceDialog title={definition.label.zhHans} location={`${LAYER_LABELS[layer]}层 · 参数详情`} className="parameter-detail-dialog" onClose={onClose}>
    <div className="parameter-detail-content">
      <p>{definition.description.zhHans}</p>
      <dl>
        <div><dt>当前{LAYER_LABELS[layer]}层的值</dt><dd>{formatParameterValue(definition, facts.current)}</dd></div>
        <div><dt>{LAYER_LABELS[platform]} 当前生效值</dt><dd>{formatParameterValue(definition, facts.effective)} <small>{SOURCE_LABELS[facts.source]}</small></dd></div>
        <div><dt>{layer === "project" ? "默认值" : "继承项目值"}</dt><dd>{formatParameterValue(definition, facts.inherited)}</dd></div>
        <div><dt>待应用修改</dt><dd>{draft ? formatParameterValue(definition, facts.value) : "无"}</dd></div>
      </dl>
      <footer>
        <button type="button" disabled={!draft} onClick={onDiscard}>放弃这项草稿</button>
        <button type="button" disabled={!facts.override.present || draft?.type === "reset"} onClick={onReset}>{layer === "project" ? "恢复默认" : "恢复继承"}</button>
        <button type="button" className="studio-primary" onClick={onClose}>完成</button>
      </footer>
    </div>
  </WorkspaceDialog>;
}

function saveStatusLabel(status: SettingsSaveStatus): string {
  if (status === "saving") return "正在保存工程…";
  if (status === "autosaving") return "正在自动保存…";
  if (status === "saved") return "工程已保存";
  if (status === "autosaved") return "工程已自动保存";
  if (status === "dirty") return "有未保存设置";
  if (status === "conflict") return "保存冲突，未覆盖远端版本";
  if (status === "readonly" || status === "blocked") return "当前工程只读";
  if (status === "unavailable") return "本地保存不可用";
  if (status === "loading") return "正在校验工程存储…";
  if (status === "error") return "保存失败，源工程未被覆盖";
  if (status === "restored") return "工程已恢复";
  if (status === "degraded") return "保存遇到问题，请查看提示。";
  return "修改后请保存工程";
}

function ParameterScopeDialog({ scope, hasDrafts, onApply, onClose }: {
  scope: ParameterScope;
  hasDrafts: boolean;
  onApply(scope: ParameterScope): void;
  onClose(): void;
}) {
  const [draft, setDraft] = useState(scope);
  const changed = draft.mode !== scope.mode || draft.layerId !== scope.layerId || draft.previewPlatform !== scope.previewPlatform;
  const chooseMode = (mode: GalSettingsCatalogMode) => {
    setDraft(current => mode === "advanced" ? { ...current, mode } : {
      mode, layerId: current.layerId === "web" ? "web" : "project", previewPlatform: "web",
    });
  };
  return <WorkspaceDialog title="参数范围" location={`当前 · ${LAYER_LABELS[scope.layerId]} · ${MODE_LABELS[scope.mode]}`}
    className="parameter-scope-dialog" onClose={onClose}>
    <form className="parameter-scope-form" onSubmit={event => { event.preventDefault(); if (changed) onApply(draft); }}>
      <div className="parameter-scope-fields">
        <fieldset>
          <legend>显示哪些参数</legend>
          <div className="settings-mode-switch" role="radiogroup" aria-label="设置复杂度">
            {(["basic", "advanced"] as const).map(candidate => <button key={candidate} type="button" role="radio"
              aria-checked={draft.mode === candidate} className={draft.mode === candidate ? "is-active" : ""}
              disabled={hasDrafts && candidate !== draft.mode} onClick={() => chooseMode(candidate)}>{MODE_LABELS[candidate]}</button>)}
          </div>
          {hasDrafts && <small>应用或放弃参数草稿后，可切换基础和高级。</small>}
        </fieldset>
        <fieldset>
          <legend>设置作用层</legend>
          <div className="settings-layer-switch" role="radiogroup" aria-label="设置作用层">
            {SCOPE_LAYERS[draft.mode].map(candidate => <button key={candidate} type="button" role="radio"
              aria-checked={draft.layerId === candidate} className={draft.layerId === candidate ? "is-active" : ""}
              onClick={() => setDraft(current => ({ ...current, layerId: candidate, previewPlatform: candidate === "project" ? current.previewPlatform : candidate }))}>{LAYER_LABELS[candidate]}</button>)}
          </div>
        </fieldset>
        {draft.layerId === "project" && draft.mode === "advanced" && <label className="parameter-scope-preview">来源预览
          <select value={draft.previewPlatform} onChange={event => setDraft(current => ({ ...current, previewPlatform: event.target.value as GalSettingsPlatform }))}>
            {GAL_SETTINGS_PLATFORMS.map(platform => <option key={platform} value={platform}>{LAYER_LABELS[platform]}</option>)}
          </select>
          <small>查看所选平台的最终生效值。编辑时写入项目层。</small>
        </label>}
      </div>
      <footer>
        <button type="button" onClick={onClose}>取消</button>
        <button type="submit" className="studio-primary" disabled={!changed}>切换范围</button>
      </footer>
    </form>
  </WorkspaceDialog>;
}

export function SettingsWorkspace({ project, saveStatus, saveDetail, onProjectChange, onSave, onClose, onDraftChange, assetReader = null, onOpenAssets, onImportFont, onImportSkin, appearanceLocation, onOpenStorySource, skinTakeMemory }: SettingsWorkspaceProps) {
  const [service, setService] = useState<ProjectServiceState>(() => createProjectService(project));
  const [view, setView] = useState<"appearance" | "parameters">("appearance");
  useEffect(() => { if (appearanceLocation) setView('appearance'); }, [appearanceLocation]);
  const [scope, setScope] = useState<ParameterScope>({ mode: "basic", layerId: "project", previewPlatform: "web" });
  const { mode, layerId, previewPlatform } = scope;
  const [query, setQuery] = useState("");
  const [section, setSection] = useState<"all" | keyof typeof SECTION_LABELS>("display");
  const [drafts, setDrafts] = useState<Readonly<Record<string, DraftEdit>>>({});
  const [parameterDialog, setParameterDialog] = useState<"scope" | "actions" | GalSettingDefinition | null>(null);
  const [resetRequested, setResetRequested] = useState(false);
  const [appearanceDirty, setAppearanceDirty] = useState(false);
  const [message, setMessage] = useState("");
  const [errorPath, setErrorPath] = useState<string | null>(null);
  const commandSerial = useRef(0);
  const parameterContent = useRef<HTMLDivElement>(null);
  const searchEntry = useRef<HTMLInputElement>(null);
  const parameterOrigin = useRef<HTMLButtonElement>(null);
  const resetOrigin = useRef<HTMLButtonElement>(null);
  const parameterUndoEntry = useRef<HTMLButtonElement>(null);
  const searching = query.trim().length > 0;
  useEffect(() => { onDraftChange?.(appearanceDirty || Object.keys(drafts).length > 0); }, [appearanceDirty, drafts, onDraftChange]);
  useEffect(() => () => onDraftChange?.(false), [onDraftChange]);

  useEffect(() => {
    if (service.project.manifest.projectId === project.manifest.projectId) return;
    setService(createProjectService(project));
    setDrafts({});
    setMessage("已切换工程，设置事务从新工程重新开始。");
  }, [project, service.project.manifest.projectId]);
  useEffect(() => { setService(current => JSON.stringify(current.project.assets) === JSON.stringify(project.assets) ? current : { ...current, project: { ...current.project, assets: project.assets } }); }, [project.assets]);

  const activePlatform = layerId === "project" ? previewPlatform : layerId;
  const resolved = useMemo(() => resolveGalSettings(service.project.settings, activePlatform), [activePlatform, service.project.settings]);
  const definitions = useMemo(() => searchGalSettingDefinitions(query, {
    mode,
    ...(searching || section === "all" ? {} : { section })
  }), [mode, query, searching, section]);
  const activeOverrideCount = GAL_SETTING_DEFINITIONS.filter((definition) => overrideFact(service.project, layerId, definition.path).present).length;
  const activeDrafts = Object.entries(drafts).filter(([key]) => key.startsWith(`${layerId}:`));
  const draftCount = Object.keys(drafts).length;
  const resetTitle = layerId === "project" ? "恢复项目默认" : "恢复平台继承";
  const saveNeedsAttention = ["error", "conflict", "blocked", "unavailable", "degraded"].includes(saveStatus);
  const showSaveStatus = saveNeedsAttention || ["saving", "autosaving", "saved", "autosaved"].includes(saveStatus);
  const parameterStatus = draftCount > 0 && errorPath === null ? `${draftCount} 项参数待应用`
    : errorPath !== null || !showSaveStatus ? message : "";
  const saveLabel = saveStatusLabel(saveStatus);
  const persistenceStatus = `${saveLabel}${saveDetail !== undefined && (mode === "advanced" || saveNeedsAttention) ? ` · ${saveDetail}` : ""}`;
  const revisionStatus = mode === "advanced" ? `ChangeSet r${service.revision}${errorPath ? ` · ${errorPath}` : ""}` : "";
  const detail = parameterDialog && typeof parameterDialog === "object" ? parameterDialog : null;
  const detailDraft = detail ? drafts[draftKey(layerId, detail.path)] : undefined;

  const updateQuery = (next: string) => {
    setQuery(next);
    if (parameterContent.current) parameterContent.current.scrollTop = 0;
  };
  const openParameterDialog = (dialog: "scope" | "actions" | GalSettingDefinition, entry: HTMLButtonElement) => {
    parameterOrigin.current = entry;
    setParameterDialog(dialog);
  };
  const closeParameterDialog = () => {
    setParameterDialog(null);
    requestAnimationFrame(() => parameterOrigin.current?.focus({ preventScroll: true }));
  };
  const closeReset = () => {
    setResetRequested(false);
    requestAnimationFrame(() => (resetOrigin.current?.disabled ? parameterUndoEntry.current : resetOrigin.current)?.focus({ preventScroll: true }));
  };

  const stageSet = (path: GalSettingPath, value: GalSettingScalar) => {
    setDrafts((current) => ({ ...current, [draftKey(layerId, path)]: { type: "set", path, value } as DraftEdit }));
    setErrorPath(null);
    setMessage("修改尚未应用；点击这个分区的“应用修改”后再保存工程。");
  };
  const stageReset = (path: GalSettingPath) => {
    setDrafts((current) => ({ ...current, [draftKey(layerId, path)]: { type: "reset", path } as DraftEdit }));
    setErrorPath(null);
    setMessage(layerId === "project" ? "已暂存恢复默认；应用后删除项目覆盖。" : "已暂存恢复继承；应用后删除当前平台覆盖。");
  };
  const discardDraft = (path: GalSettingPath) => {
    setDrafts((current) => Object.fromEntries(Object.entries(current).filter(([key]) => key !== draftKey(layerId, path))));
    setErrorPath(null);
    setMessage("已放弃这项尚未提交的修改。");
  };
  const commit = (edits: readonly GalSettingsEdit[], label: string) => {
    const result = executeProjectCommand(service, {
      commandId: `command_settings_ui_${++commandSerial.current}`,
      expectedRevision: service.revision,
      kind: "settings.edit",
      layer: layerFromId(layerId),
      edits
    });
    if (!result.ok) {
      setErrorPath(result.error.path ?? null);
      setMessage(mode === "advanced" ? `${result.error.code}：${result.error.message}` : result.error.message);
      return false;
    }
    setService(result.state);
    onProjectChange(result.state.project);
    setErrorPath(null);
    setMessage(`${label}已应用，等待保存工程。`);
    return true;
  };
  const applyDraftEdits = (edits: readonly GalSettingsEdit[], label: string) => {
    if (edits.length === 0 || !commit(edits, label)) return;
    const paths = new Set(edits.map((edit) => draftKey(layerId, edit.path)));
    setDrafts((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !paths.has(key))));
  };
  const applySection = (targetSection: keyof typeof SECTION_LABELS) => applyDraftEdits(GAL_SETTING_DEFINITIONS
    .filter((definition) => definition.section === targetSection)
    .flatMap((definition) => drafts[draftKey(layerId, definition.path)] ?? []), SECTION_LABELS[targetSection]);
  const resetLayer = () => {
    const edits = GAL_SETTING_DEFINITIONS
      .filter((definition) => overrideFact(service.project, layerId, definition.path).present)
      .map((definition) => ({ type: "reset", path: definition.path }) as GalSettingsEdit);
    if (edits.length === 0) {
      setMessage("当前层没有覆盖值，不会创建空 revision。");
      return;
    }
    if (!commit(edits, layerId === "project" ? "项目层恢复默认" : `${layerId} 恢复继承`)) return;
    setDrafts((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !key.startsWith(`${layerId}:`))));
  };
  const undo = () => {
    const next = undoProject(service);
    if (next === service) return;
    setService(next);
    setDrafts({});
    setErrorPath(null);
    setMessage("已撤销参数修改，等待保存工程。");
    onProjectChange(next.project);
  };
  const redo = () => {
    const next = redoProject(service);
    if (next === service) return;
    setService(next);
    setDrafts({});
    setErrorPath(null);
    setMessage("已重做参数修改，等待保存工程。");
    onProjectChange(next.project);
  };

  const grouped = Object.entries(SECTION_LABELS).flatMap(([sectionId, label]) => {
    const items = definitions.filter((definition) => definition.section === sectionId);
    return items.length === 0 ? [] : [{ id: sectionId as keyof typeof SECTION_LABELS, label, items }];
  });

  return (
    <section className="settings-workspace" data-settings-view={view} aria-labelledby="settings-heading">
      <div className="settings-workspace-top">
      <header className="settings-workspace__hero">
        <div>
          <p className="eyebrow">GAME APPEARANCE</p>
          <h2 id="settings-heading">游戏外观与体验</h2>
          <p>设置玩家看到的文字、消息窗、舞台和操作方式。</p>
        </div>
        <div className="settings-workspace__hero-actions">
          <button type="button" className="settings-secondary" onClick={onClose} disabled={appearanceDirty || Object.keys(drafts).length > 0}>返回创作</button>
          <button type="button" className="settings-save" onClick={onSave} disabled={appearanceDirty || Object.keys(drafts).length > 0 || ["saving", "autosaving", "loading", "readonly", "blocked", "unavailable"].includes(saveStatus)}>保存工程</button>
        </div>
      </header>
      <nav className="settings-view-tabs" aria-label="外观与参数" role="tablist" onKeyDown={event => {
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
        event.preventDefault();
        const next = event.currentTarget.querySelector<HTMLButtonElement>(`#${event.key === "Home" ? "appearance" : event.key === "End" ? "parameters" : view === "appearance" ? "parameters" : "appearance"}-tab`);
        if (next && !next.disabled) { next.click(); next.focus(); }
      }}>
        <button type="button" role="tab" id="appearance-tab" tabIndex={view === "appearance" ? 0 : -1} aria-controls="appearance-panel" aria-selected={view === "appearance"} disabled={view !== "appearance" && Object.keys(drafts).length > 0} onClick={() => setView("appearance")}>界面设计</button>
        <button type="button" role="tab" id="parameters-tab" tabIndex={view === "parameters" ? 0 : -1} aria-controls="parameters-panel" aria-selected={view === "parameters"} disabled={view !== "parameters" && appearanceDirty} onClick={() => setView("parameters")}>游戏参数</button>
        <small>{appearanceDirty || Object.keys(drafts).length > 0 ? "先应用或放弃当前修改，再切换。" : view === "appearance" ? "调整玩家看到的页面、字体和皮肤" : "调整阅读、声音和操作规则"}</small>
      </nav>
      </div>
      <div className="settings-tab-panel settings-tab-panel--appearance" role="tabpanel" id="appearance-panel" aria-labelledby="appearance-tab" hidden={view !== "appearance"}>
      <PlayerAppearanceSettings location={appearanceLocation} onOpenStorySource={onOpenStorySource} skinTakeMemory={skinTakeMemory} key={service.project.manifest.projectId} reader={assetReader} onImportFont={!["readonly", "blocked", "conflict", "unavailable"].includes(saveStatus) ? onImportFont : undefined} onImportSkin={onImportSkin && !["readonly", "blocked", "conflict", "unavailable"].includes(saveStatus) ? async (plan, signal) => { const next = await onImportSkin(plan, signal); setService(createProjectService(next)); return next; } : undefined} {...(onOpenAssets ? { onOpenAssets } : {})} project={service.project} onDirtyChange={setAppearanceDirty} onChange={next => {
        setService(createProjectService(next)); onProjectChange(next);
      }} />
      </div>
      <div className="settings-tab-panel settings-tab-panel--parameters" role="tabpanel" id="parameters-panel" aria-labelledby="parameters-tab" hidden={view !== "parameters"}>
      <div className="settings-parameter-tools">
      <div className="settings-command-bar">
        <label className="settings-search">
          <span className="sr-only">搜索项目设置</span>
          <input ref={searchEntry} type="search" value={query} placeholder="搜索全部参数…" onChange={(event) => updateQuery(event.target.value)} />
        </label>
        <select aria-label="设置分区" disabled={searching} value={searching ? "all" : section} onChange={(event) => {
          setSection(event.target.value as typeof section);
          if (parameterContent.current) parameterContent.current.scrollTop = 0;
        }}>
          <option value="all">全部分区</option>
          {Object.entries(SECTION_LABELS).map(([id, label]) => <option value={id} key={id}>{label}</option>)}
        </select>
        <button type="button" className="settings-scope-trigger" aria-label="参数范围" aria-haspopup="dialog" onClick={event => openParameterDialog("scope", event.currentTarget)}>
          <StudioIcon name="settings" /><span>参数范围</span><small>{LAYER_LABELS[layerId]} · {MODE_LABELS[mode]}</small>
        </button>
      </div>
      </div>

      <div ref={parameterContent} className="settings-parameter-content">
      <div className="settings-results-summary"><span>{definitions.length} 项参数</span><span>正在编辑{LAYER_LABELS[layerId]}层{layerId === "project" && ` · 对照 ${LAYER_LABELS[activePlatform]} 生效值`}</span></div>
      <div className="settings-sections">
        {grouped.length === 0 ? <div className="settings-empty"><strong role="status">没有匹配的设置</strong>
          {searching ? <button type="button" onClick={() => { updateQuery(""); searchEntry.current?.focus({ preventScroll: true }); }}>清除搜索</button> : <button type="button" onClick={() => setSection("all")}>查看全部分区</button>}
        </div> : grouped.map((group) => {
          const pendingCount = activeDrafts.filter(([, draft]) => draft.path.startsWith(`${group.id}.`)).length;
          return <section className="settings-section" aria-labelledby={`settings-section-${group.id}`} key={group.id}>
            <header><h3 id={`settings-section-${group.id}`}>{group.label}</h3><button type="button" className="studio-primary" onClick={() => applySection(group.id)} disabled={pendingCount === 0}>应用修改{pendingCount === 0 ? "" : ` · ${pendingCount}`}</button></header>
            <div className="settings-card-grid">{group.items.map((definition) => {
              const draft = drafts[draftKey(layerId, definition.path)];
              const { override, value, effective, source } = parameterFacts(service.project, layerId, resolved, definition.path, draft);
              const hasPlatformOverride = layerId === "project" && source === activePlatform;
              return <article className={`settings-card${draft ? " is-dirty" : ""}${override.present ? " is-overridden" : ""}`} data-setting-path={definition.path} key={definition.path}>
                <div className="settings-card__heading">
                  <div><strong>{definition.label.zhHans}</strong>{mode === "advanced" && <code title={definition.path}>{definition.path}</code>}</div>
                  <div className="settings-card__badges">
                    <span className={`settings-source settings-source--${source}`}>{SOURCE_LABELS[source]}</span>
                    {draft ? <span className="settings-draft-marker">{draft.type === "reset" ? "待恢复" : "待应用"}</span> : hasPlatformOverride && <small>{formatParameterValue(definition, effective)}</small>}
                  </div>
                </div>
                <div className="settings-control">
                  {definition.control.kind === "boolean" ? <label className="settings-toggle"><input type="checkbox" aria-label={definition.label.zhHans} checked={Boolean(value)} onChange={(event) => stageSet(definition.path, event.target.checked)} /><span aria-hidden="true" /><b>{Boolean(value) ? "开启" : "关闭"}</b></label>
                    : definition.control.kind === "select" ? <select aria-label={definition.label.zhHans} value={String(value)} onChange={(event) => stageSet(definition.path, event.target.value as GalSettingScalar)}>{definition.control.options.map((option) => <option value={option} key={option}>{OPTION_LABELS[option] ?? option}</option>)}</select>
                    : <label className="settings-number"><input aria-label={definition.label.zhHans} type="number" min={definition.control.minimum} max={definition.control.maximum} step={definition.control.step} value={Number(value)} onChange={(event) => { if (Number.isFinite(event.target.valueAsNumber)) stageSet(definition.path, event.target.valueAsNumber); }} /><span>{unitLabel(definition)}</span></label>}
                </div>
                <button type="button" className="settings-detail-trigger" aria-label={`参数详情：${definition.label.zhHans}`}
                  aria-haspopup="dialog" onClick={event => openParameterDialog(definition, event.currentTarget)}>详情</button>
              </article>;
            })}</div>
          </section>;
        })}
      </div>
      </div>
      <div className="settings-parameter-footer" data-error={errorPath !== null || saveNeedsAttention}>
        <div className={`settings-feedback settings-feedback--${saveStatus}`} role={errorPath !== null || saveNeedsAttention ? "alert" : "status"} aria-live="polite">
          <div className="settings-parameter-status" tabIndex={errorPath !== null || saveNeedsAttention ? 0 : undefined}>
            <strong>{parameterStatus || saveLabel}</strong>
            {(parameterStatus || persistenceStatus !== saveLabel || revisionStatus) && <small>{persistenceStatus}{revisionStatus && ` · ${revisionStatus}`}</small>}
          </div>
        </div>
        <div className="settings-history-actions" role="group" aria-label="参数草稿和历史">
          <button type="button" className="settings-actions-trigger" aria-haspopup="dialog" onClick={event => openParameterDialog("actions", event.currentTarget)}>参数操作</button>
          <button type="button" className="studio-primary" disabled={activeDrafts.length === 0} onClick={() => applyDraftEdits(activeDrafts.map(([, edit]) => edit), "当前层参数")}>应用本层草稿</button>
        </div>
      </div>
      {parameterDialog === "scope" && <ParameterScopeDialog scope={scope} hasDrafts={draftCount > 0}
        onApply={next => { setScope(next); setErrorPath(null); setMessage(""); closeParameterDialog(); }}
        onClose={closeParameterDialog} />}
      {detail && <ParameterDetailDialog definition={detail} layer={layerId} platform={activePlatform} draft={detailDraft}
        facts={parameterFacts(service.project, layerId, resolved, detail.path, detailDraft)} onClose={closeParameterDialog}
        onDiscard={() => { discardDraft(detail.path); closeParameterDialog(); }} onReset={() => { stageReset(detail.path); closeParameterDialog(); }} />}
      {parameterDialog === "actions" && <WorkspaceDialog title="参数操作" location={`${LAYER_LABELS[layerId]} · ${MODE_LABELS[mode]}`}
        className="parameter-actions-dialog" onClose={closeParameterDialog}>
        <div className="parameter-actions-content">
          <p className="settings-layer-summary">{activeOverrideCount} 当前层覆盖 · {activeDrafts.length} 待应用</p>
          <small>{persistenceStatus}{revisionStatus && ` · ${revisionStatus}`}</small>
          <div className="parameter-actions-grid">
            <button type="button" disabled={draftCount === 0} onClick={() => {
              setDrafts({}); setErrorPath(null); setMessage("已放弃参数草稿，工程未更改。"); closeParameterDialog();
            }}>放弃参数草稿</button>
            <button type="button" ref={parameterUndoEntry} onClick={undo} disabled={service.undoStack.length === 0}>撤销参数修改</button>
            <button type="button" onClick={redo} disabled={service.redoStack.length === 0}>重做参数修改</button>
            <button type="button" ref={resetOrigin} aria-haspopup="dialog" onClick={() => setResetRequested(true)} disabled={activeOverrideCount === 0}>{resetTitle}</button>
          </div>
        </div>
      </WorkspaceDialog>}
      {resetRequested && <WorkspaceDialog title={resetTitle} className="parameter-reset-dialog" onClose={closeReset}>
        <p>{layerId === "project" ? "将当前项目层的参数恢复到默认值。" : `将 ${layerId === "web" ? "Web" : layerId === "windows" ? "Windows" : "Android"} 层改为继承项目参数。`}这会清除当前层的 {activeOverrideCount} 项覆盖，可用「撤销」恢复。</p>
        {activeDrafts.length > 0 && <p>当前层的 {activeDrafts.length} 项未应用修改也会被放弃。</p>}
        <footer><button type="button" onClick={closeReset}>取消</button><button type="button" className="studio-primary" onClick={() => { resetLayer(); closeReset(); }}>确认恢复</button></footer>
      </WorkspaceDialog>}
      </div>
    </section>
  );
}
