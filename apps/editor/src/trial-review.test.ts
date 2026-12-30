// @vitest-environment node
import { expect, it } from "vitest";
import { createProjectTemplate, semanticHash } from "@world-studio/project-domain";
import { applyTrial } from "./first-trial";
import { readPlaytestNotes, writePlaytestNotes } from "./playtest-notes";
import { observationDraft, readTrialReport, reviewObservations } from "./trial-review";

const base = createProjectTemplate("灯塔", "018f08d8-71a1-7bc2-a627-2f4a843ee168");
const plan = { goal: "开灯", steps: ["进门", "拉开关"] };
const project = applyTrial(base, plan);
const digest = semanticHash(base);
const row = { outcome: "提示后完成", issue: "</script><img>", action: "推门", recovery: "拉门" };
const data = { plan, name: "灯塔", version: "1.0.0", digest, kind: "开发者模拟", setup: "", saved: "12:10",
  rows: [row, { ...row, outcome: "未测" }] };
const html = (record: unknown) => '<script id="trial" type="application/json">' +
  JSON.stringify(record).replaceAll("<", "\\u003c") + '</script><script>throw Error()</script>';

it("only accepts the matching release, saved rows and observation plan as inert data", () => {
  for (const change of [{ digest: "a" }, { kind: "通过" }, { saved: "" }, { plan: { ...plan, goal: "变更" } },
    { rows: [row] }, { rows: [row, { ...row, action: 4 }] }]) {
    expect(() => readTrialReport(html({ ...data, ...change }), project)).toThrow();
  }
  expect(() => readTrialReport(html(data) + html(data), project)).toThrow();
  expect(readTrialReport(html(data), project).rows[0]?.issue).toBe(row.issue);
});

it("preserves session identity on resume and separates observations by session", () => {
  const id = (session: string, saved: string) => readTrialReport(html({ ...data, session, saved }), project).rows[0]!.id;
  expect(id("one", "10")).toBe(id("one", "11"));
  expect(id("two", "10")).not.toBe(id("one", "10"));
});

it("binds selected issues to real statements and never replaces an existing review", () => {
  const report = readTrialReport(html(data), project);
  const sceneId = project.manifest.entrySceneId;
  const statementId = String(project.scripts[sceneId]!.statements[0]!.id);
  const selected = report.rows.map(r => ({ ...observationDraft(r), sceneId, statementId, selected: true }));
  const one = selected[0]!;
  const review = (draft = one) => reviewObservations(report, [draft], project, digest, []);
  const notes = review();
  const raw = writePlaytestNotes(project.manifest.projectId, notes);
  const reopened = readPlaytestNotes(raw, project.manifest.projectId);
  expect(reopened).toHaveLength(1);
  expect(reopened[0]).toMatchObject({ status: "open", sceneId, statementId, category: "flow" });
  expect(reopened[0]!.text).toContain("开发者模拟 · 提示后完成");
  expect(() => reviewObservations(report, [one], project, digest, reopened)).toThrow("已加入");
  expect(() => reviewObservations(report, selected, project, digest, [])).toThrow("未测");
  expect(() => review({ ...one, summary: "问".repeat(2000) })).toThrow("缩短");
  expect(() => review({ ...one, statementId: "" })).toThrow("复验起点");
});
