import { useEffect, useRef, useState, type FormEvent } from "react";
import type { ProjectLifecycleSession, RecentProject } from "@world-studio/project-domain";
import type { TrustedRouteOverview } from "./trusted-route-overview";
import { reduceLazySceneHistory, replaceLazySceneSource, type LazyScenePage } from "./lazy-scene-session";
import { TransactionalTextarea } from "./transactional-textarea";
import { LazySequenceEditor } from "./lazy-sequence-editor";
import { EditorThemeControl } from "./editor-theme";
import { StudioIcon } from "./studio-icon";
import { usePageLeaveGuard } from './use-page-leave-guard';
import type { ProjectArchiveImportOptions, ProjectImportPhase, ProjectImportChoice, ProjectImportConflict } from './project-archive-import-protocol';
import { ProjectImportConflictDialog } from './ProjectImportConflictDialog';
import { PROJECT_IMPORT_GUIDANCE, ProjectImportSelectionError, type ProjectImportGuidanceCode } from './project-import-guidance';
import { ProjectArchiveList } from './ProjectArchiveList';
import { ProjectOpenFeedback } from './ProjectOpenFeedback';
import { WorkspaceDialog } from './WorkspaceDialog';
import './styles/project-library.css';
import { showcases, type ShowcaseId } from "./showcase-catalog";
import "./styles/showcase-library.css";

export interface ProjectArchiveDownload {
  readonly href: string;
  readonly filename: string;
  readonly byteLength: number;
  readonly dispose: () => void;
}
export interface ProjectHomeActions {
  readonly archiveRecent?: (item: RecentProject) => Promise<void>;
  readonly restoreRecent?: (item: RecentProject) => Promise<void>;
  readonly create: (title: string) => Promise<ProjectLifecycleSession>;
  readonly openDirectory: (options?: ProjectArchiveImportOptions) => Promise<ProjectLifecycleSession>;
  readonly openRecent: (item: RecentProject, options?: ProjectArchiveImportOptions) => Promise<ProjectLifecycleSession>;
  readonly openExample: () => Promise<ProjectLifecycleSession>;
  readonly openShowcase?: (id: ShowcaseId, options: ProjectArchiveImportOptions) => Promise<ProjectLifecycleSession>;
  readonly openN23Benchmark: () => Promise<ProjectLifecycleSession>;
  readonly openN42MediaStage: () => Promise<ProjectLifecycleSession>;
  readonly importArchive: (file: File, options?: ProjectArchiveImportOptions) => Promise<ProjectLifecycleSession>;
  readonly exportArchive: (session: ProjectLifecycleSession) => Promise<ProjectArchiveDownload>;
  readonly openRouteOverview?: (item: RecentProject, offset?: number) => Promise<TrustedRouteOverview>;
  readonly openLazyScene?: (item: RecentProject, overview: TrustedRouteOverview, sceneId: string) => Promise<LazyScenePage>;
  readonly saveLazyScene?: (item: RecentProject, page: LazyScenePage) => Promise<LazyScenePage>;
}

function projectColor(title: string) {
  let hash = 2166136261;
  for (const character of title) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  return ["violet", "teal", "coral", "blue"][(hash >>> 16) % 4];
}

function projectCardDetails(item: RecentProject, recent: readonly RecentProject[]) {
  const peers = recent.filter(other => other.title === item.title).sort((a, b) => b.lastOpenedAtMs - a.lastOpenedAtMs || a.reference.referenceId.localeCompare(b.reference.referenceId));
  const rank = peers.findIndex(other => other.reference.referenceId === item.reference.referenceId);
  const badge = peers.length > 1 ? rank === 0 ? "同名项目 · 最近打开" : `同名项目 · ${rank + 1}` : "";
  return {
    name: badge ? `${item.title}（${rank === 0 ? "最近打开" : `同名项目 ${rank + 1}`}）` : item.title,
    badge,
    time: new Intl.DateTimeFormat("zh-CN", { month: "short", day: "numeric", ...(badge ? { hour: "2-digit", minute: "2-digit", second: "2-digit" } as const : {}) }).format(item.lastOpenedAtMs)
  };
}

type OpenAction = (options: ProjectArchiveImportOptions) => Promise<ProjectLifecycleSession>;
interface OpenContext { readonly title: string; readonly directory?: boolean; }
export function ProjectHome({ recent, archived = [], actions, onEnter, resumeDescription }: {
  readonly resumeDescription?: (item: RecentProject) => string | undefined;
  readonly recent: readonly RecentProject[];
  readonly archived?: readonly RecentProject[];
  readonly actions: ProjectHomeActions;
  readonly onEnter: (session: ProjectLifecycleSession) => void;
}) {
  const [title, setTitle] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [homeDialog, setHomeDialog] = useState<'theme' | 'help' | 'tools' | 'examples' | null>(null);
  const [projectOptions, setProjectOptions] = useState<{ item: RecentProject; name: string; trigger: HTMLButtonElement } | null>(null);
  const [query, setQuery] = useState("");
  const [archiveQuery, setArchiveQuery] = useState("");
  const createDialog = useRef<HTMLDialogElement>(null);
  const importInput = useRef<HTMLInputElement>(null);
  const importTrigger = useRef<HTMLButtonElement>(null);
  const [selected, setSelected] = useState<ProjectLifecycleSession | null>(null);
  const [busy, setBusy] = useState(false);
  const importController = useRef<AbortController | null>(null);
  const [importPhase, setImportPhase] = useState<ProjectImportPhase | null>(null);
  const [importConflict, setImportConflict] = useState<ProjectImportConflict | null>(null);
  const chooseImport = useRef<((choice: ProjectImportChoice) => void) | null>(null);
  const [importNotice, setImportNotice] = useState('');
  const [operation, setOperation] = useState<'open' | 'import' | 'library'>('import');
  const [openContext, setOpenContext] = useState<(OpenContext & { action: OpenAction }) | null>(null);
  const openTrigger = useRef<Element | null>(null);
  const [libraryView, setLibraryView] = useState<'recent' | 'archive'>('recent');
  const [libraryNotice, setLibraryNotice] = useState<{ item: RecentProject; kind: 'archived' | 'restored' } | null>(null);
  const [libraryError, setLibraryError] = useState<{ item: RecentProject; restore: boolean; message: string } | null>(null);
  const libraryNoticeRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef(new Map<string, HTMLButtonElement>());
  const pendingCardFocus = useRef<string | null>(null);
  useEffect(() => { libraryNoticeRef.current?.querySelector<HTMLButtonElement>('button')?.focus(); }, [libraryNotice, libraryError]);
  useEffect(() => { if (libraryView === 'recent' && pendingCardFocus.current) { cardRefs.current.get(pendingCardFocus.current)?.focus(); pendingCardFocus.current = null; } }, [libraryView, recent]);
  const [importIssue, setImportIssue] = useState<{ filename: string; code: ProjectImportGuidanceCode } | null>(null);
  const importIssueHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!busy && importIssue) importIssueHeading.current?.focus();
  }, [busy, importIssue]);
  usePageLeaveGuard(importPhase !== null);
  useEffect(() => () => { importController.current?.abort(); importController.current = null; }, []);
  const [error, setError] = useState<string | null>(null);
  const [download, setDownload] = useState<ProjectArchiveDownload | null>(null);
  const [routeEntry, setRouteEntry] = useState<RecentProject | null>(null);
  const [routeOverview, setRouteOverview] = useState<{ readonly item: RecentProject; readonly overview: TrustedRouteOverview } | null>(null);
  const [sceneTask, setSceneTask] = useState<{ id: string; title: string } | null>(null);
  const [lazyScene, setLazyScene] = useState<LazyScenePage | null>(null);
  const [routeStale, setRouteStale] = useState(false);
  const [lazySceneView, setLazySceneView] = useState<"script" | "sequence">("script");
  const [lazyInputDirty, setLazyInputDirty] = useState(false);
  const routeTrigger = useRef<HTMLButtonElement | null>(null);
  const routeList = useRef<HTMLUListElement>(null);
  const sceneReturn = useRef<{ trigger: HTMLButtonElement; scrollTop: number } | null>(null);
  const lazyPending = lazyInputDirty || lazyScene?.status === "dirty" || (lazyScene?.sourceSession !== undefined && lazyScene?.sourceSession !== null && lazyScene.sourceSession.draftSource !== lazyScene.sourceSession.committedSource);
  const commandSerial = useRef(0);
  useEffect(() => () => download?.dispose(), [download]);
  useEffect(() => {
    const dialog = createDialog.current;
    if (createOpen && !dialog?.open) dialog?.showModal();
    else if (!createOpen && dialog?.open) dialog.close();
  }, [createOpen]);
  const requestChoice = (controller: AbortController, conflict: ProjectImportConflict) => new Promise<ProjectImportChoice>(resolve => {
    if (controller.signal.aborted) { resolve({ kind: 'cancel' }); return; }
    const abort = () => finish({ kind: 'cancel' });
    const finish = (choice: ProjectImportChoice) => { controller.signal.removeEventListener('abort', abort); chooseImport.current = null; setImportConflict(null); resolve(choice); };
    chooseImport.current = finish; controller.signal.addEventListener('abort', abort, { once: true }); setImportConflict(conflict);
  });
  const cancelOpen = () => {
    if (operation !== 'open' || importPhase === 'writing' || importPhase === 'opening') return;
    importController.current?.abort(); importController.current = null;
    setBusy(false); setImportPhase(null); setOpenContext(null); setError(null); setImportNotice('已取消打开；现有项目未更改。');
    globalThis.requestAnimationFrame?.(() => { if (openTrigger.current instanceof HTMLElement && openTrigger.current.isConnected) openTrigger.current.focus(); });
  };
  const run = async (action: OpenAction, context?: OpenContext) => {
    if (busy || importController.current) return;
    const controller = new AbortController(), trigger = document.activeElement;
    if (!openContext || !openTrigger.current?.isConnected || !trigger?.closest('.home-task-dialog')) openTrigger.current = trigger;
    importController.current = controller; setOperation('open');
    setLibraryNotice(null); setLibraryError(null);
    setOpenContext(context ? { ...context, action } : null); setImportPhase(context ? 'reading' : null);
    setBusy(true);
    setError(null);
    setDownload(null);
    setImportNotice('');
    setImportIssue(null);
    try {
      const opened = await action({ signal: controller.signal, onProgress: phase => { if (importController.current === controller && !controller.signal.aborted) setImportPhase(phase); }, onConflict: conflict => requestChoice(controller, conflict) });
      controller.signal.throwIfAborted();
      if (importController.current !== controller) return;
      if (opened.access === "editable" && opened.project !== null) onEnter(opened);
      else { setSelected(opened); setCreateOpen(false); }
    }
    catch (reason) {
      if (importController.current !== controller) return;
      if (reason instanceof DOMException && reason.name === 'AbortError') { setOpenContext(null); setImportNotice('已取消打开；现有项目未更改。'); }
      else setError(reason instanceof Error ? reason.message : String(reason));
      if (!context || reason instanceof DOMException && reason.name === 'AbortError') globalThis.requestAnimationFrame?.(() => { if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus(); });
    }
    finally { if (importController.current === controller) { importController.current = null; setImportPhase(null); setBusy(false); } }
  };
  const importArchive = async (file: File) => {
    if (busy || importController.current) return;
    const controller = new AbortController(); importController.current = controller;
    setOperation('import');
    setLibraryNotice(null); setLibraryError(null);
    setOpenContext(null);
    setBusy(true); setError(null); setImportIssue(null); setDownload(null); setImportNotice(''); setImportPhase('reading');
    let restoreFocus = false;
    let showGuidance = false;
    try {
      const opened = await actions.importArchive(file, { signal: controller.signal, onProgress: phase => { if (importController.current === controller) setImportPhase(phase); }, onConflict: conflict => requestChoice(controller, conflict) });
      if (!controller.signal.aborted && importController.current === controller) {
        if (opened.access === 'editable' && opened.project !== null) onEnter(opened);
        else { setSelected(opened); setCreateOpen(false); }
      }
    } catch (reason) {
      restoreFocus = true;
      if (importController.current === controller) {
        if (controller.signal.aborted || reason instanceof DOMException && reason.name === 'AbortError') setImportNotice('已取消导入；现有项目未更改，可以重新选择文件。');
        else if (reason instanceof ProjectImportSelectionError) { showGuidance = true; setImportIssue({ filename: file.name, code: reason.code }); }
        else setError(reason instanceof Error ? reason.message : String(reason));
      }
    } finally {
      if (importController.current === controller) { importController.current = null; setImportPhase(null); setBusy(false); if (restoreFocus && !showGuidance) globalThis.requestAnimationFrame?.(() => { if (!importController.current && !importIssueHeading.current) importTrigger.current?.focus(); }); }
    }
  };
  const prepareExport = async (action: () => Promise<ProjectArchiveDownload>) => {
    setOpenContext(null);
    setBusy(true);
    setError(null);
    setImportIssue(null);
    try { setDownload(await action()); }
    catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)); }
    finally { setBusy(false); }
  };
  const openRouteOverview = async (item: RecentProject, offset?: number) => {
    if (busy || sceneTask || actions.openRouteOverview === undefined) return;
    setRouteEntry(item);
    setBusy(true);
    setOpenContext(null);
    setError(null);
    setImportIssue(null);
    setDownload(null);
    try {
      setRouteOverview({ item, overview: await actions.openRouteOverview(item, offset) });
      setRouteStale(false);
      if (routeList.current) routeList.current.scrollTop = 0;
    }
    catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)); }
    finally { setBusy(false); }
  };
  const openLazyScene = async (scene: { id: string; title: string }, trigger?: HTMLButtonElement) => {
    if (busy || lazyPending || routeStale || routeOverview === null || actions.openLazyScene === undefined) return;
    if (trigger) sceneReturn.current = { trigger, scrollTop: routeList.current?.scrollTop ?? 0 };
    setSceneTask({ id: scene.id, title: scene.title });
    setBusy(true); setError(null); setLazyScene(null); setLazySceneView("script");
    try { setLazyScene(await actions.openLazyScene(routeOverview.item, routeOverview.overview, scene.id)); }
    catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)); }
    finally { setBusy(false); }
  };
  const saveLazyScene = async () => {
    if (busy || lazyInputDirty || routeOverview === null || lazyScene === null || actions.saveLazyScene === undefined) return;
    setBusy(true); setError(null);
    try {
      const saved = await actions.saveLazyScene(routeOverview.item, lazyScene);
      setLazyScene(saved);
      if (saved.status === "ready" && saved.sourceVersion !== routeOverview.overview.sourceVersion) setRouteStale(true);
    } catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)); }
    finally { setBusy(false); }
  };
  const closeRouteOverview = () => {
    const trigger = routeTrigger.current;
    routeTrigger.current = null;
    setRouteEntry(null); setRouteOverview(null); setError(null);
    requestAnimationFrame(() => { if (trigger?.isConnected) trigger.focus({ preventScroll: true }); });
  };
  const closeLazyScene = () => {
    const origin = sceneReturn.current;
    sceneReturn.current = null;
    setSceneTask(null); setLazyScene(null); setLazyInputDirty(false); setError(null);
    requestAnimationFrame(() => {
      if (!origin) return;
      if (routeList.current) routeList.current.scrollTop = origin.scrollTop;
      if (origin.trigger.isConnected && !origin.trigger.disabled) origin.trigger.focus({ preventScroll: true });
      else routeList.current?.focus({ preventScroll: true });
    });
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void run(() => actions.create(title.trim()));
  };
  const arrangeProject = async (item: RecentProject, restore: boolean) => {
    const action = restore ? actions.restoreRecent : actions.archiveRecent;
    if (busy || importController.current || !action) return;
    setBusy(true); setOperation('library'); setLibraryError(null); setLibraryNotice(null); setError(null); setOpenContext(null); setImportNotice('');
    try { await action(item); setLibraryNotice({ item, kind: restore ? 'restored' : 'archived' }); }
    catch (reason) { setLibraryError({ item, restore, message: reason instanceof Error ? reason.message : String(reason) }); }
    finally { setBusy(false); }
  };
  const cards = recent.map(item => ({ item, ...projectCardDetails(item, recent) }));
  const canCancelTransfer = importPhase !== 'writing' && importPhase !== 'opening';
  const dismissOpen = () => {
    if (busy) { cancelOpen(); return; }
    setError(null); setOpenContext(null);
    requestAnimationFrame(() => { if (openTrigger.current instanceof HTMLElement && openTrigger.current.isConnected) openTrigger.current.focus({ preventScroll: true }); });
  };

  return <main className="project-home" aria-label="项目首页">
    {importConflict && <ProjectImportConflictDialog conflict={importConflict} onChoose={choice => chooseImport.current?.(choice)} />}
    <div className="project-home__topbar">
      <div className="home-brand"><span className="studio-logo" aria-hidden="true">W</span>WorLd <span>Studio</span></div>
      <button className="home-theme-button" type="button" aria-haspopup="dialog" onClick={() => setHomeDialog('theme')}><StudioIcon name="appearance" />主题</button>
    </div>
    <header className="project-home__hero">
      <h1>项目</h1>
      <div className="home-quick-actions" aria-label="开始创作">
        <button type="button" className="project-home__primary home-create-button" aria-label="新建项目" aria-haspopup="dialog" disabled={busy} onClick={() => { setTitle(""); setError(null); setImportIssue(null); setCreateOpen(true); }}>
          <StudioIcon name="plus" /><span className="home-action-full">新建项目</span><span className="home-action-short" aria-hidden="true">新建</span>
        </button>
        <button ref={importTrigger} type="button" data-color="blue" aria-label="导入项目" disabled={busy} onClick={() => importInput.current?.click()}>
          <StudioIcon name="import" /><span className="home-action-full">导入项目</span><span className="home-action-short" aria-hidden="true">导入</span>
        </button>
        <button type="button" data-color="violet" aria-label="打开工程目录" disabled={busy} onClick={() => void run(actions.openDirectory, { title: '工程目录', directory: true })}>
          <StudioIcon name="folder" /><span className="home-action-full">本地目录</span><span className="home-action-short" aria-hidden="true">目录</span>
        </button>
        <button type="button" data-color="coral" aria-label="打开示例工程" aria-haspopup={actions.openShowcase ? "dialog" : undefined} disabled={busy}
          onClick={() => actions.openShowcase ? setHomeDialog("examples") : void run(actions.openExample)}>
          <StudioIcon name="sparkles" /><span className="home-action-full">打开示例</span><span className="home-action-short" aria-hidden="true">示例</span>
        </button>
      </div>
    </header>
    <input className="home-file-input" ref={importInput} aria-label="导入工程 ZIP" type="file" accept=".zip,application/zip" disabled={busy} onChange={event => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void importArchive(file); }} />
    {openContext && (busy || error) && <WorkspaceDialog title="打开工程" className="home-task-dialog" blocked={busy && !canCancelTransfer} onClose={dismissOpen}>
      <ProjectOpenFeedback title={openContext.title} phase={importPhase} busy={busy} error={error} onCancel={cancelOpen} onRetry={() => void run(openContext.action, openContext)} onImport={() => importInput.current?.click()} onDirectory={openContext.directory ? () => void run(actions.openDirectory, { title: '工程目录', directory: true }) : undefined} onDismiss={dismissOpen} />
    </WorkspaceDialog>}
    {importIssue && <WorkspaceDialog title="导入文件提示" className="home-task-dialog" onClose={() => { setImportIssue(null); requestAnimationFrame(() => importTrigger.current?.focus({ preventScroll: true })); }}>
    <section className="home-import-recovery" role="alert" aria-labelledby="import-recovery-title">
      <h2 id="import-recovery-title" ref={importIssueHeading} tabIndex={-1}>{PROJECT_IMPORT_GUIDANCE[importIssue.code].title}</h2>
      <p className="home-import-filename">所选文件：{importIssue.filename}</p>
      <ol>{PROJECT_IMPORT_GUIDANCE[importIssue.code].steps.map(step => <li key={step}>{step}</li>)}</ol>
      <p>本次未写入任何工程或素材，已有项目保持不变。</p>
      <button type="button" disabled={busy} onClick={() => importInput.current?.click()}>重新选择工程或制作交付包</button>
    </section></WorkspaceDialog>}
    {homeDialog === 'theme' && <WorkspaceDialog title="编辑器主题" className="home-task-dialog" onClose={() => setHomeDialog(null)}><EditorThemeControl /></WorkspaceDialog>}
    {homeDialog === 'help' && <WorkspaceDialog title="导入与恢复帮助" className="home-task-dialog" onClose={() => setHomeDialog(null)}>
      <div className="home-import-guide">
      <p>项目保存在当前浏览器和本机，不会自动同步到其他电脑。离开原电脑前，请先保存并下载备份。</p>
      <ul>
        <li><strong>继续创作：</strong>原电脑左上角项目菜单 → 导出工程 ZIP；新电脑在这里导入原 ZIP。完整制作交付包也可直接导入，并保留明确附带的校订／试玩资料供选择合并。</li>
        <li><strong>试玩或上线：</strong>HTML、网页目录 ZIP、网站上传 ZIP 是玩家游戏，不能替代工程备份。制作交付包是作者资料，不要整包上传到网站。</li>
        <li><strong>继续玩游戏：</strong>在游戏“存读档”→“备份”中导入 .worldsave；校订记录和试玩进度则在对应工程的“检查”页导入。</li>
      </ul>
      <p>先在新电脑上确认工程和素材能打开，再整理旧备份。</p>
      </div>
    </WorkspaceDialog>}
    <section className="home-projects" aria-labelledby="recent-title">
      <div className="home-library-toolbar"><h2 id="recent-title" className={actions.archiveRecent && actions.restoreRecent ? 'sr-only' : undefined}>{libraryView === 'recent' ? '我的项目' : '已归档'}</h2>
        {actions.archiveRecent && actions.restoreRecent && <div className="home-library-tabs" role="group" aria-label="项目分类"><button type="button" disabled={busy} aria-pressed={libraryView === 'recent'} onClick={() => setLibraryView('recent')}>我的项目 · {recent.length}</button><button type="button" disabled={busy} aria-pressed={libraryView === 'archive'} onClick={() => setLibraryView('archive')}>已归档 · {archived.length}</button></div>}
        <label className="home-project-search"><StudioIcon name="search" /><input aria-label={libraryView === 'recent' ? '搜索项目' : '搜索归档项目'} placeholder={libraryView === 'recent' ? '搜索项目…' : '搜索归档项目…'}
          value={libraryView === 'recent' ? query : archiveQuery} onChange={event => (libraryView === 'recent' ? setQuery : setArchiveQuery)(event.target.value)} /></label>
      </div>
      {libraryNotice && <div className="home-library-notice" role="status" ref={libraryNoticeRef}><span>“{libraryNotice.item.title}”{libraryNotice.kind === 'archived' ? '已归档，工程和素材仍保留。' : '已恢复到我的项目。'}</span>{libraryNotice.kind === 'archived' ? <button type="button" disabled={busy} onClick={() => void arrangeProject(libraryNotice.item, true)}>撤销归档</button> : <button type="button" disabled={busy} onClick={() => { pendingCardFocus.current = libraryNotice.item.reference.referenceId; setQuery(''); setLibraryView('recent'); cardRefs.current.get(libraryNotice.item.reference.referenceId)?.focus(); }}>查看恢复的项目</button>}<button type="button" disabled={busy} onClick={() => setLibraryNotice(null)}>收起提示</button></div>}
      {libraryError && <div className="home-library-notice is-error" role="alert" ref={libraryNoticeRef}><span>整理“{libraryError.item.title}”未完成：{libraryError.message}</span><button type="button" disabled={busy} onClick={() => void arrangeProject(libraryError.item, libraryError.restore)}>重试整理</button></div>}
      {libraryView === 'archive' ? <ProjectArchiveList key={archiveQuery} query={archiveQuery} items={archived} busy={busy} onRestore={item => void arrangeProject(item, true)} /> : recent.length === 0 ? <div className="home-empty"><span className="home-empty-icon"><StudioIcon name="story" /></span><h3>{archived.length ? '项目入口已收进归档' : '下一段故事，等你开启'}</h3><p>{archived.length ? '切换到“已归档”即可恢复工程。' : '新建一个项目，或者打开示例寻找灵感。'}</p></div>
        : <ul className="project-home__recent home-project-grid">{cards.filter(({ item }) => item.title.toLocaleLowerCase().includes(query.toLocaleLowerCase())).map(({ item, name, badge, time }) => <li key={item.reference.referenceId} data-color={projectColor(item.title)}>
          <button ref={element => { if (element) cardRefs.current.set(item.reference.referenceId, element); else cardRefs.current.delete(item.reference.referenceId); }} className="home-project-card" aria-label={`打开项目：${name}`} disabled={busy} onClick={() => void run(options => actions.openRecent(item, options), { title: item.title, directory: item.reference.hostKind === 'web-file-system' })}>
            <span className="home-project-symbol" aria-hidden="true">{Array.from(item.title)[0]}</span>
            <span className="home-project-caption"><strong>{item.title}</strong>{badge && <small className="home-project-resume">{badge}</small>}{recent.some(other => other.projectId === item.projectId && other.reference.referenceId !== item.reference.referenceId) && <small className="home-project-resume">旧版共享工程 · 打开时核对</small>}<span><span className="home-storage-dot" />{item.reference.hostKind === "web-file-system" ? "本地目录" : "本机项目"}<span className="home-project-time">{time} 打开</span></span>{resumeDescription?.(item) && <small className="home-project-resume"><StudioIcon name="arrow" />{resumeDescription(item)}</small>}</span>
          </button>
          {actions.archiveRecent || actions.openRouteOverview !== undefined && item.reference.hostKind === 'web-indexeddb' ? <button className="home-project-options-button" type="button" aria-haspopup="dialog" disabled={busy} aria-label={`${name}的更多选项`} onClick={event => setProjectOptions({ item, name, trigger: event.currentTarget })}>⋯</button> : null}
        </li>)}</ul>}
      {libraryView === 'recent' && recent.length > 0 && !recent.some(item => item.title.toLocaleLowerCase().includes(query.toLocaleLowerCase())) ? <p className="home-no-results">没有找到“{query}”，试试其他名称。</p> : null}
    </section>
    <footer className="home-footer"><span className="home-local-note"><StudioIcon name="checks" />本地创作 · 无需账户</span><div className="home-footer-actions">
      <button type="button" aria-haspopup="dialog" onClick={() => setHomeDialog('help')}>导入与恢复帮助</button>
      <button type="button" aria-haspopup="dialog" onClick={() => setHomeDialog('tools')}>开发与验收工程</button>
    </div></footer>
    {homeDialog === "examples" && actions.openShowcase && <WorkspaceDialog title="选择示例作品" className="showcase-library" onClose={() => setHomeDialog(null)}>
      <div className="showcase-cards">{(Object.keys(showcases) as ShowcaseId[]).map(id => {
        const sample = showcases[id];
        return <article key={id} aria-label={sample.title}>
          <img src={sample.cover} alt=""/><div><h3>{sample.title}</h3><p>{sample.description}</p>
          <div className="showcase-actions"><a href={`?showcase=${id}`} target="_blank" rel="noopener" aria-label={`试玩《${sample.title}》（新标签页）`}>试玩</a>
            <button type="button" onClick={() => { setHomeDialog(null); void run(options => actions.openShowcase!(id, options), { title: sample.title }); }}>编辑副本</button>
          </div></div>
        </article>;
      })}</div>
      <button type="button" className="showcase-campus" onClick={() => { setHomeDialog(null); void run(actions.openExample); }}>黄昏广播 · 基础写作示例</button>
    </WorkspaceDialog>}
    {homeDialog === 'tools' && <WorkspaceDialog title="开发与验收工程" className="home-task-dialog" onClose={() => setHomeDialog(null)}><div className="home-task-actions">
      <button disabled={busy} onClick={() => { setHomeDialog(null); void run(actions.openN23Benchmark); }}>打开五分钟验收工程</button>
      <button disabled={busy} onClick={() => { setHomeDialog(null); void run(actions.openN42MediaStage); }}>打开 Stage 媒体验收工程</button>
    </div></WorkspaceDialog>}
    {projectOptions && <WorkspaceDialog title="项目选项" location={projectOptions.name} className="home-task-dialog" onClose={() => setProjectOptions(null)}>
      <div className="home-task-actions">
        {actions.openRouteOverview && projectOptions.item.reference.hostKind === 'web-indexeddb' && <button type="button" aria-haspopup="dialog" disabled={busy} aria-label={`快速查看 ${projectOptions.name} Route`} onClick={() => {
          routeTrigger.current = projectOptions.trigger;
          setProjectOptions(null);
          void openRouteOverview(projectOptions.item);
        }}><StudioIcon name="route" />大项目分场景编辑</button>}
        {actions.archiveRecent && <div><button type="button" disabled={busy} aria-label={`归档项目：${projectOptions.name}`} onClick={() => { setProjectOptions(null); void arrangeProject(projectOptions.item, false); }}><StudioIcon name="folder" />归档入口</button><p>从项目列表收起，可到「已归档」恢复。</p></div>}
      </div>
    </WorkspaceDialog>}
    <dialog ref={createDialog} className="home-create-dialog" aria-labelledby="project-create-title" onCancel={event => { if (busy) event.preventDefault(); else setCreateOpen(false); }}>
      <form className="project-home__create" onSubmit={submit}><span className="home-start-icon" data-color="violet"><StudioIcon name="write" /></span><h2 id="project-create-title">开启一个新故事</h2><p>先取个名字，其他都可以边写边完善。</p><label>项目名称<input autoFocus aria-label="项目名称" placeholder="例如：雨后的约定" maxLength={100} value={title} onChange={event => setTitle(event.target.value)} /></label><div className="home-dialog-actions"><button type="button" disabled={busy} onClick={() => setCreateOpen(false)}>取消</button><button className="project-home__primary" disabled={busy || title.trim() === ""}>{busy ? "正在创建…" : "创建并开始写作"}<StudioIcon name="arrow" /></button></div>{error ? <p role="alert">{error}</p> : null}</form>
    </dialog>
    {routeEntry && <WorkspaceDialog title="大项目分场景编辑" location={routeEntry.title}
      className="home-task-dialog home-route-dialog" blocked={busy || sceneTask !== null} onClose={closeRouteOverview}>
      <section className="home-route-browser" aria-label="Route 快速概览">
        {routeOverview ? <>
          <div className="home-route-summary">
            <strong>第 {routeOverview.overview.window.start + 1}–{routeOverview.overview.window.end} 个场景 · 共 {routeOverview.overview.totalScenes} 个</strong>
            <small title={`${routeOverview.overview.sourceRead.utf8Bytes} bytes · 仅载入工程结构和当前布局窗口`}>已读取 {routeOverview.overview.sourceRead.fileCount} 个文件 · 布局 {routeOverview.overview.sourceRead.layoutFileCount} 个</small>
          </div>
          {routeStale && <p className="home-route-notice" role="status">单场景已原子保存；Route 派生视图已失效，请加载完整工程重建。</p>}
          {error && !sceneTask && <p role="alert">{error}</p>}
          <ul ref={routeList} className="home-route-scenes" aria-label="场景列表" tabIndex={0}>
            {routeOverview.overview.window.nodes.map(node => <li key={node.id}>
              <div>
                <strong>{node.title}</strong>
                <small data-kind={node.kind}>{node.kind === "entry" ? "入口" : node.kind === "ending" ? "结局" : "场景"}</small>
              </div>
              {actions.openLazyScene && <button type="button" aria-haspopup="dialog" disabled={busy || sceneTask !== null || routeStale}
                aria-label={`编辑场景 ${node.title}`} onClick={event => void openLazyScene(node, event.currentTarget)}>编辑场景</button>}
            </li>)}
          </ul>
          <footer className="home-route-actions">
            <div>
              <button type="button" disabled={busy || sceneTask !== null || routeStale || !routeOverview.overview.window.hasPrevious} onClick={() => void openRouteOverview(routeEntry, Math.max(0, routeOverview.overview.window.start - 64))}>上一窗口</button>
              <button type="button" disabled={busy || sceneTask !== null || routeStale || !routeOverview.overview.window.hasNext} onClick={() => void openRouteOverview(routeEntry, routeOverview.overview.window.end)}>下一窗口</button>
            </div>
            <button type="button" className="project-home__primary" disabled={busy || sceneTask !== null} onClick={() => {
              const origin = routeTrigger.current;
              closeRouteOverview();
              void run(options => actions.openRecent(routeEntry, options), { title: routeEntry.title });
              if (origin) openTrigger.current = origin;
            }}>加载完整工程</button>
          </footer>
        </> : error ? <div className="home-route-loading">
          <p role="alert">{error}</p>
          <button type="button" onClick={() => void openRouteOverview(routeEntry)}>重新加载场景列表</button>
        </div> : <p className="home-route-loading" role="status">正在读取场景列表…</p>}
      </section>
    </WorkspaceDialog>}
    {sceneTask && routeEntry && <WorkspaceDialog title="编辑场景" location={`${sceneTask.title} · ${routeEntry.title}`}
      className="home-task-dialog home-scene-dialog" closeLabel="返回场景列表" blocked={busy || lazyPending}
      blockedReason={busy ? "正在处理场景，请稍候" : "请先保存或放弃当前修改"} onClose={closeLazyScene}>
      {lazyScene?.sourceSession ? <section className="home-scene-editor" aria-label="单场景 Script/Sequence 编辑器">
        <div className="home-scene-toolbar">
          <div role="group" className="home-scene-mode" aria-label="局部场景视图">
            <button type="button" aria-label="Script 视图" disabled={busy || lazyInputDirty} aria-pressed={lazySceneView === "script"} onClick={() => setLazySceneView("script")}>脚本</button>
            <button type="button" aria-label="Sequence 视图" disabled={busy || lazyInputDirty} aria-pressed={lazySceneView === "sequence"} onClick={() => setLazySceneView("sequence")}>语句卡</button>
          </div>
          <small role="status" data-pending={lazyPending}>{busy ? "正在保存…" : lazyPending ? "未保存" : routeStale ? "已保存当前场景" : "已加载当前场景"}</small>
          {lazyPending && <button type="button" aria-label="放弃修改并返回" disabled={busy} onClick={closeLazyScene}>放弃修改</button>}
        </div>
        {error && <p className="home-scene-error" role="alert">{error}</p>}
        {lazyScene.error && <p className="home-scene-error" role="alert">{lazyScene.error}</p>}
        {lazySceneView === "script" ? <TransactionalTextarea
          aria-label="单场景权威脚本编辑器"
          spellCheck={false}
          readOnly={busy}
          value={lazyScene.sourceSession.draftSource}
          onDirtyChange={setLazyInputDirty}
          onEscapeWhenClean={busy || lazyPending ? undefined : closeLazyScene}
          onCommit={(source) => setLazyScene(current => current === null ? current : replaceLazySceneSource(current, source, `lazy-scene-${++commandSerial.current}`))}
        /> : <div className="home-scene-sequence">
          <p className="home-scene-tip">可编辑旁白、对白等语句。控制流结构可在完整工程中调整。</p>
          <LazySequenceEditor page={lazyScene} busy={busy || lazyScene.sourceSession.draftSource !== lazyScene.sourceSession.committedSource} createCommandId={() => `lazy_sequence_${++commandSerial.current}`} onPage={setLazyScene} />
        </div>}
        <footer className="home-scene-actions">
          <button type="button" disabled={busy || lazyScene.sourceSession.history.length === 0 || lazyScene.sourceSession.draftSource !== lazyScene.sourceSession.committedSource} onClick={() => setLazyScene(current => current === null ? current : reduceLazySceneHistory(current, "undo"))}>撤销</button>
          <button type="button" disabled={busy || lazyScene.sourceSession.future.length === 0 || lazyScene.sourceSession.draftSource !== lazyScene.sourceSession.committedSource} onClick={() => setLazyScene(current => current === null ? current : reduceLazySceneHistory(current, "redo"))}>重做</button>
          <button type="button" className="project-home__primary" disabled={busy || lazyInputDirty || lazyScene.status !== "dirty"} onClick={() => void saveLazyScene()}>保存当前场景</button>
        </footer>
      </section> : <div className="home-route-loading">
        {busy ? <p role="status">正在读取场景…</p> : <>
          <p role="alert">{error ?? lazyScene?.error ?? "无法读取场景，请重试。"}</p>
          <button type="button" onClick={() => void openLazyScene(sceneTask)}>重新读取场景</button>
        </>}
      </div>}
    </WorkspaceDialog>}
    {selected && <WorkspaceDialog title="工程状态" className="home-task-dialog" blocked={busy} onClose={() => { setSelected(null); setOpenContext(null); setDownload(null); }}>
    <section className="project-home__status">
      <h2>{selected.title}</h2>
      <dl>
        <div><dt>位置</dt><dd>{selected.reference.displayLocation}</dd></div>
        <div><dt>访问</dt><dd>{selected.access === "editable" ? "可编辑" : `只读：${selected.readOnlyReason}`}</dd></div>
      </dl>
      <div className="project-home__actions">
        <button disabled={busy || selected.project === null} onClick={() => void prepareExport(() => actions.exportArchive(selected))}>准备导出 ZIP</button>
        {download ? <a className="button-like" href={download.href} download={download.filename}>下载工程 ZIP · {(download.byteLength / 1024).toFixed(1)} KiB</a> : null}
      </div>
    {error && <p role="alert">{error}</p>}
    </section></WorkspaceDialog>}
    {operation === 'import' && busy && importPhase && <WorkspaceDialog title="导入工程" className="home-task-dialog" blocked={!canCancelTransfer} onClose={() => importController.current?.abort()}>
      <div className="home-transfer-progress" role="status"><p>{importPhase === 'reading' ? '正在读取工程文件…' : importPhase === 'checking' ? '正在后台校验工程与素材…' : importPhase === 'choosing' ? '请选择工程的打开方式…' : importPhase === 'writing' ? '校验通过，正在保存到本机…' : '正在准备编辑器…'}</p>
        {!canCancelTransfer && <small>正在完成本机写入，请勿关闭页面。</small>}
      </div><button type="button" disabled={!canCancelTransfer} onClick={() => importController.current?.abort()}>取消导入</button>
    </WorkspaceDialog>}
    {!openContext && !selected && (busy && operation !== 'import' && !createOpen && !routeEntry ? <div className="home-operation-status" role="status">{operation === 'library' ? '正在整理项目入口…' : '正在打开项目…'}</div> : !busy && importNotice ? <p className="home-operation-status" role="status">{importNotice}</p> : null)}
    {error && !openContext && !selected && !createOpen && !routeEntry ? <p className="home-operation-status is-error" role="alert">{error}</p> : null}
  </main>;
}
