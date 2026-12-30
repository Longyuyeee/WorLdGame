import { useEffect, useMemo, useRef, useState } from "react";
import { createProject, markProjectDirty, rememberRecent, saveProject, openProject, probeProject, PROJECT_MANIFEST_PATH, type ProjectLifecycleSession, type ProjectWorkspace, type RecentProject } from "@world-studio/project-domain";
import { campusStoryProject } from "@world-studio/story-core";
import { App } from "./App";
import { BrowserRecentProjectStore, loadDirectoryHandle, saveDirectoryHandle, projectEntryIsArchived, RECENT_PROJECTS_KEY } from "./browser-project-registry";
import { BrowserDirectoryProjectWorkspace, createOpfsProjectWorkspace, pickBrowserDirectoryWorkspace, type BrowserProjectPicker } from "./browser-project-workspace";
import { ProjectHome, type ProjectHomeActions } from "./project-home";
import { loadShowcase, showcases } from "./showcase-catalog";
import { ProjectEntityManager } from "./project-entity-manager";
import { projectCanonicalFromStory, projectCanonicalWithStory } from "./canonical-project-adapter";
import { IndexedDbAssetRepository } from "./indexeddb-asset-repository";
import { IndexedDbProjectFileStore } from "./indexeddb-project-store";
import { IndexedDbProjectWorkspace } from "./indexeddb-project-workspace";
import { exportPortableProjectBundle } from "./portable-project-bundle";
import { importProjectArchiveInWorker } from "./project-archive-import-client";
import { stageDeliveryMaterials, pendingDeliveryMaterial, consumeDeliveryMaterial } from "./pending-delivery-materials";
import { loadN23BenchmarkProject } from "./n23-benchmark-project";
import { compileLifecycleProject, openCompiledLifecycleProject, saveCompiledLifecycleProject, type CompiledLifecycleProject, type EditorProjectCompilerState } from "./editor-project-compilation";
import { readTrustedRouteOverview } from "./trusted-route-overview";
import { readTrustedLazyEditIndex } from "./trusted-lazy-edit-index";
import { beginLazyScenePageLoad, createLazyScenePage, loadLazyScenePage, saveLazyScenePage } from "./lazy-scene-session";
import { prepareN42MediaStageFixture } from "./n42-media-stage-fixture";
import type { ProjectStructureIntent } from "./project-entity-dialog";
import type { StudioContinuity } from "./studio-continuity";
import { studioWorkDescription } from "./studio-work-position";
import { forkImportedProject, hasProjectImportState, importedCopyTitle, IMPORT_OWNER_PATH } from './project-import-identity';
import { claimProjectIdentity, prepareWorkspaceSource, projectIdentityOwner, projectOpenConflict } from './project-open-identity';
import type { ImportedStudioArchive, ProjectArchiveImportOptions } from './project-archive-import-protocol';

function entropy(): string { return crypto.randomUUID(); }
function browserApi(): BrowserProjectPicker {
  const picker = (globalThis as typeof globalThis & { showDirectoryPicker?: BrowserProjectPicker["showDirectoryPicker"] }).showDirectoryPicker;
  return picker === undefined ? { navigator: navigator as unknown as NonNullable<BrowserProjectPicker["navigator"]> } : { showDirectoryPicker: picker, navigator: navigator as unknown as NonNullable<BrowserProjectPicker["navigator"]> };
}

export function StudioLauncher() {
  const recentStore = useMemo(() => new BrowserRecentProjectStore(), []);
  const [recent, setRecent] = useState<readonly RecentProject[]>([]);
  const [archived, setArchived] = useState<readonly RecentProject[]>([]);
  const workspaces=useRef(new Map<string,ProjectWorkspace>());
  const compilers=useRef(new Map<string,EditorProjectCompilerState|null>());
  const importedReferences = useRef(new Set<string>());
  const [editing, setEditing] = useState<{session:ProjectLifecycleSession;workspace:ProjectWorkspace;compiler:EditorProjectCompilerState|null;view:"structure"|"content";sceneId?:string;intent?:ProjectStructureIntent|undefined;preferInitialProject?:boolean;continuity?:StudioContinuity|undefined;deliveryReview?:string|undefined;deliveryProgress?:string|undefined}|null>(null);
  const refreshProjects = async () => { const library = await recentStore.loadLibrary(); setRecent(library.recent); setArchived(library.archived); };
  useEffect(() => {
    let live = true;
    const refresh = () => { void recentStore.loadLibrary().then(library => { if (live) { setRecent(library.recent); setArchived(library.archived); } }); };
    const changed = (event: StorageEvent) => { if (event.key === RECENT_PROJECTS_KEY || event.key === null) refresh(); };
    refresh(); globalThis.addEventListener('storage', changed);
    return () => { live = false; globalThis.removeEventListener('storage', changed); };
  }, [recentStore]);
  const finish = async (workspace:ProjectWorkspace,opened:CompiledLifecycleProject) => {const {session,compiler}=opened;workspaces.current.set(session.reference.referenceId,workspace);compilers.current.set(session.reference.referenceId,compiler);await rememberRecent(recentStore, session, Date.now()); await refreshProjects(); return session; };
  const compileAndFinish = async (workspace: ProjectWorkspace, options?: ProjectArchiveImportOptions, writing = false) => {
    options?.onProgress?.(writing ? 'opening' : 'compiling');
    const opened = await openCompiledLifecycleProject(workspace, writing ? undefined : options?.signal);
    if (!writing) options?.signal?.throwIfAborted();
    options?.onProgress?.('opening');
    return finish(workspace, opened);
  };
  const managedWorkspace = () => new IndexedDbProjectWorkspace(globalThis.indexedDB, `project-${entropy()}`, "受管工程");
  const recentWorkspace = async (item: RecentProject): Promise<ProjectWorkspace> => {
    if (item.reference.hostKind === "web-indexeddb" && item.reference.referenceId.startsWith("idb_")) return new IndexedDbProjectWorkspace(globalThis.indexedDB, item.reference.referenceId.slice(4), item.title);
    if (item.reference.hostKind === "web-opfs" && item.reference.referenceId.startsWith("opfs_")) return createOpfsProjectWorkspace(browserApi(), item.reference.referenceId.slice(5));
    const handle = await loadDirectoryHandle(item.reference.referenceId);
    if (handle === null) throw new Error("目录授权已失效，请重新选择工程目录");
    return new BrowserDirectoryProjectWorkspace(handle, item.reference.referenceId);
  };
  const guardQuickEdit = async (item: RecentProject) => {
    const owner = await projectIdentityOwner(indexedDB, item.projectId);
    if (projectOpenConflict(await recentStore.loadAll(), item.projectId, item.reference.referenceId, owner).conflict) throw Error('这个旧入口曾与其他工程共用保存。请先从项目卡片打开，核对本机版本或建立独立副本。');
    await claimProjectIdentity(indexedDB, item.projectId, item.reference.referenceId);
  };
  const openWorkspace = async (workspace: ProjectWorkspace, options?: ProjectArchiveImportOptions, directory = false): Promise<ProjectLifecycleSession> => {
    options?.signal?.throwIfAborted();
    options?.onProgress?.('reading');
    const manifest = workspace.readSelectedFiles ? await workspace.readSelectedFiles([PROJECT_MANIFEST_PATH]) : await workspace.readFiles();
    const probe = probeProject(manifest.files);
    options?.signal?.throwIfAborted(); options?.onProgress?.('checking');
    if (probe.status === 'future-read-only' || !probe.projectId) return compileAndFinish(workspace, options);
    const id = probe.projectId, registered = await recentStore.loadAll(), owner = await projectIdentityOwner(indexedDB, id);
    const match = projectOpenConflict(registered, id, workspace.reference.referenceId, owner, directory);
    const localDirectoryCollision = directory && owner === null && await hasProjectImportState(indexedDB, id);
    if (match.conflict || localDirectoryCollision) {
      if (!options?.onConflict) throw Error('此工程与本机保存共用身份，请从项目卡片选择打开方式。');
      options.onProgress?.('choosing');
      const choice = await options.onConflict({ title: probe.title ?? '工程', existing: match.existing, existingArchived: match.existing ? projectEntryIsArchived(match.existing) : false, suggestedTitle: importedCopyTitle(probe.title ?? '工程', registered.map(item => item.title)), context: directory ? 'directory' : 'legacy', sourceLocation: workspace.reference.displayLocation });
      options.signal?.throwIfAborted();
      if (choice.kind === 'cancel') throw new DOMException('已取消打开', 'AbortError');
      if (choice.kind === 'open') {
        if (!match.existing) throw Error('本机工程入口已变化，请返回项目列表重试。');
        // Only this explicit choice adopts the shared local snapshot. Never open a
        // different source reference under that same local namespace silently.
        await claimProjectIdentity(indexedDB, id, match.existing.reference.referenceId);
        const existingWorkspace = await recentWorkspace(match.existing);
        return compileAndFinish(existingWorkspace, options);
      }
      options.onProgress?.('checking');
      const source = await openProject(workspace);
      if (!source.project) throw Error('当前源工程只能只读打开，无法建立副本。');
      let imported = await prepareWorkspaceSource(source.project, indexedDB, workspace instanceof BrowserDirectoryProjectWorkspace ? workspace.directoryHandle : undefined, options.signal);
      imported = { ...imported, reviewNotes: pendingDeliveryMaterial(workspace.reference.referenceId, 'notes') ?? null, playtestProgress: pendingDeliveryMaterial(workspace.reference.referenceId, 'progress') ?? null };
      if ((await workspace.readFiles()).version !== source.hostVersion) throw Error('源工程在核对时发生变化，请重新打开后建立副本。');
      return importPrepared(forkImportedProject(imported, `project_${entropy().replaceAll('-', '')}`, choice.title), options);
    }
    let wroteDirectory = false;
    if (directory && owner === null) {
      options?.onProgress?.('checking');
      const source = await openProject(workspace);
      if (!source.project) return compileAndFinish(workspace, options);
      const prepared = await prepareWorkspaceSource(source.project, indexedDB, (workspace as BrowserDirectoryProjectWorkspace).directoryHandle, options?.signal);
      if ((await workspace.readFiles()).version !== source.hostVersion) throw Error('目录工程在核对时发生变化，请重新选择。');
      options?.signal?.throwIfAborted();
      const files = new IndexedDbProjectFileStore(indexedDB, id), acquisition = await files.acquire(`directory-open-${entropy()}`, Date.now(), 30_000);
      if (acquisition.status !== 'acquired') throw Error('其他窗口正在使用此工程，请稍后重新选择目录。');
      files.activateWriterLease(acquisition.lease);
      const assets = new IndexedDbAssetRepository(indexedDB, id); assets.activateWriterLease(acquisition.lease);
      try {
        if (await hasProjectImportState(indexedDB, id, true)) throw Error('其他窗口已建立此工程，请重新选择目录并核对打开方式。');
        options?.signal?.throwIfAborted(); options?.onProgress?.('writing');
        await files.write(IMPORT_OWNER_PATH, JSON.stringify({ referenceId: workspace.reference.referenceId }));
        await assets.replaceFromPortableBundle(prepared.index, prepared.blobs);
        wroteDirectory = true;
      } finally { assets.activateWriterLease(null); files.activateWriterLease(null); await files.release(acquisition.lease).catch(() => false); }
    } else await claimProjectIdentity(indexedDB, id, workspace.reference.referenceId);
    if (!wroteDirectory) options?.signal?.throwIfAborted();
    if (directory && workspace instanceof BrowserDirectoryProjectWorkspace) await saveDirectoryHandle(workspace.reference.referenceId, workspace.directoryHandle);
    return compileAndFinish(workspace, options, wroteDirectory);
  };
  const actions: ProjectHomeActions = {
    archiveRecent: async item => { await recentStore.archive(item.reference.referenceId); await refreshProjects(); },
    restoreRecent: async item => { await recentStore.restore(item.reference.referenceId); await refreshProjects(); },
    create: async (title) => {
      const workspace = managedWorkspace();
      const session = await createProject(workspace, title, entropy());
      await claimProjectIdentity(indexedDB, session.projectId, workspace.reference.referenceId);
      return finish(workspace, await compileLifecycleProject(workspace, session));
    },
    openDirectory: async (options) => openWorkspace(await pickBrowserDirectoryWorkspace(browserApi(), `directory-${entropy()}`), options, true),
    openRecent: async (item, options) => openWorkspace(await recentWorkspace(item), options),
    openRouteOverview: async (item,offset) => { await guardQuickEdit(item); return readTrustedRouteOverview(await recentWorkspace(item), offset===undefined?{}:{offset}); },
    openLazyScene: async (item, overview, sceneId) => {
      await guardQuickEdit(item);
      const scene = overview.scenePages.find((candidate) => candidate.id === sceneId);
      if (scene === undefined) throw new Error("当前 Route 窗口中没有这个场景");
      const workspace = await recentWorkspace(item);
      const editIndex = await readTrustedLazyEditIndex(workspace, overview.sourceVersion);
      return loadLazyScenePage(workspace, beginLazyScenePageLoad(createLazyScenePage(scene, overview.sourceVersion, editIndex)));
    },
    saveLazyScene: async (item, page) => { await guardQuickEdit(item); return saveLazyScenePage(await recentWorkspace(item), page); },
    openExample: async () => {
      const workspace = managedWorkspace(); const project = projectCanonicalFromStory(campusStoryProject, entropy());
      await workspace.writeFiles(saveProject(project), null); return finish(workspace,await openCompiledLifecycleProject(workspace));
    },
    openShowcase: async (id, options) => {
      const sample = await loadShowcase(id, options);
      return importPrepared(forkImportedProject(sample, `project_${entropy().replaceAll("-", "")}`, showcases[id].title), options);
    },
    openN23Benchmark: async () => {
      const workspace = managedWorkspace(); const project = projectCanonicalFromStory(loadN23BenchmarkProject(), entropy());
      await workspace.writeFiles(saveProject(project), null); return finish(workspace, await openCompiledLifecycleProject(workspace));
    },
    openN42MediaStage: async () => {
      const projectId = `n42_stage_${entropy().replaceAll("-", "")}`;
      const prepared = await prepareN42MediaStageFixture(globalThis.indexedDB, projectId);
      const workspace = managedWorkspace();
      await workspace.writeFiles(saveProject(prepared.project), null);
      return finish(workspace, await openCompiledLifecycleProject(workspace));
    },
    importArchive: async (file, options) => importPrepared(await importProjectArchiveInWorker(file, options), options),
    exportArchive: async (session) => {
      const assets = new IndexedDbAssetRepository(globalThis.indexedDB, session.projectId);
      const archive = await exportPortableProjectBundle(session, assets); const url = URL.createObjectURL(new Blob([archive as Uint8Array<ArrayBuffer>], { type: "application/zip" }));
      return { href: url, filename: `${session.title.replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-").replace(/[. ]+$/g, "").trim() || "world-project"}.zip`, byteLength: archive.byteLength, dispose: () => URL.revokeObjectURL(url) };
    }
  };
  async function importPrepared(initial: ImportedStudioArchive, options?: ProjectArchiveImportOptions) {
    let imported = initial;
    options?.signal?.throwIfAborted();
    for (let attempt = 0; attempt < 5; attempt++) {
      const id = imported.project.manifest.projectId, registered = await recentStore.loadAll();
      const owner = await projectIdentityOwner(indexedDB, id);
      const existing = owner === null ? registered.find(item => item.projectId === id && !projectEntryIsArchived(item)) ?? registered.find(item => item.projectId === id) : registered.find(item => item.projectId === id && item.reference.referenceId === owner);
      const personal = localStorage.getItem(`world-studio:playtest-notes:${id}`) !== null || localStorage.getItem(`world-studio:playtest-progress:${id}`) !== null;
      if (existing || personal || await hasProjectImportState(globalThis.indexedDB, id)) {
        options?.signal?.throwIfAborted();
        if (!options?.onConflict) throw Error('本机已有同一工程，请选择打开已有工程或导入独立副本。');
        options.onProgress?.('choosing');
        const choice = await options.onConflict({ title: imported.project.manifest.title, existing, existingArchived: existing ? projectEntryIsArchived(existing) : false, suggestedTitle: importedCopyTitle(imported.project.manifest.title, registered.map(item => item.title)) });
        options.signal?.throwIfAborted();
        if (choice.kind === 'cancel') throw new DOMException('已取消导入，现有工程未更改。', 'AbortError');
        if (choice.kind === 'open') {
          if (!existing) throw Error('本机工程入口已变化，请返回项目首页重新打开。');
          options.onProgress?.('opening');
          return actions.openRecent(existing, options);
        }
        imported = forkImportedProject(imported, `project_${entropy().replaceAll('-', '')}`, choice.title);
        continue;
      }
      options?.signal?.throwIfAborted();
      const files = new IndexedDbProjectFileStore(globalThis.indexedDB, id);
      const acquisition = await files.acquire(`portable-import-${entropy()}`, Date.now(), 30_000);
      if (acquisition.status !== 'acquired') continue;
      files.activateWriterLease(acquisition.lease);
      let assets: IndexedDbAssetRepository | undefined;
      try {
        // Another window can finish between the read-only check and acquisition.
        if (await hasProjectImportState(globalThis.indexedDB, id, true)) continue;
        options?.signal?.throwIfAborted();
        // From here, finish publication or report failure; never abandon live writes.
        options?.onProgress?.('writing');
        const workspace = managedWorkspace();
        await files.write(IMPORT_OWNER_PATH, JSON.stringify({ referenceId: workspace.reference.referenceId }));
        stageDeliveryMaterials(workspace.reference.referenceId, id, imported.reviewNotes, imported.playtestProgress);
        try {
          await workspace.writeFiles(saveProject(imported.project), null);
          if (!imported.legacyTextOnly) {
            assets = new IndexedDbAssetRepository(globalThis.indexedDB, id); assets.activateWriterLease(acquisition.lease);
            await assets.replaceFromPortableBundle(imported.index, imported.blobs);
          }
          options?.onProgress?.('opening');
          const opened = await finish(workspace, await openCompiledLifecycleProject(workspace));
          importedReferences.current.add(opened.reference.referenceId);
          return opened;
        } catch (error) { consumeDeliveryMaterial(workspace.reference.referenceId, 'notes'); consumeDeliveryMaterial(workspace.reference.referenceId, 'progress'); throw error; }
      } finally { assets?.activateWriterLease(null); files.activateWriterLease(null); await files.release(acquisition.lease).catch(() => false); }
    }
    throw Error('工程状态正在被其他窗口更新，请返回项目首页后重试导入。');
  }
  if (editing?.session.project) {
    if (editing.view === "structure") return <>
      <ProjectEntityManager
        returnLabel="返回创作"
        {...(editing.intent ? { initialCreate: editing.intent.create, initialStatementId: editing.intent.statementId, initialOptionId: editing.intent.optionId, returnAfterCreate: true } : {})}
        {...(editing.sceneId === undefined ? {} : { initialSceneId: editing.sceneId })}
        session={editing.session}
        workspace={editing.workspace}
        onSession={async (session) => {
          const compiled = await compileLifecycleProject(editing.workspace, session);
          compilers.current.set(session.reference.referenceId, compiled.compiler);
          setEditing((current) => current === null ? current : { ...current, session: compiled.session, compiler: compiled.compiler });
        }}
        onOpenEditor={(project,sceneId) => setEditing(current => current === null ? current : { ...current, intent: undefined, preferInitialProject: true, session: markProjectDirty(current.session, project), view: "content", sceneId: sceneId ?? current.sceneId ?? project.manifest.entrySceneId })}
      />
    </>;
    return <>
      <App
        workspaceReferenceId={editing.session.reference.referenceId}
        initialPreviewOpen={window.innerWidth >= 1480}
        initialDeliveryReview={editing.deliveryReview}
        initialDeliveryProgress={editing.deliveryProgress}
        onDeliveryProgressConsumed={() => { consumeDeliveryMaterial(editing.session.reference.referenceId, "progress"); setEditing(current => current === null ? null : { ...current, deliveryProgress: undefined }); }}
        onDeliveryReviewConsumed={() => { consumeDeliveryMaterial(editing.session.reference.referenceId, "notes"); setEditing(current => current === null ? null : { ...current, deliveryReview: undefined }); }}
        onReturnHome={() => setEditing(null)}
        onExportProject={async project => {
          const download = await actions.exportArchive(markProjectDirty(editing.session, project));
          const anchor = document.createElement("a");
          anchor.href = download.href; anchor.download = download.filename;
          document.body.append(anchor); anchor.click(); anchor.remove();
          setTimeout(download.dispose, 60_000);
        }}
        onOpenProject={(sceneId, intent, continuity) => setEditing(current => current === null ? current : { ...current, view: "structure", intent, continuity, ...(sceneId === undefined ? {} : { sceneId }) })}
        {...(editing.continuity === undefined ? {} : { continuity: editing.continuity })}
        initialProject={editing.session.project}
        preferInitialProject={editing.preferInitialProject ?? false}
        {...(editing.sceneId===undefined?{}:{initialSceneId:editing.sceneId})}
        {...(editing.compiler === null ? {} : { routeCompiler: editing.compiler })}
        onCanonicalProjectChange={(project) => setEditing((current) => current === null ? current : { ...current, session: markProjectDirty(current.session, project) })}
        onProjectChange={(story) => setEditing((current) => {
          if (current === null || current.session.project === null) return current;
          // App owns the resumed history now; release the older handoff graph.
          return { ...current, continuity: undefined, session: markProjectDirty(current.session, projectCanonicalWithStory(current.session.project, story)) };
        })}
        onCanonicalProjectSave={async (project) => {
          const current = editing;
          const compiled = await saveCompiledLifecycleProject(current.workspace, markProjectDirty(current.session, project));
          compilers.current.set(compiled.session.reference.referenceId, compiled.compiler);
          setEditing((latest) => latest === null ? latest : { ...latest, session: compiled.session, compiler: compiled.compiler });
        }}
        onProjectSave={async (story) => {
          const current = editing;
          if (current.session.project === null) return;
          const dirty = markProjectDirty(current.session, projectCanonicalWithStory(current.session.project, story));
          const compiled = await saveCompiledLifecycleProject(current.workspace, dirty);
          compilers.current.set(compiled.session.reference.referenceId, compiled.compiler);
          setEditing((latest) => latest === null ? latest : { ...latest, session: compiled.session, compiler: compiled.compiler });
        }}
      />
    </>;
  }
  return <ProjectHome recent={recent} archived={archived} actions={actions} resumeDescription={item => studioWorkDescription(item.reference.referenceId, item.projectId)} onEnter={(session)=>{const workspace=workspaces.current.get(session.reference.referenceId),compiler=compilers.current.get(session.reference.referenceId);if(workspace===undefined||compiler===undefined)throw new Error("Project workspace is unavailable");setEditing({session,workspace,compiler,view:"content",preferInitialProject:importedReferences.current.delete(session.reference.referenceId),deliveryReview:pendingDeliveryMaterial(session.reference.referenceId, "notes"),deliveryProgress:pendingDeliveryMaterial(session.reference.referenceId, "progress")});}} />;
}
