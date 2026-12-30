import { StoryEventDialog } from "./StoryEventDialog";
import { ItemCommandDialog } from "./ItemCommandDialog";
import { SharedInventoryDialog, sharedInventoryCommands } from "./SharedInventoryDialog";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { analyzeProjectEntityReferences, caseLocationPresentationOrigin, createCharacterEntity, createProjectService, createVariableEntity, executeProjectBatch, markProjectDirty, redoProject, saveLifecycleProject, searchProjectEntities, undoProject, type ProjectCommand, type ProjectLifecycleSession, type ProjectServiceState, type ProjectWorkspace } from "@world-studio/project-domain";
import { ENTITY_LABELS, ProjectEntityDialog, SCOPE_LABELS, TYPE_LABELS, type EntityKind, type EntitySection, type EntityTarget, type EntityValues } from "./project-entity-dialog";
import { StudioIcon } from "./studio-icon";
import { WorkspaceDialog } from "./WorkspaceDialog";
import { TestimonyChapterDialog } from "./TestimonyChapterDialog";
import { GameplayStoryLinkDialog } from "./GameplayStoryLinkDialog";
import { storyLinkCommands } from "./gameplay-story-links";
import { InteractiveCaseDialog } from "./InteractiveCaseDialog";
import { readCase, recipeField, type CaseRecipe } from "./interactive-case";
import { caseCommands } from "./interactive-case-update";
import { canMigrateCaseCommands } from "./case-command-migration";
import { buildTestimonyChapter, type TestimonyDraft } from "./testimony-chapter";
import { IndexedDbAssetRepository } from "./indexeddb-asset-repository";
import { IndexedDbProjectFileStore } from "./indexeddb-project-store";
import { ruleArtEntity, type RuleArtResource } from "./item-command-portability";
import type { ItemCommandOrigin, JsonObject, SharedInventory, WebPlayerAppearance } from "@world-studio/project-domain";

interface PendingDelete { readonly kind: EntityKind; readonly id: string; readonly name: string; readonly references: ReturnType<typeof analyzeProjectEntityReferences>; }
interface EntityActionTarget { readonly kind: EntityKind; readonly id: string; readonly name: string; }
type StructureTool = "search" | "history" | EntityActionTarget;
const defaultId = () => crypto.randomUUID().replaceAll("-", "").slice(0, 16);
const entitySection = (kind: EntityKind): EntitySection => kind === "character" ? "characters" : kind === "variable" ? "variables" : "chapters";
const sectionTabs = [
  { id: "chapters", label: "章节与场景", color: "violet", icon: "story" },
  { id: "characters", label: "角色", color: "coral", icon: "characters" },
  { id: "variables", label: "变量", color: "teal", icon: "variables" },
] as const;

export function ProjectEntityManager({ session, workspace, onSession, onOpenEditor, initialSceneId, initialStatementId, initialOptionId, initialCreate, returnAfterCreate = false, returnLabel = "进入内容编辑器", idFactory = defaultId }: {
  readonly session: ProjectLifecycleSession; readonly workspace: ProjectWorkspace;
  readonly onSession: (session: ProjectLifecycleSession) => void | Promise<void>;
  readonly onOpenEditor: (project: NonNullable<ProjectLifecycleSession["project"]>, sceneId?: string) => void;
  readonly initialSceneId?: string; readonly initialStatementId?: string | undefined; readonly initialOptionId?: string | undefined; readonly initialCreate?: EntityKind | "testimony" | "interactive-case" | "case-link" | "shared-items" | "item-commands" | "story-events"; readonly returnAfterCreate?: boolean;
  readonly returnLabel?: string; readonly idFactory?: () => string;
}) {
  const [service, setService] = useState(() => createProjectService(session.project!));
  const [commandEditor,setCommandEditor]=useState(initialCreate==="item-commands");
  const [presentOrigin, setPresentOrigin] = useState<ItemCommandOrigin>();
  const [migrationChapterId,setMigrationChapterId]=useState<string>();
  const [eventEditor,setEventEditor]=useState(initialCreate==="story-events");
  const [itemEditor,setItemEditor]=useState(initialCreate==='shared-items');
  const [pointReward,setPointReward]=useState<{scene:string;step:string;option:string}|null>(null);
  const initialEntity = initialCreate === "story-events" || initialCreate === 'item-commands' || initialCreate === 'shared-items' || initialCreate === 'testimony' || initialCreate === 'interactive-case' || initialCreate === 'case-link' ? undefined : initialCreate;
  const [section, setSection] = useState<EntitySection>(initialEntity ? entitySection(initialEntity) : "chapters");
  const [testimonyOpen, setTestimonyOpen] = useState(initialCreate === 'testimony');
  const [caseEditor,setCaseEditor] = useState<{key:string;recipe:CaseRecipe|null}|null>(()=>initialCreate==='interactive-case'?{key:idFactory(),recipe:null}:null);
  const [linkChapter, setLinkChapter] = useState<string | null>(initialCreate === "case-link" ? "" : null);
  const [expandedCases,setExpandedCases] = useState<ReadonlySet<string>>(()=>new Set());
  const [createdEntry, setCreatedEntry] = useState('');
  const [tool, setTool] = useState<StructureTool | null>(null);
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("已同步");
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<EntityTarget | null>(initialEntity ? { kind: initialEntity, ...(initialEntity === "scene" ? { chapterId: session.project!.chapters.find(chapter => chapter.scenePaths.includes(`scenes/${initialSceneId ?? session.project!.manifest.entrySceneId}.json`))!.id } : {}) } : null);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const [replacement, setReplacement] = useState("");
  const [saving, setSaving] = useState(false);
  const saveInFlight = useRef(false);
  const latestSession = useRef(session);
  const deleteDialog = useRef<HTMLDialogElement>(null);
  const searchButton = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<HTMLButtonElement | null>(null);
  const [savedRevision, setSavedRevision] = useState(0);
  const project = service.project;
  const ruleAssets = useMemo(() => globalThis.indexedDB ? new IndexedDbAssetRepository(indexedDB, session.projectId) : null, [session.projectId]);
  const chapterSceneCount = pendingDelete?.kind === "chapter" ? project.chapters.find(chapter => chapter.id === pendingDelete.id)?.scenePaths.length ?? 0 : 0;
  const currentSceneId = project.scenes.some(scene => scene.id === initialSceneId) ? initialSceneId : project.manifest.entrySceneId;
  const results = useMemo(() => tool === "search" && query.trim() ? searchProjectEntities(project, query) : [], [project, query, tool]);
  const scenesByPath = useMemo(() => new Map(project.scenes.map(scene => [`scenes/${scene.id}.json`, scene])), [project.scenes]);
  const chaptersByPath = useMemo(() => new Map(project.chapters.flatMap(chapter => chapter.scenePaths.map(path => [path, chapter] as const))), [project.chapters]);
  const actionTarget = typeof tool === "object" ? tool : null;
  const actionPath = `scenes/${actionTarget?.id}.json`;
  const actionChapter = actionTarget?.kind === "scene" ? chaptersByPath.get(actionPath) : undefined;
  const orderedEntities = actionTarget?.kind === "chapter" ? project.chapters
    : actionTarget?.kind === "character" ? project.characters.characters
    : actionTarget?.kind === "variable" ? project.variables.variables : [];
  const actionIndex = actionTarget?.kind === "scene"
    ? actionChapter?.scenePaths.indexOf(actionPath) ?? -1
    : orderedEntities.findIndex(item => item.id === actionTarget?.id);
  const actionCount = actionChapter?.scenePaths.length ?? orderedEntities.length;
  const actionLabel = actionTarget && ENTITY_LABELS[actionTarget.kind];
  useEffect(() => { latestSession.current = session; }, [session]);
  useLayoutEffect(() => {
    const panel = deleteDialog.current;
    if (pendingDelete && panel && !panel.open) panel.showModal();
    return () => { if (panel?.open) panel.close(); };
  }, [pendingDelete]);
  useLayoutEffect(() => {
    if (eventEditor || commandEditor || itemEditor || tool || editing || pendingDelete || testimonyOpen || caseEditor || linkChapter !== null || !returnFocus.current) return;
    const button = returnFocus.current;
    returnFocus.current = null;
    (button.isConnected ? button : searchButton.current)?.focus({ preventScroll: true });
  }, [tool, editing, pendingDelete, testimonyOpen, caseEditor, linkChapter, itemEditor,commandEditor,eventEditor]);

  const apply = (commands: readonly Record<string, unknown>[]): ProjectServiceState | null => {
    if (saveInFlight.current) return null;
    const result = executeProjectBatch(service, commands.map(command => ({ ...command, commandId: `command_${idFactory()}`, expectedRevision: service.revision })) as ProjectCommand[]);
    if (!result.ok) { setError(result.error.message); return null; }
    setService(result.state); setError(null); setMessage("修改已应用，请保存工程。");
    return result.state;
  };
  const run = (command: Record<string, unknown>) => apply([command]);
  const adoptItemCommand = async (config: SharedInventory, variables: readonly JsonObject[], resources: readonly RuleArtResource[], appearance?: WebPlayerAppearance) => {
    if (saveInFlight.current) return;
    setError(null);
    const commands: Record<string, unknown>[] = [
      ...variables.map(variable => ({kind:"variable.create", variable})),
    ];
    if (appearance || resources.length)
      commands.push({kind:"project.item-command-presentation", appearance, assets:resources.map(ruleArtEntity), records:resources.map(resource => resource.record)});
    commands.push(...sharedInventoryCommands(project, config));
    const next = executeProjectBatch(service, commands.map(command => ({
      ...command, commandId:`command_${idFactory()}`, expectedRevision:service.revision,
    })) as ProjectCommand[]);
    if (!next.ok) { setError(next.error.message); return; }
    try {
      if (resources.length) {
        if (!ruleAssets) throw Error("当前工程的素材库不可用，请稍后重试。");
        const files = new IndexedDbProjectFileStore(indexedDB, session.projectId);
        const access = await files.acquire("rule-art-" + crypto.randomUUID(), Date.now(), 30_000);
        if (access.status !== "acquired") throw Error("素材库正在被另一个窗口使用，请稍后重试。");
        ruleAssets.activateWriterLease(access.lease);
        try {
          const index = await ruleAssets.loadIndex();
          await ruleAssets.importNewAssets(resources.map(row => row.input), {
            expectedIndexRevision:index.indexRevision, maxBytes:32 * 1024 * 1024,
          });
        } finally {
          ruleAssets.activateWriterLease(null);
          await files.release(access.lease).catch(() => false);
        }
      }
      setService(next.state);
      setCommandEditor(false);
      setPresentOrigin(undefined);
      setMigrationChapterId(undefined);
      setMessage("道具命令已采用，请保存工程。");
      if (returnAfterCreate) onOpenEditor(next.state.project, currentSceneId);
    } catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)); }
  };
  const addTestimony = (draft: TestimonyDraft) => {
    try {
      const chapter = buildTestimonyChapter(draft, project.scenes.map(scene => scene.id), idFactory());
      if (!apply(chapter.commands)) return;
      setCreatedEntry(chapter.entry);
      setTestimonyOpen(false);
      setMessage('已加入盘问章节。可在修改记录中整章撤销，请保存工程。');
    } catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)); }
  };
  const open = (target: EntityTarget, trigger?: HTMLButtonElement) => {
    if (saving) return;
    if (trigger) returnFocus.current = trigger;
    setError(null);
    setTool(null);
    const chapter = chaptersByPath.get(`scenes/${currentSceneId}.json`);
    setEditing(target.kind === "scene" && !target.id && !target.chapterId && chapter ? { ...target, chapterId: chapter.id } : target);
  };
  const openTool = (next: StructureTool, trigger: HTMLButtonElement) => {
    returnFocus.current = trigger;
    setError(null);
    if (next === "search") setQuery("");
    setTool(next);
  };
  const close = () => { setEditing(null); setError(null); if (returnAfterCreate) onOpenEditor(project, currentSceneId); };
  const submit = (values: EntityValues) => {
    if (!editing) return;
    try {
      const { kind, id } = editing;
      let state: ProjectServiceState | null;
      let nextSceneId = currentSceneId;
      if (kind === "scene") {
        if (id) {
          const chapter = project.chapters.find(item => item.scenePaths.includes(`scenes/${id}.json`));
          const commands: Record<string, unknown>[] = [];
          if (project.scenes.find(item => item.id === id)?.title !== values.name) commands.push({ kind: "scene.rename", sceneId: id, title: values.name });
          if (chapter?.id !== values.chapterId) commands.push({ kind: "scene.move", sceneId: id, chapterId: values.chapterId, index: project.chapters.find(item => item.id === values.chapterId)!.scenePaths.length });
          state = apply(commands);
        } else {
          nextSceneId = `scene_${idFactory()}`;
          state = apply([{ kind: "scene.create", chapterId: values.chapterId, sceneId: nextSceneId, title: values.name }, { kind: "statement.insert", sceneId: nextSceneId, statement: { id: `statement_${idFactory()}`, kind: "end", endingName: "未命名结局" } }]);
        }
      } else if (kind === "chapter") state = run(id ? { kind: "chapter.rename", chapterId: id, title: values.name } : { kind: "chapter.create", chapterId: `chapter_${idFactory()}`, title: values.name });
      else if (kind === "character") {
        const character = createCharacterEntity(id ?? `character_${idFactory()}`, values.name, values.color, values.portraitSlots.split(",").map(value => value.trim()).filter(Boolean), values.defaultExpression.trim());
        state = run(id ? { kind: "character.update", characterId: id, patch: character } : { kind: "character.create", character });
      } else {
        const value = values.variableType === "boolean" ? values.defaultValue === "true" : values.variableType === "number" ? Number(values.defaultValue) : values.defaultValue;
        const variable = createVariableEntity(id ?? `variable_${idFactory()}`, values.name, values.variableType, value, values.scope);
        state = run(id ? { kind: "variable.update", variableId: id, patch: variable } : { kind: "variable.create", variable });
      }
      if (!state) return;
      setEditing(null);
      if (returnAfterCreate) onOpenEditor(state.project, nextSceneId);
      else setMessage(`${ENTITY_LABELS[kind]}已${id ? "更新" : "创建"}，请保存工程。`);
    } catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)); }
  };
  const requestDelete = ({ kind, id, name }: EntityActionTarget) => {
    setError(null);
    setReplacement("");
    setTool(null);
    setPendingDelete({ kind, id, name, references: analyzeProjectEntityReferences(project, id) });
  };
  const cancelDelete = () => { setPendingDelete(null); setError(null); };
  const confirmDelete = () => {
    if (!pendingDelete) return;
    const replacementField = pendingDelete.kind === "scene" ? "replacementSceneId" : pendingDelete.kind === "character" ? "replacementCharacterId" : pendingDelete.kind === "variable" ? "replacementVariableId" : undefined;
    if (run({ kind: `${pendingDelete.kind}.delete`, [`${pendingDelete.kind}Id`]: pendingDelete.id, ...(replacementField && replacement ? { [replacementField]: replacement } : {}) })) setPendingDelete(null);
  };
  const save = async () => {
    if (saveInFlight.current) return;
    saveInFlight.current = true; setSaving(true); setError(null); setMessage("正在保存…");
    try {
      const saved = await saveLifecycleProject(workspace, markProjectDirty(latestSession.current, project));
      latestSession.current = saved;
      await onSession(saved);
      setSavedRevision(service.revision); setMessage("已保存到工程目录");
    } catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)); setMessage("保存未完成，修改仍保留，请重试。"); }
    finally { saveInFlight.current = false; setSaving(false); }
  };
  const moveEntity = (index: number) => {
    if (!actionTarget || index < 0 || index >= actionCount) return;
    const { kind, id } = actionTarget;
    if (kind === "scene") {
      if (actionChapter) run({ kind: "scene.move", sceneId: id, chapterId: actionChapter.id, index });
    } else run({ kind: `${kind}.move`, [`${kind}Id`]: id, index });
  };
  const more = (target: EntityActionTarget) => (
    <button type="button" className="entity-icon-button" disabled={saving} aria-haspopup="dialog"
      title={`更多${ENTITY_LABELS[target.kind]}操作`} aria-label={`${ENTITY_LABELS[target.kind]}操作：${target.name}`}
      onClick={event => openTool(target, event.currentTarget)}>
      <StudioIcon name="more" />
    </button>
  );
  const edit = (target: EntityActionTarget) => (
    <button type="button" disabled={saving} aria-haspopup="dialog" aria-label={`编辑${ENTITY_LABELS[target.kind]}：${target.name}`}
      onClick={event => open(target, event.currentTarget)}>编辑</button>
  );
  const sectionCounts = {
    chapters: project.scenes.length,
    characters: project.characters.characters.length,
    variables: project.variables.variables.length,
  };

  return (
    <main className="entity-manager entity-workspace" aria-label="项目结构管理">
      <header className="entity-topbar">
        <div className="entity-topbar__identity">
          <button type="button" className="entity-icon-button" aria-label={returnLabel} title={returnLabel} disabled={saving} onClick={() => onOpenEditor(project, currentSceneId)}>
            <StudioIcon name="back" />
          </button>
          <div>
            <h1>章节与角色</h1>
            <p>{project.manifest.title}</p>
          </div>
        </div>
        <div className="entity-topbar__actions">
          <button type="button" disabled={saving} aria-haspopup="dialog" onClick={e=>{returnFocus.current=e.currentTarget;setError(null);setItemEditor(true);}}>共享道具</button>
          <button type="button" disabled={saving} aria-haspopup="dialog" onClick={e=>{returnFocus.current=e.currentTarget;setError(null);setEventEditor(true);}}>玩法事件</button>
          <button type="button" aria-haspopup="dialog" disabled={saving} onClick={e=>{returnFocus.current=e.currentTarget;setError(null);setCommandEditor(true)}}>道具命令</button>
          <button ref={searchButton} type="button" className="entity-icon-button" aria-label="搜索作品内容" title="搜索作品内容" aria-haspopup="dialog" disabled={saving}
            onClick={event => openTool("search", event.currentTarget)}><StudioIcon name="search" /></button>
          <button type="button" className="entity-icon-button" aria-label="修改记录" title="修改记录" aria-haspopup="dialog" disabled={saving}
            onClick={event => openTool("history", event.currentTarget)}><StudioIcon name="history" /></button>
          <button type="button" className="studio-primary" disabled={saving} onClick={() => void save()}>{saving ? "正在保存…" : "保存工程"}</button>
        </div>
      </header>
      <p className={`entity-save-status${service.revision !== savedRevision ? " is-dirty" : ""}`} role="status">{message}</p>
      {createdEntry && project.scripts[createdEntry] && <button type="button" disabled={saving} onClick={() => onOpenEditor(project, createdEntry)}>{createdEntry.startsWith('scene_play_')?'进入玩法写作':'进入盘问写作'}</button>}
      {error && !eventEditor && !commandEditor && !itemEditor && !tool && !editing && !pendingDelete && !testimonyOpen && !caseEditor && linkChapter === null && <p role="alert" className="entity-form-error">{error}</p>}
      {commandEditor && <ItemCommandDialog project={project} sceneId={presentOrigin?.sceneId ?? currentSceneId} stepId={presentOrigin?.stepId ?? initialStatementId} optionId={presentOrigin?.optionId ?? initialOptionId} migrationChapterId={migrationChapterId} error={error} reader={ruleAssets}
        onClose={()=>{setCommandEditor(false);setPresentOrigin(undefined);setMigrationChapterId(undefined);setError(null);if(returnAfterCreate)onOpenEditor(project,currentSceneId)}}
        onApply={adoptItemCommand}/>}
      {eventEditor && <StoryEventDialog project={project} sceneId={currentSceneId} stepId={initialStatementId} idFactory={idFactory} error={error}
        onClose={()=>{setEventEditor(false);setError(null);if(returnAfterCreate)onOpenEditor(project,currentSceneId);}}
        onApply={events=>{
          const next=run({kind:"project.story-events",events});
          if (!next) return;
          setEventEditor(false); setMessage("玩法事件已应用，请保存工程。");
          if(returnAfterCreate)onOpenEditor(next.project,currentSceneId);
        }}/>}
      {itemEditor && <SharedInventoryDialog project={project} reader={ruleAssets} sceneId={pointReward?.scene??currentSceneId??project.manifest.entrySceneId} stepId={pointReward?.step??initialStatementId} initialOption={pointReward?.option} error={error}
        onClose={()=>{setItemEditor(false);setPointReward(null);setError(null);if(returnAfterCreate&&!pointReward)onOpenEditor(project,currentSceneId);}}
        onApply={config=>{const next=apply(sharedInventoryCommands(project,config));if(!next)return;setItemEditor(false);setPointReward(null);setMessage("共享道具已应用，请保存工程。");if(returnAfterCreate&&!pointReward)onOpenEditor(next.project,currentSceneId);}}/>}
      {linkChapter !== null && <GameplayStoryLinkDialog project={project} initialChapterId={linkChapter} initialSceneId={currentSceneId ?? project.manifest.entrySceneId} initialStepId={initialStatementId} error={error}
        onClose={() => {
          setLinkChapter(null); setError(null);
          if (initialCreate === "case-link" && returnAfterCreate) onOpenEditor(project, currentSceneId);
        }}
        onUndo={() => { setService(undoProject(service)); setError(null); setMessage("已撤销剧情接入修改，请保存工程。"); }}
        onCommit={(chapterId, change) => {
          try {
            if (!apply(storyLinkCommands(project, chapterId, change))) return false;
            setMessage("剧情接入已更新，可在修改记录中撤销。请保存工程。");
            return true;
          } catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)); return false; }
        }} />}
      {caseEditor && <InteractiveCaseDialog onPointReward={(scene,step,option)=>{setError(null);setPointReward({scene,step,option});setItemEditor(true)}} project={project} existing={caseEditor.recipe} entry={'scene_play_'+caseEditor.key+'_entry'} error={error}
        onClose={()=>{setCaseEditor(null);setError(null);if(returnAfterCreate&&!service.revision)onOpenEditor(project,currentSceneId);}}
        onApply={(recipe,makeEntry,presentPlaceId)=>{
          try {
            const batch=caseCommands(project,caseEditor.key,recipe,makeEntry);
            if(!apply(batch.commands))return;
            setCreatedEntry(batch.entry);setCaseEditor(null);setMessage('玩法已应用，可从章节标题旁重新编辑。请保存工程。');
            if (presentPlaceId) {
              setPresentOrigin(caseLocationPresentationOrigin('scene_play_' + caseEditor.key + '_place_' + presentPlaceId));
              setCommandEditor(true);
            }
          } catch(e){setError(e instanceof Error?e.message:String(e));}
        }}/>}
      {testimonyOpen && <TestimonyChapterDialog project={project} error={error} onApply={addTestimony} onClose={() => {
        setTestimonyOpen(false); setError(null);
        if (returnAfterCreate && !service.revision) onOpenEditor(project, currentSceneId);
      }} />}

      <nav className="workspace-section-tabs entity-section-tabs" aria-label="项目结构分区">
        {sectionTabs.map(({ id, label, color, icon }) => (
          <button type="button" key={id} disabled={saving} aria-label={label} aria-pressed={section === id} data-color={color} onClick={() => setSection(id)}>
            <StudioIcon name={icon} />{label}<span>{sectionCounts[id]}</span>
          </button>
        ))}
      </nav>

      <section hidden={section !== "chapters"} className="entity-content-section" aria-labelledby="chapters-heading">
        <div className="entity-section-heading">
          <div><h2 id="chapters-heading">章节与场景</h2><p>选择场景继续写作。</p></div>
          <div className="entity-controls">
            <button type="button" disabled={saving} aria-haspopup="dialog" onClick={event=>{
              returnFocus.current=event.currentTarget;setError(null);setCaseEditor({key:idFactory(),recipe:null});
            }}>调查与推理玩法</button>
            <button type="button" disabled={saving} aria-haspopup="dialog" onClick={event => {
              returnFocus.current = event.currentTarget; setError(null); setTestimonyOpen(true);
            }}>添加证词盘问</button>
            <button type="button" disabled={saving} aria-haspopup="dialog" onClick={event => open({ kind: "chapter" }, event.currentTarget)}><StudioIcon name="plus" />新增章节</button>
            <button type="button" className="studio-primary" disabled={saving} aria-haspopup="dialog" onClick={event => open({ kind: "scene" }, event.currentTarget)}><StudioIcon name="plus" />新增场景</button>
          </div>
        </div>
        <ol className="entity-chapter-list">
          {project.chapters.map(chapter => (
            <li key={chapter.id} className="entity-chapter">
              <header>
                <span className="entity-symbol"><StudioIcon name="story" /></span>
                <div className="entity-row-title"><h3>{chapter.title}</h3><small>{chapter.scenePaths.length} 个场景</small></div>
                {chapter.preservedFields?.[recipeField] && <div className="case-chapter-actions"><button type="button" aria-haspopup="dialog" disabled={saving} onClick={event=>{
                  returnFocus.current=event.currentTarget;
                  try { const recipe=readCase(chapter.preservedFields?.[recipeField]);setError(null);setCaseEditor({key:chapter.id.slice('chapter_play_'.length),recipe}); }
                  catch(e){setError(e instanceof Error?e.message:String(e));}
                }}>编辑玩法</button><button type="button" aria-haspopup="dialog" disabled={saving} onClick={event => {
                  returnFocus.current = event.currentTarget; setError(null); setLinkChapter(chapter.id);
                }}>接入剧情</button><button type="button" aria-expanded={expandedCases.has(chapter.id)} aria-controls={'chapter-scenes-'+chapter.id}
                  onClick={()=>setExpandedCases(previous=>{
                    const next=new Set(previous);
                    if(next.has(chapter.id))next.delete(chapter.id);else next.add(chapter.id);
                    return next;
                  })}>{expandedCases.has(chapter.id)?'收起场景':'展开场景'}</button></div>}
                {canMigrateCaseCommands(chapter) && <button type="button" aria-haspopup="dialog" disabled={saving}
                  onClick={event=>{returnFocus.current=event.currentTarget;setError(null);setMigrationChapterId(chapter.id);setCommandEditor(true);}}>
                  迁移道具命令
                </button>}
                {more({ kind: "chapter", id: chapter.id, name: chapter.title })}
              </header>
              <ol id={'chapter-scenes-'+chapter.id} hidden={Boolean(chapter.preservedFields?.[recipeField])&&!expandedCases.has(chapter.id)}>
                {chapter.scenePaths.map((path, index) => {
                  const scene = scenesByPath.get(path);
                  if (!scene) return null;
                  const isEntry = project.manifest.entrySceneId === scene.id;
                  return (
                    <li className="entity-scene" key={scene.id}>
                      <span className="entity-scene-number">{String(index + 1).padStart(2, "0")}</span>
                      <div className="entity-row-title">
                        <strong>{scene.title}</strong>
                        <div className="entity-scene-meta"><small>{project.scripts[scene.id]?.statements.length ?? 0} 个步骤</small>{isEntry && <span>游戏开场</span>}</div>
                      </div>
                      <div className="entity-controls">
                        <button type="button" className="entity-write" disabled={saving} aria-label={`编辑场景：${scene.title}`} onClick={() => onOpenEditor(project, scene.id)}><StudioIcon name="write" />写作</button>
                        {more({ kind: "scene", id: scene.id, name: scene.title })}
                      </div>
                    </li>
                  );
                })}
              </ol>
              <button type="button" className="entity-chapter-add" disabled={saving} aria-haspopup="dialog" aria-label={`向${chapter.title}添加场景`}
                onClick={event => open({ kind: "scene", chapterId: chapter.id }, event.currentTarget)}><StudioIcon name="plus" />添加场景</button>
            </li>
          ))}
        </ol>
      </section>

      <section hidden={section !== "characters"} className="entity-content-section" aria-labelledby="characters-heading">
        <div className="entity-section-heading">
          <div><h2 id="characters-heading">角色</h2><p>编辑对白角色、颜色和立绘槽位。</p></div>
          <button type="button" className="studio-primary" disabled={saving} aria-haspopup="dialog" onClick={event => open({ kind: "character" }, event.currentTarget)}><StudioIcon name="plus" />新增角色</button>
        </div>
        {!project.characters.characters.length && <div className="entity-empty"><StudioIcon name="characters" /><h3>故事里的第一位角色</h3><p>输入名字即可开始写对白，立绘可以稍后添加。</p></div>}
        <ul className="entity-character-list">
          {project.characters.characters.map(character => {
            const name = String(character.displayName);
            const target = { kind: "character", id: String(character.id), name } as const;
            return (
              <li key={target.id} className="entity-character">
                <span className="entity-avatar" style={{ backgroundColor: String(character.color) }}>{name.slice(0, 1)}</span>
                <div className="entity-row-title"><h3>{name}</h3><small>{Array.isArray(character.portraitSlots) ? character.portraitSlots.length : 1} 个立绘槽位</small></div>
                <div className="entity-controls">{edit(target)}{more(target)}</div>
              </li>
            );
          })}
        </ul>
      </section>

      <section hidden={section !== "variables"} className="entity-content-section" aria-labelledby="variables-heading">
        <div className="entity-section-heading">
          <div><h2 id="variables-heading">变量</h2><p>记录好感度、已做出的选择和路线条件。</p></div>
          <button type="button" className="studio-primary" disabled={saving} aria-haspopup="dialog" onClick={event => open({ kind: "variable" }, event.currentTarget)}><StudioIcon name="plus" />新增变量</button>
        </div>
        {!project.variables.variables.length && <div className="entity-empty"><StudioIcon name="variables" /><h3>让选择影响故事</h3><p>例如用数值记录好感度，或用开关记录是否找到线索。</p></div>}
        <ul className="entity-variable-list">
          {project.variables.variables.map(variable => {
            const name = String(variable.name);
            const target = { kind: "variable", id: String(variable.id), name } as const;
            return (
              <li key={target.id} className="entity-variable">
                <span className="entity-symbol" data-kind="variable"><StudioIcon name="variables" /></span>
                <div className="entity-row-title">
                  <h3>{name}</h3>
                  <small>{TYPE_LABELS[variable.type as keyof typeof TYPE_LABELS]} · 初始值 {typeof variable.defaultValue === "boolean" ? variable.defaultValue ? "是" : "否" : String(variable.defaultValue)} · {SCOPE_LABELS[variable.scope as keyof typeof SCOPE_LABELS]}</small>
                </div>
                <div className="entity-controls">{edit(target)}{more(target)}</div>
              </li>
            );
          })}
        </ul>
      </section>

      {tool === "search" && (
        <WorkspaceDialog title="搜索作品内容" className="entity-tool-dialog entity-search-dialog" initialFocusLabel="搜索全部实体" onClose={() => setTool(null)}>
          <label className="entity-search"><StudioIcon name="search" /><input type="search" aria-label="搜索全部实体" value={query} onChange={event => setQuery(event.target.value)} placeholder="搜索名称或 ID…" /></label>
          {!query.trim() ? <p className="entity-tool-hint">可查找章节、场景、角色和变量。</p> : results.length === 0 ? <p className="entity-tool-hint" role="status">找不到匹配的作品内容。</p> : (
            <ul className="entity-search-results" aria-label="搜索结果">
              {results.map(item => {
                const chapter = item.kind === "scene" ? chaptersByPath.get(`scenes/${item.id}.json`) : undefined;
                return (
                  <li key={`${item.kind}:${item.id}`}>
                    <button type="button" onClick={() => { setSection(entitySection(item.kind)); open({ kind: item.kind, id: item.id }); }}>
                      <strong>{item.label}</strong><small>{chapter ? `${item.detail} · ${chapter.title}` : item.detail}</small>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </WorkspaceDialog>
      )}

      {tool === "history" && (
        <WorkspaceDialog title="修改记录" className="entity-tool-dialog" onClose={() => setTool(null)}>
          <div className="entity-tool-actions">
            <button type="button" disabled={!service.undoStack.length} onClick={() => { setService(undoProject(service)); setMessage("已撤销，请保存工程。"); setTool(null); }}>撤销</button>
            <button type="button" disabled={!service.redoStack.length} onClick={() => { setService(redoProject(service)); setMessage("已重做，请保存工程。"); setTool(null); }}>重做</button>
          </div>
          {!service.undoStack.length && !service.redoStack.length && <p className="entity-tool-hint">暂无可撤销或重做的修改。</p>}
        </WorkspaceDialog>
      )}

      {actionTarget && (
        <WorkspaceDialog title={`${actionLabel}操作`} location={actionTarget.name} className="entity-tool-dialog" onClose={() => { setTool(null); setError(null); }}>
          <div className="entity-tool-actions">
            <button type="button" aria-label={actionTarget.kind === "scene" ? `修改场景：${actionTarget.name}` : undefined} onClick={() => open(actionTarget)}>
              <StudioIcon name="write" />{actionTarget.kind === "scene" ? "编辑名称与章节" : `编辑${actionLabel}`}
            </button>
            {actionTarget.kind === "scene" && project.manifest.entrySceneId !== actionTarget.id && (
              <button type="button" onClick={() => {
                if (run({ kind: "scene.set-entry", sceneId: actionTarget.id })) {
                  setMessage(`已将“${actionTarget.name}”设为游戏开场，请保存工程。`);
                  setTool(null);
                }
              }}><StudioIcon name="story" />设为游戏开场</button>
            )}
            <div className="entity-tool-order">
              <button type="button" aria-label={`${actionTarget.name}上移`} disabled={actionIndex <= 0} onClick={() => moveEntity(actionIndex - 1)}><span aria-hidden="true">↑</span> 上移</button>
              <button type="button" aria-label={`${actionTarget.name}下移`} disabled={actionIndex < 0 || actionIndex >= actionCount - 1} onClick={() => moveEntity(actionIndex + 1)}><span aria-hidden="true">↓</span> 下移</button>
              <small role="status">第 {actionIndex + 1} 项，共 {actionCount} 项</small>
            </div>
            <div className="entity-tool-id"><small>{actionLabel} ID</small><code>{actionTarget.id}</code></div>
            <button type="button" className="entity-danger-text" aria-label={`删除${actionLabel}${actionTarget.name}`} onClick={() => requestDelete(actionTarget)}><StudioIcon name="trash" />删除{actionLabel}</button>
          </div>
          {error && <p role="alert" className="entity-form-error">{error}</p>}
        </WorkspaceDialog>
      )}

      {editing && <ProjectEntityDialog key={`${editing.kind}:${editing.id ?? "new"}`} project={project} target={editing} returnAfterCreate={returnAfterCreate} error={error} onSubmit={submit} onClose={close} />}
      {pendingDelete && (
        <dialog ref={deleteDialog} className="entity-edit-dialog entity-delete-dialog" role="alertdialog" aria-label="删除前引用分析" onCancel={event => { event.preventDefault(); cancelDelete(); }}>
          <h2>删除“{pendingDelete.name}”？</h2>
          {chapterSceneCount > 0 && <p>章节仍包含 {chapterSceneCount} 个场景，请先移动或删除这些场景。</p>}
          <p>{pendingDelete.references.length ? `这项内容有 ${pendingDelete.references.length} 处引用。请先决定如何处理。` : "删除后可以通过撤销恢复。"}</p>
          {pendingDelete.references.length > 0 && (
            <>
              <details><summary>查看使用位置</summary><ul>{pendingDelete.references.map(item => <li key={item.path}><code>{item.path}</code></li>)}</ul></details>
              {pendingDelete.kind !== "chapter" && (
                <label>将引用改为
                  <select aria-label="替代实体" value={replacement} onChange={event => setReplacement(event.target.value)}>
                    <option value="">请选择替代内容</option>
                    {(pendingDelete.kind === "scene" ? project.scenes : pendingDelete.kind === "character" ? project.characters.characters : project.variables.variables)
                      .filter(item => item.id !== pendingDelete.id)
                      .map(item => <option key={String(item.id)} value={String(item.id)}>{String("title" in item ? item.title : "displayName" in item ? item.displayName : item.name)}</option>)}
                  </select>
                </label>
              )}
            </>
          )}
          {error && <p role="alert" className="entity-form-error">{error}</p>}
          <footer>
            <button type="button" autoFocus onClick={cancelDelete}>取消</button>
            <button type="button" className="entity-danger" disabled={chapterSceneCount > 0 || (pendingDelete.references.length > 0 && (pendingDelete.kind === "chapter" || !replacement))} onClick={confirmDelete}>
              {pendingDelete.references.length ? "迁移引用并删除" : "确认删除"}
            </button>
          </footer>
        </dialog>
      )}
    </main>
  );
}
