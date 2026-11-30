import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { formatBytes } from "./format-bytes";
import type { FormalWebArtifact } from "./formal-web-export";
import { StudioIcon } from "./studio-icon";
import { WorkspaceDialog } from "./WorkspaceDialog";

export type OptimizationBuild = Pick<FormalWebArtifact, "optimizationReport" | "byteLength">;

type ReportView = "assets" | "atlas";
interface ReportEntry {
  key: string;
  name: string;
  id: string;
  summary: string;
  reason: string;
  measures: Record<string, string>;
}

const MODE_LABELS: Record<string, string> = {
  "native-atlas": "原生 Atlas 绘制与原图回退",
  "atlas-compatible": "Atlas 兼容普通纹理",
  "lossless-png": "安全 PNG 优化",
  original: "原素材导出"
};
const PAGE_SIZE = 8;

function reportEntries(report: OptimizationBuild["optimizationReport"]): Record<ReportView, ReportEntry[]> {
  return {
    assets: report.rows.map(row => ({
      key: row.assetId, name: row.name, id: row.assetId,
      summary: `${formatBytes(row.originalBytes)} → ${formatBytes(row.exportBytes)}`,
      reason: row.reason,
      measures: { "源文件": formatBytes(row.originalBytes), "导出记录大小": formatBytes(row.exportBytes) }
    })),
    atlas: [
      ...report.nativeAtlasGroups.map(group => ({
        key: `native:${group.groupId}`, name: group.groupId, id: group.groupId,
        summary: group.adopted ? "采用原生图集" : "回退到原素材",
        reason: group.detail,
        measures: {
          "共享交付": formatBytes(group.payloadBytes),
          "图集 RGBA": formatBytes(group.pageRgbaBytes),
          "回退解压": formatBytes(group.fallbackRawBytes)
        }
      })),
      ...report.atlasGroups.map(group => ({
        key: `compatible:${group.groupId}`, name: group.groupId, id: group.groupId,
        summary: group.status === "adopted" ? "采用兼容普通纹理" : "保留当前素材",
        reason: group.reason,
        measures: { "涉及素材": `${group.assetIds.length} 项` }
      }))
    ]
  };
}

export function PublicationOptimizationReport({ build, onClose }: { build: OptimizationBuild; onClose: () => void }) {
  const [view, setView] = useState<ReportView>("assets");
  const [queries, setQueries] = useState({ assets: "", atlas: "" });
  const [page, setPage] = useState(0);
  const [detail, setDetail] = useState<ReportEntry | "limits" | null>(null);
  const body = useRef<HTMLDivElement>(null);
  const scroll = useRef({ assets: 0, atlas: 0 });
  const report = build.optimizationReport;
  const entries = useMemo(() => reportEntries(report), [report]);
  const query = queries[view].normalize("NFKC").trim().toLowerCase();
  const matches = query ? entries[view].filter(item => `${item.name} ${item.id}`.normalize("NFKC").toLowerCase().includes(query)) : entries[view];
  const pageCount = view === "assets" ? Math.max(1, Math.ceil(matches.length / PAGE_SIZE)) : 1;
  const currentPage = Math.min(page, pageCount - 1);
  const visible = view === "assets" ? matches.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE) : matches;
  const kind = view === "assets" ? "项素材" : "组图集";
  const closeDetail = () => setDetail(null);

  useLayoutEffect(() => {
    if (body.current) body.current.scrollTop = scroll.current[view];
  }, [view]);

  const selectView = (next: ReportView) => {
    if (view === next) return;
    scroll.current[view] = body.current?.scrollTop ?? 0;
    setView(next);
  };
  const changePage = (next: number) => {
    setPage(next);
    if (body.current) {
      body.current.scrollTop = 0;
      body.current.focus({ preventScroll: true });
    }
  };

  return <>
    <WorkspaceDialog title="素材优化报告" location={MODE_LABELS[report.mode] ?? "本次导出"} className="publication-dialog publication-optimization-report" onClose={onClose}>
      <dl className="publication-report-overview">
        <div><dt>源素材 · 去重</dt><dd>{formatBytes(report.uniqueOriginalBytes)}</dd></div>
        <div><dt>导出素材 · 去重</dt><dd>{formatBytes(report.uniqueExportBytes)}</dd></div>
        <div><dt>游戏文件</dt><dd>{formatBytes(build.byteLength)}</dd></div>
      </dl>
      <div className="publication-report-toolbar">
        {entries.atlas.length > 0 && <div className="publication-report-tabs" role="group" aria-label="优化报告内容">
          <button type="button" aria-pressed={view === "assets"} onClick={() => selectView("assets")}>素材明细</button>
          <button type="button" aria-pressed={view === "atlas"} onClick={() => selectView("atlas")}>图集成本</button>
        </div>}
        <label><StudioIcon name="search" /><input type="search" aria-label={view === "assets" ? "搜索素材明细" : "搜索图集成本"}
          placeholder={view === "assets" ? "搜索素材名称或 ID" : "搜索图集 ID"} value={queries[view]} autoComplete="off"
          onChange={event => {
            const value = event.target.value;
            setQueries(previous => ({ ...previous, [view]: value }));
            if (view === "assets") setPage(0);
            if (body.current) body.current.scrollTop = 0;
          }} /></label>
      </div>
      <div ref={body} className="publication-report-body" role="region" aria-label="报告条目" tabIndex={0}>
        {visible.length > 0 ? <ul aria-label={view === "assets" ? "素材优化明细" : "图集交付明细"}>{visible.map(item => <li key={item.key}>
          <strong title={item.name}>{item.name}</strong>
          <small className="publication-report-row-summary">{item.summary}</small>
          <button type="button" aria-haspopup="dialog" aria-label={`详情：${item.name}`} onClick={() => setDetail(item)}>详情</button>
        </li>)}</ul> : <p>{entries[view].length ? "没有匹配的报告条目。" : "本次游戏文件没有打包素材。"}</p>}
      </div>
      <footer className="publication-report-footer">
        <button type="button" aria-haspopup="dialog" onClick={() => setDetail("limits")}>统计说明</button>
        <output aria-live="polite">{matches.length !== entries[view].length ? `${matches.length} / ${entries[view].length} ${kind}` : `${matches.length} ${kind}`}</output>
        {pageCount > 1 && <nav className="publication-report-pages" aria-label="素材明细分页">
          <button type="button" disabled={currentPage === 0} onClick={() => changePage(currentPage - 1)}>上一页</button>
          <span aria-live="polite">{currentPage + 1} / {pageCount}</span>
          <button type="button" disabled={currentPage + 1 >= pageCount} onClick={() => changePage(currentPage + 1)}>下一页</button>
        </nav>}
      </footer>
    </WorkspaceDialog>
    {detail === "limits" && <WorkspaceDialog title="统计说明" className="publication-dialog publication-report-detail" closeLabel="返回报告" onClose={closeDetail}>
      <p>{report.limits}</p>
    </WorkspaceDialog>}
    {detail && detail !== "limits" && <WorkspaceDialog title={view === "assets" ? "素材优化详情" : "图集成本详情"} location={detail.id === detail.name ? "" : detail.id}
      className="publication-dialog publication-report-detail" closeLabel="返回报告" onClose={closeDetail}>
      <h3>{detail.name}</h3>
      <dl>{Object.entries(detail.measures).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      <p>{detail.reason}</p>
    </WorkspaceDialog>}
  </>;
}
