import { useEffect, useMemo, useRef, useState } from "react";
import { importLocalizationFile } from "./localization-file-client";
import type { CanonicalProject } from "@world-studio/project-domain";
import type {
  AssetIndex,
  AssetKind,
  AssetLifecycleManifest,
  LosslessDicingDiscoveryReport
} from "@world-studio/project-persistence";
import {
  assetInspectionPassed,
  createProductionWorkspaceModel,
  PHASE_STATE_LABEL,
  type ProductionStorageStatus
} from "./production-workspace";
import {
  addLocalizationTarget,
  localizationSourceEntries,
  targetLocales
} from "./localization-production";
import {
  applyLocalizationImport,
  encodeLocalizationCsv,
  localizationExchangeMatrix,
  previewLocalizationImport,
  type LocalizationImportPreview
} from "./localization-exchange";

import { AdditionalContentEditor } from "./AdditionalContentEditor";
import { TranslationEntryEditor } from "./TranslationEntryEditor";
import { MediaBindingEntryEditor } from "./MediaBindingEntryEditor";
import { AssetLibraryCard, type AssetLibraryReader } from "./asset-library-card";
import { AssetLibraryChecksDialog } from "./AssetLibraryChecksDialog";
import { StudioIcon } from './studio-icon';
import { productionLocationKey, type ProductionLocation } from './production-navigation';
import { useProductionTaskView } from './production-view-state';
import { LocalizationImportDialog, LocalizationLanguageDialog } from "./LocalizationDialogs";

interface ProductionWorkspaceProps {
  readonly onDraftChange?: ((dirty: boolean) => void) | undefined;
  readonly location?: ProductionLocation | undefined;
  readonly onBatchImport?: () => void;
  readonly reader?: AssetLibraryReader | null;
  readonly onOpenAsset?: (assetId: string, trigger: HTMLButtonElement) => void;
  readonly section?: "all" | "assets" | "localization" | "collections";
  readonly project: CanonicalProject;
  readonly index: AssetIndex;
  readonly lifecycle: AssetLifecycleManifest;
  readonly dicingReport: LosslessDicingDiscoveryReport | null;
  readonly storageStatus: ProductionStorageStatus;
  readonly onOpenPipeline: (origin?: HTMLButtonElement) => void;
  readonly onProjectChange: (project: CanonicalProject) => void;
}

const KIND_OPTIONS: readonly { readonly id: "all" | AssetKind; readonly label: string }[] = [
  { id: "all", label: "全部类型" },
  { id: "background", label: "背景" },
  { id: "character", label: "角色" },
  { id: "cg", label: "CG" },
  { id: "audio", label: "音频" },
  { id: "video", label: "视频" },
  { id: "font", label: "字体" },
  { id: "ui", label: "UI" },
  { id: "other", label: "其他" }
];
const libraryPageSize = 24;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function downloadLocalizationFile(data: BlobPart, type: string, fileName: string): void {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function ProductionWorkspace({
  project,
  index,
  lifecycle,
  dicingReport,
  storageStatus,
  onOpenPipeline,
  onProjectChange,
  section = "all",
  reader = null,
  onOpenAsset,
  onBatchImport,
  location,
  onDraftChange
}: ProductionWorkspaceProps) {
  const workspace = useRef<HTMLElement>(null);
  const [locationMessage, setLocationMessage] = useState('');
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<"all" | AssetKind>("all");
  const [libraryPage, setLibraryPage] = useState(0);
  const [libraryView, setLibraryView] = useState<"cards" | "list">("cards");
  const [libraryChecksOpen, setLibraryChecksOpen] = useState(false);
  const libraryChecksEntry = useRef<HTMLButtonElement>(null);
  const librarySearch = useRef<HTMLInputElement>(null);
  const libraryResults = useRef<HTMLDivElement>(null);
  const locales = targetLocales(project);
  const sourceTexts = useMemo(() => new Map(
    (section === "localization" || section === "all" ? localizationSourceEntries(project) : []).map(entry => [entry.key, entry.sourceText])
  ), [project, section]);
  const [languageOpen, setLanguageOpen] = useState(false);
  const [taskView, setTaskView] = useProductionTaskView(project.manifest.projectId);
  const selectedLocale = locales.includes(taskView.targetLocale) ? taskView.targetLocale : locales[0] ?? '';
  const setSelectedLocale = (targetLocale: string) => setTaskView(previous => ({ ...previous, targetLocale }));
  const [localizationMessage, setLocalizationMessage] = useState("");
  const [dismissedLocation, setDismissedLocation] = useState<ProductionLocation>();
  const [importPreview, setImportPreview] = useState<LocalizationImportPreview | null>(null);
  const [importFileName, setImportFileName] = useState<string | null>(null);
  const importField = useRef<HTMLInputElement>(null);
  const [exchangeBusy, setExchangeBusy] = useState(false);
  const importOperation = useRef<AbortController | null>(null);
  const exchangeTarget = useRef({ project, locale: selectedLocale, section });
  exchangeTarget.current = { project, locale: selectedLocale, section };
  const exchangeTargetCurrent = () => exchangeTarget.current.project === project && exchangeTarget.current.locale === selectedLocale && exchangeTarget.current.section === section;
  useEffect(() => {
    setImportPreview(null);
    setImportFileName(null);
    setExchangeBusy(false);
    return () => { const operation = importOperation.current; importOperation.current = null; operation?.abort(); };
  }, [project, selectedLocale, section]);
  const closeImport = () => {
    const operation = importOperation.current;
    importOperation.current = null;
    operation?.abort();
    setExchangeBusy(false);
    setImportPreview(null);
    setImportFileName(null);
    requestAnimationFrame(() => importField.current?.focus({ preventScroll: true }));
  };
  const mediaLocales = [project.manifest.defaultLocale, ...locales].filter((locale, index, values) => locale !== "und" && values.indexOf(locale) === index);
  const mediaLocale = mediaLocales.includes(taskView.mediaLocale) ? taskView.mediaLocale : mediaLocales[0] ?? '';
  const setMediaLocale = (mediaLocale: string) => setTaskView(previous => ({ ...previous, mediaLocale }));
  const [voiceDrafts, setVoiceDrafts] = useState<Readonly<Record<string, string>>>({});
  const [visualDrafts, setVisualDrafts] = useState<Readonly<Record<string, string>>>({});
  const [collectionDraftDirty, setCollectionDraftDirty] = useState(false);
  const mediaDraftDirty = useMemo(() => {
    const bindings = new Map<string, string>(project.assets.assets.flatMap(asset => typeof asset.locale !== 'string' ? [] : [
      ...(typeof asset.voiceTextId === 'string' ? [[`${asset.locale}:voice:${asset.voiceTextId}`, String(asset.assetId ?? asset.id ?? '')] as const] : []),
      ...(typeof asset.localeVariantOf === 'string' ? [[`${asset.locale}:visual:${asset.localeVariantOf}`, String(asset.assetId ?? asset.id ?? '')] as const] : [])
    ]));
    return [...Object.entries(voiceDrafts), ...Object.entries(visualDrafts)].some(([key, value]) => value !== (bindings.get(key) ?? ''));
  }, [project.assets, voiceDrafts, visualDrafts]);
  useEffect(() => { onDraftChange?.(mediaDraftDirty || collectionDraftDirty || importFileName !== null); }, [onDraftChange, mediaDraftDirty, collectionDraftDirty, importFileName]);
  useEffect(() => () => onDraftChange?.(false), [onDraftChange]);
  const storageReady = storageStatus === "ready" || storageStatus === "success" || storageStatus === "cancelled";
  const model = useMemo(
    () => createProductionWorkspaceModel(index, lifecycle, dicingReport, storageReady),
    [dicingReport, index, lifecycle, storageReady]
  );
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const visibleAssets = index.assets.filter((entry) =>
    (kind === "all" || entry.kind === kind) &&
    (normalizedQuery.length === 0 || `${entry.assetId}\n${entry.displayName}\n${entry.tags.join(" ")}`.toLocaleLowerCase().includes(normalizedQuery))
  );
  const pageCount = Math.max(1, Math.ceil(visibleAssets.length / libraryPageSize));
  const activeLibraryPage = Math.min(libraryPage, pageCount - 1);
  const pageAssets = visibleAssets.slice(activeLibraryPage * libraryPageSize, (activeLibraryPage + 1) * libraryPageSize);
  useEffect(() => { if (libraryPage !== activeLibraryPage) setLibraryPage(activeLibraryPage); }, [libraryPage, activeLibraryPage]);
  const showLibraryPage = (next: number) => {
    setLibraryPage(next);
    if (libraryResults.current) libraryResults.current.scrollTop = 0;
  };
  const closeLibraryChecks = () => {
    setLibraryChecksOpen(false);
    requestAnimationFrame(() => libraryChecksEntry.current?.focus({ preventScroll: true }));
  };
  const openLibraryAsset = (assetId: string, trigger: HTMLButtonElement) => {
    if (onOpenAsset) onOpenAsset(assetId, trigger);
    else onOpenPipeline(trigger);
  };
  const localizationTask = taskView.task;
  const setLocalizationTask = (task: typeof localizationTask) => setTaskView(previous => ({ ...previous, task }));
  const taskBlocked = mediaDraftDirty || exchangeBusy || importFileName !== null;

  const activeLocation = location === dismissedLocation ? undefined : location;
  useEffect(() => {
    if (activeLocation?.section === 'localization') { setLocalizationTask(activeLocation.binding); if (mediaLocales.includes(activeLocation.locale)) setMediaLocale(activeLocation.locale); }
  }, [activeLocation]);
  useEffect(() => {
    if (!activeLocation || section !== activeLocation.section) return;
    if (activeLocation.section === 'localization' && mediaLocales.includes(activeLocation.locale) && mediaLocale !== activeLocation.locale) return;
    const frame = requestAnimationFrame(() => {
      const field = [...(workspace.current?.querySelectorAll<HTMLElement>('[data-production-location]') ?? [])]
        .find(element => element.dataset.productionLocation === productionLocationKey(activeLocation));
      setLocationMessage(field ? '' : '该使用位置已不存在或当前无法显示。可以检查当前内容，或返回素材选择其他位置。');
      const target = field ?? workspace.current?.querySelector<HTMLElement>('h2');
      target?.scrollIntoView?.({ block: 'center', inline: 'nearest' }); target?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [activeLocation, mediaLocale, section]);

  return (
    <section ref={workspace} data-production-section={section} className="production-workspace view-enter" aria-labelledby="production-workspace-title">
      <header className="production-workspace__hero">
        <div className="production-workspace__heading">
          <h2 id="production-workspace-title" tabIndex={-1}>{section === "localization" ? "翻译与配音" : section === "collections" ? "附加内容" : "素材库"}</h2>
          {section === "assets" && <small className="asset-library-count" role="status">{visibleAssets.length === index.assets.length ? `${index.assets.length} 项素材` : `${visibleAssets.length}/${index.assets.length} 项素材`}</small>}
          {(section === "localization" || section === "all") && <p>{section === "localization" ? `${sourceTexts.size} 项可翻译内容` : "管理背景、角色、音乐及其他创作素材。"}</p>}
        </div>
        <div className="production-workspace__actions">{onBatchImport && (section === 'all' || section === 'assets') && <button type="button" className="production-workspace__primary" disabled={storageStatus === 'loading' || storageStatus === 'unavailable' || storageStatus === 'importing' || storageStatus === 'error'} onClick={onBatchImport}><StudioIcon name="import" />批量导入素材</button>}
        <button type="button" className="production-workspace__primary production-workspace__manage" aria-haspopup="dialog" onClick={event => onOpenPipeline(event.currentTarget)}>
          导入与管理素材
        </button>
        </div>
      </header>
      {locationMessage && <p role="status" className="localization-production__message">{locationMessage}</p>}

      {section === "assets" && libraryChecksOpen && <AssetLibraryChecksDialog
        index={index} lifecycleRevision={lifecycle.lifecycleRevision} model={model} storageStatus={storageStatus}
        onClose={closeLibraryChecks}
        onManage={() => {
          setLibraryChecksOpen(false);
          onOpenPipeline(libraryChecksEntry.current ?? undefined);
        }}
        onInspect={assetId => {
          setLibraryChecksOpen(false);
          if (libraryChecksEntry.current) openLibraryAsset(assetId, libraryChecksEntry.current);
        }}
      />}

      {section === "all" && <>
      <div className="production-workspace__metrics" aria-label="资源生产指标">
        <span><strong>{model.assetCount}</strong>资源<small>Index r{index.indexRevision}</small></span>
        <span><strong>{model.inspectedCount}/{model.assetCount}</strong>检查通过<small>真实签名与预算</small></span>
        <span><strong>{model.sourceCount}/{model.derivativeCount}</strong>源 / 派生<small>Lifecycle r{lifecycle.lifecycleRevision}</small></span>
        <span><strong>{model.dicingGroupCount}</strong>相似组<small>{formatBytes(model.projectedSavingsBytes)} 代理节省</small></span>
      </div>

      <div className="production-workspace__next" role="status">
        <span aria-hidden="true">→</span>
        <div><small>建议下一步</small><strong>{model.nextAction}</strong></div>
      </div>

      <ol className="production-pipeline" aria-label="资源生产阶段">
        {model.phases.map((phase, indexInPipeline) => (
          <li key={phase.id} data-state={phase.state}>
            <span className="production-pipeline__index">{String(indexInPipeline + 1).padStart(2, "0")}</span>
            <div><strong>{phase.label}</strong><p>{phase.detail}</p></div>
            <span className="production-pipeline__state">{PHASE_STATE_LABEL[phase.state]}</span>
          </li>
        ))}
      </ol></>}

      {(section === 'all' || section === 'collections') && <AdditionalContentEditor project={project} index={index} reader={reader} location={location}
        onChange={onProjectChange} onDraftChange={setCollectionDraftDirty} />}

      {(section === 'all' || section === 'localization') && <section className="localization-production" data-task={localizationTask} aria-labelledby="localization-production-title">
        <h3 id="localization-production-title" className="sr-only">本地化生产</h3>
        <div className="localization-toolbar">
          <nav className="production-task-tabs" aria-label="翻译与配音任务">{([['text', '文字翻译', 'write'], ['voice', '配音', 'audio'], ['visual', '语言画面', 'assets'], ['exchange', '文件交换', 'import']] as const).map(([task, label, icon]) => <button key={task} type="button" aria-pressed={localizationTask === task} disabled={taskBlocked} onClick={() => { setDismissedLocation(location); setLocationMessage(''); setLocalizationTask(task); }}><StudioIcon name={icon} />{label}</button>)}</nav>
          <div className="production-language-bar">
            <span className="production-language-bar__source">{project.manifest.defaultLocale === "und" ? "源语言未设置" : `源语言 · ${project.manifest.defaultLocale}`}</span>
            {(localizationTask === 'text' || localizationTask === 'exchange') ? locales.length > 0 && <label>
              <span>目标语言</span>
              <select aria-label="当前目标语言" value={selectedLocale} disabled={taskBlocked} onChange={event => setSelectedLocale(event.target.value)}>
                {locales.map(locale => <option key={locale} value={locale}>{locale}</option>)}
              </select>
            </label> : mediaLocales.length > 0 && <label>
              <span>编辑语言</span>
              <select aria-label="媒体与配音语言" value={mediaLocale} disabled={taskBlocked} onChange={event => { setDismissedLocation(location); setLocationMessage(''); setMediaLocale(event.target.value); }}>
                {mediaLocales.map(locale => <option key={locale} value={locale}>{locale}</option>)}
              </select>
            </label>}
            <button type="button" aria-label="管理源语言与目标语言" aria-haspopup="dialog" disabled={taskBlocked} onClick={() => setLanguageOpen(true)}>管理语言</button>
          </div>
        </div>
        {languageOpen && <LocalizationLanguageDialog source={project.manifest.defaultLocale} targets={locales} onClose={() => setLanguageOpen(false)} onAdd={(source, locale) => {
          const existed = locales.includes(locale);
          onProjectChange(addLocalizationTarget(project, source, locale));
          setSelectedLocale(locale);
          if (localizationTask === 'voice' || localizationTask === 'visual') setMediaLocale(locale);
          setLanguageOpen(false);
          setLocalizationMessage(existed ? `已切换到 ${locale}。` : `已添加并切换到 ${locale}。`);
        }} />}
        {selectedLocale === "" ? (localizationTask === 'text' || localizationTask === 'exchange') && <div className="localization-language-empty">
          <p>添加目标语言后，即可编辑译文或交换翻译文件。</p>
          <button type="button" className="studio-primary" aria-haspopup="dialog" onClick={() => setLanguageOpen(true)}>添加目标语言</button>
        </div> : (
          <>
            {localizationTask === 'exchange' && <><div className="localization-exchange" aria-label="翻译文件交换">
              <button type="button" disabled={exchangeBusy} onClick={() => {
                const csv = encodeLocalizationCsv(localizationExchangeMatrix(project, selectedLocale));
                downloadLocalizationFile(csv, "text/csv;charset=utf-8", `localization-${selectedLocale}.csv`);
                setLocalizationMessage(`已导出 ${selectedLocale} CSV。`);
              }}>导出 CSV</button>
              <button type="button" disabled={exchangeBusy} onClick={async () => {
                setExchangeBusy(true);
                try {
                  const { encodeLocalizationXlsx } = await import("./localization-xlsx");
                  const bytes = encodeLocalizationXlsx(localizationExchangeMatrix(project, selectedLocale));
                  if (!exchangeTargetCurrent()) return;
                  downloadLocalizationFile(bytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", `localization-${selectedLocale}.xlsx`);
                  setLocalizationMessage(`已导出 ${selectedLocale} XLSX。`);
                } catch (error) {
                  if (exchangeTargetCurrent()) setLocalizationMessage(`XLSX 导出失败：${error instanceof Error ? error.message : "未知错误"}`);
                } finally {
                  if (exchangeTargetCurrent() && importOperation.current === null) setExchangeBusy(false);
                }
              }}>导出 XLSX</button>
              <label className="localization-exchange__import">
                <span>导入 CSV 或 XLSX</span>
                <input ref={importField} aria-label="导入 CSV 或 XLSX" type="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" disabled={exchangeBusy || importFileName !== null} onChange={async (event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file === undefined || importOperation.current || importFileName !== null) return;
                  const controller = new AbortController();
                  importOperation.current = controller;
                  setImportPreview(null);
                  setImportFileName(file.name);
                  setExchangeBusy(true);
                  try {
                    const matrix = await importLocalizationFile(file, { signal: controller.signal });
                    if (controller.signal.aborted || !exchangeTargetCurrent()) return;
                    setImportPreview(previewLocalizationImport(project, selectedLocale, file.name, matrix));
                  } catch (error) {
                    if (controller.signal.aborted || !exchangeTargetCurrent()) return;
                    setImportPreview({
                      fileName: file.name,
                      changes: [],
                      unchangedCount: 0,
                      errors: [error instanceof Error ? error.message : "文件读取失败"]
                    });
                  } finally {
                    if (importOperation.current === controller) { importOperation.current = null; setExchangeBusy(false); }
                  }
                }} />
              </label>
            </div>
            {importFileName !== null && <LocalizationImportDialog fileName={importFileName} locale={selectedLocale} preview={importPreview} sourceTexts={sourceTexts}
              onClose={closeImport} onApply={() => {
                if (!importPreview || importPreview.errors.length || !importPreview.changes.length) return;
                onProjectChange(applyLocalizationImport(project, selectedLocale, importPreview));
                setLocalizationMessage(`已将 ${importPreview.changes.length} 项翻译写入 ${selectedLocale}。`);
                closeImport();
              }} />}
            </>}
            {localizationTask === 'text' && <TranslationEntryEditor key={selectedLocale} project={project} locale={selectedLocale} onChange={onProjectChange} />}
          </>
        )}

      {(localizationTask === 'voice' || localizationTask === 'visual') && <section className="localization-media-production" aria-labelledby="localization-media-production-title">
        <h3 id="localization-media-production-title" className="sr-only">{localizationTask === 'voice' ? '配音文件' : '语言图片与视频'}</h3>
        {!mediaLocales.length || (localizationTask === 'visual' && locales.length === 0) ? <div className="localization-language-empty">
          <p>{localizationTask === 'voice' ? '设置源语言后，即可为台词绑定配音文件。' : '添加目标语言后，即可为该语言替换图片或视频。'}</p>
          <button type="button" aria-haspopup="dialog" onClick={() => setLanguageOpen(true)}>管理语言</button>
        </div> : <MediaBindingEntryEditor key={`${localizationTask}:${mediaLocale}`} project={project} index={index} locale={mediaLocale} kind={localizationTask} location={activeLocation} ready={storageReady} dirty={mediaDraftDirty} drafts={localizationTask === 'voice' ? voiceDrafts : visualDrafts} onDraft={(key, value) => {
          const update = localizationTask === 'voice' ? setVoiceDrafts : setVisualDrafts;
          update(current => { const next = { ...current }; if (value === null) delete next[key]; else next[key] = value; return next; });
        }} onChange={onProjectChange} />}
      </section>}
        {localizationMessage !== "" && <p className="localization-production__message localization-task-message" role="status">{localizationMessage}</p>}
      </section>}

      <section hidden={section !== "all" && section !== "assets"} className="production-table" aria-labelledby="production-table-title">
        {section === "assets" ? <h3 id="production-table-title" className="sr-only">全部素材</h3> : <div className="production-table__heading">
          <div><h3 id="production-table-title">全部素材</h3></div>
          <span>{visibleAssets.length}/{index.assets.length} 项可见</span>
        </div>}
        <div className="production-table__filters" role="search">
          <label className="asset-library-search"><span className="sr-only">搜索资源</span><StudioIcon name="search" />
            <input ref={librarySearch} type="search" value={query} onChange={event => { setQuery(event.target.value); showLibraryPage(0); }} placeholder="搜索名称、ID 或标签" />
          </label>
          <label><span className="sr-only">筛选资源类型</span><select value={kind} onChange={event => { setKind(event.target.value as "all" | AssetKind); showLibraryPage(0); }}>
            {KIND_OPTIONS.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
          </select></label>
          <div className="production-table__utilities">
            <nav className="asset-library-view" aria-label="素材视图">
              <button type="button" aria-pressed={libraryView === "cards"} onClick={() => { setLibraryView("cards"); showLibraryPage(activeLibraryPage); }}>图卡</button>
              <button type="button" aria-pressed={libraryView === "list"} onClick={() => { setLibraryView("list"); showLibraryPage(activeLibraryPage); }}>清单</button>
            </nav>
            {section === "assets" && <button ref={libraryChecksEntry} type="button" aria-label="素材处理进度与检查" aria-haspopup="dialog" onClick={() => setLibraryChecksOpen(true)}>
              <StudioIcon name="checks" />检查进度
            </button>}
          </div>
        </div>
        <div ref={libraryResults} className="asset-library-results" aria-label="素材浏览结果" role="region" tabIndex={0}>
          {pageAssets.length === 0 ? <div className="asset-library-empty">
            <p>{index.assets.length === 0 ? "还没有素材。" : "没有匹配的素材。"}</p>
            {index.assets.length > 0 && <button type="button" onClick={() => {
              setQuery(""); setKind("all"); showLibraryPage(0); librarySearch.current?.focus({ preventScroll: true });
            }}>清除筛选</button>}
          </div> : libraryView === "cards" ? <div className="asset-library-grid">{pageAssets.map(entry => <AssetLibraryCard key={entry.assetId} entry={entry} reader={reader} onOpen={trigger => openLibraryAsset(entry.assetId, trigger)} />)}</div>
          : <table className="asset-library-list" aria-label="素材清单">
            <thead><tr><th scope="col">素材</th><th scope="col">类型</th><th scope="col">检查</th><th scope="col" className="asset-library-list__file">源文件</th><th scope="col"><span className="sr-only">操作</span></th></tr></thead>
            <tbody>
              {pageAssets.map((entry) => {
                const passed = assetInspectionPassed(entry);
                return <tr key={entry.assetId}>
                  <td><strong title={entry.displayName}>{entry.displayName}</strong><code title={entry.assetId}>{entry.assetId}</code></td>
                  <td>{KIND_OPTIONS.find(option => option.id === entry.kind)?.label}</td>
                  <td><span className="production-status" data-status={passed ? "pass" : "attention"}>{passed ? "已通过" : "待检查"}</span></td>
                  <td className="asset-library-list__file">{formatBytes(entry.source.byteLength)}<small>{entry.source.mimeType}</small></td>
                  <td><button type="button" aria-label={`管理素材：${entry.displayName}`} aria-haspopup="dialog" onClick={event => openLibraryAsset(entry.assetId, event.currentTarget)}>详情</button></td>
                </tr>;
              })}
            </tbody>
          </table>}
        </div>
        {pageCount > 1 && <nav className="asset-library-pages" aria-label="素材分页">
          <button type="button" disabled={activeLibraryPage === 0} onClick={() => showLibraryPage(activeLibraryPage - 1)}>上一页</button>
          <span role="status">{activeLibraryPage + 1} / {pageCount}</span>
          <button type="button" disabled={activeLibraryPage + 1 >= pageCount} onClick={() => showLibraryPage(activeLibraryPage + 1)}>下一页</button>
        </nav>}
      </section>
    </section>
  );
}
