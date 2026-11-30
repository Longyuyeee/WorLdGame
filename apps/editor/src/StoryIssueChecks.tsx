import { useMemo, useRef, useState } from "react";
import type { CanonicalProject } from "@world-studio/project-domain";
import type { StudioDiagnostic } from "./studio-session";
import { StudioIcon } from "./studio-icon";
import { WorkspaceDialog } from "./WorkspaceDialog";
import { describeScriptDiagnostic } from "./script-diagnostic-message";
import { runDebugQaInspection, restoreDebugQaFinding, STORY_QA_CATEGORIES, suppressDebugQaFinding,
  type DebugQaFinding, type DebugQaFindingOrigin, type DebugQaReport, type StoryQaCategory } from "./debug-qa-workspace";

const ORIGIN_LABEL: Readonly<Record<DebugQaFindingOrigin, string>> = {
  authoring: "编辑草稿", compiler: "编译检查", runtime: "运行检查", "source-map": "源位置映射", session: "试玩会话",
};
const CATEGORY_LABEL: Readonly<Record<StoryQaCategory, string>> = {
  reachability: "可达性", exit: "出口", reference: "引用完整性", resource: "资源", loop: "循环",
};
const RUNTIME_LABEL: Readonly<Record<string, string>> = {
  idle: "未启动", presenting: "可继续运行", paused: "已暂停", "waiting-choice": "等待玩家选择",
  "waiting-effect": "等待演出完成", "waiting-barrier": "等待操作确认", ended: "已到达结局", error: "运行错误",
};
const SEVERITY_LABEL = { all: "全部", error: "阻断", warning: "警告" } as const;
type FindingFilters = { category: "all" | StoryQaCategory; severity: keyof typeof SEVERITY_LABEL };
const DEFAULT_FILTERS: FindingFilters = { category: "all", severity: "all" };

type Props = {
  hidden: boolean;
  project: CanonicalProject;
  diagnostics: Readonly<Record<string, readonly StudioDiagnostic[]>>;
  selectedSceneId: string;
  selectedStatementId: string;
  onProjectChange: (project: CanonicalProject) => void;
  onOpenSource: (sceneId: string, statementId?: string, line?: number) => void;
};

export function StoryIssueChecks({ hidden, project, diagnostics, selectedSceneId, selectedStatementId, onProjectChange, onOpenSource }: Props) {
  const [report, setReport] = useState<DebugQaReport | null>(null);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [filterDraft, setFilterDraft] = useState<FindingFilters | null>(null);
  const [overview, setOverview] = useState(false);
  const [suppressionsOpen, setSuppressionsOpen] = useState(false);
  const [inspected, setInspected] = useState<DebugQaFinding | null>(null);
  const [suppressionOpen, setSuppressionOpen] = useState(false);
  const [suppressionReason, setSuppressionReason] = useState("");
  const filterTrigger = useRef<HTMLButtonElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const suppressedList = useRef<HTMLDivElement>(null);
  const sceneNames = useMemo(() => new Map(project.scenes.map(scene => [scene.id, scene.title])), [project.scenes]);
  const authoringDiagnostics = useMemo(() => Object.entries(diagnostics).map(([sceneId, items]) => ({ sceneId, diagnostics: items })), [diagnostics]);
  const visibleFindings = useMemo(() => report?.findings
    .filter(item => (filters.severity === "all" || item.severity === filters.severity) &&
      (filters.category === "all" || item.category === filters.category))
    .sort((first, second) => Number(second.severity === "error") - Number(first.severity === "error")) ?? [], [report, filters]);
  const filtered = filters.category !== "all" || filters.severity !== "all";
  const filterSummary = [filters.category === "all" ? null : CATEGORY_LABEL[filters.category],
    filters.severity === "all" ? null : SEVERITY_LABEL[filters.severity]].filter(Boolean).join(" · ");
  const inspect = (source: CanonicalProject) => setReport(runDebugQaInspection(source, authoringDiagnostics, selectedSceneId, selectedStatementId));
  const closeSuppression = () => { setSuppressionOpen(false); setSuppressionReason(""); };
  const confirmSuppression = () => {
    if (!inspected || !suppressionReason.trim()) return;
    const updated = suppressDebugQaFinding(project, inspected.id, suppressionReason);
    onProjectChange(updated);
    inspect(updated);
    closeSuppression();
    setInspected(null);
    requestAnimationFrame(() => filterTrigger.current?.focus({ preventScroll: true }));
  };
  const restoreSuppression = (id: string) => {
    suppressedList.current?.focus({ preventScroll: true });
    const updated = restoreDebugQaFinding(project, id);
    onProjectChange(updated);
    inspect(updated);
  };
  const location = (sceneId: string | null, statementId: string | null, line: number | null) => {
    if (sceneId === null) return "整个工程";
    const step = statementId === null ? -1 : project.scripts[sceneId]?.statements.findIndex(item => item.id === statementId) ?? -1;
    return (sceneNames.get(sceneId) ?? sceneId) + (line !== null ? ` · 第 ${line} 行` : step >= 0 ? ` · 第 ${step + 1} 步` : "");
  };
  const findingLocation = (finding: DebugQaFinding) => location(finding.sceneId, finding.statementId, finding.line);
  const locate = (finding: DebugQaFinding) => {
    if (finding.sceneId === null) return;
    setInspected(null);
    onOpenSource(finding.sceneId, finding.statementId ?? undefined, finding.line ?? undefined);
  };
  return <section className="checks-issues" hidden={hidden} aria-labelledby="debug-qa-results-title">
    <header className="checks-issues__toolbar">
      <div className="checks-issues__summary">
        <h3 id="debug-qa-results-title">检查结果</h3>
        <strong role="status" className="checks-status-line" data-state={!report ? "idle" : report.errorCount ? "error" : report.warningCount ? "warning" : "pass"}>
          <StudioIcon name="checks" />{report ? <span className="checks-status-line__totals">
            <span>{report.errorCount} 项阻断</span><span aria-hidden="true"> · </span><span>{report.warningCount} 项警告</span>
          </span> : "尚未运行检查"}
        </strong>
      </div>
      <div className="checks-issues__actions">
        <button type="button" aria-haspopup="dialog" onClick={() => setOverview(true)}>检查概况</button>
        <button ref={filterTrigger} type="button" aria-haspopup="dialog" data-filtered={filtered} disabled={!report} onClick={() => setFilterDraft({ ...filters })}>筛选</button>
        <button type="button" className="studio-primary" aria-label="运行正式 QA 检查" onClick={() => {
          inspect(project);
          if (results.current) results.current.scrollTop = 0;
        }}>运行检查</button>
      </div>
    </header>
    <div ref={results} className="checks-result-list" role="region" aria-label="问题列表" tabIndex={0}>
      {visibleFindings.length === 0 ? <div className="debug-qa-clear">
        <StudioIcon name={report ? "checks" : "search"} />
        <div>
          <strong>{report === null ? "运行检查后查看结果" : report.findings.length === 0 ? "当前正式检查无诊断" : "当前筛选无结果"}</strong>
          <p>{report === null ? "检查故事里的可达性、出口、引用、资源和循环。" :
            report.findings.length === 0 ? "当前没有需要处理的阻断或警告。" : "调整或清除筛选条件，查看其他问题。"}</p>
        </div>
      </div> : <ul>{visibleFindings.map(finding => <li key={finding.id} className="debug-qa-finding" data-severity={finding.severity}>
        <div className="checks-finding-copy">
          <div className="checks-finding-title">
            <small>{SEVERITY_LABEL[finding.severity]} · {CATEGORY_LABEL[finding.category]}</small>
            <strong>{findingLocation(finding)}</strong>
          </div>
          <p>{describeScriptDiagnostic(finding)}</p>
        </div>
        <div className="checks-finding-actions">
          <button type="button" aria-haspopup="dialog" aria-label={`问题详情：${finding.code}`} onClick={() => setInspected(finding)}>详情</button>
          {finding.sceneId !== null && <button type="button" onClick={() => locate(finding)}>定位并修复</button>}
        </div>
      </li>)}</ul>}
    </div>
    {report && <footer className="checks-results-footer">
      <span role="status" className="checks-results-footer__summary">
        {filtered ? `显示 ${visibleFindings.length} / ${report.findings.length} 项` : `全部 ${report.findings.length} 项`}
        {filtered && <strong title={filterSummary}> · {filterSummary}</strong>}
      </span>
      {filtered && <button type="button" onClick={() => {
        setFilters(DEFAULT_FILTERS);
        if (results.current) results.current.scrollTop = 0;
        filterTrigger.current?.focus({ preventScroll: true });
      }}>清除筛选</button>}
    </footer>}
    {overview && <WorkspaceDialog title="检查概况" className="checks-dialog issue-dialog" onClose={() => setOverview(false)}>
      <div className="checks-dialog-form issue-dialog__layout">
        <div className="issue-dialog__content">
          <p>{report?.nextAction ?? "运行检查后可查看分类和运行状态。"}</p>
          {report && <dl className="checks-finding-metadata" aria-label="检查指标">
            <dt>阻断</dt><dd>{report.errorCount}</dd><dt>警告</dt><dd>{report.warningCount}</dd>
            <dt>位置映射</dt><dd>{report.sourceMapReady ? "稳定 ID 已映射" : "尚未建立"}</dd>
            <dt>运行状态</dt><dd>{RUNTIME_LABEL[report.runtimeStatus] ?? report.runtimeStatus}</dd>
          </dl>}
          <p>当前语句 · {location(selectedSceneId, selectedStatementId, null)}</p>
        </div>
        <footer>
          {report && <button type="button" aria-haspopup="dialog" onClick={() => setSuppressionsOpen(true)}>已抑制诊断 · {report.suppressedFindings.length} 项</button>}
          <button type="button" onClick={() => { setOverview(false); onOpenSource(selectedSceneId, selectedStatementId); }}>定位当前语句</button>
        </footer>
      </div>
    </WorkspaceDialog>}
    {report && overview && suppressionsOpen && <WorkspaceDialog title="已抑制诊断" className="checks-dialog issue-dialog issue-suppressions-dialog" onClose={() => setSuppressionsOpen(false)}>
      <div ref={suppressedList} className="issue-dialog__content" role="region" aria-label="抑制记录" tabIndex={0}>
        {report.suppressedFindings.length === 0 ? <p role="status">当前没有已抑制的诊断。</p> : <section className="debug-qa-suppressions">
          <ul>{report.suppressedFindings.map(({ finding, reason }) => <li key={finding.id}>
            <div><code>{finding.code}</code><strong>{findingLocation(finding)}</strong><p>{reason}</p></div>
            <button type="button" aria-label={`恢复诊断 ${finding.code}`} onClick={() => restoreSuppression(finding.id)}>恢复诊断</button>
          </li>)}</ul>
        </section>}
      </div>
    </WorkspaceDialog>}

    {report && filterDraft && <WorkspaceDialog title="筛选问题" className="checks-dialog issue-dialog issue-filter-dialog" onClose={() => setFilterDraft(null)}>
      <form className="checks-dialog-form issue-dialog__layout" onSubmit={event => {
        event.preventDefault();
        const changed = filterDraft.category !== filters.category || filterDraft.severity !== filters.severity;
        setFilters(filterDraft);
        setFilterDraft(null);
        if (changed && results.current) results.current.scrollTop = 0;
      }}>
        <div className="issue-dialog__content">
          <strong>问题类别</strong>
          <section className="story-qa-categories" aria-label="P0 Story QA 分类">
            <div className="story-qa-categories__grid">
              <button type="button" aria-pressed={filterDraft.category === "all"} onClick={() => setFilterDraft({ ...filterDraft, category: "all" })}><span>全部类别</span><strong>{report.findings.length}</strong></button>
              {STORY_QA_CATEGORIES.map(category => {
                const summary = report.categories.find(item => item.category === category)!;
                return <button key={category} type="button" data-state={summary.status} aria-pressed={filterDraft.category === category}
                  aria-label={`${CATEGORY_LABEL[category]} · ${summary.findingCount} 个问题`}
                  onClick={() => setFilterDraft({ ...filterDraft, category })}>
                  <span>{CATEGORY_LABEL[category]}</span><strong>{summary.findingCount}</strong>
                </button>;
              })}
            </div>
          </section>
          <label>严重级别<select aria-label="诊断筛选" value={filterDraft.severity} onChange={event => setFilterDraft({ ...filterDraft, severity: event.target.value as FindingFilters["severity"] })}>
            <option value="all">全部</option><option value="error">阻断</option><option value="warning">警告</option>
          </select></label>
        </div>
        <footer><button type="button" onClick={() => setFilterDraft(DEFAULT_FILTERS)}>清除筛选</button><button className="studio-primary" type="submit">应用筛选</button></footer>
      </form>
    </WorkspaceDialog>}

    {inspected && <WorkspaceDialog title="问题详情" location={findingLocation(inspected)} className="checks-dialog issue-dialog" onClose={() => setInspected(null)}>
      <div className="checks-dialog-form issue-dialog__layout">
        <div className="issue-dialog__content">
          <p>{describeScriptDiagnostic(inspected)}</p>
          <dl className="checks-finding-metadata">
            <dt>严重级别</dt><dd>{SEVERITY_LABEL[inspected.severity]}</dd>
            <dt>分类</dt><dd>{CATEGORY_LABEL[inspected.category]} · {ORIGIN_LABEL[inspected.origin]}</dd>
            <dt>诊断代码</dt><dd><code>{inspected.code}</code></dd>
            {inspected.sceneId !== null && <><dt>源位置</dt><dd><code>{inspected.sceneId}{inspected.statementId && ` / ${inspected.statementId}`}</code></dd></>}
          </dl>
        </div>
        <footer>
          <button type="button" aria-haspopup="dialog" onClick={() => setSuppressionOpen(true)}>抑制此诊断</button>
          {inspected.sceneId !== null && <button type="button" className="studio-primary" onClick={() => locate(inspected)}>定位并修复</button>}
        </footer>
      </div>
    </WorkspaceDialog>}
    {inspected && suppressionOpen && <WorkspaceDialog title={`抑制诊断 ${inspected.code}`} location={findingLocation(inspected)} className="checks-dialog issue-dialog" onClose={closeSuppression} initialFocusLabel="抑制理由">
      <form className="checks-dialog-form issue-dialog__layout" onSubmit={event => { event.preventDefault(); confirmSuppression(); }}>
        <div className="issue-dialog__content">
          <p>抑制理由会随工程保存，可在「检查概况 → 已抑制诊断」恢复。</p>
          <label>抑制理由<input aria-label="抑制理由" value={suppressionReason} maxLength={500} onChange={event => setSuppressionReason(event.target.value)} /></label>
        </div>
        <footer><button type="button" onClick={closeSuppression}>取消</button><button type="submit" className="studio-primary" disabled={!suppressionReason.trim()}>确认抑制</button></footer>
      </form>
    </WorkspaceDialog>}
  </section>;
}
