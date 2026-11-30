import { compileProject, type CompilerDiagnostic, type RuntimeSourceMapV1 } from "@world-studio/project-compiler";
import {
  advanceRuntimeHistoryV1,
  backRuntimeHistoryV1,
  createRuntimeHistorySessionV1,
  createRuntimeSchedulerSessionV1,
  forwardRuntimeHistoryV1,
  createRuntimeState,
  evaluateRuntimeExpressionV1,
  mapRuntimeDiagnosticsV1,
  scheduleRuntimeBatchV1,
  validateRuntimeStateV1,
  type RuntimeDiagnosticV1,
  type RuntimeEventV1,
  type RuntimeHistoryReconciliationPlanV1,
  type RuntimeHistorySessionV1,
  type RuntimeEffectIntentV1,
  type RuntimeInputV1,
  type RuntimeProgramV1,
  type RuntimeSchedulerSessionV1,
  type RuntimeStateV1
} from "@world-studio/runtime";
import { parseTypedExpression, type ExpressionValueType } from "@world-studio/story-language";
import type { CanonicalProject, JsonValue } from "@world-studio/project-domain";
import {
  consumeRuntimePresentationEffectsV1,
  createRuntimePresentationHostStateV1,
  reconcileRuntimePresentationHostV1,
  settleRuntimePresentationEffectV1,
  type RuntimePresentationHostStateV1
} from "@world-studio/runtime-host";

export type FormalPreviewStatus = "idle" | "presenting" | "paused" | "waiting-choice" | "waiting-effect" | "waiting-barrier" | "ended" | "error";
export type FormalPreviewStartTarget =
  | { readonly kind: "entry" }
  | { readonly kind: "scene"; readonly sceneId: string }
  | { readonly kind: "statement"; readonly sceneId: string; readonly statementId: string };

export interface FormalPreviewDiagnostic {
  readonly origin: "compiler" | "runtime" | "source-map" | "session";
  readonly severity: "warning" | "error";
  readonly code: string;
  readonly message: string;
  readonly sceneId: string | null;
  readonly statementId: string | null;
  readonly statementIndex: number | null;
  readonly instructionId: string | null;
}

export interface FormalPreviewLocation {
  readonly sceneId: string;
  readonly instructionIndex: number;
  readonly instructionId: string | null;
  readonly opcode: string | null;
  readonly statementId: string | null;
  readonly statementIndex: number | null;
}

export interface FormalPreviewObservation {
  readonly status: FormalPreviewStatus;
  readonly stateRevision: number | null;
  readonly logicalTimeMilliseconds: number | null;
  readonly current: FormalPreviewLocation | null;
  readonly variables: readonly { readonly id: string; readonly type: string; readonly value: null | boolean | number | string }[];
  readonly callStack: readonly (FormalPreviewLocation & { readonly depth: number })[];
  readonly diagnostics: readonly FormalPreviewDiagnostic[];
  readonly history: { readonly cursor: number; readonly length: number; readonly canBack: boolean; readonly canForward: boolean; readonly transient: boolean } | null;
  readonly reconciliation: RuntimeHistoryReconciliationPlanV1 | null;
  readonly pendingEffect: RuntimeEffectIntentV1 | null;
  readonly pendingBarrier: { readonly requestId: string; readonly descriptorId: string; readonly reason: string } | null;
  readonly effectHost: { readonly operationCount: number; readonly activeChannels: readonly string[]; readonly lastOperation: string | null; readonly checkpointId: string | null };
}

export interface FormalPreviewState {
  readonly reviewSourceHash: string | null;
  readonly playtestSourceHash: string | null;
  readonly status: FormalPreviewStatus;
  readonly program: RuntimeProgramV1 | null;
  readonly sourceMap: RuntimeSourceMapV1 | null;
  readonly runtimeState: RuntimeStateV1 | null;
  readonly historySession: RuntimeHistorySessionV1 | null;
  readonly schedulerSession: RuntimeSchedulerSessionV1 | null;
  readonly reconciliation: RuntimeHistoryReconciliationPlanV1 | null;
  readonly effectHost: RuntimePresentationHostStateV1;
  readonly currentEvent: RuntimeEventV1 | null;
  readonly sceneId: string | null;
  readonly statementIndex: number;
  readonly statementId: string | null;
  readonly visitedStatementIds: readonly string[];
  readonly visitedSceneIds: readonly string[];
  readonly visitedRouteEdgeIds: readonly string[];
  readonly compilerWarnings: readonly CompilerDiagnostic[];
  readonly diagnostics: readonly FormalPreviewDiagnostic[];
  readonly startTarget: FormalPreviewStartTarget | null;
  readonly buildId: string | null;
  readonly endingName?: string;
  readonly error?: string;
}

export interface FormalPreviewBreakpoint {
  readonly sceneId: string;
  readonly statementId: string;
}

export interface FormalPreviewWatchDependency {
  readonly id: string;
  readonly value: null | boolean | number | string;
  readonly previousValue: null | boolean | number | string | undefined;
  readonly changed: boolean;
  readonly sources: readonly { readonly sceneId: string; readonly statementId: string }[];
}

export type FormalPreviewWatchInspection =
  | { readonly status: "ready"; readonly expression: string; readonly value: null | boolean | number | string; readonly valueType: "null" | "boolean" | "number" | "string"; readonly previousValue: null | boolean | number | string | undefined; readonly changed: boolean; readonly dependencies: readonly FormalPreviewWatchDependency[] }
  | { readonly status: "error" | "unavailable"; readonly expression: string; readonly error: string; readonly dependencies: readonly FormalPreviewWatchDependency[] };

export function createIdleFormalPreviewState(): FormalPreviewState {
  return {
    reviewSourceHash: null,
    playtestSourceHash: null,
    status: "idle",
    program: null,
    sourceMap: null,
    runtimeState: null,
    historySession: null,
    schedulerSession: null,
    reconciliation: null,
    effectHost: createRuntimePresentationHostStateV1(),
    currentEvent: null,
    sceneId: null,
    statementIndex: 0,
    statementId: null,
    visitedStatementIds: [],
    visitedSceneIds: [],
    visitedRouteEdgeIds: [],
    compilerWarnings: [],
    diagnostics: [],
    startTarget: null,
    buildId: null
  };
}

function scalar(value: JsonValue | undefined): null | boolean | number | string | undefined {
  return value === null || typeof value === "boolean" || typeof value === "number" || typeof value === "string"
    ? value
    : undefined;
}

function initialVariables(project: CanonicalProject): Readonly<Record<string, null | boolean | number | string>> {
  return Object.fromEntries(project.variables.variables.flatMap((variable) => {
    const id = typeof variable.id === "string" ? variable.id : undefined;
    const value = scalar(variable.defaultValue ?? variable.initialValue ?? variable.value);
    return id === undefined || value === undefined ? [] : [[id, value] as const];
  }));
}

function failed(base: FormalPreviewState, error: string, diagnostics: readonly FormalPreviewDiagnostic[] = []): FormalPreviewState {
  return { ...base, status: "error", currentEvent: null, diagnostics, error };
}

function compilerDiagnostic(item: CompilerDiagnostic): FormalPreviewDiagnostic {
  return { origin: "compiler", severity: item.severity, code: item.code, message: item.message, sceneId: item.sceneId ?? null, statementId: item.statementId ?? null, statementIndex: null, instructionId: null };
}

function runtimeDiagnostics(base: FormalPreviewState, items: readonly RuntimeDiagnosticV1[]): readonly FormalPreviewDiagnostic[] {
  if (base.program !== null && base.sourceMap !== null) {
    const mapped = mapRuntimeDiagnosticsV1(base.program, base.sourceMap, items);
    if (mapped.ok) return mapped.diagnostics.map((item) => ({ origin: "runtime", severity: "error", code: item.code, message: item.message, sceneId: item.sceneId, statementId: item.statementId, statementIndex: item.statementIndex, instructionId: item.instructionId }));
    return mapped.diagnostics.map((item) => ({ origin: "source-map", severity: "error", code: item.code, message: item.message, sceneId: item.sceneId, statementId: null, statementIndex: null, instructionId: item.instructionId }));
  }
  return items.map((item) => ({ origin: "runtime", severity: "error", code: item.code, message: item.message, sceneId: item.sceneId, statementId: null, statementIndex: null, instructionId: item.instructionId }));
}

const normalPolicy = {
  schemaVersion: 1 as const,
  mode: "normal" as const,
  skipActivation: null,
  speed: "normal" as const,
  stopInstructionIds: [] as readonly string[],
  unavailableEffectDescriptorIds: [] as readonly string[],
  instantInstructionBudget: 4096,
  autoTiming: { baseDelayMilliseconds: 0, millisecondsPerReadableUnit: 0, readableUnits: 0, voiceDurationMilliseconds: 0, voiceTailMilliseconds: 0 }
};

function sessionFailure(base: FormalPreviewState, code: string, message: string, sceneId: string | null = base.runtimeState?.cursor.sceneId ?? null, statementId: string | null = null): FormalPreviewState {
  return failed(base, `${code} · ${message}`, [{ origin: "session", severity: "error", code, message, sceneId, statementId, statementIndex: null, instructionId: null }]);
}

function sourceAtCursor(base: FormalPreviewState, state: RuntimeStateV1) {
  const instruction = base.program?.scenes.find((scene) => scene.sceneId === state.cursor.sceneId)?.instructions[state.cursor.instructionIndex];
  return instruction === undefined ? undefined : base.sourceMap?.entries.find((entry) => entry.instructionId === instruction.instructionId);
}

function activeVisits(base: FormalPreviewState, history: RuntimeHistorySessionV1): { visitedStatementIds: readonly string[]; visitedSceneIds: readonly string[]; visitedRouteEdgeIds: readonly string[] } {
  const statementIds: string[] = [];
  const sceneIds: string[] = [];
  const routeEdgeIds: string[] = [];
  const seenSceneIds = new Set<string>();
  const seenRouteEdgeIds = new Set<string>();
  for (const entry of history.entries.slice(0, history.cursor)) {
    if (entry.input?.kind === "choiceSelected" && !seenRouteEdgeIds.has(entry.input.optionId)) {
      seenRouteEdgeIds.add(entry.input.optionId);
      routeEdgeIds.push(entry.input.optionId);
    }
    if (entry.event === null) continue;
    const source = base.sourceMap?.entries.find((candidate) => candidate.instructionId === entry.event!.instructionId);
    if (source === undefined) continue;
    statementIds.push(source.statementId);
    if (!seenSceneIds.has(source.sceneId)) {
      seenSceneIds.add(source.sceneId);
      sceneIds.push(source.sceneId);
    }
  }
  return { visitedStatementIds: statementIds, visitedSceneIds: sceneIds, visitedRouteEdgeIds: routeEdgeIds };
}

function presentHistory(
  base: FormalPreviewState,
  history: RuntimeHistorySessionV1,
  scheduler: RuntimeSchedulerSessionV1 | null,
  state: RuntimeStateV1,
  event: RuntimeEventV1 | null,
  reconciliation: RuntimeHistoryReconciliationPlanV1 | null = null,
  paused = false,
  effects: readonly RuntimeEffectIntentV1[] = []
): FormalPreviewState {
  const source = event === null ? sourceAtCursor(base, state) : base.sourceMap?.entries.find((entry) => entry.instructionId === event.instructionId);
  if (source === undefined) return sessionFailure({ ...base, runtimeState: state, historySession: history, schedulerSession: scheduler }, "PREVIEW_SOURCE_MISSING", "Source Map 无法定位当前 Runtime 位置");
  const visits = activeVisits(base, history);
  const { endingName: _previousEndingName, error: _previousError, ...cleanBase } = base;
  const effectHost = consumeRuntimePresentationEffectsV1(base.effectHost, effects);
  return {
    ...cleanBase,
    status: state.pendingBarrier !== null ? "waiting-barrier" : state.pendingEffect !== null ? "waiting-effect" : event?.kind === "choice" ? "waiting-choice" : event?.kind === "ending" ? "ended" : paused ? "paused" : "presenting",
    runtimeState: state,
    historySession: history,
    schedulerSession: scheduler,
    reconciliation,
    effectHost,
    currentEvent: event,
    diagnostics: base.compilerWarnings.map(compilerDiagnostic),
    sceneId: source.sceneId,
    statementIndex: source.statementIndex,
    statementId: source.statementId,
    ...visits,
    ...(event?.kind === "ending" ? { endingName: event.name } : {})
  };
}

function schedulerFromHistory(base: FormalPreviewState, history: RuntimeHistorySessionV1): RuntimeSchedulerSessionV1 | FormalPreviewState {
  if (base.program === null) return sessionFailure(base, "PREVIEW_SESSION_MISSING", "正式 Preview Program 尚未建立");
  const created = createRuntimeSchedulerSessionV1(base.program, history);
  return created.ok ? created.session : failed(base, `${created.diagnostics[0]!.code} · ${created.diagnostics[0]!.message}`, runtimeDiagnostics(base, created.diagnostics));
}

function execute(base: FormalPreviewState): FormalPreviewState {
  if (base.program === null || base.sourceMap === null || base.historySession === null || base.runtimeState === null) return sessionFailure(base, "PREVIEW_SESSION_MISSING", "正式 Preview Session 尚未建立");
  const stateDiagnostics = validateRuntimeStateV1(base.program, base.runtimeState);
  if (stateDiagnostics.length > 0) return failed(base, `${stateDiagnostics[0]!.code} · ${stateDiagnostics[0]!.message}`, runtimeDiagnostics(base, stateDiagnostics));
  let scheduler = base.schedulerSession;
  if (scheduler === null) {
    const created = schedulerFromHistory(base, base.historySession);
    if (!("schemaVersion" in created)) return created;
    scheduler = created;
  }
  if (scheduler.workingState !== base.runtimeState) return sessionFailure(base, "PREVIEW_SESSION_STATE_MISMATCH", "Preview State 与 Scheduler working State 不一致");
  for (let batch = 0; batch < 128; batch += 1) {
    const result = scheduleRuntimeBatchV1(base.program, scheduler, normalPolicy);
    scheduler = result.session;
    if (result.diagnostics.length > 0) {
      const first = result.diagnostics[0]!;
      return failed({ ...base, runtimeState: result.state, historySession: result.session.history, schedulerSession: result.session }, `${first.code} · ${first.message}`, runtimeDiagnostics(base, result.diagnostics));
    }
    const event = result.events.at(-1) ?? null;
    if (event?.kind === "checkpoint-reached") continue;
    if (event !== null || result.stopReason === "effect" || result.stopReason === "barrier") return presentHistory(base, result.session.history, result.session, result.state, event, null, false, result.effects);
    if (result.stopReason !== "budget") return sessionFailure({ ...base, runtimeState: result.state, historySession: result.session.history, schedulerSession: result.session }, "PREVIEW_EVENT_MISSING", `Runtime 在 ${result.stopReason} 停止但没有产生可呈现事件`);
  }
  return sessionFailure(base, "PREVIEW_EXECUTION_LIMIT", "单次 Continue 超过 128 个调度批次");
}

function startFailure(base: FormalPreviewState, code: string, message: string, target: FormalPreviewStartTarget, sceneId: string | null = null, statementId: string | null = null): FormalPreviewState {
  return failed({ ...base, startTarget: target, sceneId, statementId }, `${code} · ${message}`, [{ origin: "session", severity: "error", code, message, sceneId, statementId, statementIndex: null, instructionId: null }]);
}

function beginAtState(base: FormalPreviewState, state: RuntimeStateV1): FormalPreviewState {
  if (base.program === null) return sessionFailure(base, "PREVIEW_SESSION_MISSING", "正式 Preview Program 尚未建立");
  const history = createRuntimeHistorySessionV1(base.program, state);
  if (history.diagnostics.length > 0) {
    const first = history.diagnostics[0]!;
    return failed({ ...base, runtimeState: state }, `${first.code} · ${first.message}`, runtimeDiagnostics(base, history.diagnostics));
  }
  return execute({ ...base, runtimeState: state, historySession: history.session });
}

export function startFormalPreview(project: CanonicalProject, target: FormalPreviewStartTarget = { kind: "entry" }): FormalPreviewState {
  const compiled = compileProject(project, "debug");
  if (!compiled.ok) {
    const first = compiled.diagnostics.find((item) => item.severity === "error") ?? compiled.diagnostics[0];
    const error = first === undefined ? "Project Compiler 未生成 Runtime IR" : `${first.code} · ${first.message}`;
    const diagnostics = compiled.diagnostics.map(compilerDiagnostic);
    return failed({ ...createIdleFormalPreviewState(), startTarget: target }, error, diagnostics.length > 0 ? diagnostics : [{ origin: "compiler", severity: "error", code: "COMPILER_OUTPUT_MISSING", message: error, sceneId: null, statementId: null, statementIndex: null, instructionId: null }]);
  }
  const buildId = compiled.artifacts.manifest.buildId;
  const base: FormalPreviewState = {
    ...createIdleFormalPreviewState(),
    status: "presenting",
    program: compiled.artifacts.story,
    reviewSourceHash: compiled.artifacts.manifest.sourceHash,
    playtestSourceHash: compiled.artifacts.manifest.sourceHash,
    sourceMap: compiled.artifacts.sourceMap,
    compilerWarnings: compiled.diagnostics.filter((item) => item.severity === "warning"),
    diagnostics: compiled.diagnostics.filter((item) => item.severity === "warning").map(compilerDiagnostic),
    buildId,
    startTarget: target
  };
  const created = createRuntimeState(compiled.artifacts.story, {
    buildId,
    executionId: `preview.${buildId.slice(0, 24)}`,
    progressScopeId: "preview",
    initialVariables: initialVariables(project)
  });
  if (!created.ok) {
    const first = created.diagnostics[0]!;
    return failed(base, `${first.code} · ${first.message}`, runtimeDiagnostics(base, created.diagnostics));
  }
  if (target.kind === "entry") return beginAtState(base, created.state);
  const scene = compiled.artifacts.story.scenes.find((item) => item.sceneId === target.sceneId);
  if (scene === undefined) return startFailure(base, "PREVIEW_START_SCENE_MISSING", `场景不存在：${target.sceneId}`, target);
  const firstInstruction = scene.instructions[0];
  if (target.kind === "scene" && firstInstruction === undefined) return startFailure(base, "PREVIEW_START_SCENE_EMPTY", `场景没有可运行语句：${target.sceneId}`, target, target.sceneId);
  const source = target.kind === "statement"
    ? compiled.artifacts.sourceMap.entries.find((item) => item.sceneId === target.sceneId && item.statementId === target.statementId)
    : compiled.artifacts.sourceMap.entries.find((item) => item.sceneId === target.sceneId && item.instructionId === firstInstruction!.instructionId);
  if (source === undefined) return startFailure(base, target.kind === "statement" ? "PREVIEW_START_STATEMENT_MISSING" : "PREVIEW_START_SOURCE_INVALID", target.kind === "statement" ? `语句不存在：${target.statementId}` : `Source Map 无法定位场景首条指令：${firstInstruction!.instructionId}`, target, target.sceneId, target.kind === "statement" ? target.statementId : null);
  const instructionIndex = scene.instructions.findIndex((item) => item.instructionId === source.instructionId);
  const instruction = scene.instructions[instructionIndex];
  if (instructionIndex < 0 || instruction === undefined) return startFailure(base, "PREVIEW_START_SOURCE_INVALID", `Source Map 无法定位指令：${source.instructionId}`, target, target.sceneId, source.statementId);
  if (instruction.opcode === "return") return startFailure(base, "PREVIEW_START_REQUIRES_CALL_CONTEXT", "不能在空调用栈上直接从 return 启动", target, target.sceneId, source.statementId);
  const runtimeState: RuntimeStateV1 = { ...created.state, cursor: { sceneId: target.sceneId, instructionIndex } };
  const stateDiagnostics = validateRuntimeStateV1(compiled.artifacts.story, runtimeState);
  if (stateDiagnostics.length > 0) return failed({ ...base, runtimeState, sceneId: target.sceneId, statementId: source.statementId, statementIndex: source.statementIndex }, `${stateDiagnostics[0]!.code} · ${stateDiagnostics[0]!.message}`, runtimeDiagnostics(base, stateDiagnostics));
  return beginAtState({ ...base, sceneId: target.sceneId, statementId: source.statementId, statementIndex: source.statementIndex }, runtimeState);
}

export function startFormalPreviewFromScene(project: CanonicalProject, sceneId: string): FormalPreviewState {
  return startFormalPreview(project, { kind: "scene", sceneId });
}

export function startFormalPreviewFromStatement(project: CanonicalProject, sceneId: string, statementId: string): FormalPreviewState {
  return startFormalPreview(project, { kind: "statement", sceneId, statementId });
}

function location(state: FormalPreviewState, sceneId: string, instructionIndex: number, instructionId?: string | null): FormalPreviewLocation {
  const instruction = state.program?.scenes.find((scene) => scene.sceneId === sceneId)?.instructions[instructionIndex];
  const resolvedInstructionId = instructionId ?? instruction?.instructionId ?? null;
  const source = resolvedInstructionId === null ? undefined : state.sourceMap?.entries.find((entry) => entry.instructionId === resolvedInstructionId);
  return { sceneId, instructionIndex, instructionId: resolvedInstructionId, opcode: instruction?.opcode ?? null, statementId: source?.statementId ?? null, statementIndex: source?.statementIndex ?? null };
}

export function observeFormalPreview(state: FormalPreviewState): FormalPreviewObservation {
  const runtime = state.runtimeState;
  const currentSource = state.currentEvent === null ? null : state.sourceMap?.entries.find((entry) => entry.instructionId === state.currentEvent!.instructionId);
  const cursorInstruction = runtime === null ? undefined : state.program?.scenes.find((scene) => scene.sceneId === runtime.cursor.sceneId)?.instructions[runtime.cursor.instructionIndex];
  const current = currentSource !== undefined && currentSource !== null
    ? location(state, currentSource.sceneId, state.program?.scenes.find((scene) => scene.sceneId === currentSource.sceneId)?.instructions.findIndex((item) => item.instructionId === currentSource.instructionId) ?? -1, currentSource.instructionId)
    : runtime === null || cursorInstruction === undefined
      ? null
      : location(state, runtime.cursor.sceneId, runtime.cursor.instructionIndex, cursorInstruction.instructionId);
  const transient = hasTransientPosition(state);
  return {
    status: state.status,
    stateRevision: runtime?.stateRevision ?? null,
    logicalTimeMilliseconds: runtime?.logicalTimeMilliseconds ?? null,
    current,
    variables: Object.entries(runtime?.variables ?? {}).sort(([left], [right]) => left < right ? -1 : left > right ? 1 : 0).map(([id, value]) => ({ id, type: value === null ? "null" : typeof value, value })),
    callStack: (runtime?.callStack ?? []).map((cursor, depth) => ({ ...location(state, cursor.sceneId, cursor.instructionIndex), depth })),
    diagnostics: state.diagnostics,
    history: state.historySession === null ? null : { cursor: state.historySession.cursor, length: state.historySession.entries.length, canBack: transient || state.historySession.cursor > 0, canForward: !transient && state.historySession.cursor < state.historySession.entries.length, transient },
    reconciliation: state.reconciliation,
    pendingEffect: runtime?.pendingEffect ?? null,
    pendingBarrier: runtime?.pendingBarrier === null || runtime?.pendingBarrier === undefined ? null : { requestId: runtime.pendingBarrier.requestId, descriptorId: runtime.pendingBarrier.descriptorId, reason: runtime.pendingBarrier.reason },
    effectHost: {
      operationCount: state.effectHost.operations.length,
      activeChannels: Object.keys(state.effectHost.activeByChannel).sort(),
      lastOperation: state.effectHost.operations.at(-1)?.kind ?? null,
      checkpointId: state.effectHost.checkpointId
    }
  };
}

function watchVariableType(value: null | boolean | number | string): ExpressionValueType {
  return value === null ? "unknown" : typeof value === "boolean" ? "boolean" : typeof value === "number" ? "number" : "string";
}

function watchSources(state: FormalPreviewState, variableId: string): readonly { readonly sceneId: string; readonly statementId: string }[] {
  if (state.program === null || state.sourceMap === null) return [];
  const instructionIds = new Set(state.program.scenes.flatMap((scene) => scene.instructions
    .filter((instruction) => instruction.opcode === "set" && instruction.operands.variableId === variableId)
    .map((instruction) => instruction.instructionId)));
  const seen = new Set<string>();
  return state.sourceMap.entries.flatMap((entry) => {
    const key = `${entry.sceneId}\u0000${entry.statementId}`;
    if (!instructionIds.has(entry.instructionId) || seen.has(key)) return [];
    seen.add(key);
    return [{ sceneId: entry.sceneId, statementId: entry.statementId }];
  });
}

/** Combines the official Story parser, Runtime evaluator, History checkpoints, and Source Map for debugger Watch. */
export function inspectFormalPreviewWatch(state: FormalPreviewState, expression: string): FormalPreviewWatchInspection {
  const runtime = state.runtimeState;
  if (runtime === null) return { status: "unavailable", expression, error: "启动正式调试会话后才能求值", dependencies: [] };
  const symbols = Object.fromEntries(Object.entries(runtime.variables).map(([id, value]) => [id, watchVariableType(value)]));
  const parsed = parseTypedExpression(expression, symbols);
  const dependencyIds = [...new Set(parsed.identifiers.map((item) => item.name))];
  const history = state.historySession;
  const previousState = history === null
    ? undefined
    : hasTransientPosition(state)
      ? history.checkpoints[history.cursor]?.state
      : history.cursor > 0
        ? history.checkpoints[history.cursor - 1]?.state
        : undefined;
  const dependencies = dependencyIds.flatMap((id): FormalPreviewWatchDependency[] => id in runtime.variables ? [{
    id,
    value: runtime.variables[id]!,
    previousValue: previousState?.variables[id],
    changed: previousState !== undefined && !Object.is(previousState.variables[id], runtime.variables[id]),
    sources: watchSources(state, id)
  }] : []);
  if (parsed.issues.length > 0 || parsed.root === null) return { status: "error", expression, error: parsed.issues[0]?.message ?? "Expression is empty", dependencies };
  const evaluated = evaluateRuntimeExpressionV1(parsed.root, runtime.variables);
  if (!evaluated.ok) return { status: "error", expression, error: evaluated.message, dependencies };
  const previous = previousState === undefined ? undefined : evaluateRuntimeExpressionV1(parsed.root, previousState.variables);
  const previousValue = previous?.ok ? previous.value : undefined;
  return {
    status: "ready",
    expression,
    value: evaluated.value,
    valueType: evaluated.valueType,
    previousValue,
    changed: previousValue !== undefined && !Object.is(previousValue, evaluated.value),
    dependencies
  };
}

function controlDiagnostic(state: FormalPreviewState, code: string, message: string): FormalPreviewState {
  return { ...state, diagnostics: [...state.compilerWarnings.map(compilerDiagnostic), { origin: "session", severity: "error", code, message, sceneId: state.sceneId, statementId: state.statementId, statementIndex: state.statementIndex, instructionId: state.currentEvent?.instructionId ?? null }] };
}

function eventAtCursor(history: RuntimeHistorySessionV1): RuntimeEventV1 | null {
  return history.cursor === 0 ? null : history.entries[history.cursor - 1]?.event ?? null;
}

function isCheckpointHistoryPosition(history: RuntimeHistorySessionV1): boolean {
  return eventAtCursor(history)?.kind === "checkpoint-reached";
}

function hasTransientPosition(state: FormalPreviewState): boolean {
  return (state.schedulerSession?.accumulatedInstructions ?? 0) > 0 ||
    state.status === "paused" && state.currentEvent === null && (state.historySession?.cursor ?? 0) > 0;
}

function presentNavigation(base: FormalPreviewState, history: RuntimeHistorySessionV1, reconciliation: RuntimeHistoryReconciliationPlanV1 | null): FormalPreviewState {
  const state = history.checkpoints[history.cursor]!.state;
  let scheduler: RuntimeSchedulerSessionV1 | null = null;
  if (history.cursor === history.entries.length) {
    const created = schedulerFromHistory(base, history);
    if (!("schemaVersion" in created)) return created;
    scheduler = created;
  }
  const checkpointEffects = history.entries.slice(0, history.cursor).flatMap((entry) => entry.effects);
  const hostBase = reconciliation === null ? base : { ...base, effectHost: reconcileRuntimePresentationHostV1(base.effectHost, reconciliation, checkpointEffects) };
  return presentHistory(hostBase, history, scheduler, state, eventAtCursor(history), reconciliation, history.cursor === 0);
}

export function forwardFormalPreview(state: FormalPreviewState): FormalPreviewState {
  if (state.program === null || state.historySession === null) return controlDiagnostic(state, "PREVIEW_HISTORY_MISSING", "正式 Preview History 尚未建立");
  if (hasTransientPosition(state)) return controlDiagnostic(state, "PREVIEW_FORWARD_TRANSIENT", "Run to Cursor 的临时位置没有已记录的 Forward");
  let current = state;
  for (let step = 0; step < 10_000; step += 1) {
    const moved = forwardRuntimeHistoryV1(current.program!, current.historySession!);
    if (moved.diagnostics.length > 0) return controlDiagnostic(current, moved.diagnostics[0]!.code, moved.diagnostics[0]!.message);
    current = presentNavigation(current, moved.session, moved.reconciliationPlan);
    if (!isCheckpointHistoryPosition(moved.session)) return current;
  }
  return controlDiagnostic(current, "PREVIEW_FORWARD_LIMIT", "Forward 跨越 checkpoint 超过 10,000 条 History 安全上限");
}

export function backFormalPreview(state: FormalPreviewState): FormalPreviewState {
  if (state.program === null || state.historySession === null) return controlDiagnostic(state, "PREVIEW_HISTORY_MISSING", "正式 Preview History 尚未建立");
  if (hasTransientPosition(state)) return presentNavigation(state, state.historySession, null);
  let current = state;
  for (let step = 0; step < 10_000; step += 1) {
    const moved = backRuntimeHistoryV1(current.program!, current.historySession!);
    if (moved.diagnostics.length > 0) return controlDiagnostic(current, moved.diagnostics[0]!.code, moved.diagnostics[0]!.message);
    current = presentNavigation(current, moved.session, moved.reconciliationPlan);
    if (!isCheckpointHistoryPosition(moved.session)) return current;
  }
  return controlDiagnostic(current, "PREVIEW_BACK_LIMIT", "Back 跨越 checkpoint 超过 10,000 条 History 安全上限");
}

export function advanceFormalPreview(state: FormalPreviewState): FormalPreviewState {
  if (state.status !== "presenting" && state.status !== "paused") return state;
  if (state.historySession !== null && state.historySession.cursor < state.historySession.entries.length) return forwardFormalPreview(state);
  return execute(state);
}

function submitEffectInput(state: FormalPreviewState, outcome: "complete" | "cancel"): FormalPreviewState {
  const pending = state.runtimeState?.pendingEffect ?? null;
  if (state.program === null || state.historySession === null || state.runtimeState === null || pending === null) return controlDiagnostic(state, "PREVIEW_EFFECT_MISSING", "当前没有等待 Host 响应的 Effect");
  const input: RuntimeInputV1 = outcome === "complete" ? {
    schemaVersion: 1, kind: "effectCompleted", inputId: `preview.input.${state.runtimeState.nextInputSequence}.${outcome}`,
    executionId: state.runtimeState.executionId, expectedStateRevision: state.runtimeState.stateRevision,
    logicalSequence: pending.logicalSequence, effectId: pending.effectId, replayKey: pending.replayKey
  } : {
    schemaVersion: 1, kind: "effectCancelled", inputId: `preview.input.${state.runtimeState.nextInputSequence}.${outcome}`,
    executionId: state.runtimeState.executionId, expectedStateRevision: state.runtimeState.stateRevision,
    logicalSequence: pending.logicalSequence, effectId: pending.effectId, cancellationScope: pending.cancellationScope
  };
  const advanced = advanceRuntimeHistoryV1(state.program, state.historySession, { input });
  if (advanced.diagnostics.length > 0) return controlDiagnostic(state, advanced.diagnostics[0]!.code, advanced.diagnostics[0]!.message);
  const hostState = { ...state, effectHost: settleRuntimePresentationEffectV1(state.effectHost, pending, outcome) };
  const created = schedulerFromHistory(hostState, advanced.session);
  if (!("schemaVersion" in created)) return created;
  return presentHistory(hostState, advanced.session, created, advanced.state, advanced.event, null, false, advanced.effects);
}

export function completeFormalPreviewEffect(state: FormalPreviewState): FormalPreviewState {
  return submitEffectInput(state, "complete");
}

export function cancelFormalPreviewEffect(state: FormalPreviewState): FormalPreviewState {
  return submitEffectInput(state, "cancel");
}

export function approveFormalPreviewBarrier(state: FormalPreviewState): FormalPreviewState {
  const pending = state.runtimeState?.pendingBarrier ?? null;
  if (state.program === null || state.historySession === null || state.runtimeState === null || pending === null) return controlDiagnostic(state, "PREVIEW_BARRIER_MISSING", "当前没有等待明确批准的 Barrier");
  const input: RuntimeInputV1 = {
    schemaVersion: 1, kind: "barrierApproved", inputId: `preview.input.${state.runtimeState.nextInputSequence}.approve`,
    executionId: state.runtimeState.executionId, expectedStateRevision: state.runtimeState.stateRevision,
    logicalSequence: pending.logicalSequence, requestId: pending.requestId, descriptorId: pending.descriptorId
  };
  const advanced = advanceRuntimeHistoryV1(state.program, state.historySession, { input });
  if (advanced.diagnostics.length > 0) return controlDiagnostic(state, advanced.diagnostics[0]!.code, advanced.diagnostics[0]!.message);
  const created = schedulerFromHistory(state, advanced.session);
  if (!("schemaVersion" in created)) return created;
  return presentHistory(state, advanced.session, created, advanced.state, advanced.event, null, false, advanced.effects);
}

export function stepOverFormalPreview(state: FormalPreviewState): FormalPreviewState {
  if (state.runtimeState === null || (state.status !== "presenting" && state.status !== "paused")) return state;
  const depth = state.runtimeState.callStack.length;
  let current = advanceFormalPreview(state);
  let step = 0;
  for (; step < 10_000 && current.status === "presenting" && (current.runtimeState?.callStack.length ?? 0) > depth; step += 1) current = advanceFormalPreview(current);
  if (step === 10_000 && current.status === "presenting" && (current.runtimeState?.callStack.length ?? 0) > depth) return controlDiagnostic(current, "PREVIEW_STEP_OVER_LIMIT", "Step Over 超过 10,000 个可呈现边界安全上限");
  return current;
}

export function runFormalPreviewToStatement(state: FormalPreviewState, sceneId: string, statementId: string): FormalPreviewState {
  if (state.program === null || state.sourceMap === null || state.historySession === null) return controlDiagnostic(state, "PREVIEW_HISTORY_MISSING", "正式 Preview History 尚未建立");
  const source = state.sourceMap.entries.find((entry) => entry.sceneId === sceneId && entry.statementId === statementId);
  if (source === undefined) return controlDiagnostic(state, "PREVIEW_RUN_TO_CURSOR_MISSING", `运行目标不存在：${sceneId}/${statementId}`);
  if (state.currentEvent?.instructionId === source.instructionId) return { ...state, status: "paused" };

  let current = state;
  while (current.historySession !== null && current.historySession.cursor < current.historySession.entries.length) {
    current = forwardFormalPreview(current);
    if (current.currentEvent?.instructionId === source.instructionId) return { ...current, status: "paused" };
    if (current.diagnostics.some((item) => item.severity === "error")) return current;
  }
  let scheduler = current.schedulerSession;
  if (scheduler === null) {
    const created = schedulerFromHistory(current, current.historySession!);
    if (!("schemaVersion" in created)) return created;
    scheduler = created;
  }
  const policy = { ...normalPolicy, mode: "skipAll" as const, skipActivation: "toggle" as const, speed: "instant" as const, instantInstructionBudget: 1 };
  for (let instruction = 0; instruction < 10_000; instruction += 1) {
    const cursorInstruction = current.program!.scenes.find((scene) => scene.sceneId === scheduler!.workingState.cursor.sceneId)?.instructions[scheduler!.workingState.cursor.instructionIndex];
    if (cursorInstruction?.instructionId === source.instructionId) return presentHistory(current, scheduler.history, scheduler, scheduler.workingState, null, null, true);
    const result = scheduleRuntimeBatchV1(current.program!, scheduler, policy);
    scheduler = result.session;
    if (result.diagnostics.length > 0) {
      const first = result.diagnostics[0]!;
      return failed({ ...current, runtimeState: result.state, historySession: result.session.history, schedulerSession: result.session }, `${first.code} · ${first.message}`, runtimeDiagnostics(current, result.diagnostics));
    }
    const event = result.events.at(-1) ?? null;
    if (event?.instructionId === source.instructionId) return presentHistory(current, result.session.history, result.session, result.state, event, null, true);
    if (["input", "effect", "barrier", "resourceUnavailable", "terminal", "history"].includes(result.stopReason)) {
      const atBoundary = event === null ? { ...current, runtimeState: result.state, historySession: result.session.history, schedulerSession: result.session } : presentHistory(current, result.session.history, result.session, result.state, event);
      return controlDiagnostic(atBoundary, "PREVIEW_RUN_TO_CURSOR_BLOCKED", `运行到光标被 ${result.stopReason} 边界阻断，目标尚未到达`);
    }
    current = { ...current, runtimeState: result.state, historySession: result.session.history, schedulerSession: result.session, currentEvent: event ?? current.currentEvent };
  }
  return controlDiagnostic(current, "PREVIEW_RUN_TO_CURSOR_LIMIT", "运行到光标超过 10,000 条指令安全上限");
}

export function continueFormalPreviewToBreakpoints(state: FormalPreviewState, breakpoints: readonly FormalPreviewBreakpoint[]): FormalPreviewState {
  if (state.program === null || state.sourceMap === null || state.historySession === null) return controlDiagnostic(state, "PREVIEW_HISTORY_MISSING", "正式 Preview History 尚未建立");
  const program = state.program;
  const sourceMap = state.sourceMap;
  const targetInstructionIds = new Set(breakpoints.flatMap((breakpoint) => {
    const source = sourceMap.entries.find((entry) => entry.sceneId === breakpoint.sceneId && entry.statementId === breakpoint.statementId);
    return source === undefined ? [] : [source.instructionId];
  }));
  const currentInstructionId = state.currentEvent?.instructionId ?? sourceAtCursor(state, state.runtimeState!)?.instructionId;
  if (state.status !== "paused" && currentInstructionId !== undefined && targetInstructionIds.has(currentInstructionId)) return { ...state, status: "paused" };

  let current = state;
  while (!hasTransientPosition(current) && current.historySession !== null && current.historySession.cursor < current.historySession.entries.length) {
    current = forwardFormalPreview(current);
    const instructionId = current.currentEvent?.instructionId ?? (current.runtimeState === null ? undefined : sourceAtCursor(current, current.runtimeState)?.instructionId);
    if (instructionId !== undefined && targetInstructionIds.has(instructionId)) return { ...current, status: "paused" };
    if (!["presenting", "paused"].includes(current.status)) return current;
    if (current.diagnostics.some((item) => item.severity === "error")) return current;
  }

  let scheduler = current.schedulerSession;
  if (scheduler === null) {
    const created = schedulerFromHistory(current, current.historySession!);
    if (!("schemaVersion" in created)) return created;
    scheduler = created;
  }
  const policy = { ...normalPolicy, mode: "skipAll" as const, skipActivation: "toggle" as const, speed: "instant" as const, instantInstructionBudget: 1 };
  for (let instruction = 0; instruction < 10_000; instruction += 1) {
    const cursorInstruction = program.scenes.find((scene) => scene.sceneId === scheduler!.workingState.cursor.sceneId)?.instructions[scheduler!.workingState.cursor.instructionIndex];
    if (!(instruction === 0 && state.status === "paused") && cursorInstruction !== undefined && targetInstructionIds.has(cursorInstruction.instructionId)) return presentHistory(current, scheduler.history, scheduler, scheduler.workingState, null, null, true);
    const result = scheduleRuntimeBatchV1(program, scheduler, policy);
    scheduler = result.session;
    if (result.diagnostics.length > 0) {
      const first = result.diagnostics[0]!;
      return failed({ ...current, runtimeState: result.state, historySession: result.session.history, schedulerSession: result.session }, `${first.code} · ${first.message}`, runtimeDiagnostics(current, result.diagnostics));
    }
    const event = result.events.at(-1) ?? null;
    if (!(instruction === 0 && state.status === "paused") && event !== null && targetInstructionIds.has(event.instructionId)) return presentHistory(current, result.session.history, result.session, result.state, event, null, true, result.effects);
    if (["input", "effect", "barrier", "terminal"].includes(result.stopReason)) return presentHistory(current, result.session.history, result.session, result.state, event, null, false, result.effects);
    if (result.stopReason === "resourceUnavailable") return sessionFailure({ ...current, runtimeState: result.state, historySession: result.session.history, schedulerSession: result.session }, "PREVIEW_RESOURCE_UNAVAILABLE", "正式 Runtime 在资源不可用边界停止");
    if (result.stopReason === "history") return controlDiagnostic({ ...current, runtimeState: result.state, historySession: result.session.history, schedulerSession: result.session }, "PREVIEW_CONTINUE_HISTORY_BLOCKED", "Continue 被 History 边界阻断");
    current = { ...current, runtimeState: result.state, historySession: result.session.history, schedulerSession: result.session, currentEvent: event ?? current.currentEvent };
  }
  return controlDiagnostic(current, "PREVIEW_CONTINUE_LIMIT", "Continue 超过 10,000 条指令安全上限");
}

export function selectFormalPreviewChoice(state: FormalPreviewState, optionId: string): FormalPreviewState {
  const pending = state.runtimeState?.pendingChoice ?? null;
  if (state.status !== "waiting-choice" || state.program === null || state.historySession === null || state.runtimeState === null || pending === null) return state;
  if (pending.options.some(option=>option.optionId === optionId && option.disabled)) return state;
  if (!pending.options.some((option) => option.optionId === optionId)) return controlDiagnostic(state, "PREVIEW_CHOICE_MISSING", `选择项不存在：${optionId}`);
  const future = state.historySession.entries[state.historySession.cursor]?.input;
  if (future?.kind === "choiceSelected" && future.optionId === optionId) return forwardFormalPreview(state);
  const input: RuntimeInputV1 = {
    schemaVersion: 1,
    kind: "choiceSelected",
    inputId: future === undefined ? `preview.input.${state.runtimeState.nextInputSequence}` : `preview.input.${state.runtimeState.nextInputSequence}.fork.${state.historySession.cursor}.${optionId}`,
    executionId: state.runtimeState.executionId,
    expectedStateRevision: state.runtimeState.stateRevision,
    logicalSequence: pending.logicalSequence,
    requestId: pending.requestId,
    instructionId: pending.instructionId,
    optionId
  };
  const advanced = advanceRuntimeHistoryV1(state.program, state.historySession, { input });
  if (advanced.diagnostics.length > 0) return controlDiagnostic(state, advanced.diagnostics[0]!.code, advanced.diagnostics[0]!.message);
  const created = schedulerFromHistory(state, advanced.session);
  if (!("schemaVersion" in created)) return created;
  return presentHistory(state, advanced.session, created, advanced.state, advanced.event);
}
