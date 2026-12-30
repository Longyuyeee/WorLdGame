import { useEffect, useRef, useState } from "react";
import type { CanonicalProject } from "@world-studio/project-domain";
import { WorkspaceDialog } from "./WorkspaceDialog";
import { applyTrial, defaultSteps, downloadTrial, observationSheet, parseTrial, playerArchive, readTrial, trialPlan, type TrialDelivery } from "./first-trial";
import "./styles/first-trial.css";

export function FirstTrialDialog({ project, onApply, onClose }: {
  project: CanonicalProject;
  onApply: (project: CanonicalProject) => void;
  onClose: () => void;
}) {
  const saved = readTrial(project);
  const [goal, setGoal] = useState(saved?.goal ?? "");
  const [steps, setSteps] = useState((saved?.steps ?? defaultSteps).join("\n"));
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const configured = project.manifest.preservedFields?.webFirstTrial !== undefined;

  async function importPlan(source: File) {
    setLoading(true);
    try {
      if (source.size > 32 * 1024) throw Error("方案文件超过 32 KB，请选择导出的 JSON 方案。");
      const next = parseTrial(JSON.parse(await source.text()));
      setGoal(next.goal);
      setSteps(next.steps.join("\n"));
      setMessage("已载入方案，请核对当前作品的目标，应用后才会保存。");
      field.current?.focus();
    } catch (error) {
      setMessage(error instanceof SyntaxError ? "无法读取方案。请选择有效的 JSON 文件。" : String((error as Error).message));
    } finally { setLoading(false); }
  }

  function submit(exportOnly: boolean) {
    try {
      if (!exportOnly && !goal.trim() && configured) {
        onApply(applyTrial(project, null));
        return;
      }
      const value = trialPlan(goal, steps);
      if (!exportOnly) { onApply(applyTrial(project, value)); return; }
      const json = JSON.stringify({ schemaVersion: 1, ...value }, null, 2);
      downloadTrial(new Blob([json], { type: "application/json" }), "首次试玩方案.json");
      setMessage("已导出当前方案，含观察环节。请仅用于作者之间复用。");
    } catch (error) { setMessage((error as Error).message); }
  }

  return <WorkspaceDialog className="publication-dialog first-trial-dialog" title="配置首次试玩"
    location={message || "单文件 HTML · 试玩包与观察表分开发放"} onClose={onClose} initialFocusLabel="玩家目标"
    footer={<footer className="trial-actions">
      <div>
        <button type="button" disabled={loading} onClick={() => file.current?.click()}>导入方案</button>
        <button type="button" disabled={loading} onClick={() => submit(true)}>导出方案</button>
      </div>
      <div>
        <button type="button" onClick={onClose}>取消</button>
        <button type="button" className="studio-primary" disabled={loading} onClick={() => submit(false)}>
          {configured && !goal.trim() ? "停用并移除方案" : "应用到工程"}
        </button>
      </div>
    </footer>}>
    <input type="file" hidden aria-label="选择首次试玩方案" ref={file} accept=".json,application/json" onChange={event => {
      const source = event.currentTarget.files?.[0];
      event.currentTarget.value = "";
      if (source) void importPlan(source);
    }} />
    <div className="trial-fields">
      <label>玩家目标
        <textarea aria-label="玩家目标" ref={field} rows={2} value={goal} maxLength={300}
          placeholder="只写故事里的目标，留给玩家自己找办法。" onChange={e => { setGoal(e.target.value); setMessage(""); }} />
        <small>随游戏发给玩家。{configured ? "清空目标再应用可停用并移除方案。" : "无需在这里写下操作步骤。"} {goal.length} / 300</small>
      </label>
      <label>观察环节
        <textarea aria-label="观察环节" rows={6} value={steps} onChange={e => { setSteps(e.target.value); setMessage(""); }} />
        <small>仅观察者可见。每行一项，最多 16 项，每项 60 字。</small>
      </label>
      <output className="trial-announcement">{message}</output>
    </div>
  </WorkspaceDialog>;
}

export function TrialDownloads({ trial, filename }: { trial: TrialDelivery; filename: string }) {
  const task = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => () => task.current?.abort(), []);

  async function archive() {
    if (task.current) return;
    const controller = new AbortController();
    task.current = controller;
    setBusy(true);
    setError("");
    try {
      const zip = await playerArchive(trial, filename, controller.signal);
      if (!controller.signal.aborted) downloadTrial(zip, filename.replace(/\.html$/, "-首次试玩.zip"));
    } catch {
      if (!controller.signal.aborted) setError("玩家包生成失败，请重试。也可下载游戏，另发玩家目标。");
    } finally {
      task.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return <section className="trial-files" aria-label="首次试玩">
    <div><strong>首次试玩 · 游戏和目标</strong>
      <button type="button" disabled={busy} onClick={() => void archive()}>{busy ? "正在打包…" : "下载玩家包"}</button></div>
    <div><span>另给观察者，离线填写</span>
      <button type="button" onClick={() => downloadTrial(new Blob([observationSheet(trial)], { type: "text/html;charset=utf-8" }),
        filename.replace(/\.html$/, "-观察表.html"))}>下载观察表</button></div>
    {error && <p role="alert">{error}</p>}
  </section>;
}
