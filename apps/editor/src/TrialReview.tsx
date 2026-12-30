import { useLayoutEffect, useRef, useState } from "react";
import type { CanonicalProject } from "@world-studio/project-domain";
import { NOTE_CATEGORIES, type PlaytestNote, type PlaytestNoteCategory } from "./playtest-notes";
import { observationDraft, observationHeader, readTrialReport, reviewObservations, type TrialReport, type TrialSelection } from "./trial-review";
import { WorkspaceDialog } from "./WorkspaceDialog";
import "./styles/trial-review.css";

interface Props {
  project: CanonicalProject;
  notes: readonly PlaytestNote[];
  blocked: boolean;
  sourceHash: string;
  error: string;
  onCommit: (next: readonly PlaytestNote[], first: string) => boolean;
}

export function TrialReviewImport(props: Props) {
  const [report, setReport] = useState<TrialReport | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  async function load(file: File) {
    setMessage("");
    setBusy(true);
    try {
      if (file.size > 1024 * 1024) throw Error("记录超过 1 MB，请选择已保存的观察表 HTML。");
      setReport(readTrialReport(await file.text(), props.project));
    } catch (reason) { setMessage((reason as Error).message); }
    finally { setBusy(false); }
  }
  return <div className="trial-read">
    <label className="review-import" aria-disabled={busy || props.blocked}>
      {busy ? "正在核对…" : "读取观察表 HTML"}
      <input type="file" ref={input} aria-label="读取观察表 HTML" disabled={busy || props.blocked}
        accept=".html,text/html" onChange={event => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (file) void load(file);
        }} />
    </label>
    <span>选择观察者用「保存记录」下载的文件，核对后再加入校订。</span>
    {message && <p role="alert">{message}</p>}
    {report && <TrialReviewDialog {...props} report={report} onClose={() => {
      setReport(null);
      requestAnimationFrame(() => input.current?.focus({ preventScroll: true }));
    }} />}
  </div>;
}

const number = (index: number) => String(index + 1).padStart(2, "0");

const stepLabels: Readonly<Record<string, string>> = {
  narration: "旁白", dialogue: "对话", choice: "分支", direction: "演出", jump: "跳转", call: "调用",
  return: "返回", set: "设置变量", condition: "判断", wait: "等待", checkpoint: "检查点", end: "结局",
};

function TrialReviewDialog({ project, report, sourceHash, notes, blocked, error, onCommit, onClose }:
  Props & { report: TrialReport; onClose: () => void }) {
  const { rows } = report;
  const known = new Set(notes.map(n => n.id));
  const [index, setIndex] = useState(() => Math.max(0, rows.findIndex(r =>
    !known.has(r.id) && r.outcome !== "未测" && (r.issue.trim() || r.outcome !== "自行完成"))));
  const [drafts, setDrafts] = useState(() => rows.map(observationDraft));
  const [warning, setWarning] = useState("");
  const details = useRef<HTMLElement>(null);
  const current = useRef<HTMLButtonElement>(null);
  const draft = drafts[index]!;
  const row = rows[index]!;
  const count = drafts.filter(d => d.selected).length;
  const steps = project.scripts[draft.sceneId]?.statements ?? [];
  const limit = 2000 - observationHeader(report, row).length;
  const patch = (changes: Partial<TrialSelection>) => {
    setWarning("");
    setDrafts(prev => prev.map((item, i) => i === index ? { ...item, ...changes } : item));
  };
  useLayoutEffect(() => {
    if (details.current) details.current.scrollTop = 0;
    current.current?.scrollIntoView({ block: "nearest" });
  }, [index]);

  function submit() {
    try {
      const next = reviewObservations(report, drafts, project, sourceHash, notes);
      onCommit(next, rows[drafts.findIndex(d => d.selected)]!.id);
    } catch (reason) { setWarning((reason as Error).message); }
  }

  return <WorkspaceDialog title="核对观察记录" className="trial-review-dialog"
    location={report.name + " · " + report.version + " · " + report.kind}
    initialFocusLabel="观察环节" onClose={onClose}
    footer={<footer>
      {warning || error ? <span role="alert">{warning || error}</span> : <span>只写入本机校订清单，保留观察类型。</span>}
      <button type="button" onClick={onClose}>取消</button>
      <button type="button" className="studio-primary" disabled={blocked || !count} onClick={submit}>加入 {count} 条校订</button>
    </footer>}>
    <div className="trial-steps" aria-label="观察环节" role="group" tabIndex={-1}>
      <b>已观察 {rows.filter(r => r.outcome !== "未测").length} / {rows.length}　·　已选 {count}</b>
      {rows.map((entry, i) => <button key={entry.id} ref={i === index ? current : undefined} type="button"
        aria-current={i === index ? "step" : undefined} onClick={() => { setIndex(i); setWarning(""); }}>
        {number(i)}　{entry.step}
        <small>{entry.outcome}{entry.issue.trim() && " · 有障碍记录"}
          {known.has(entry.id) ? " · 已加入" : drafts[i]?.selected ? "　✓ 已选" : ""}</small>
      </button>)}
    </div>
    <section className="trial-observation" ref={details} aria-label="观察详情" tabIndex={0}>
      <h3>{number(index)}　{row.step}</h3>
      <small>{report.setup || "环境未填"}　·　{report.saved}</small>
      <dl>
        <dt>第一反应与实际反馈</dt><dd>{row.action || "未填写"}</dd>
        <dt>犹豫、误点或求助</dt><dd>{row.issue || "未填写"}</dd>
        <dt>提示原话与恢复经过</dt><dd>{row.recovery || "未填写"}</dd>
      </dl>
      {known.has(row.id) ? <strong>已加入清单。保留本机的修改和复核状态。</strong> :
        row.outcome === "未测" ? <strong>本环节尚未观察，暂不能加入校订。</strong> : <>
          <label className="trial-select"><input type="checkbox" checked={draft.selected}
            onChange={e => {
              const checkbox = e.currentTarget;
              patch({ selected: checkbox.checked });
              if (checkbox.checked) requestAnimationFrame(() => {
                const panel = details.current;
                if (panel && panel.scrollHeight > panel.clientHeight) checkbox.scrollIntoView({ block: "start" });
              });
            }} />加入校订</label>
          <small>请选择能复现问题的起点。未勾选的观察不会写入本机。</small>
          {draft.selected && <div className="trial-target">
            <label>场景<select value={draft.sceneId} onChange={e => patch({ sceneId: e.target.value, statementId: "" })}>
              <option value="">选择场景</option>
              {project.scenes.map((s, i) => <option key={s.id} value={s.id} disabled={!project.scripts[s.id]?.statements.length}>
                {number(i)}　{s.title}</option>)}
            </select></label>
            <label>分类<select value={draft.category} onChange={e => patch({ category: e.target.value as PlaytestNoteCategory })}>
              {Object.entries(NOTE_CATEGORIES).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
            </select></label>
            <label>复验起点<select disabled={!steps.length} value={draft.statementId} onChange={e => patch({ statementId: e.target.value })}>
              <option value="">选择原句或操作</option>
              {steps.map((s, i) => typeof s.id === "string" && <option key={s.id} value={s.id}>
                {number(i)}　{stepLabels[String(s.kind)] ?? "操作"}　{String(s.text || s.prompt || s.endingName || s.targetLabel || "").slice(0, 100)}
              </option>)}
            </select></label>
            <label>校订摘要（{draft.summary.length} / {limit}）
              <textarea rows={3} value={draft.summary} onChange={e => patch({ summary: e.target.value })} />
            </label>
          </div>}
        </>}
    </section>
  </WorkspaceDialog>;
}
