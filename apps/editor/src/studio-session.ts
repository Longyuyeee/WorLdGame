import {
  campusStoryProject,
  findScene,
  validateStoryProject,
  type EntityId,
  type StoryProject,
  type StoryVariable,
  type StoryScene
} from "@world-studio/story-core";
import {
  createScriptSourceSession,
  executeScriptSourceCommand,
  formatStory,
  parseStory,
  projectStoryScene,
  reduceScriptSourceSession,
  restoreScriptSourceSession,
  type ScriptSourceSession,
  type P0EditableNode,
  type P0BatchOperation
} from "@world-studio/story-language";
import {
  CURRENT_PROJECT_SCHEMA_VERSION,
  type ProjectSnapshot
} from "@world-studio/project-persistence";
import type { CanonicalProject } from "@world-studio/project-domain";
import { canonicalSceneSource, projectCanonicalForEditor } from "./canonical-project-adapter";
import { replacementFields, textReplaceOperations, type TextReplacePlan, type TextReplaceGroup } from './project-text-replace';

export type StudioMode = "sequence" | "script" | "flow";

export interface StudioDiagnostic {
  readonly code: string;
  readonly severity: "warning" | "error";
  readonly message: string;
  readonly line?: number;
}

export interface StudioNotice {
  readonly tone: "success" | "draft" | "error";
  readonly title: string;
  readonly detail: string;
}

export interface StudioSession {
  readonly historyBoundary?: { readonly resetSceneNames: readonly string[]; readonly reason: string };
  readonly textReplaceGroups?: readonly TextReplaceGroup[];
  readonly project: StoryProject;
  readonly sourceSessions: Readonly<Record<EntityId, ScriptSourceSession>>;
  readonly sourceDrafts: Readonly<Record<EntityId, string>>;
  readonly diagnostics: Readonly<Record<EntityId, readonly StudioDiagnostic[]>>;
  readonly activeSceneId: EntityId;
  readonly selectedStatementId: EntityId;
  readonly previewIndex: number;
  readonly notice: StudioNotice;
}

export type StudioAction =
  | { readonly type: 'set-project-variables'; readonly variables: readonly StoryVariable[] }
  | { readonly type: 'replace-project-text'; readonly commandId: EntityId; readonly plan: TextReplacePlan }
  | { readonly type: "select-scene"; readonly sceneId: EntityId }
  | { readonly type: "select-project-result"; readonly sceneId: EntityId; readonly statementId: EntityId; readonly origin?: "playtest" }
  | { readonly type: "select-statement"; readonly statementId: EntityId }
  | { readonly type: "step-preview"; readonly direction: -1 | 1 }
  | { readonly type: "edit-script"; readonly commandId: EntityId; readonly source: string }
  | {
      readonly type: "patch-dialogue";
      readonly commandId: EntityId;
      readonly statementId: EntityId;
      readonly text: string;
    }
  | {
      readonly type: "patch-direction";
      readonly commandId: EntityId;
      readonly statementId: EntityId;
      readonly parameters: Readonly<Record<string, string | null>>;
      readonly removeLegacyPositional?: boolean;
    }
  | {
      readonly type: "patch-directions";
      readonly commandId: EntityId;
      readonly statementIds: readonly EntityId[];
      readonly parameters: Readonly<Record<string, string | null>>;
    }
  | {
      readonly type: "insert-dialogue";
      readonly commandId: EntityId;
      readonly afterId: EntityId;
      readonly statementId: EntityId;
      readonly textId: EntityId;
      readonly speakerId: EntityId;
      readonly text: string;
    }
  | {
      readonly type: "insert-direction";
      readonly commandId: EntityId;
      readonly afterId: EntityId;
      readonly statementId: EntityId;
      readonly command: "background" | "show" | "camera" | "audio" | "textbox";
      readonly parameters: Readonly<Record<string, string>>;
    }
  | {
      readonly type: "duplicate-direction";
      readonly commandId: EntityId;
      readonly statementId: EntityId;
      readonly newStatementId: EntityId;
    }
  | {
      readonly type: "delete-dialogue";
      readonly commandId: EntityId;
      readonly statementId: EntityId;
    }
  | {
      readonly type: "move-dialogue";
      readonly commandId: EntityId;
      readonly statementId: EntityId;
      readonly afterId: EntityId;
    }
  | {
      readonly type: "delete-direction";
      readonly commandId: EntityId;
      readonly statementId: EntityId;
    }
  | {
      readonly type: "move-direction";
      readonly commandId: EntityId;
      readonly statementId: EntityId;
      readonly afterId: EntityId;
    }
  | { readonly type: "p0-insert"; readonly commandId: EntityId; readonly afterId: EntityId | null; readonly node: P0EditableNode }
  | { readonly type: "p0-update"; readonly commandId: EntityId; readonly statementId: EntityId; readonly patch: Readonly<Record<string, unknown>> }
  | { readonly type: "p0-delete"; readonly commandId: EntityId; readonly statementId: EntityId }
  | { readonly type: "p0-move"; readonly commandId: EntityId; readonly statementId: EntityId; readonly afterId: EntityId }
  | { readonly type: "p0-batch"; readonly commandId: EntityId; readonly operations: readonly P0BatchOperation[]; readonly selectedStatementId?: EntityId; readonly readingCopies?:readonly import("./reading-line-batch").ReadingLineCopy[]; readonly jointReadingEdit?:import("./joint-performance").JointReadingEdit; readonly groupPerformanceEdit?:import("./character-group-editing").CharacterGroupEdit }
  | { readonly type: "format-script"; readonly commandId: EntityId }
  | { readonly type: "discard-draft" }
  | { readonly type: "undo" }
  | { readonly type: "redo" }
  | { readonly type: "restore-session"; readonly session: StudioSession };

export const campusStorySources: Readonly<Record<EntityId, string>> = {
  scn_school_gate: `# S0.8：注释由权威 CST 保留
scene "放学后的校门" @id(scn_school_gate)

@background action=clear @id(stmt_gate_bg)
char_xia: 广播站的灯还亮着。你也听见那段没有署名的留言了吗？ @sid(stmt_gate_001) @id(txt_gate_001)
char_yu: 听见了。声音像是从很多年前传过来的。 @sid(stmt_gate_002) @id(txt_gate_002)
choice "先去哪里调查？" @id(stmt_gate_choice)
  "去广播室" -> scn_broadcast_room @id(opt_broadcast)
  "去天台" -> scn_rooftop @id(opt_rooftop)
`,
  scn_broadcast_room: `scene "旧广播室" @id(scn_broadcast_room)
@background action=clear @id(stmt_radio_bg)
char_xia: 这盘磁带的日期，正好是学校建校纪念日。 @sid(stmt_radio_001) @id(txt_radio_001)
end "留在电波里的名字" @id(stmt_radio_end)
`,
  scn_rooftop: `scene "风中的天台" @id(scn_rooftop)
@background action=clear @id(stmt_rooftop_bg)
char_yu: 留言里提到的那颗星，也许只有从这里才能看见。 @sid(stmt_rooftop_001) @id(txt_rooftop_001)
end "晚风知道答案" @id(stmt_rooftop_end)
`
};

function projectScene(sourceSession: ScriptSourceSession): StoryScene {
  const result = projectStoryScene(sourceSession.committedDocument);
  if (!result.ok) {
    throw new Error(`Committed source is not projectable: ${result.diagnostics[0]?.code}`);
  }
  return result.scene;
}

function buildProject(
  baseProject: StoryProject,
  sourceSessions: Readonly<Record<EntityId, ScriptSourceSession>>
): StoryProject {
  const scenes = baseProject.scenes.map((scene) => {
    const sourceSession = sourceSessions[scene.id];
    if (sourceSession === undefined) {
      throw new Error(`Missing source session for scene: ${scene.id}`);
    }
    return projectScene(sourceSession);
  });
  const project: StoryProject = { ...baseProject, scenes };
  const projectDiagnostics = validateStoryProject(project);
  if (projectDiagnostics.length > 0) {
    throw new Error(`Projected project failed validation: ${projectDiagnostics[0]?.code}`);
  }
  return project;
}

function firstStatementId(scene: StoryScene): EntityId {
  const first = scene.statements[0];
  if (first === undefined) {
    throw new Error(`Scene has no statements: ${scene.id}`);
  }
  return first.id;
}

export function createStudioSession(): StudioSession {
  return createStudioSessionFromProject(campusStoryProject, campusStorySources);
}

export function createStudioSessionFromCanonical(project: CanonicalProject): StudioSession {
  const projected = projectCanonicalForEditor(project);
  return createStudioSessionFromProject(projected.project, projected.sources);
}

/** Apply an inventory edit to the live script too. Keep the cursor, other scenes and source comments intact. */
export function syncRestockScene(session:StudioSession, project:CanonicalProject, sceneId:string, commandId:EntityId):StudioSession {
  const existing=session.project.scenes.find(s=>s.id===sceneId);
  const script=project.scripts[sceneId];
  const sourceSession=session.sourceSessions[sceneId];
  if (!existing || !script || !sourceSession || pendingDraftSceneIds(session).includes(sceneId))
    throw Error("请先处理补货场景的脚本草稿，再应用补货设置。");
  const replacements=new Map<string,string>();
  for (const row of script.statements) {
    if (row.kind!=="set" || typeof row.expression!=="string") continue;
    const old=existing.statements.find(s=>s.id===row.id);
    if (old?.kind!=="set" || row.variable!==old.variable) throw Error("补货场景已变化，请重新打开货架。");
    if (old.expression!==row.expression) replacements.set(old.id,row.expression);
  }
  if (!replacements.size) return session;
  const source=sourceSession.committedSource.replace(/^(\s*set[ \t]+\S+[ \t]*=[ \t]*)(.+?)([ \t]+@id\(([^)]+)\))/gm,
    (line:string,prefix:string,_value:string,suffix:string,id:string)=>{
      const expression=replacements.get(id);
      if (expression===undefined) return line;
      replacements.delete(id);
      return prefix+expression+suffix;
    });
  if (replacements.size) throw Error("补货赋值的脚本格式已变化，请在补货场景中编辑。");
  const result=reduceStudioSession({...session,activeSceneId:sceneId},{type:"edit-script",source,commandId});
  if (result.notice.tone!=="success") throw Error(result.notice.detail);
  return {...result,activeSceneId:session.activeSceneId,selectedStatementId:session.selectedStatementId,previewIndex:session.previewIndex};
}

export function extendStudioSessionScenes(session: StudioSession, project: CanonicalProject, addedIds: readonly string[]): StudioSession {
  const added = new Set(addedIds);
  const previous = new Map(session.project.scenes.map(scene => [scene.id, scene]));
  const sourceSessions = { ...session.sourceSessions };
  const sourceDrafts = { ...session.sourceDrafts };
  const scenes = project.scenes.map(scene => {
    if (!added.has(scene.id)) return previous.get(scene.id)!;
    const source = createScriptSourceSession(canonicalSceneSource(scene, project.scripts[scene.id]!));
    sourceSessions[scene.id] = source;
    sourceDrafts[scene.id] = source.committedSource;
    return projectScene(source);
  });
  return { ...session, project: { ...session.project, scenes }, sourceSessions, sourceDrafts };
}

export function createStudioSessionFromProject(baseProject: StoryProject, sources: Readonly<Record<EntityId, string>>): StudioSession {
  const sourceSessions = Object.fromEntries(
    baseProject.scenes.map((scene) => {
      const source = sources[scene.id];
      if (source === undefined) {
        throw new Error(`Missing canonical sample source: ${scene.id}`);
      }
      return [scene.id, createScriptSourceSession(source)];
    })
  );
  const project = buildProject(baseProject, sourceSessions);
  const entry = findScene(project, project.entrySceneId);
  return {
    project,
    sourceSessions,
    sourceDrafts: Object.fromEntries(
      Object.entries(sourceSessions).map(([sceneId, sourceSession]) => [
        sceneId,
        sourceSession.committedSource
      ])
    ),
    diagnostics: {},
    activeSceneId: entry.id,
    selectedStatementId: firstStatementId(entry),
    previewIndex: 0,
    notice: {
      tone: "success",
      title: "三视图已连接",
      detail: "Script、Sequence 与 Preview 正在读取同一份权威脚本事务。"
    }
  };
}

export function createProjectSnapshot(
  session: StudioSession,
  storageRevision: number,
  preservedFrom?: ProjectSnapshot | null
): ProjectSnapshot {
  return {
    schemaVersion: CURRENT_PROJECT_SCHEMA_VERSION,
    projectId: session.project.id,
    title: session.project.title,
    entrySceneId: session.project.entrySceneId,
    storageRevision,
    scenes: session.project.scenes.map((scene) => {
      const sourceSession = session.sourceSessions[scene.id];
      const preservedScene = preservedFrom?.scenes.find((item) => item.sceneId === scene.id);
      if (sourceSession === undefined) throw new Error(`Missing source state: ${scene.id}`);
      return {
        sceneId: scene.id,
        sourceRevision: sourceSession.revision,
        semanticRevision: sourceSession.semanticRevision,
        committedSource: sourceSession.committedSource,
        draftSource: session.sourceDrafts[scene.id] ?? sourceSession.draftSource,
        tombstones: sourceSession.tombstones,
        ...(preservedScene?.preservedFields === undefined
          ? {}
          : { preservedFields: preservedScene.preservedFields })
      };
    }),
    ...(preservedFrom?.preservedFields === undefined
      ? {}
      : { preservedFields: preservedFrom.preservedFields })
  };
}

export function restoreStudioSession(snapshot: ProjectSnapshot, baseProject: StoryProject = campusStoryProject): StudioSession {
  if (snapshot.projectId !== baseProject.id || snapshot.title !== baseProject.title ||
      snapshot.entrySceneId !== baseProject.entrySceneId ||
      snapshot.scenes.length !== baseProject.scenes.length) {
    throw new Error("Stored snapshot does not match the current prototype project");
  }
  const sourceSessions = Object.fromEntries(baseProject.scenes.map((scene) => {
    const persisted = snapshot.scenes.find((item) => item.sceneId === scene.id);
    if (persisted === undefined) throw new Error(`Stored scene is missing: ${scene.id}`);
    return [scene.id, restoreScriptSourceSession({
      committedSource: persisted.committedSource,
      draftSource: persisted.draftSource,
      revision: persisted.sourceRevision,
      semanticRevision: persisted.semanticRevision,
      tombstones: persisted.tombstones
    })];
  }));
  const project = buildProject(baseProject, sourceSessions);
  const entry = findScene(project, project.entrySceneId);
  const sourceDrafts = Object.fromEntries(snapshot.scenes.map((scene) => [
    scene.sceneId,
    scene.draftSource
  ]));
  return {
    project,
    sourceSessions,
    sourceDrafts,
    diagnostics: Object.fromEntries(snapshot.scenes.map((scene) => [
      scene.sceneId,
      draftDiagnostics(scene.draftSource)
    ])),
    activeSceneId: entry.id,
    selectedStatementId: firstStatementId(entry),
    previewIndex: 0,
    notice: {
      tone: "success",
      title: "本地项目已恢复",
      detail: `已校验并恢复 storage revision ${snapshot.storageRevision}；撤销历史从本次会话重新开始。`
    }
  };
}

export function activeSourceSession(session: StudioSession): ScriptSourceSession {
  const sourceSession = session.sourceSessions[session.activeSceneId];
  if (sourceSession === undefined) {
    throw new Error(`Missing active source session: ${session.activeSceneId}`);
  }
  return sourceSession;
}

export function activeSourceDraft(session: StudioSession): string {
  return session.sourceDrafts[session.activeSceneId] ?? activeSourceSession(session).committedSource;
}

export function hasPendingDraft(session: StudioSession): boolean {
  return activeSourceDraft(session) !== activeSourceSession(session).committedSource;
}

export function pendingDraftSceneIds(session: StudioSession): readonly EntityId[] {
  return Object.keys(session.sourceDrafts).filter((sceneId) =>
    session.sourceSessions[sceneId] !== undefined && session.sourceDrafts[sceneId] !== session.sourceSessions[sceneId]!.committedSource);
}

function withActiveSource(
  session: StudioSession,
  sourceSession: ScriptSourceSession,
  options: {
    readonly draft?: string;
    readonly diagnostics?: readonly StudioDiagnostic[];
    readonly selectedStatementId?: EntityId;
    readonly notice: StudioNotice;
  }
): StudioSession {
  const sourceSessions = {
    ...session.sourceSessions,
    [session.activeSceneId]: sourceSession
  };
  const project = buildProject(session.project, sourceSessions);
  const activeScene = findScene(project, session.activeSceneId);
  const requestedSelection = options.selectedStatementId ?? session.selectedStatementId;
  const selectedIndex = activeScene.statements.findIndex(
    (statement) => statement.id === requestedSelection
  );
  const previewIndex = selectedIndex >= 0 ? selectedIndex : 0;
  return {
    ...session,
    project,
    sourceSessions,
    sourceDrafts: {
      ...session.sourceDrafts,
      [session.activeSceneId]: options.draft ?? sourceSession.committedSource
    },
    diagnostics: {
      ...session.diagnostics,
      [session.activeSceneId]: options.diagnostics ?? []
    },
    selectedStatementId:
      activeScene.statements[previewIndex]?.id ?? firstStatementId(activeScene),
    previewIndex,
    notice: options.notice
  };
}

function draftDiagnostics(source: string): readonly StudioDiagnostic[] {
  const parsedDocument = parseStory(source);
  const parserDiagnostics: StudioDiagnostic[] = parsedDocument.diagnostics.map((item) => ({
    code: item.code,
    severity: item.severity,
    message: item.message,
    line: item.range.start.line
  }));
  if (parserDiagnostics.some((item) => item.severity === "error")) {
    return parserDiagnostics;
  }
  const projection = projectStoryScene(parsedDocument);
  if (!projection.ok) {
    return [
      ...parserDiagnostics,
      ...projection.diagnostics.map((item) => ({
        code: item.code,
        severity: "error" as const,
        message: item.message,
        line: item.range.start.line
      }))
    ];
  }
  return parserDiagnostics;
}

function replaceScriptDraft(
  session: StudioSession,
  commandId: EntityId,
  source: string
): StudioSession {
  const diagnostics = draftDiagnostics(source);
  if (diagnostics.some((item) => item.severity === "error")) {
    return {
      ...session,
      sourceDrafts: { ...session.sourceDrafts, [session.activeSceneId]: source },
      diagnostics: { ...session.diagnostics, [session.activeSceneId]: diagnostics },
      notice: {
        tone: "draft",
        title: "草稿尚未提交",
        detail: "Sequence 与 Preview 继续显示最后一次有效投影。"
      }
    };
  }

  const currentSourceSession = activeSourceSession(session);
  const parsedDocument = parseStory(source);
  const projection = projectStoryScene(parsedDocument);
  if (!projection.ok) {
    throw new Error("Projection was expected to pass after diagnostic validation");
  }
  const candidateProject: StoryProject = {
    ...session.project,
    scenes: session.project.scenes.map((scene) =>
      scene.id === session.activeSceneId ? projection.scene : scene
    )
  };
  const projectDiagnostics = validateStoryProject(candidateProject);
  if (projectDiagnostics.length > 0) {
    return {
      ...session,
      sourceDrafts: { ...session.sourceDrafts, [session.activeSceneId]: source },
      diagnostics: {
        ...session.diagnostics,
        [session.activeSceneId]: projectDiagnostics.map((item) => ({
          code: item.code,
          severity: "error",
          message: item.message
        }))
      },
      notice: {
        tone: "draft",
        title: "项目引用检查失败",
        detail: "脚本草稿已保留，但不会进入 Sequence 或 Preview。"
      }
    };
  }

  const execution = executeScriptSourceCommand(currentSourceSession, {
    schemaVersion: 0,
    kind: "script.replace-source",
    commandId,
    baseRevision: currentSourceSession.revision,
    source
  });
  if (execution.result.status === "rejected") {
    return {
      ...session,
      sourceDrafts: { ...session.sourceDrafts, [session.activeSceneId]: source },
      diagnostics: {
        ...session.diagnostics,
        [session.activeSceneId]: [
          {
            code: execution.result.error.code,
            severity: "error",
            message: execution.result.error.message
          }
        ]
      },
      notice: {
        tone: "error",
        title: "事务被拒绝",
        detail: execution.result.error.message
      }
    };
  }
  return withActiveSource(session, execution.session, {
    diagnostics,
    notice: {
      tone: "success",
      title: "脚本已原子提交",
      detail: `Sequence 与 Preview 已同步到 revision ${execution.session.revision}。`
    }
  });
}

function executeStructuralCommand(
  session: StudioSession,
  command: Parameters<typeof executeScriptSourceCommand>[1],
  selectedStatementId?: EntityId
): StudioSession {
  if (hasPendingDraft(session)) {
    return {
      ...session,
      notice: {
        tone: "error",
        title: "先处理脚本草稿",
        detail: "修复或丢弃当前错误草稿后，才能从 Sequence 修改权威脚本。"
      }
    };
  }
  const execution = executeScriptSourceCommand(activeSourceSession(session), command);
  if (execution.result.status === "rejected") {
    return {
      ...session,
      notice: {
        tone: "error",
        title: "操作未执行",
        detail: execution.result.error.message
      }
    };
  }
  const projection=projectStoryScene(execution.session.committedDocument);
  if(!projection.ok)return{...session,notice:{tone:"error",title:"操作未执行",detail:projection.diagnostics[0]?.message??"类型化语义验证失败"}};
  const candidateProject:StoryProject={...session.project,scenes:session.project.scenes.map((scene)=>scene.id===session.activeSceneId?projection.scene:scene)};
  const projectDiagnostics=validateStoryProject(candidateProject);
  if(projectDiagnostics.length>0)return{...session,notice:{tone:"error",title:"操作未执行",detail:projectDiagnostics[0]!.message}};
  return withActiveSource(session, execution.session, {
    ...(selectedStatementId === undefined ? {} : { selectedStatementId }),
    notice: {
      tone: "success",
      title: "权威脚本已更新",
      detail: `稳定 ID Patch 已提交到 revision ${execution.session.revision}。`
    }
  });
}

function restoreSourceHistory(session: StudioSession, direction: "undo" | "redo"): StudioSession {
  const group = studioHistoryGroup(session, direction);
  if (group) {
    const blocked = group.sceneIds.filter(id => session.sourceSessions[id]?.[direction === 'undo' ? 'history' : 'future'].at(-1)?.commandId !== group.commandId);
    if (pendingDraftSceneIds(session).length || blocked.length) return { ...session, notice: { tone: 'error', title: '整批历史暂不可用', detail: blocked.length ? `请先处理这些场景的后续修改：${blocked.map(id => session.project.scenes.find(scene => scene.id === id)?.title ?? id).join('、')}。如果结构修改已重建历史，本批不能再整批恢复；其他内容保持不变。` : '请先处理未提交的脚本草稿，再整批撤销或重做。' } };
    const sourceSessions = { ...session.sourceSessions }, sourceDrafts = { ...session.sourceDrafts };
    for (const id of group.sceneIds) { sourceSessions[id] = reduceScriptSourceSession(sourceSessions[id]!, { type: direction }); sourceDrafts[id] = sourceSessions[id]!.committedSource; }
    return { ...session, sourceSessions, sourceDrafts, project: buildProject(session.project, sourceSessions), notice: { tone: 'success', title: direction === 'undo' ? '已撤销整批替换' : '已重做整批替换', detail: `${group.sceneIds.length} 个场景一起恢复；当前选择位置保留。` } };
  }
  if (hasPendingDraft(session)) {
    return {
      ...session,
      notice: {
        tone: "error",
        title: "错误草稿阻止历史操作",
        detail: "先修复或丢弃草稿，避免覆盖尚未提交的输入。"
      }
    };
  }
  const sourceSession = reduceScriptSourceSession(activeSourceSession(session), {
    type: direction
  });
  return withActiveSource(session, sourceSession, {
    notice: {
      tone: "success",
      title: direction === "undo" ? "已撤销一步" : "已重做一步",
      detail: `Script、Sequence 与 Preview 已恢复到 revision ${sourceSession.revision}。`
    }
  });
}

function studioHistoryGroup(session: StudioSession, direction: 'undo' | 'redo') {
  const commandId = activeSourceSession(session)[direction === 'undo' ? 'history' : 'future'].at(-1)?.commandId;
  return session.textReplaceGroups?.find(group => group.commandId === commandId);
}
export const studioHistorySceneIds = (session: StudioSession, direction: 'undo' | 'redo'): readonly string[] => studioHistoryGroup(session, direction)?.sceneIds ?? [session.activeSceneId];

export function replaceProjectText(session: StudioSession, commandId: string, plan: TextReplacePlan): StudioSession {
  try {
    if (pendingDraftSceneIds(session).length) throw Error('请先应用、修复或放弃脚本草稿，再批量替换。');
    const groups = textReplaceOperations(session, plan);
    let candidate = session;
    for (const [sceneId, operations] of groups) {
      candidate = executeStructuralCommand({ ...candidate, activeSceneId: sceneId }, { schemaVersion: 0, kind: 'script.p0-batch', commandId, baseRevision: candidate.sourceSessions[sceneId]!.revision, operations });
      if (candidate.notice.tone === 'error') throw Error(candidate.notice.detail);
    }
    const resulting = new Map(replacementFields(candidate.project).map(row => [row.key, row.before]));
    if (plan.matches.some(row => resulting.get(row.key) !== row.after)) throw Error('替换后的文字与预览不一致，本批未应用。请调整内容。');
    const sceneId = groups.has(session.activeSceneId) ? session.activeSceneId : plan.matches[0]!.sceneId;
    const selected = candidate.project.scenes.find(scene => scene.id === sceneId)!.statements;
    const statementId = sceneId === session.activeSceneId ? session.selectedStatementId : plan.matches[0]!.statementId;
    return { ...candidate, activeSceneId: sceneId, selectedStatementId: statementId, previewIndex: Math.max(0, selected.findIndex(row => row.id === statementId)), textReplaceGroups: [...(session.textReplaceGroups ?? []), { commandId, sceneIds: [...groups.keys()] }], notice: { tone: 'success', title: '文字已整批替换', detail: `${plan.matches.length} 条文字、${groups.size} 个场景。顶部撤销/重做会一起处理本批。` } };
  } catch (error) { return { ...session, notice: { tone: 'error', title: '本批替换未应用', detail: error instanceof Error ? error.message : String(error) } }; }
}

export function reduceStudioSession(
  session: StudioSession,
  action: StudioAction
): StudioSession {
  const currentSourceSession = activeSourceSession(session);
  switch (action.type) {
    case 'set-project-variables':
      return {...session,project:{...session.project,variables:action.variables}};
    case 'replace-project-text': return replaceProjectText(session, action.commandId, action.plan);
    case "restore-session":
      return action.session;
    case "select-scene": {
      const scene = findScene(session.project, action.sceneId);
      const targetSourceSession = session.sourceSessions[scene.id];
      if (targetSourceSession === undefined) {
        return session;
      }
      const targetDraft = session.sourceDrafts[scene.id] ?? targetSourceSession.committedSource;
      const targetHasDraft = targetDraft !== targetSourceSession.committedSource;
      return {
        ...session,
        activeSceneId: scene.id,
        selectedStatementId: firstStatementId(scene),
        previewIndex: 0,
        notice: targetHasDraft
          ? {
              tone: "draft",
              title: "此场景有未提交草稿",
              detail: "Sequence 与 Preview 继续读取该场景最后一次有效投影。"
            }
          : {
              tone: "success",
              title: "场景事务已切换",
              detail: `${scene.title} 当前位于 revision ${targetSourceSession.revision}。`
            }
      };
    }
    case "select-project-result": {
      const scene = findScene(session.project, action.sceneId);
      const targetSourceSession = session.sourceSessions[scene.id];
      const index = scene.statements.findIndex((item) => item.id === action.statementId);
      if (targetSourceSession === undefined || index < 0) return session;
      const targetDraft = session.sourceDrafts[scene.id] ?? targetSourceSession.committedSource;
      return {
        ...session,
        activeSceneId: scene.id,
        selectedStatementId: action.statementId,
        previewIndex: index,
        notice: {
          tone: targetDraft !== targetSourceSession.committedSource ? "draft" : "success",
          title: action.origin === "playtest" ? "已从试玩定位到写作" : "全局搜索已定位",
          detail: `${scene.title} · 步骤 ${index + 1}${targetDraft !== targetSourceSession.committedSource ? "；未提交草稿未参与搜索。" : "。"}`
        }
      };
    }
    case "select-statement": {
      const scene = findScene(session.project, session.activeSceneId);
      const index = scene.statements.findIndex((item) => item.id === action.statementId);
      return index < 0
        ? session
        : { ...session, selectedStatementId: action.statementId, previewIndex: index };
    }
    case "step-preview": {
      const scene = findScene(session.project, session.activeSceneId);
      const nextIndex = Math.min(
        Math.max(session.previewIndex + action.direction, 0),
        scene.statements.length - 1
      );
      const statement = scene.statements[nextIndex];
      return statement === undefined
        ? session
        : { ...session, previewIndex: nextIndex, selectedStatementId: statement.id };
    }
    case "edit-script":
      return replaceScriptDraft(session, action.commandId, action.source);
    case "patch-dialogue":
      return executeStructuralCommand(session, {
        schemaVersion: 0,
        kind: "script.patch-dialogue",
        commandId: action.commandId,
        baseRevision: currentSourceSession.revision,
        statementId: action.statementId,
        text: action.text
      });
    case "patch-direction":
      return executeStructuralCommand(session, {
        schemaVersion: 0,
        kind: "script.patch-directive",
        commandId: action.commandId,
        baseRevision: currentSourceSession.revision,
        statementId: action.statementId,
        patch: {
          parameters: action.parameters,
          ...(action.removeLegacyPositional === undefined
            ? {}
            : { removeLegacyPositional: action.removeLegacyPositional })
        }
      });
    case "patch-directions":
      return executeStructuralCommand(session, {
        schemaVersion: 0,
        kind: "script.patch-directives",
        commandId: action.commandId,
        baseRevision: currentSourceSession.revision,
        statementIds: action.statementIds,
        patch: { parameters: action.parameters }
      });
    case "insert-dialogue":
      return executeStructuralCommand(
        session,
        {
          schemaVersion: 0,
          kind: "script.insert-dialogue",
          commandId: action.commandId,
          baseRevision: currentSourceSession.revision,
          afterId: action.afterId,
          statementId: action.statementId,
          textId: action.textId,
          speakerId: action.speakerId,
          text: action.text
        },
        action.statementId
      );
    case "insert-direction":
      return executeStructuralCommand(
        session,
        {
          schemaVersion: 0,
          kind: "script.insert-directive",
          commandId: action.commandId,
          baseRevision: currentSourceSession.revision,
          afterId: action.afterId,
          statementId: action.statementId,
          command: action.command,
          parameters: action.parameters
        },
        action.statementId
      );
    case "duplicate-direction":
      return executeStructuralCommand(
        session,
        {
          schemaVersion: 0,
          kind: "script.duplicate-directive",
          commandId: action.commandId,
          baseRevision: currentSourceSession.revision,
          statementId: action.statementId,
          newStatementId: action.newStatementId
        },
        action.newStatementId
      );
    case "delete-dialogue": {
      const scene = findScene(session.project, session.activeSceneId);
      const targetIndex = scene.statements.findIndex((item) => item.id === action.statementId);
      const fallback = scene.statements[targetIndex + 1] ?? scene.statements[targetIndex - 1];
      return executeStructuralCommand(
        session,
        {
          schemaVersion: 0,
          kind: "script.delete-dialogue",
          commandId: action.commandId,
          baseRevision: currentSourceSession.revision,
          statementId: action.statementId
        },
        fallback?.id
      );
    }
    case "move-dialogue":
      return executeStructuralCommand(
        session,
        {
          schemaVersion: 0,
          kind: "script.move-dialogue",
          commandId: action.commandId,
          baseRevision: currentSourceSession.revision,
          statementId: action.statementId,
          afterId: action.afterId
        },
        action.statementId
      );
    case "delete-direction": {
      const scene = findScene(session.project, session.activeSceneId);
      const targetIndex = scene.statements.findIndex((item) => item.id === action.statementId);
      const fallback = scene.statements[targetIndex + 1] ?? scene.statements[targetIndex - 1];
      return executeStructuralCommand(
        session,
        {
          schemaVersion: 0,
          kind: "script.delete-directive",
          commandId: action.commandId,
          baseRevision: currentSourceSession.revision,
          statementId: action.statementId
        },
        fallback?.id
      );
    }
    case "move-direction":
      return executeStructuralCommand(
        session,
        {
          schemaVersion: 0,
          kind: "script.move-directive",
          commandId: action.commandId,
          baseRevision: currentSourceSession.revision,
          statementId: action.statementId,
          afterId: action.afterId
        },
        action.statementId
      );
    case "p0-insert":
      return executeStructuralCommand(session, { schemaVersion: 0, kind: "script.p0-insert", commandId: action.commandId, baseRevision: currentSourceSession.revision, afterId: action.afterId, node: action.node }, action.node.kind === "dialogue" || action.node.kind === "narration" ? action.node.statementId : action.node.id);
    case "p0-update":
      return executeStructuralCommand(session, { schemaVersion: 0, kind: "script.p0-update", commandId: action.commandId, baseRevision: currentSourceSession.revision, statementId: action.statementId, patch: action.patch }, action.statementId);
    case "p0-delete": {
      const activeScene = findScene(session.project, session.activeSceneId);
      const targetIndex = activeScene.statements.findIndex((item) => item.id === action.statementId);
      const fallback = activeScene.statements[targetIndex + 1] ?? activeScene.statements[targetIndex - 1];
      return executeStructuralCommand(session, { schemaVersion: 0, kind: "script.p0-delete", commandId: action.commandId, baseRevision: currentSourceSession.revision, statementId: action.statementId }, fallback?.id);
    }
    case "p0-move":
      return executeStructuralCommand(session, { schemaVersion: 0, kind: "script.p0-move", commandId: action.commandId, baseRevision: currentSourceSession.revision, statementId: action.statementId, afterId: action.afterId }, action.statementId);
    case "p0-batch":
      return executeStructuralCommand(session,{schemaVersion:0,kind:"script.p0-batch",commandId:action.commandId,baseRevision:currentSourceSession.revision,operations:action.operations},action.selectedStatementId);
    case "format-script": {
      if (hasPendingDraft(session)) {
        return {
          ...session,
          notice: {
            tone: "error",
            title: "不能格式化错误草稿",
            detail: "请先修复或丢弃草稿。"
          }
        };
      }
      return replaceScriptDraft(
        session,
        action.commandId,
        formatStory(currentSourceSession.committedDocument)
      );
    }
    case "discard-draft":
      return {
        ...session,
        sourceDrafts: {
          ...session.sourceDrafts,
          [session.activeSceneId]: currentSourceSession.committedSource
        },
        diagnostics: { ...session.diagnostics, [session.activeSceneId]: [] },
        notice: {
          tone: "success",
          title: "错误草稿已丢弃",
          detail: "Script 已恢复到最后一次有效提交。"
        }
      };
    case "undo":
      return restoreSourceHistory(session, "undo");
    case "redo":
      return restoreSourceHistory(session, "redo");
  }
}
