import { useMemo, useState } from 'react';
import { WEB_ASSET_SOURCE_STATUS, type CanonicalProject, type WebAssetSourceStatus } from '@world-studio/project-domain';
import { createWebReleasePreparation, formatWebReleasePreparation, WEB_DEPLOYMENT_STEPS } from './web-release-preparation';
import { SOURCE_REVIEW_ACTIONS, type WebSourceReviewTarget } from './web-asset-source-workflow';
import { type WebReleaseReviewInput } from './web-release-review';
import { StudioIcon } from './studio-icon';
import { WorkspaceDialog } from './WorkspaceDialog';
import './styles/web-asset-sources.css';

export function WebReleasePreparation({ project, disabled, onOpen, review, onReview, onPlaytest }: { project: CanonicalProject; disabled: boolean; onOpen: (target?: WebSourceReviewTarget) => void; review?: WebReleaseReviewInput; onReview?: (() => void) | undefined; onPlaytest?: (() => void) | undefined }) {
  const report = useMemo(() => createWebReleasePreparation(project, review), [project, review?.notes, review?.completions, review?.notesError, review?.progressError]);
  const [panel, setPanel] = useState<'sources' | 'deployment' | 'download-error' | null>(null);
  const notes = report.review.notes, playtest = report.review.playtest;
  const downloadChecklist = () => {
    let href: string | undefined;
    try {
      const checklist = formatWebReleasePreparation(project, review);
      href = URL.createObjectURL(new Blob([checklist], { type: 'text/plain;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = href;
      link.download = `${report.publication.name.replace(/[<>:"/\\|?*\u0000-\u001f]/gu, '-')}-发布准备.txt`;
      link.click();
    } catch {
      setPanel('download-error');
    } finally {
      const url = href;
      if (url) setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  };
  return <section className="web-release-preparation" aria-label="许可与上线准备">
    <div className="web-release-preparation__body release-reference-content" role="region" aria-label="发布准备概览" tabIndex={0}>
      <div className="web-release-preparation__cards">
        <section className="web-release-asset-summary" aria-label="素材来源">
          <h3><span className="publication-tool__icon" data-tone="violet"><StudioIcon name="assets" /></span>素材来源</h3>
          <p>{report.ledgerError ? '来源台账格式有误，请修复。' : `${report.totalAssets} 项素材 · ${report.documentedAssets} 项已记录依据并匹配署名 · ${report.pendingAssets} 项仍待处理`}</p>
          <div className="web-release-preparation__actions">
            <button type="button" className="studio-primary" aria-haspopup="dialog" disabled={disabled} onClick={() => onOpen()}>核对素材来源</button>
            {!report.ledgerError && <button type="button" aria-haspopup="dialog" onClick={() => setPanel('sources')}>按问题处理素材（{report.pendingAssets} 项待处理）</button>}
          </div>
        </section>
        <section className="web-release-review-summary" aria-label="文字演出与路线准备">
          <h3><span className="publication-tool__icon" data-tone="teal"><StudioIcon name="checks" /></span>文字、演出与路线</h3>
          <p>{notes.availability === 'not-included' ? '本次未提供校订记录，不能判断是否还有待办。' : notes.availability === 'incomplete' ? `校订记录不完整 · 当前可用 ${notes.total} 条，不能判断全部待办。` : !notes.total ? '没有校订记录，不代表人工审稿通过。' : `校订 ${notes.total} 条 · ${notes.pending} 条待跟进（待修改 ${notes.states.open} · 待复核 ${notes.states.fixed} · 内容已变 ${notes.states.recheck}）`}</p>
          <p>{playtest.availability === 'not-included' ? '本次未提供试玩进度。' : playtest.availability === 'incomplete' ? '试玩记录不完整，不能判断全部到达情况。' : playtest.inventory === 'unavailable' ? '暂无可列出的结局，请先完成故事检查。' : `当前稿从开头到达 ${playtest.reached} / ${playtest.totalEndings} 个结局 · 旧稿 ${playtest.olderRecords} 条不计入`}</p>
          {(notes.error || playtest.error) && <p role="alert">记录不完整，以下只汇总当前可用记录。{notes.error} {playtest.error}</p>}
          {notes.missingLocations > 0 && <p>{notes.missingLocations} 条记录的原位置已删除，仍需在检查页核对。</p>}
          <div className="web-release-preparation__actions">
            {onReview && <button type="button" disabled={disabled} onClick={onReview}>处理文字与演出</button>}
            {onPlaytest && <button type="button" disabled={disabled} onClick={onPlaytest}>从头检查未完成路线</button>}
          </div>
        </section>
      </div>
      <p className="web-release-preparation__note">内部清单含素材来源、校订记录和结局，请留作内部资料。游戏可以先导出到本地试玩。</p>
    </div>
    <footer className="release-reference-actions">
      <button type="button" aria-haspopup="dialog" onClick={() => setPanel('deployment')}>接下来如何部署和验收</button>
      <button type="button" disabled={disabled} onClick={downloadChecklist}>下载发布准备清单（内部）</button>
    </footer>
    {!report.ledgerError && panel === 'sources' && <WorkspaceDialog title="按问题处理素材" location={`${report.pendingAssets} 项待处理`} className="publication-dialog web-release-subdialog" closeLabel="返回准备事项" onClose={() => setPanel(null)}>
    <ul className="web-source-review-queue" aria-label="素材准备事项">{(Object.keys(WEB_ASSET_SOURCE_STATUS) as WebAssetSourceStatus[]).map(status => {
      const assets = report.assets.filter(row => row.status === status);
      return <li key={status}><button type="button" aria-haspopup="dialog" aria-label={`${WEB_ASSET_SOURCE_STATUS[status]} · ${assets.length} 项`} disabled={disabled || assets.length === 0} onClick={() => {
        setPanel(null);
        onOpen({ status, assetId: assets[0]?.assetId });
      }}><strong>{WEB_ASSET_SOURCE_STATUS[status]} · {assets.length} 项</strong><small>{SOURCE_REVIEW_ACTIONS[status]}</small></button></li>;
    })}</ul>
    </WorkspaceDialog>}
    {panel === 'deployment' && <WorkspaceDialog title="部署与验收" location="待在正式网址验收" className="publication-dialog web-release-deployment-dialog" closeLabel="返回准备事项" onClose={() => setPanel(null)}>
      <ol className="web-release-checklist web-release-checklist--labeled">
        {WEB_DEPLOYMENT_STEPS.map(step => <li key={step.title}><strong>{step.title}</strong><p>{step.detail}</p></li>)}
      </ol>
    </WorkspaceDialog>}
    {panel === 'download-error' && <WorkspaceDialog title="清单下载失败" className="publication-dialog web-release-subdialog" closeLabel="返回准备事项" onClose={() => setPanel(null)}>
      <p className="web-release-preparation__note" role="alert">请返回后重新下载发布准备清单。</p>
    </WorkspaceDialog>}
  </section>;
}
