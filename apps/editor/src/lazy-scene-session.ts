import {
  loadProjectLayouts,
  loadProjectScripts,
  readTrustedProjectFiles,
  saveProjectScript,
  type LayoutDocument,
  type ProjectWorkspace,
  type SceneDocument,
  type ScriptDocument
} from "@world-studio/project-domain";
import {
  createScriptSourceSession,
  executeScriptSourceCommand,
  projectStoryScene,
  reduceScriptSourceSession,
  type ScriptSourceSession
} from "@world-studio/story-language";
import { canonicalSceneSource, canonicalScriptWithStoryScene } from "./canonical-project-adapter";
import type { StoryScene, StoryStatement } from "@world-studio/story-core";
import type { TrustedLazyEditIndex } from "./trusted-lazy-edit-index";
import { preflightLazyDialogueStructuralEdit, preflightLazyNarrationStructuralEdit, type LazyDialogueStructuralRequest, type LazyNarrationStructuralRequest } from "@world-studio/project-compiler";
import { preflightRouteNeutralSceneEdit } from "@world-studio/route-graph";

export type LazyScenePageStatus = "unloaded" | "loading" | "ready" | "dirty" | "error" | "stale";

export interface LazyScenePage {
  readonly schemaVersion: 1;
  readonly scene: SceneDocument;
  readonly sourceVersion: string;
  readonly status: LazyScenePageStatus;
  readonly script?: ScriptDocument;
  readonly layout?: LayoutDocument;
  readonly sourceSession?: ScriptSourceSession;
  readonly savedSource?: string;
  readonly selectedStatementId?: string | undefined;
  readonly editIndex?: TrustedLazyEditIndex | undefined;
  readonly structuralTransaction?: LazyStructuralTransaction | undefined;
  readonly error?: string | undefined;
}

export type LazyNarrationInsertRequest =
  | { readonly afterId: string; readonly statementId: string; readonly textId: string; readonly text: string }
  | { readonly beforeId: string; readonly statementId: string; readonly textId: string; readonly text: string };
export interface LazyNarrationDeleteRequest { readonly statementId: string; }
export type LazyNarrationMoveRequest =
  | { readonly statementId: string; readonly afterId: string }
  | { readonly statementId: string; readonly beforeId: string };
interface LazyNarrationStructuralTransaction {
  readonly kind: "narration-structure";
  readonly commandId: string;
  readonly baselineSource: string;
  readonly request: LazyNarrationStructuralRequest;
}
export type LazyDialogueInsertRequest =
  | { readonly afterId: string; readonly statementId: string; readonly textId: string; readonly speakerId: string; readonly text: string }
  | { readonly beforeId: string; readonly statementId: string; readonly textId: string; readonly speakerId: string; readonly text: string };
export interface LazyDialogueDeleteRequest { readonly statementId: string; }
export type LazyDialogueMoveRequest = LazyNarrationMoveRequest;
interface LazyDialogueStructuralTransaction {
  readonly kind: "dialogue-structure";
  readonly commandId: string;
  readonly baselineSource: string;
  readonly request: LazyDialogueStructuralRequest;
}
type LazyStructuralTransaction = LazyNarrationStructuralTransaction | LazyDialogueStructuralTransaction;

export type LazySequenceContentPatch =
  | { readonly kind: "dialogue"; readonly statementId: string; readonly text: string }
  | { readonly kind: "narration"; readonly statementId: string; readonly text: string }
  | { readonly kind: "choice"; readonly statementId: string; readonly prompt: string; readonly optionLabels: Readonly<Record<string, string>> }
  | { readonly kind: "wait"; readonly statementId: string; readonly duration: string }
  | { readonly kind: "end"; readonly statementId: string; readonly endingName: string };

export function createLazyScenePage(scene: SceneDocument, sourceVersion: string, editIndex?: TrustedLazyEditIndex): LazyScenePage {
  return { schemaVersion: 1, scene, sourceVersion, status: "unloaded", ...(editIndex === undefined ? {} : { editIndex }) };
}

export function beginLazyScenePageLoad(page: LazyScenePage): LazyScenePage {
  return { ...page, status: "loading", error: undefined };
}

export async function loadLazyScenePage(workspace: ProjectWorkspace, page: LazyScenePage): Promise<LazyScenePage> {
  try {
    const files = await readTrustedProjectFiles(workspace, [page.scene.scriptPath, page.scene.layoutPath], page.sourceVersion);
    const script = loadProjectScripts(files, [page.scene])[page.scene.id]!;
    const layout = loadProjectLayouts(files, [page.scene])[page.scene.id]!;
    const source = canonicalSceneSource(page.scene, script);
    const sourceSession = createScriptSourceSession(source);
    const projection = projectStoryScene(sourceSession.committedDocument);
    if (projection.ok && page.editIndex !== undefined) assertSceneMatchesEditIndex(page, projection.scene);
    return { ...page, status: "ready", script, layout, sourceSession, savedSource: source, selectedStatementId: projection.ok ? projection.scene.statements[0]?.id : undefined, error: undefined };
  } catch (reason) {
    const message = reason instanceof Error ? reason.message : String(reason);
    return { ...page, status: /revision|version|changed/i.test(message) ? "stale" : "error", error: message };
  }
}

function assertSceneMatchesEditIndex(page: LazyScenePage, scene: StoryScene): void {
  const index = page.editIndex!;
  if (index.sourceVersion !== page.sourceVersion || index.entities.find((entity) => entity.id === scene.id)?.kind !== "scene") throw new Error("Lazy Edit Index does not match the scene source revision");
  const expected = new Map<string, { readonly kind: "statement" | "option" | "text"; readonly ownerId: string }>();
  for (const item of scene.statements) {
    expected.set(item.id, { kind: "statement", ownerId: scene.id });
    if (item.kind === "dialogue" || item.kind === "narration") expected.set(item.textId, { kind: "text", ownerId: item.id });
    if (item.kind === "choice") for (const option of item.options) expected.set(option.id, { kind: "option", ownerId: item.id });
  }
  const indexed = index.entities.filter((entity) => entity.sceneId === scene.id && ["statement", "option", "text"].includes(entity.kind));
  if (indexed.length !== expected.size || indexed.some((entity) => {
    const target = expected.get(entity.id);
    return target === undefined || target.kind !== entity.kind || target.ownerId !== entity.ownerId || entity.sourcePath !== page.scene.scriptPath;
  })) throw new Error("Lazy Edit Index is incomplete for the selected scene");
}

export function projectLazyScene(page: LazyScenePage): StoryScene | null {
  if (page.sourceSession === undefined) return null;
  const projection = projectStoryScene(page.sourceSession.committedDocument);
  return projection.ok ? projection.scene : null;
}

export function selectLazySceneStatement(page: LazyScenePage, statementId: string): LazyScenePage {
  const scene = projectLazyScene(page);
  return scene?.statements.some((statement) => statement.id === statementId) ? { ...page, selectedStatementId: statementId } : page;
}

function withSourceSession(page: LazyScenePage, sourceSession: ScriptSourceSession, error?: string): LazyScenePage {
  if (page.savedSource === undefined) return { ...page, status: "error", error: "Scene source is not loaded" };
  const invalid = sourceSession.draftSource !== sourceSession.committedSource;
  return {
    ...page,
    sourceSession,
    status: invalid ? "error" : sourceSession.committedSource === page.savedSource ? "ready" : "dirty",
    error: error ?? (invalid ? "脚本存在阻断诊断，尚未提交到权威场景" : undefined)
  };
}

export function replaceLazySceneSource(page: LazyScenePage, source: string, commandId: string): LazyScenePage {
  if (page.sourceSession === undefined || page.savedSource === undefined) return { ...page, status: "error", error: "Scene source is not loaded" };
  const execution = executeScriptSourceCommand(page.sourceSession, { schemaVersion: 0, kind: "script.replace-source", commandId, baseRevision: page.sourceSession.revision, source });
  if (execution.result.status === "rejected") return { ...page, status: "error", error: execution.result.error.message };
  return withSourceSession({ ...page, structuralTransaction: undefined }, execution.session);
}

export function patchLazySequenceContent(page: LazyScenePage, patch: LazySequenceContentPatch, commandId: string): LazyScenePage {
  if (page.sourceSession === undefined) return { ...page, status: "error", error: "Scene source is not loaded" };
  const scene = projectLazyScene(page);
  const statement = scene?.statements.find((candidate) => candidate.id === patch.statementId);
  if (statement === undefined || statement.kind !== patch.kind) return { ...page, status: "error", error: "Sequence selection no longer matches the committed Script" };
  const base = { schemaVersion: 0 as const, commandId, baseRevision: page.sourceSession.revision };
  const command = patch.kind === "dialogue"
    ? { ...base, kind: "script.patch-dialogue" as const, statementId: patch.statementId, text: patch.text }
    : patch.kind === "choice"
      ? { ...base, kind: "script.p0-batch" as const, operations: [
          { kind: "update" as const, statementId: patch.statementId, patch: { promptRaw: JSON.stringify(patch.prompt) } },
          ...(statement.kind === "choice" ? statement.options : []).map((option) => ({ kind: "update" as const, statementId: option.id, patch: { labelRaw: JSON.stringify(patch.optionLabels[option.id] ?? option.label) } }))
        ] }
      : { ...base, kind: "script.p0-update" as const, statementId: patch.statementId, patch: patch.kind === "narration"
          ? { textRaw: JSON.stringify(patch.text) }
          : patch.kind === "wait"
              ? { durationRaw: patch.duration }
              : { nameRaw: JSON.stringify(patch.endingName) } };
  const execution = executeScriptSourceCommand(page.sourceSession, command);
  if (execution.result.status === "rejected") return { ...page, status: "error", error: execution.result.error.message };
  return withSourceSession({ ...page, selectedStatementId: patch.statementId, structuralTransaction: undefined }, execution.session);
}

function structuralError(page: LazyScenePage, message: string): LazyScenePage {
  return { ...page, status: "error", error: message };
}

export function insertLazyNarration(page: LazyScenePage, request: LazyNarrationInsertRequest, commandId: string): LazyScenePage {
  if (page.sourceSession === undefined || page.savedSource === undefined || page.script === undefined) return structuralError(page, "Scene source is not loaded");
  if (page.status !== "ready" || page.sourceSession.committedSource !== page.savedSource || page.structuralTransaction !== undefined) return structuralError(page, "一次只能提交一个干净基线上的结构事务");
  if (page.editIndex === undefined || page.editIndex.sourceVersion !== page.sourceVersion) return structuralError(page, "A current trusted Lazy Edit Index is required for structural editing");
  const declared = new Set(page.editIndex.entities.map((entity) => entity.id));
  if (declared.has(request.statementId) || declared.has(request.textId)) return structuralError(page, "Structural statement and text IDs must be globally unique and must not already exist");
  const execution = executeScriptSourceCommand(page.sourceSession, "beforeId" in request ? {
    schemaVersion: 0,
    kind: "script.p0-insert-before",
    commandId,
    baseRevision: page.sourceSession.revision,
    beforeId: request.beforeId,
    node: { kind: "narration", statementId: request.statementId, textId: request.textId, textRaw: JSON.stringify(request.text), trailingMetadata: "" }
  } : {
    schemaVersion: 0,
    kind: "script.p0-insert",
    commandId,
    baseRevision: page.sourceSession.revision,
    afterId: request.afterId,
    node: { kind: "narration", statementId: request.statementId, textId: request.textId, textRaw: JSON.stringify(request.text), trailingMetadata: "" }
  });
  if (execution.result.status === "rejected") return structuralError(page, execution.result.error.message);
  const declaration: LazyNarrationStructuralRequest = "beforeId" in request
    ? { kind: "insert-before", beforeId: request.beforeId, statementId: request.statementId, textId: request.textId }
    : { kind: "insert-after", afterId: request.afterId, statementId: request.statementId, textId: request.textId };
  return acceptLazyNarrationStructuralEdit(page, execution.session, declaration, commandId, request.statementId);
}

export function deleteLazyNarration(page: LazyScenePage, request: LazyNarrationDeleteRequest, commandId: string): LazyScenePage {
  const contextError = lazyStructuralContextError(page);
  if (contextError !== null) return structuralError(page, contextError);
  const scene = projectLazyScene(page);
  if (scene?.statements.find((statement) => statement.id === request.statementId)?.kind !== "narration") return structuralError(page, "Only narration statements may be deleted lazily");
  const execution = executeScriptSourceCommand(page.sourceSession!, { schemaVersion: 0, kind: "script.p0-delete", commandId, baseRevision: page.sourceSession!.revision, statementId: request.statementId });
  if (execution.result.status === "rejected") return structuralError(page, execution.result.error.message);
  const projection = projectStoryScene(execution.session.committedDocument);
  const selectedStatementId = projection.ok ? projection.scene.statements[0]?.id : undefined;
  return acceptLazyNarrationStructuralEdit(page, execution.session, { kind: "delete", statementId: request.statementId }, commandId, selectedStatementId);
}

export function moveLazyNarration(page: LazyScenePage, request: LazyNarrationMoveRequest, commandId: string): LazyScenePage {
  const contextError = lazyStructuralContextError(page);
  if (contextError !== null) return structuralError(page, contextError);
  const scene = projectLazyScene(page);
  if (scene?.statements.find((statement) => statement.id === request.statementId)?.kind !== "narration") return structuralError(page, "Only narration statements may be moved lazily");
  const execution = executeScriptSourceCommand(page.sourceSession!, "beforeId" in request
    ? { schemaVersion: 0, kind: "script.p0-move-before", commandId, baseRevision: page.sourceSession!.revision, statementId: request.statementId, beforeId: request.beforeId }
    : { schemaVersion: 0, kind: "script.p0-move", commandId, baseRevision: page.sourceSession!.revision, statementId: request.statementId, afterId: request.afterId });
  if (execution.result.status === "rejected") return structuralError(page, execution.result.error.message);
  const declaration: LazyNarrationStructuralRequest = "beforeId" in request
    ? { kind: "move-before", statementId: request.statementId, beforeId: request.beforeId }
    : { kind: "move-after", statementId: request.statementId, afterId: request.afterId };
  return acceptLazyNarrationStructuralEdit(page, execution.session, declaration, commandId, request.statementId);
}

export function insertLazyDialogue(page: LazyScenePage, request: LazyDialogueInsertRequest, commandId: string): LazyScenePage {
  const contextError = lazyStructuralContextError(page);
  if (contextError !== null) return structuralError(page, contextError);
  const declared = new Set(page.editIndex!.entities.map((entity) => entity.id));
  if (declared.has(request.statementId) || declared.has(request.textId)) return structuralError(page, "Structural statement and text IDs must be globally unique and must not already exist");
  if (page.editIndex!.entities.find((entity) => entity.id === request.speakerId)?.kind !== "character") return structuralError(page, "Dialogue speaker must reference an indexed character");
  const execution = executeScriptSourceCommand(page.sourceSession!, "beforeId" in request ? {
    schemaVersion: 0,
    kind: "script.p0-insert-before",
    commandId,
    baseRevision: page.sourceSession!.revision,
    beforeId: request.beforeId,
    node: { kind: "dialogue", statementId: request.statementId, speakerId: request.speakerId, textId: request.textId, textRaw: request.text, trailingMetadata: "" }
  } : {
    schemaVersion: 0,
    kind: "script.p0-insert",
    commandId,
    baseRevision: page.sourceSession!.revision,
    afterId: request.afterId,
    node: { kind: "dialogue", statementId: request.statementId, speakerId: request.speakerId, textId: request.textId, textRaw: request.text, trailingMetadata: "" }
  });
  if (execution.result.status === "rejected") return structuralError(page, execution.result.error.message);
  const declaration: LazyDialogueStructuralRequest = "beforeId" in request
    ? { kind: "insert-before", beforeId: request.beforeId, statementId: request.statementId, textId: request.textId, speakerId: request.speakerId }
    : { kind: "insert-after", afterId: request.afterId, statementId: request.statementId, textId: request.textId, speakerId: request.speakerId };
  return acceptLazyTextStructuralEdit(page, execution.session, "dialogue-structure", declaration, commandId, request.statementId);
}

export function deleteLazyDialogue(page: LazyScenePage, request: LazyDialogueDeleteRequest, commandId: string): LazyScenePage {
  const contextError = lazyStructuralContextError(page);
  if (contextError !== null) return structuralError(page, contextError);
  const scene = projectLazyScene(page);
  if (scene?.statements.find((statement) => statement.id === request.statementId)?.kind !== "dialogue") return structuralError(page, "Only dialogue statements may be deleted lazily");
  const execution = executeScriptSourceCommand(page.sourceSession!, { schemaVersion: 0, kind: "script.p0-delete", commandId, baseRevision: page.sourceSession!.revision, statementId: request.statementId });
  if (execution.result.status === "rejected") return structuralError(page, execution.result.error.message);
  const projection = projectStoryScene(execution.session.committedDocument);
  const selectedStatementId = projection.ok ? projection.scene.statements[0]?.id : undefined;
  return acceptLazyTextStructuralEdit(page, execution.session, "dialogue-structure", { kind: "delete", statementId: request.statementId }, commandId, selectedStatementId);
}

export function moveLazyDialogue(page: LazyScenePage, request: LazyDialogueMoveRequest, commandId: string): LazyScenePage {
  const contextError = lazyStructuralContextError(page);
  if (contextError !== null) return structuralError(page, contextError);
  const scene = projectLazyScene(page);
  if (scene?.statements.find((statement) => statement.id === request.statementId)?.kind !== "dialogue") return structuralError(page, "Only dialogue statements may be moved lazily");
  const execution = executeScriptSourceCommand(page.sourceSession!, "beforeId" in request
    ? { schemaVersion: 0, kind: "script.p0-move-before", commandId, baseRevision: page.sourceSession!.revision, statementId: request.statementId, beforeId: request.beforeId }
    : { schemaVersion: 0, kind: "script.p0-move", commandId, baseRevision: page.sourceSession!.revision, statementId: request.statementId, afterId: request.afterId });
  if (execution.result.status === "rejected") return structuralError(page, execution.result.error.message);
  const declaration: LazyDialogueStructuralRequest = "beforeId" in request
    ? { kind: "move-before", statementId: request.statementId, beforeId: request.beforeId }
    : { kind: "move-after", statementId: request.statementId, afterId: request.afterId };
  return acceptLazyTextStructuralEdit(page, execution.session, "dialogue-structure", declaration, commandId, request.statementId);
}

function lazyStructuralContextError(page: LazyScenePage): string | null {
  if (page.sourceSession === undefined || page.savedSource === undefined || page.script === undefined) return "Scene source is not loaded";
  if (page.status !== "ready" || page.sourceSession.committedSource !== page.savedSource || page.structuralTransaction !== undefined) return "一次只能提交一个干净基线上的结构事务";
  if (page.editIndex === undefined || page.editIndex.sourceVersion !== page.sourceVersion) return "A current trusted Lazy Edit Index is required for structural editing";
  return null;
}

function acceptLazyNarrationStructuralEdit(page: LazyScenePage, session: ScriptSourceSession, declaration: LazyNarrationStructuralRequest, commandId: string, selectedStatementId: string | undefined): LazyScenePage {
  return acceptLazyTextStructuralEdit(page, session, "narration-structure", declaration, commandId, selectedStatementId);
}

function acceptLazyTextStructuralEdit(page: LazyScenePage, session: ScriptSourceSession, kind: LazyStructuralTransaction["kind"], declaration: LazyNarrationStructuralRequest | LazyDialogueStructuralRequest, commandId: string, selectedStatementId: string | undefined): LazyScenePage {
  const baselineProjection = projectStoryScene(createScriptSourceSession(page.savedSource!).committedDocument);
  const candidateProjection = projectStoryScene(session.committedDocument);
  if (!baselineProjection.ok || !candidateProjection.ok) return structuralError(page, "Compiler preflight could not project the structural candidate");
  const baseline = canonicalScriptWithStoryScene(page.script!, baselineProjection.scene);
  const candidate = canonicalScriptWithStoryScene(page.script!, candidateProjection.scene);
  const compiler = kind === "dialogue-structure"
    ? preflightLazyDialogueStructuralEdit(baseline, candidate, declaration as LazyDialogueStructuralRequest)
    : preflightLazyNarrationStructuralEdit(baseline, candidate, declaration as LazyNarrationStructuralRequest);
  if (!compiler.ok) return structuralError(page, `${compiler.code}: ${compiler.message}`);
  const route = preflightRouteNeutralSceneEdit(baseline, candidate, compiler.changedStatementIds);
  if (!route.ok) return structuralError(page, `${route.code}: ${route.message}`);
  return withSourceSession({
    ...page,
    selectedStatementId,
    structuralTransaction: kind === "dialogue-structure"
      ? { kind, commandId, baselineSource: page.savedSource!, request: declaration as LazyDialogueStructuralRequest }
      : { kind, commandId, baselineSource: page.savedSource!, request: declaration as LazyNarrationStructuralRequest }
  }, session);
}

export function reduceLazySceneHistory(page: LazyScenePage, direction: "undo" | "redo"): LazyScenePage {
  if (page.sourceSession === undefined || page.savedSource === undefined) return page;
  const sourceSession = reduceScriptSourceSession(page.sourceSession, { type: direction });
  return { ...page, sourceSession, status: sourceSession.committedSource === page.savedSource ? "ready" : "dirty", error: undefined };
}

function statementStructure(statement: StoryStatement): unknown {
  switch (statement.kind) {
    case "dialogue": return { id: statement.id, kind: statement.kind, speakerId: statement.speakerId, textId: statement.textId };
    case "narration": return { id: statement.id, kind: statement.kind, textId: statement.textId };
    case "direction": return { ...statement, summary: undefined };
    case "choice": return { id: statement.id, kind: statement.kind, options: statement.options.map((option) => ({ id: option.id, targetSceneId: option.targetSceneId,visibleWhen:option.visibleWhen,enabledWhen:option.enabledWhen,disabledReason:option.disabledReason })) };
    case "label": return { id: statement.id, kind: statement.kind, name: statement.name };
    case "jump":
    case "call": return { id: statement.id, kind: statement.kind, targetLabel: statement.targetLabel };
    case "set": return { id: statement.id, kind: statement.kind, variable: statement.variable, expression: statement.expression };
    case "condition": return { id: statement.id, kind: statement.kind, targetLabel: statement.targetLabel, expression: statement.expression };
    case "return":
    case "wait":
    case "end": return { id: statement.id, kind: statement.kind };
  }
}

function sameLazyEditableStructure(baseline: StoryScene, next: StoryScene): boolean {
  return JSON.stringify(baseline.statements.map(statementStructure)) === JSON.stringify(next.statements.map(statementStructure));
}

export async function saveLazyScenePage(workspace: ProjectWorkspace, page: LazyScenePage): Promise<LazyScenePage> {
  if (page.script === undefined || page.sourceSession === undefined || page.savedSource === undefined) return { ...page, status: "error", error: "Scene source is not loaded" };
  if (page.sourceSession.draftSource !== page.sourceSession.committedSource) return { ...page, status: "error", error: "脚本存在阻断诊断，不能保存" };
  if (workspace.writeSelectedFiles === undefined) return { ...page, status: "error", error: "当前工程宿主不支持单场景原子保存" };
  const projection = projectStoryScene(page.sourceSession.committedDocument);
  if (!projection.ok || projection.scene.id !== page.scene.id) return { ...page, status: "error", error: projection.ok ? "脚本场景 ID 与当前场景不一致" : projection.diagnostics.map((item) => item.message).join("；") };
  if (projection.scene.title !== page.scene.title) return { ...page, status: "error", error: "场景标题属于结构文件；请加载完整工程后修改标题" };
  const baseline = projectStoryScene(createScriptSourceSession(page.savedSource).committedDocument);
  if (!baseline.ok) return { ...page, status: "error", error: "无法读取结构事务基线" };
  if (!sameLazyEditableStructure(baseline.scene, projection.scene)) {
    const transaction = page.structuralTransaction;
    if (transaction === undefined || transaction.baselineSource !== page.savedSource || page.editIndex === undefined || page.editIndex.sourceVersion !== page.sourceVersion) return { ...page, status: "error", error: "结构、稳定 ID 与跨实体引用修改缺少同 revision 的索引与 Compiler/Route 预检凭据" };
    const request = transaction.request;
    if ((request.kind === "insert-after" || request.kind === "insert-before") && page.editIndex.entities.some((entity) => entity.id === request.statementId || entity.id === request.textId)) return { ...page, status: "error", error: "结构事务 ID 已存在，不能原子提交" };
    const baselineScript = canonicalScriptWithStoryScene(page.script, baseline.scene);
    const candidateScript = canonicalScriptWithStoryScene(page.script, projection.scene);
    const compiler = transaction.kind === "dialogue-structure"
      ? preflightLazyDialogueStructuralEdit(baselineScript, candidateScript, transaction.request)
      : preflightLazyNarrationStructuralEdit(baselineScript, candidateScript, transaction.request);
    if (!compiler.ok) return { ...page, status: "error", error: `${compiler.code}: ${compiler.message}` };
    const route = preflightRouteNeutralSceneEdit(baselineScript, candidateScript, compiler.changedStatementIds);
    if (!route.ok) return { ...page, status: "error", error: `${route.code}: ${route.message}` };
  }
  const script = canonicalScriptWithStoryScene(page.script, projection.scene);
  try {
    const written = await workspace.writeSelectedFiles({ [page.scene.scriptPath]: saveProjectScript(script) }, page.sourceVersion);
    const source = page.sourceSession.committedSource;
    return { ...page, status: "ready", sourceVersion: written.version, script, sourceSession: createScriptSourceSession(source), savedSource: source, editIndex: undefined, structuralTransaction: undefined, error: undefined };
  } catch (reason) {
    const message = reason instanceof Error ? reason.message : String(reason);
    return { ...page, status: /revision|version|changed/i.test(message) ? "stale" : "error", error: message };
  }
}
