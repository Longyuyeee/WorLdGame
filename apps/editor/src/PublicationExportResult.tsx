import { useLayoutEffect, useRef, useState } from "react";
import type { FormalWebArtifact } from "./formal-web-export";
import { formatBytes } from "./format-bytes";
import { StudioIcon } from "./studio-icon";
import { PublicationOptimizationReport } from "./PublicationOptimizationReport";
import type { TrialDelivery } from "./first-trial";
import { TrialDownloads } from "./FirstTrialDialog";
import { NativePackageGuide } from "./NativePackageGuide";

export type PublicationExport = Omit<FormalWebArtifact, "html"> & {
  readonly trial?: TrialDelivery;
  readonly directory: boolean;
  readonly websiteOnly: boolean;
  readonly href: string;
  readonly production?: {
    readonly href: string;
    readonly filename: string;
    readonly byteLength: number;
    readonly notesIncluded: boolean;
    readonly progressIncluded: boolean;
  };
  readonly dispose: () => void;
};

export function PublicationExportResult({ build, format, disabled, focusDownload = false }: {
  readonly build: PublicationExport;
  readonly format: string;
  readonly disabled: boolean;
  readonly focusDownload?: boolean;
}) {
  const download = useRef<HTMLAnchorElement>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [nativeOpen, setNativeOpen] = useState(false);
  useLayoutEffect(() => {
    if (focusDownload && !disabled) download.current?.focus({ preventScroll: true });
  }, [build, disabled, focusDownload]);
  return (
    <section className="publication-downloads" aria-label="游戏导出结果">
      <div className="publication-download-file">
        <span className="publication-tool__icon" data-tone="teal"><StudioIcon name="import" /></span>
        <div><strong>{build.filename}</strong><small>{format} · {formatBytes(build.byteLength)}</small></div>
        {!disabled && <div className="publication-download-actions">
          {!build.directory && <a className="publication-open" href={build.href} target="_blank" rel="noreferrer">▷ 打开试玩</a>}
          <a ref={download} className="studio-primary" href={build.href} download={build.filename}>{build.websiteOnly ? "下载网站上传包" : "下载游戏"}</a>
        </div>}
      </div>
      {!disabled && build.trial && <TrialDownloads trial={build.trial} filename={build.filename} />}
      {build.production && <div className="publication-delivery-result">
        <p>作者内部备份 · 含可编辑工程、游戏和交付清单{build.production.notesIncluded ? "、校订记录" : ""}{build.production.progressIncluded ? "、试玩进度" : ""} · {formatBytes(build.production.byteLength)}。可从首页导入继续制作。{build.websiteOnly ? "请把网站上传包用于公开发布。" : "可通过上面的游戏文件分享给玩家。"}</p>
        {!disabled && <a className="production-delivery-download" href={build.production.href} download={build.production.filename}>下载制作交付包</a>}
      </div>}
      <button className="publication-result-report" type="button" aria-haspopup="dialog" onClick={() => setReportOpen(true)}>查看优化报告</button>
      {!build.directory && <button className="publication-result-report" type="button" aria-haspopup="dialog" onClick={() => setNativeOpen(true)}>制作 Windows / Android 游戏</button>}
      {nativeOpen && <NativePackageGuide onClose={() => setNativeOpen(false)} />}
      {reportOpen && <PublicationOptimizationReport build={build} onClose={() => setReportOpen(false)} />}
    </section>
  );
}
