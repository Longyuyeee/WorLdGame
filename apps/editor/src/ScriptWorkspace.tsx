import { useCallback, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { activeSourceDraft, activeSourceSession, hasPendingDraft, type StudioAction, type StudioSession } from "./studio-session";
import { StudioIcon } from "./studio-icon";
import { TransactionalTextarea, type TransactionalTextareaHandle } from "./transactional-textarea";
import { WorkspaceDialog } from "./WorkspaceDialog";
import { describeScriptDiagnostic } from "./script-diagnostic-message";

const LINE_HEIGHT = 23;
const EDITOR_INSET = 10;
const EMPTY_POSITION = { line: 1, column: 1, count: 1, scroll: 0, height: 0 };

function scriptLineStarts(source: string): number[] {
  const starts = [0];
  for (let offset = source.indexOf("\n"); offset !== -1; offset = source.indexOf("\n", offset + 1)) {
    starts.push(offset + 1);
  }
  return starts;
}

function lineAtOffset(starts: readonly number[], offset: number): number {
  let first = 0;
  let last = starts.length - 1;
  while (first < last) {
    const middle = Math.ceil((first + last) / 2);
    if (starts[middle]! > offset) last = middle - 1;
    else first = middle;
  }
  return first;
}

export function ScriptWorkspace({ session, dispatch, createCommandId, inputDirty, onInputDirtyChange, draftCount, onOpenDrafts, requestedLine, onRequestedLineHandled }: {
  session: StudioSession;
  dispatch: (action: StudioAction) => void | string | null;
  createCommandId: () => string;
  inputDirty: boolean;
  onInputDirtyChange: (dirty: boolean) => void;
  draftCount: number;
  onOpenDrafts: () => void;
  requestedLine: number | null;
  onRequestedLineHandled: () => void;
}) {
  const editor = useRef<HTMLDivElement>(null);
  const control = useRef<TransactionalTextareaHandle>(null);
  const lineIndex = useRef({ source: "", starts: [0] });
  const [position, setPosition] = useState(EMPTY_POSITION);
  const [dialog, setDialog] = useState<"diagnostics" | "line" | "discard" | null>(null);
  const [lineDraft, setLineDraft] = useState("");
  const sceneId = session.activeSceneId;
  const sceneTitle = session.project.scenes.find(scene => scene.id === sceneId)?.title ?? "";
  const pendingDraft = hasPendingDraft(session);
  const diagnostics = useMemo(() => session.diagnostics[sceneId] ?? [], [session.diagnostics, sceneId]);
  const errors = diagnostics.filter(item => item.severity === "error");
  const warnings = diagnostics.filter(item => item.severity === "warning");
  const errorLines = useMemo(() => new Set(diagnostics.filter(item => item.severity === "error").map(item => item.line)), [diagnostics]);
  const status = [
    errors.length ? `${errors.length} 项错误` : "",
    warnings.length ? `${warnings.length} 项提醒` : "",
  ].filter(Boolean).join(" · ") || "检查通过";
  const editorStatus = inputDirty ? "等待检查" : pendingDraft ? `草稿待修复 · ${status}` : status;
  const targetLine = Number(lineDraft);
  const validTargetLine = Number.isInteger(targetLine) && targetLine >= 1 && targetLine <= position.count;

  const syncPosition = useCallback((field: HTMLTextAreaElement) => {
    if (lineIndex.current.source !== field.value) {
      lineIndex.current = { source: field.value, starts: scriptLineStarts(field.value) };
    }
    const { starts } = lineIndex.current;
    const caret = field.selectionDirection === "backward" ? field.selectionStart : field.selectionEnd;
    const index = lineAtOffset(starts, caret);
    const next = { line: index + 1, column: caret - starts[index]! + 1, count: starts.length, scroll: field.scrollTop, height: field.clientHeight };
    setPosition(previous => previous.line === next.line && previous.column === next.column && previous.count === next.count &&
      previous.scroll === next.scroll && previous.height === next.height ? previous : next);
  }, []);

  const focusLine = useCallback((line: number) => {
    const field = editor.current?.querySelector("textarea");
    if (!field) return;
    const starts = lineIndex.current.source === field.value ? lineIndex.current.starts : scriptLineStarts(field.value);
    const index = Math.max(0, Math.min(line - 1, starts.length - 1));
    const start = starts[index]!;
    const end = starts[index + 1] === undefined ? field.value.length : starts[index + 1]! - 1;
    field.focus({ preventScroll: true });
    field.setSelectionRange(start, end);
    field.scrollLeft = 0;
    field.scrollTop = Math.max(0, index * LINE_HEIGHT - field.clientHeight / 3);
    syncPosition(field);
  }, [syncPosition]);

  useLayoutEffect(() => {
    const field = editor.current?.querySelector("textarea");
    if (!field) return;
    syncPosition(field);
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => syncPosition(field));
    observer.observe(field);
    return () => observer.disconnect();
  }, [sceneId, syncPosition]);

  useLayoutEffect(() => {
    if (requestedLine === null) return;
    focusLine(requestedLine);
    onRequestedLineHandled();
  }, [requestedLine, focusLine, onRequestedLineHandled]);

  const closeDialog = () => setDialog(null);
  const showDiagnostics = () => {
    if (control.current?.commit()) setDialog("diagnostics");
  };
  const showLineDialog = () => {
    if (!control.current?.commit()) return;
    setLineDraft(String(position.line));
    setDialog("line");
  };
  const goToLine = (line: number) => {
    closeDialog();
    requestAnimationFrame(() => focusLine(line));
  };
  const requestDiscard = () => setDialog("discard");
  const discard = () => {
    dispatch({ type: "discard-draft" });
    closeDialog();
    requestAnimationFrame(() => editor.current?.querySelector("textarea")?.focus({ preventScroll: true }));
  };

  // The textarea uses unwrapped lines. Only render the gutter rows intersecting its viewport.
  const firstLine = Math.max(0, Math.floor((position.scroll - EDITOR_INSET) / LINE_HEIGHT));
  const visibleCount = Math.max(0, Math.min(position.count - firstLine, Math.ceil(position.height / LINE_HEIGHT) + 2));
  const gutterOffset = EDITOR_INSET + firstLine * LINE_HEIGHT - position.scroll;
  const surfaceStyle = {
    "--script-line-height": `${LINE_HEIGHT}px`,
    "--script-editor-inset": `${EDITOR_INSET}px`,
    "--script-gutter-width": `${Math.max(4, String(position.count).length + 2)}ch`,
  } as CSSProperties;

  return <section className="script-panel script-workspace" aria-labelledby="script-heading">
    <div className="script-workspace-editor">
      <header className="script-workspace-actions script-workspace-heading">
        <div><h2 id="script-heading">文本脚本</h2><p title={sceneTitle}>{sceneTitle}</p></div>
        <div className="script-buttons">
          <button type="button" disabled={pendingDraft || inputDirty} onClick={() => dispatch({ type: "format-script", commandId: createCommandId() })}>格式化</button>
          <button type="button" aria-haspopup="dialog" disabled={draftCount === 0 || inputDirty} onClick={onOpenDrafts}>草稿列表</button>
          <button className="studio-primary" type="button" aria-haspopup="dialog" onClick={showDiagnostics}>查看诊断</button>
        </div>
      </header>
      <div ref={editor} className="script-edit-surface" style={surfaceStyle}>
        <div className="script-gutter" aria-hidden="true">
          <div style={{ transform: `translateY(${gutterOffset}px)` }}>
            {Array.from({ length: visibleCount }, (_, index) => {
              const line = firstLine + index + 1;
              return <span key={line} data-current={line === position.line} data-error={!inputDirty && errorLines.has(line)}>{line}</span>;
            })}
          </div>
        </div>
        <TransactionalTextarea
          key={sceneId}
          className="script-editor"
          aria-label="权威脚本编辑器"
          aria-describedby="script-input-help"
          value={activeSourceDraft(session)}
          wrap="off"
          spellCheck={false}
          controlRef={control}
          onBufferChange={syncPosition}
          onSelect={event => syncPosition(event.currentTarget)}
          onScroll={event => syncPosition(event.currentTarget)}
          onDirtyChange={onInputDirtyChange}
          onEscapeWhenClean={pendingDraft ? requestDiscard : undefined}
          onCommit={source => dispatch({ type: "edit-script", commandId: createCommandId(), source })}
        />
      </div>
      <footer className="script-workspace-actions script-workspace-status">
        <div className="script-status-info">
          <span className="script-cursor">行 {position.line} · 列 {position.column}</span>
          <span role="status" title={pendingDraft || inputDirty ? editorStatus : `${status} · r${activeSourceSession(session).revision}`}
            data-status={pendingDraft || errors.length ? "error" : warnings.length ? "warning" : "ready"}>{editorStatus}</span>
          <small id="script-input-help">停笔后自动检查 · Ctrl/Cmd+S 立即提交</small>
        </div>
        <div className="script-buttons">
          <button type="button" aria-haspopup="dialog" onClick={showLineDialog}>转到行</button>
          <button type="button" aria-haspopup="dialog" disabled={!pendingDraft || inputDirty} onClick={requestDiscard}>丢弃草稿</button>
        </div>
      </footer>
    </div>
    {dialog === "line" && <WorkspaceDialog title="转到脚本行" location={sceneTitle} className="script-action-dialog"
      initialFocusLabel="脚本行号" onClose={closeDialog}>
      <form className="script-dialog-form" onSubmit={event => { event.preventDefault(); if (validTargetLine) goToLine(targetLine); }}>
        <label>行号<input type="number" aria-label="脚本行号" min={1} max={position.count} step={1} required
          value={lineDraft} onChange={event => setLineDraft(event.target.value)} /></label>
        <small>共 {position.count} 行</small>
        <footer><button type="button" onClick={closeDialog}>取消</button><button type="submit" className="studio-primary" disabled={!validTargetLine}>转到该行</button></footer>
      </form>
    </WorkspaceDialog>}
    {dialog === "discard" && <WorkspaceDialog title="丢弃脚本草稿" location={sceneTitle} className="script-action-dialog"
      initialFocusLabel="保留草稿" onClose={closeDialog}>
      <div className="script-dialog-form">
        <p>丢弃后会恢复此场景上次提交的脚本。</p>
        <footer><button type="button" aria-label="保留草稿" onClick={closeDialog}>保留草稿</button>
          <button type="button" className="script-discard-confirm" disabled={!pendingDraft} onClick={discard}>确认丢弃</button></footer>
      </div>
    </WorkspaceDialog>}
    {dialog === "diagnostics" && <WorkspaceDialog title="脚本诊断" location={sceneTitle} className="script-diagnostics-dialog" onClose={closeDialog}>
      <div className="script-diagnostics">
        <p>{pendingDraft ? "当前脚本作为草稿保留。修复后可继续试玩与导出。" : "检查当前场景的语法、稳定 ID 和项目引用。"}</p>
        {diagnostics.length === 0 ? <p className="script-diagnostics-clear"><StudioIcon name="checks" />{status}</p> :
          <ul>{[...errors, ...warnings].map((item, index) => <li key={`${item.code}:${item.line ?? 0}:${index}`}>
            <div>
              <small data-severity={item.severity}>{item.severity === "error" ? "错误" : "提醒"}{item.line === undefined ? "" : ` · 第 ${item.line} 行`}</small>
              <p>{describeScriptDiagnostic(item)}</p><code>{item.code}</code>
            </div>
            {item.line !== undefined && <button type="button" onClick={() => goToLine(item.line!)}>转到第 {item.line} 行</button>}
          </li>)}</ul>}
      </div>
    </WorkspaceDialog>}
  </section>;
}
