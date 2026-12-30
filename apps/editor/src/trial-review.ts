import { semanticHash, sha256, withoutWebAuthoringMetadata, type CanonicalProject } from "@world-studio/project-domain";
import { readTrial } from "./first-trial";
import { readWebPublication } from "./web-publication";
import { NOTE_CATEGORIES, mergePlaytestNotes, type PlaytestNote, type PlaytestNoteCategory } from "./playtest-notes";

export interface Observation {
  id: string;
  step: string;
  outcome: string;
  action: string;
  issue: string;
  recovery: string;
}

export interface TrialReport {
  name: string;
  version: string;
  kind: string;
  setup: string;
  saved: string;
  rows: Observation[];
}

function field(value: unknown, limit: number) {
  if (typeof value !== "string" || value.length > limit) throw Error("观察表字段缺失或超长，请重新保存记录。");
  return value;
}

function record(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw Error("观察表格式不正确。");
  return value as Record<string, unknown>;
}

// Treat returned files as untrusted text. Never load the page or parse its DOM.
export function readTrialReport(html: string, project: CanonicalProject): TrialReport {
  const tag = '<script id="trial" type="application/json">';
  const at = html.indexOf(tag);
  const end = html.indexOf("<", at + tag.length);
  if (at < 0 || html.lastIndexOf(tag) !== at || end < 0 || !html.startsWith("</script>", end)) {
    throw Error("请选择观察者点击「保存记录」下载的 HTML 文件。");
  }
  let parsed: unknown;
  try { parsed = JSON.parse(html.slice(at + tag.length, end)); }
  catch { throw Error("无法读取观察数据，请重新保存记录。"); }
  const data = record(parsed);
  if (!Array.isArray(data.rows) || !data.saved) throw Error("这是空白观察表，请选择已保存的记录。");
  const { name, version } = readWebPublication(project);
  if (name !== data.name || version !== data.version ||
      data.digest !== semanticHash(withoutWebAuthoringMetadata({ ...project, manifest: { ...project.manifest, title: name } }))) {
    throw Error("作品或发布内容不一致，请打开导出时的同版工程。");
  }
  const plan = readTrial(project);
  const received = record(data.plan);
  if (!plan || received.goal !== plan.goal || !Array.isArray(received.steps) ||
      JSON.stringify(received.steps) !== JSON.stringify(plan.steps) || data.rows.length !== plan.steps.length) {
    throw Error("观察环节或目标不一致，请核对首次试玩方案。");
  }
  const kind = field(data.kind, 40);
  if (!["独立首次玩家", "已接触作品的玩家", "开发者模拟"].includes(kind)) throw Error("观察类型无效。");
  const setup = field(data.setup, 300);
  const saved = field(data.saved, 100);
  // Older sheets predate the session id. Identify each unchanged row by its contents.
  const session = data.session === undefined ? setup : field(data.session, 64);
  const rows = data.rows.map((item: unknown, i: number) => {
    const raw = record(item);
    const outcome = field(raw.outcome, 24);
    if (!["未测", "自行完成", "提示后完成", "未完成"].includes(outcome)) throw Error("观察结果无效。");
    const row = { step: plan.steps[i]!, outcome, action: field(raw.action, 3000),
      issue: field(raw.issue, 3000), recovery: field(raw.recovery, 3000) };
    const id = "trial-" + sha256(JSON.stringify([data.digest, plan.goal, kind, session, row]));
    return { id, ...row };
  });
  return { name, version, kind, setup, saved, rows };
}

export interface TrialSelection {
  selected: boolean;
  sceneId: string;
  statementId: string;
  category: PlaytestNoteCategory;
  summary: string;
}

export function observationHeader(report: TrialReport, row: Observation) {
  return "【" + report.kind + " · " + row.outcome + "】" + row.step + "\n";
}

export function observationDraft(row: Observation): TrialSelection {
  const summary = [row.issue && "障碍　" + row.issue, row.action && "行动　" + row.action,
    row.recovery && "恢复　" + row.recovery].filter(Boolean).join("\n");
  return { selected: false, sceneId: "", statementId: "", category: "flow", summary };
}

export function reviewObservations(report: TrialReport, selection: TrialSelection[], project: CanonicalProject,
  sourceHash: string, notes: readonly PlaytestNote[]): readonly PlaytestNote[] {
  const now = Date.now();
  const additions: PlaytestNote[] = [];
  for (const [index, row] of report.rows.entries()) {
    const draft = selection[index];
    if (!draft?.selected) continue;
    if (row.outcome === "未测" || notes.some(note => note.id === row.id)) throw Error("存在未测或已加入的环节，请重新核对。");
    const scene = project.scenes.find(s => s.id === draft.sceneId);
    const line = scene && project.scripts[scene.id]?.statements.find(s => s.id === draft.statementId);
    const message = "第 " + (index + 1) + " 项";
    if (!scene || !draft.statementId || !line) throw Error(message + "需要选择场景和复验起点。");
    const text = observationHeader(report, row) + draft.summary.trim();
    if (!draft.summary.trim() || text.length > 2000) throw Error(message + "需要填写或缩短校订摘要。");
    if (!Object.hasOwn(NOTE_CATEGORIES, draft.category)) throw Error(message + "分类无效。");
    additions.push({ id: row.id, text, category: draft.category, sceneId: scene.id, sceneTitle: scene.title,
      statementId: draft.statementId, excerpt: String(line.text ?? line.prompt ?? "").slice(0, 400), sourceHash,
      createdAt: now - index, updatedAt: now - index, checkedSourceHash: null, status: "open" });
  }
  if (!additions.length) throw Error("请先勾选要加入的环节。");
  return mergePlaytestNotes(notes, additions);
}
