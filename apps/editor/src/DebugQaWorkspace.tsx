import { useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import type { CanonicalProject } from "@world-studio/project-domain";
import type { StudioDiagnostic } from "./studio-session";
import { StudioIcon, type StudioIconName } from "./studio-icon";
import { WorkspaceDialog } from "./WorkspaceDialog";
import { StoryIssueChecks } from "./StoryIssueChecks";
import {
  advanceFormalPreview,
  backFormalPreview,
  continueFormalPreviewToBreakpoints,
  createIdleFormalPreviewState,
  forwardFormalPreview,
  inspectFormalPreviewWatch,
  observeFormalPreview,
  selectFormalPreviewChoice,
  startFormalPreview,
  startFormalPreviewFromScene,
  startFormalPreviewFromStatement,
  stepOverFormalPreview,
  type FormalPreviewState
} from "./formal-preview-runtime";

export interface DebuggerBreakpoint {
  readonly sceneId: string;
  readonly statementId: string;
  readonly enabled: boolean;
}

interface DebuggerRun {
  readonly sourceHash: string;
  readonly runtime: FormalPreviewState;
}

export interface DebuggerSessionSnapshot {
  readonly projectId: string;
  readonly run: DebuggerRun | null;
  readonly breakpoints: readonly DebuggerBreakpoint[];
  readonly watchExpressions: readonly string[];
}

const IDLE_DEBUGGER = createIdleFormalPreviewState();

export type ChecksView = "issues" | "routes" | "review" | "debugger";
const CHECKS_VIEWS: readonly { id: ChecksView; label: string; icon: StudioIconName }[] = [
  { id: "issues", label: "问题检查", icon: "checks" },
  { id: "routes", label: "路线试玩", icon: "director" },
  { id: "review", label: "试玩校订", icon: "write" },
  { id: "debugger", label: "运行调试", icon: "script" }
];
const INSPECTOR_TABS = [
  { id: "overview", label: "概况" }, { id: "variables", label: "变量" },
  { id: "stack", label: "调用栈" }, { id: "stage", label: "舞台" }
] as const;

interface DebugQaWorkspaceProps {
  readonly runBlocked?: boolean;
  readonly sourceHash: string;
  readonly debuggerSession: RefObject<DebuggerSessionSnapshot | null>;
  readonly view: ChecksView;
  readonly onViewChange: (view: ChecksView) => void;
  readonly routes: ReactNode;
  readonly review: ReactNode;
  readonly project: CanonicalProject;
  readonly diagnostics: Readonly<Record<string, readonly StudioDiagnostic[]>>;
  readonly selectedSceneId: string;
  readonly selectedStatementId: string;
  readonly onProjectChange: (project: CanonicalProject) => void;
  readonly onOpenSource: (sceneId: string, statementId?: string, line?: number) => void;
}

export function describeDebuggerStopReason(state: FormalPreviewState, breakpoints: readonly DebuggerBreakpoint[]) {
  const current = state.statementId === null || state.sceneId === null ? null : `${state.sceneId}/${state.statementId}`;
  const hitBreakpoint = state.status === "paused" && breakpoints.some((item) => item.enabled && `${item.sceneId}/${item.statementId}` === current);
  if (hitBreakpoint) return { kind: "breakpoint", title: "命中断点", detail: `${state.sceneId} / ${state.statementId}` };
  if (state.status === "waiting-choice") return { kind: "choice", title: "等待选择", detail: state.currentEvent?.kind === "choice" ? state.currentEvent.prompt : "正式 Runtime 正在等待一个 Choice 输入" };
  if (state.status === "waiting-effect") return { kind: "effect", title: "等待 Effect Host", detail: state.runtimeState?.pendingEffect === null || state.runtimeState?.pendingEffect === undefined ? "awaited Effect 尚未完成" : `${state.runtimeState.pendingEffect.descriptorId} · ${state.runtimeState.pendingEffect.awaitMode}` };
  if (state.status === "waiting-barrier") return { kind: "barrier", title: "等待 Barrier 批准", detail: state.runtimeState?.pendingBarrier?.reason ?? "不可逆操作需要明确批准" };
  if (state.status === "ended") return { kind: "ending", title: "到达结局", detail: state.endingName ?? "Runtime 已终止" };
  if (state.status === "error") return { kind: "error", title: "运行错误", detail: state.diagnostics.find((item) => item.severity === "error")?.message ?? state.error ?? "未知 Runtime 错误" };
  if (state.status === "paused") return { kind: "paused", title: "调试器已暂停", detail: current === null ? "等待下一条调试命令" : current.replace("/", " / ") };
  if (state.status === "presenting") return { kind: "ready", title: "可继续运行", detail: "当前停在可呈现 Story Step" };
  return { kind: "idle", title: "尚未启动", detail: "选择入口、当前场景或当前语句建立正式调试会话" };
}

export function DebugQaWorkspace({ project, sourceHash, debuggerSession, diagnostics, selectedSceneId, selectedStatementId, view, onViewChange, routes, review, onProjectChange, onOpenSource, runBlocked = false }: DebugQaWorkspaceProps) {
  const projectId = project.manifest.projectId;
  const previousSession = debuggerSession.current?.projectId === projectId ? debuggerSession.current : null;
  const [run, setRun] = useState<DebuggerRun | null>(previousSession?.run ?? null);
  const [debuggerTool, setDebuggerTool] = useState<"launch" | "breakpoints" | "watch" | "details" | null>(null);
  const [choiceOpen, setChoiceOpen] = useState(false);
  const [inspectorTab, setInspectorTab] = useState<(typeof INSPECTOR_TABS)[number]["id"]>("overview");
  const [breakpoints, setBreakpoints] = useState<readonly DebuggerBreakpoint[]>(previousSession?.breakpoints ?? []);
  const [watchDraft, setWatchDraft] = useState("");
  const [watchExpressions, setWatchExpressions] = useState<readonly string[]>(previousSession?.watchExpressions ?? []);
  const watchInput = useRef<HTMLInputElement>(null);
  const breakpointHeading = useRef<HTMLHeadingElement>(null);
  const sourceChanged = run !== null && run.sourceHash !== sourceHash;
  const debuggerState = sourceChanged ? IDLE_DEBUGGER : run?.runtime ?? IDLE_DEBUGGER;
  useLayoutEffect(() => {
    debuggerSession.current = { projectId, run, breakpoints, watchExpressions };
  }, [debuggerSession, projectId, run, breakpoints, watchExpressions]);
  const startDebugger = (runtime: FormalPreviewState) => setRun({ sourceHash, runtime });
  const updateDebugger = (update: (runtime: FormalPreviewState) => FormalPreviewState) => setRun(current =>
    current?.sourceHash === sourceHash ? { ...current, runtime: update(current.runtime) } : current);
  const observation = useMemo(() => observeFormalPreview(debuggerState), [debuggerState]);
  const breakpointMatchesSelection = breakpoints.some((item) => item.sceneId === selectedSceneId && item.statementId === selectedStatementId);
  const currentRuntimeBreakpoint = debuggerState.sceneId === null || debuggerState.statementId === null ? null : { sceneId: debuggerState.sceneId, statementId: debuggerState.statementId };
  const breakpointMatchesRuntime = currentRuntimeBreakpoint !== null && breakpoints.some(
    (item) => item.sceneId === currentRuntimeBreakpoint.sceneId && item.statementId === currentRuntimeBreakpoint.statementId
  );
  const addBreakpoint = (sceneId: string, statementId: string) => setBreakpoints((current) => current.some((item) => item.sceneId === sceneId && item.statementId === statementId)
    ? current.map((item) => item.sceneId === sceneId && item.statementId === statementId ? { ...item, enabled: true } : item)
    : [...current, { sceneId, statementId, enabled: true }]);
  const continueDebugger = () => updateDebugger(state => continueFormalPreviewToBreakpoints(state, breakpoints.filter(item => item.enabled)));
  const stopReason = describeDebuggerStopReason(debuggerState, breakpoints);
  const closeDebuggerTool = () => { setDebuggerTool(null); setWatchDraft(""); };
  const runtimeFailure = stopReason.kind === "error" ? debuggerState.diagnostics.find((item) => item.severity === "error" && item.sceneId !== null && item.statementId !== null) : undefined;
  const watchResults = useMemo(() => watchExpressions.map((expression) => inspectFormalPreviewWatch(debuggerState, expression)), [debuggerState, watchExpressions]);
  const normalizedWatchDraft = watchDraft.trim();
  const addWatch = () => {
    if (normalizedWatchDraft.length === 0 || normalizedWatchDraft.length > 256 || watchExpressions.length >= 32 || watchExpressions.includes(normalizedWatchDraft)) return;
    setWatchExpressions((current) => [...current, normalizedWatchDraft]);
    setWatchDraft("");
    watchInput.current?.focus({ preventScroll: true });
  };

  const selectedScene = project.scenes.find(scene => scene.id === selectedSceneId);
  const selectedStep = project.scripts[selectedSceneId]?.statements.findIndex(statement => statement.id === selectedStatementId) ?? -1;
  const runningSceneId = debuggerState.sceneId;
  const runningScene = project.scenes.find(scene => scene.id === runningSceneId);
  const runningStep = runningSceneId === null ? -1 : project.scripts[runningSceneId]?.statements.findIndex(statement => statement.id === debuggerState.statementId) ?? -1;
  const runningLocation = runningSceneId === null ? "" : `${runningScene?.title ?? runningSceneId}${runningStep >= 0 ? ` · 第 ${runningStep + 1} 步` : ""}`;
  const statusTitle = sourceChanged ? "源码已更新" : stopReason.title;
  const dialogLocation = runningLocation ? `${statusTitle} · ${runningLocation}` : statusTitle;
  const narrativeEvent = debuggerState.currentEvent?.kind === "narration" || debuggerState.currentEvent?.kind === "dialogue"
    ? debuggerState.currentEvent : null;
  const speaker = narrativeEvent?.kind === "dialogue"
    ? project.characters.characters.find(item => item.id === narrativeEvent.speakerId)?.displayName : null;
  const narrativeLabel = narrativeEvent?.kind === "dialogue" ? (typeof speaker === "string" ? speaker : "对白") : "旁白";
  const showNarrative = narrativeEvent !== null && ["ready", "paused", "breakpoint"].includes(stopReason.kind);
  const currentContent = sourceChanged ? "重新启动以载入当前故事。已有断点和监视表达式仍可使用。"
    : showNarrative ? narrativeEvent.text
      : stopReason.kind === "idle" ? "从故事入口、当前场景或语句启动，再单步查看当前位置。"
        : stopReason.kind === "ready" ? "当前步骤没有对白或旁白。"
          : stopReason.kind === "paused" || stopReason.kind === "breakpoint" ? "可从这里单步或继续。" : stopReason.detail;
  const runtimeSource = observation.current === null ? undefined : `${observation.current.sceneId} / ${observation.current.statementId ?? observation.current.instructionId ?? "cursor"}`;
  const pendingChoice = debuggerState.status === "waiting-choice" ? debuggerState.runtimeState?.pendingChoice ?? null : null;
  const canStep = observation.status === "presenting" || observation.status === "paused";
  const continueLabel = pendingChoice ? "选择分支" : "继续运行";
  const locateRuntime = () => {
    if (runtimeFailure) onOpenSource(runtimeFailure.sceneId!, runtimeFailure.statementId!);
    else if (runningSceneId !== null) onOpenSource(runningSceneId, debuggerState.statementId ?? undefined);
  };
  const transport = <div className="debugger-session__transport" role="group" aria-label="调试控制">
    <button type="button" aria-label="后退一步" title="后退一步" onClick={() => updateDebugger(backFormalPreview)} disabled={!observation.history?.canBack}>后退</button>
    <button type="button" aria-label="前进一步" title="前进一步" onClick={() => updateDebugger(forwardFormalPreview)} disabled={!observation.history?.canForward}>前进</button>
    <button type="button" aria-label="单步前进" title="单步前进" onClick={() => updateDebugger(advanceFormalPreview)} disabled={!canStep}>单步</button>
    <button type="button" aria-label="单步越过" title="单步越过" onClick={() => updateDebugger(stepOverFormalPreview)} disabled={!canStep}>越过</button>
    <button type="button" className="debugger-continue" aria-label={continueLabel} title={continueLabel} aria-haspopup={pendingChoice ? "dialog" : undefined}
      onClick={pendingChoice ? () => setChoiceOpen(true) : continueDebugger} disabled={["idle", "ended", "error"].includes(observation.status)}>{pendingChoice ? "选分支" : "继续"}</button>
  </div>;
  return <section className="debug-qa-workspace checks-workspace" data-checks-view={view} aria-labelledby="debug-qa-workspace-title">
    <header className="debug-qa-workspace__hero">
      <div>
        <h2 id="debug-qa-workspace-title">检查与调试</h2>
        <p>检查故事问题，试玩结局，处理试玩中发现的问题。</p>
      </div>
    </header>

    <nav className="checks-navigation" aria-label="检查工作区">
      {CHECKS_VIEWS.map(({ id, label, icon }) => <button type="button" key={id} aria-current={view === id ? "page" : undefined} onClick={() => onViewChange(id)}><StudioIcon name={icon} />{label}</button>)}
    </nav>

    {view === "routes" && routes}
    {view === "review" && review}
    <section hidden={view !== "debugger"} className="debugger-session" data-testid="debugger-session" data-status={observation.status} aria-labelledby="debugger-session-title">
      <div className="debugger-session__heading">
        <h3 id="debugger-session-title">调试会话</h3>
        <div className="debugger-session__launchers">
          <button type="button" aria-haspopup="dialog" disabled={runBlocked} onClick={() => setDebuggerTool("launch")}>其他启动位置</button>
          <button type="button" className="studio-primary" disabled={runBlocked} onClick={() => startDebugger(startFormalPreview(project))}>从入口启动调试</button>
        </div>
      </div>

      <div className="debugger-toolbar">
        {transport}
        <div className="debugger-tools" role="group" aria-label="调试工具">
          <button type="button" data-tone="amber" aria-haspopup="dialog" onClick={() => setDebuggerTool("breakpoints")}>
            <StudioIcon name="checks" /><span>断点</span><small>{breakpoints.length}</small>
          </button>
          <button type="button" data-tone="blue" aria-haspopup="dialog" onClick={() => setDebuggerTool("watch")}>
            <StudioIcon name="search" /><span>监视</span><small>{watchExpressions.length}</small>
          </button>
          <button type="button" data-tone="teal" aria-haspopup="dialog" onClick={() => { setInspectorTab("overview"); setDebuggerTool("details"); }}>
            <StudioIcon name="script" /><span>运行详情</span>
          </button>
        </div>
      </div>
      <section className="debugger-stop-reason" data-kind={sourceChanged ? "stale" : stopReason.kind} data-testid="debugger-stop-reason">
        <header className="debugger-stop-heading">
          <div className="debugger-stop-copy" aria-live="polite">
            <small>{statusTitle}</small>
            <strong data-testid="debugger-current-source" title={runtimeSource}>{runningLocation || (stopReason.kind === "idle" ? "" : "无当前语句")}</strong>
          </div>
          <button type="button" className="debugger-locate" disabled={runningSceneId === null && !runtimeFailure} onClick={locateRuntime}>{runtimeFailure ? "修复运行错误" : "定位源码"}</button>
        </header>
        <div key={runtimeSource} className="debugger-current-content debugger-scroll" role="region" aria-label="当前剧情内容" tabIndex={0}>
          {showNarrative && <strong>{narrativeLabel}</strong>}
          <p data-narrative={showNarrative || stopReason.kind === "choice"}>{currentContent}</p>
        </div>
      </section>

      {debuggerTool === "launch" && <WorkspaceDialog title="选择启动位置" className="checks-dialog debugger-tool-dialog" onClose={closeDebuggerTool}>
        <div className="debugger-launch-choices">
          <p>{selectedScene?.title ?? selectedSceneId}{selectedStep >= 0 ? ` · 第 ${selectedStep + 1} 步` : ""}</p>
          <button type="button" className="studio-primary" disabled={runBlocked} onClick={() => { startDebugger(startFormalPreviewFromScene(project, selectedSceneId)); closeDebuggerTool(); }}>从当前场景启动</button>
          <button type="button" disabled={runBlocked} onClick={() => { startDebugger(startFormalPreviewFromStatement(project, selectedSceneId, selectedStatementId)); closeDebuggerTool(); }}>从当前语句启动</button>
        </div>
      </WorkspaceDialog>}

      {debuggerTool === "breakpoints" && <WorkspaceDialog title="断点" className="checks-dialog debugger-tool-dialog debugger-breakpoint-dialog" onClose={closeDebuggerTool}>
        <div className="debugger-breakpoint-actions">
          <button
            type="button"
            aria-pressed={breakpointMatchesSelection}
            aria-disabled={breakpointMatchesSelection}
            onClick={() => { if (!breakpointMatchesSelection) addBreakpoint(selectedSceneId, selectedStatementId); }}
          >添加选择语句断点</button>
          <button type="button" disabled={currentRuntimeBreakpoint === null} aria-disabled={breakpointMatchesRuntime} onClick={() => {
            if (currentRuntimeBreakpoint !== null && !breakpointMatchesRuntime) addBreakpoint(currentRuntimeBreakpoint.sceneId, currentRuntimeBreakpoint.statementId);
          }}>添加运行位置断点</button>
        </div>
        <section className="debugger-breakpoints" aria-labelledby="debugger-breakpoints-title">
          <div><h4 ref={breakpointHeading} id="debugger-breakpoints-title" tabIndex={-1}>断点列表</h4></div>
          {breakpoints.length === 0 ? <p>还没有断点</p> : <ul className="debugger-scroll" aria-label="断点列表" tabIndex={0}>{breakpoints.map((item) => {
            const label = `${item.sceneId} / ${item.statementId}`;
            const scene = project.scenes.find(scene => scene.id === item.sceneId);
            const step = project.scripts[item.sceneId]?.statements.findIndex(statement => statement.id === item.statementId) ?? -1;
            return <li key={`${item.sceneId}:${item.statementId}`} data-enabled={item.enabled}>
              <span aria-hidden="true">●</span>
              <div className="debugger-breakpoint-location" title={label}><strong>{scene?.title ?? item.sceneId}{step >= 0 ? ` · 第 ${step + 1} 步` : ""}</strong><code>{item.statementId}</code></div>
              <div className="debugger-breakpoint-buttons">
                <button type="button" aria-pressed={item.enabled} aria-label={`${item.enabled ? "停用" : "启用"}断点 ${label}`} onClick={() => setBreakpoints((current) => current.map((candidate) => candidate === item ? { ...candidate, enabled: !candidate.enabled } : candidate))}>{item.enabled ? "已启用" : "已停用"}</button>
                <button type="button" aria-label={`定位断点 ${label}`} onClick={() => { closeDebuggerTool(); onOpenSource(item.sceneId, item.statementId); }}>定位</button>
                <button type="button" aria-label={`移除断点 ${label}`} onClick={() => {
                  breakpointHeading.current?.focus({ preventScroll: true });
                  setBreakpoints(current => current.filter(candidate => candidate !== item));
                }}>移除</button>
              </div>
            </li>;
          })}</ul>}
        </section>
      </WorkspaceDialog>}

      {debuggerTool === "watch" && <WorkspaceDialog title="监视表达式" location={dialogLocation}
        className="checks-dialog debugger-tool-dialog debugger-watch-dialog" initialFocusLabel="监视表达式" onClose={closeDebuggerTool}>
        <section className="debugger-watch" aria-label="监视与求值">
          <form onSubmit={(event) => { event.preventDefault(); addWatch(); }}>
            <input ref={watchInput} aria-label="监视表达式" value={watchDraft} maxLength={256} placeholder="输入表达式，例如 score + 1" onChange={(event) => setWatchDraft(event.target.value)} />
            <button type="submit" className="studio-primary" disabled={normalizedWatchDraft.length === 0 || normalizedWatchDraft.length > 256 || watchExpressions.length >= 32 || watchExpressions.includes(normalizedWatchDraft)}>添加表达式</button>
          </form>
          {watchResults.length === 0 ? <p>添加表达式后可在单步时查看值的变化。</p> : <ul className="debugger-scroll" aria-label="监视结果" tabIndex={0}>{watchResults.map((result) => <li key={result.expression} data-status={result.status}>
            <header><code>{result.expression}</code><button type="button" aria-label={`移除表达式 ${result.expression}`} onClick={() => {
              watchInput.current?.focus({ preventScroll: true });
              setWatchExpressions(current => current.filter(item => item !== result.expression));
            }}>移除</button></header>
            {result.status === "ready" ? <>
              <div className="debugger-watch__value"><strong>{String(result.value)}</strong><span>{result.valueType}</span>{result.changed && <small>表达式 {String(result.previousValue)} → {String(result.value)}</small>}</div>
              {result.dependencies.length === 0 ? <small>常量表达式 · 无变量来源</small> : <ul className="debugger-watch__dependencies">{result.dependencies.map((dependency) => <li key={dependency.id}>
                <code>{dependency.id}</code>
                <span>{dependency.changed ? `${String(dependency.previousValue)} → ${String(dependency.value)}` : `当前 ${String(dependency.value)}`}</span>
                <small>{dependency.sources.length === 0 ? "初始状态 / 无写入语句" : dependency.sources.map((source) => `${source.sceneId} / ${source.statementId}`).join("；")}</small>
              </li>)}</ul>}
            </> : <p role="status">{result.error}</p>}
          </li>)}</ul>}
        </section>
        <footer className="debugger-dialog-controls">{transport}</footer>
      </WorkspaceDialog>}

      {debuggerTool === "details" && <WorkspaceDialog title="运行详情" location={dialogLocation}
        className="checks-dialog debugger-tool-dialog debugger-inspector-dialog" onClose={closeDebuggerTool}>
        <div className="debugger-inspector-tabs" role="group" aria-label="详情视图">
          {INSPECTOR_TABS.map(tab => <button type="button" key={tab.id} aria-pressed={inspectorTab === tab.id} onClick={() => setInspectorTab(tab.id)}>{tab.label}</button>)}
        </div>
        <div key={inspectorTab} className="debugger-inspector-content debugger-scroll" tabIndex={0} role="region" aria-label="详情内容">
          {inspectorTab === "overview" && <>
            <dl className="debugger-overview">
              <dt>源码标识</dt><dd><code>{runtimeSource ?? "—"}</code></dd>
              <dt>指令</dt><dd><code>{observation.current?.opcode ?? "—"}</code></dd>
              <dt>状态修订 / 时间</dt><dd>{observation.stateRevision ?? "—"} · {observation.logicalTimeMilliseconds ?? "—"} ms</dd>
              <dt>运行历史</dt><dd>{observation.history === null ? "—" : `${observation.history.cursor} / ${observation.history.length}`}</dd>
              <dt>启用断点</dt><dd>{breakpoints.filter((item) => item.enabled).length} / {breakpoints.length}</dd>
            </dl>
            {(sourceChanged || !["idle", "ready"].includes(stopReason.kind)) && <p>{sourceChanged ? currentContent : stopReason.detail}</p>}
          </>}
          {inspectorTab === "variables" && <section className="debugger-inspector-list" aria-labelledby="debugger-variables-title">
            <h4 id="debugger-variables-title">变量</h4>
            {observation.variables.length === 0 ? <p>当前没有变量</p> : <ul>{observation.variables.map((item) => <li key={item.id}><code>{item.id}</code><span>{item.type}</span><strong>{String(item.value)}</strong></li>)}</ul>}
          </section>}
          {inspectorTab === "stack" && <section className="debugger-inspector-list" aria-labelledby="debugger-call-stack-title">
            <h4 id="debugger-call-stack-title">调用栈</h4>
            {observation.callStack.length === 0 ? <p>当前在顶层场景</p> : <ul>{observation.callStack.map((item) => <li key={`${item.depth}:${item.sceneId}:${item.instructionIndex}`}><code>#{item.depth} · {item.sceneId}</code><span>{item.statementId ?? item.instructionId ?? item.instructionIndex}</span></li>)}</ul>}
          </section>}
          {inspectorTab === "stage" && <section className="debugger-inspector-list" aria-labelledby="debugger-visible-title">
            <h4 id="debugger-visible-title">可见对象</h4>
            {observation.effectHost.activeChannels.length === 0 ? <p>当前没有活动舞台通道</p> : <ul>{observation.effectHost.activeChannels.map((channel) => <li key={channel}><code>{channel}</code><strong>活动</strong></li>)}</ul>}
            <small>舞台操作 {observation.effectHost.operationCount} 次 · 最近 {observation.effectHost.lastOperation ?? "—"}</small>
          </section>}
        </div>
        <footer className="debugger-dialog-controls">{transport}</footer>
      </WorkspaceDialog>}

      {choiceOpen && pendingChoice && <WorkspaceDialog title="选择调试分支" location={runningLocation} className="checks-dialog debugger-tool-dialog" onClose={() => setChoiceOpen(false)}>
        <div className="debugger-choice-options">
          <p>{stopReason.detail}</p>
          {pendingChoice.options.map(option => <button key={option.optionId} type="button" disabled={option.disabled} onClick={() => {
            updateDebugger(state => selectFormalPreviewChoice(state, option.optionId));
            setChoiceOpen(false);
          }}><strong>{option.label}</strong>{option.disabled && <small>{option.disabledReason ?? "尚未满足选择条件"}</small>}</button>)}
          {pendingChoice.options.every(option => option.disabled) && <p>当前没有可选的分支，可回到源码查看选择条件。</p>}
        </div>
      </WorkspaceDialog>}
    </section>

    <StoryIssueChecks hidden={view !== "issues"} project={project} diagnostics={diagnostics}
      selectedSceneId={selectedSceneId} selectedStatementId={selectedStatementId}
      onProjectChange={onProjectChange} onOpenSource={onOpenSource} />
  </section>;
}
