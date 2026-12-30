import type { CanonicalProject } from "@world-studio/project-domain";
import { strToU8, zip } from "fflate";
import observerTemplate from "./first-trial-observer.html?raw";

export const defaultSteps = [
  "从标题开始", "找到下一步", "第一次操作与反馈", "取消并返回", "保存与读档", "达成目标或停止",
];

export interface FirstTrial {
  goal: string;
  steps: string[];
}

export function trialPlan(goal: string, lines: string): FirstTrial {
  const steps = lines.split(/\r?\n/).map(step => step.trim()).filter(Boolean);
  if (!goal.trim() || goal.trim().length > 300) throw Error("请填写 1 到 300 字的玩家目标。");
  if (!steps.length || steps.length > 16) throw Error("请填写 1 到 16 个观察环节，每行一项。");
  const long = steps.findIndex(step => step.length > 60);
  if (long !== -1) throw Error(`第 ${long + 1} 个环节超过 60 字，请缩短。`);
  if (new Set(steps).size !== steps.length) throw Error("观察环节重名，请给每个环节取不同的名称。");
  return { goal: goal.trim(), steps };
}

export function parseTrial(data: unknown): FirstTrial {
  if (data && typeof data === "object" && "schemaVersion" in data && data.schemaVersion === 1 &&
      "goal" in data && typeof data.goal === "string" &&
      "steps" in data && Array.isArray(data.steps) && data.steps.every(s => typeof s === "string" && !/[\r\n]/.test(s))) {
    return trialPlan(data.goal, data.steps.join("\n"));
  }
  throw Error("这不是支持的首次试玩方案。请使用「导出方案」生成的 JSON。");
}

export function readTrial(project: CanonicalProject): FirstTrial | null {
  try { return parseTrial(project.manifest.preservedFields?.webFirstTrial); }
  catch { return null; }
}

export function applyTrial(project: CanonicalProject, plan: FirstTrial | null): CanonicalProject {
  const { preservedFields, ...manifest } = project.manifest;
  const fields = { ...preservedFields };
  if (plan) fields.webFirstTrial = { schemaVersion: 1, ...trialPlan(plan.goal, plan.steps.join("\n")) };
  else delete fields.webFirstTrial;
  return { ...project, manifest: Object.keys(fields).length ? { ...manifest, preservedFields: fields } : manifest };
}

// Capture one build. The observer fields never enter the HTML or player ZIP.
export interface TrialDelivery {
  plan: FirstTrial;
  name: string;
  version: string;
  digest: string;
  game: Blob;
}

export function observationSheet({ plan, name, version, digest }: TrialDelivery): string {
  const data = JSON.stringify({ plan, name, version, digest }).replaceAll("<", "\\u003c");
  return observerTemplate.replace("__TRIAL_DATA__", () => data);
}

export async function playerArchive(trial: TrialDelivery, filename: string, signal: AbortSignal): Promise<Blob> {
  const text = [
    "《" + trial.name + "》　" + trial.version,
    "请先完整解压，在电脑浏览器中打开 " + filename + "。",
    "故事目标", trial.plan.goal, "请按自己的理解游玩。你可以随时停下。",
  ].join("\r\n\r\n");
  const html = new Uint8Array(await trial.game.arrayBuffer());
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const stop = zip({ [filename]: html, "先读我.txt": strToU8("\ufeff" + text) }, { level: 2 }, (error, bytes) => {
      signal.removeEventListener("abort", cancel);
      if (error) reject(error);
      else resolve(new Blob([new Uint8Array(bytes)], { type: "application/zip" }));
    });
    function cancel() { stop(); reject(signal.reason); }
    signal.addEventListener("abort", cancel, { once: true });
  });
}

export function downloadTrial(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}
