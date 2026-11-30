import { useState, type ReactNode } from "react";
import { normalizeLocaleTag } from "./localization-production";
import type { LocalizationImportPreview } from "./localization-exchange";
import { WorkspaceDialog } from "./WorkspaceDialog";

export function LocalizationLanguageDialog({ source, targets, onAdd, onClose }: {
  source: string;
  targets: readonly string[];
  onAdd: (source: string, target: string) => void;
  onClose: () => void;
}) {
  const [sourceLocale, setSourceLocale] = useState(source === "und" ? "" : source);
  const [targetLocale, setTargetLocale] = useState("");
  const [error, setError] = useState("");
  return <WorkspaceDialog title="管理源语言与目标语言" className="localization-dialog localization-language-dialog"
    onClose={onClose} initialFocusLabel={source === "und" ? "源语言" : "新目标语言"}>
    <form className="localization-language-form" onSubmit={event => {
      event.preventDefault();
      const from = normalizeLocaleTag(sourceLocale);
      const to = normalizeLocaleTag(targetLocale);
      if (!from || !to) { setError("语言代码无效，请使用 zh-Hans、ja、en-US 这类 BCP 47 代码。"); return; }
      if (from === to) { setError("目标语言不能与源语言相同。"); return; }
      try { onAdd(from, to); }
      catch (reason) { setError(reason instanceof Error ? reason.message : "无法添加目标语言。"); }
    }}>
      <div className="localization-language-form__fields">
        <label>源语言<input aria-label="源语言" value={sourceLocale} placeholder="例如 zh-Hans" onChange={event => { setSourceLocale(event.target.value); setError(""); }} /></label>
        <label>新目标语言<input aria-label="新目标语言" value={targetLocale} placeholder="例如 en 或 ja" onChange={event => { setTargetLocale(event.target.value); setError(""); }} /></label>
      </div>
      <p>已添加的目标语言 · {targets.length ? targets.join("、") : "暂无"}</p>
      {error && <p role="alert">{error}</p>}
      <footer className="localization-dialog-actions">
        <button type="button" onClick={onClose}>取消</button>
        <button type="submit" className="studio-primary" disabled={!sourceLocale.trim() || !targetLocale.trim()}>添加目标语言</button>
      </footer>
    </form>
  </WorkspaceDialog>;
}

const PAGE_SIZE = 8;
const REVIEW_LABELS: Record<string, string> = {
  missing: "缺失", draft: "草稿", reviewed: "已审阅", outdated: "已过期", locked: "已锁定"
};

export function LocalizationEntryDetails({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return <>
    <button className="localization-entry-details-trigger" type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}>{title}</button>
    {open && <WorkspaceDialog title={title} className="localization-dialog localization-language-dialog" onClose={() => setOpen(false)}>
      <div className="localization-entry-details">{children}</div>
    </WorkspaceDialog>}
  </>;
}

export function LocalizationImportDialog({ fileName, locale, preview, sourceTexts, onApply, onClose }: {
  fileName: string;
  locale: string;
  preview: LocalizationImportPreview | null;
  sourceTexts: ReadonlyMap<string, string>;
  onApply: () => void;
  onClose: () => void;
}) {
  const [page, setPage] = useState(0);
  const [applyError, setApplyError] = useState("");
  const errorCount = preview?.errors.length ?? 0, changeCount = preview?.changes.length ?? 0;
  const total = errorCount + changeCount;
  const offset = page * PAGE_SIZE;
  const errors = preview?.errors.slice(offset, offset + PAGE_SIZE) ?? [];
  const changes = preview?.changes.slice(Math.max(0, offset - errorCount), Math.max(0, offset + PAGE_SIZE - errorCount)) ?? [];
  return <WorkspaceDialog title={preview ? "翻译导入预览" : "正在读取翻译文件"}
    location={`${fileName} · ${locale}`} className="localization-dialog localization-import-dialog" onClose={onClose}>
    {preview ? <section className="localization-import-review" aria-label="翻译导入内容">
      <p className="localization-import-review__summary" aria-live="polite">{changeCount} 项更新 · {preview.unchangedCount} 项不变 · {errorCount} 项错误</p>
      {errors.length > 0 && <ul className="localization-import-review__errors" aria-label="导入错误">{errors.map((error, index) => <li key={index}>{error}</li>)}</ul>}
      {changes.length > 0 && <ul className="localization-import-review__changes" aria-label="译文变更">
        {changes.map(change => <li key={change.key}>
          <header><strong title={change.key}>{sourceTexts.get(change.key) || change.key}</strong><small>{REVIEW_LABELS[change.beforeStatus] ?? change.beforeStatus} → {REVIEW_LABELS[change.status]}</small></header>
          <dl><div><dt>现有译文</dt><dd>{change.beforeTranslation || "（空）"}</dd></div><div><dt>导入译文</dt><dd>{change.translation || "（空）"}</dd></div></dl>
        </li>)}
      </ul>}
      {total === 0 && <p>表格中的译文和状态与当前工程一致。</p>}
      {total > PAGE_SIZE && <nav className="localization-dialog-pages" aria-label="译文预览分页">
        <button type="button" disabled={page === 0} onClick={() => setPage(value => value - 1)}>上一页</button>
        <span aria-live="polite">{offset + 1}–{Math.min(total, offset + PAGE_SIZE)} / {total}</span>
        <button type="button" disabled={offset + PAGE_SIZE >= total} onClick={() => setPage(value => value + 1)}>下一页</button>
      </nav>}
      {applyError && <p role="alert">{applyError}</p>}
      <footer className="localization-dialog-actions">
        <button type="button" onClick={onClose}>取消导入</button>
        <button type="button" className="studio-primary" disabled={errorCount > 0 || changeCount === 0} onClick={() => {
          try { onApply(); }
          catch (reason) { setApplyError(reason instanceof Error ? reason.message : "无法写入译文，请重试。"); }
        }}>确认写入 {changeCount} 项</button>
      </footer>
    </section> : <div className="localization-import-review">
      <p role="status">正在核对文件中的语言、条目和译文…</p>
      <progress aria-label="正在读取翻译文件" />
      <footer className="localization-dialog-actions"><button type="button" onClick={onClose}>取消文件导入</button></footer>
    </div>}
  </WorkspaceDialog>;
}
