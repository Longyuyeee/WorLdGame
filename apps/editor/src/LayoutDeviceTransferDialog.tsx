import { useMemo, useState } from 'react';
import { matchingWebLayoutViewportRule, readWebPlayerAppearance, webLayoutSizingRules, webLayoutWidthMode, type CanonicalProject, type WebLayoutBox, type WebLayoutSurface, type WebLayoutComponent, type WebPageLayout } from '@world-studio/project-domain';
import type { AssetLibraryReader } from './asset-library-card';
import { componentLabel } from './layout-component-authoring';
import { layoutDeviceTransfer, type LayoutDeviceTransferMode } from './layout-device-authoring';
import { layoutLibraryPreviewProject } from './layout-template-editing';
import type { LayoutDevice } from './player-layout-edit';
import { PlayerSkinPreview } from './player-skin-preview';
import { WorkspaceDialog } from './WorkspaceDialog';
import './styles/layout-device-transfer.css';

const name = { desktop: '桌面', mobile: '手机' };
const viewports = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 760 } };
const anchors: Record<WebLayoutBox['anchor'], string> = {
  'top-left': '左上', 'top-center': '顶部居中', 'top-right': '右上', 'middle-left': '左侧居中', 'middle-center': '居中', 'middle-right': '右侧居中',
  'bottom-left': '左下', 'bottom-center': '底部居中', 'bottom-right': '右下',
};
const boxText = (box: WebLayoutBox) => `${anchors[box.anchor]} · X ${box.x}% / Y ${box.y}% · ${box.width}% × ${box.height}%`;
function sizingText(component: WebLayoutComponent, device: LayoutDevice) {
  const rules = webLayoutSizingRules(component, device === 'mobile');
  const width = { box: '框宽', content: '随内容宽', fill: '撑满' }[webLayoutWidthMode(rules)];
  return `${width} · ${rules.heightMode === 'content' ? '随内容高' : '框高'}`;
}
function transferPreview(project: CanonicalProject, page: WebPageLayout, surface: WebLayoutSurface, customPageId: string | undefined) {
  try { return { project: layoutLibraryPreviewProject(project, page, surface, customPageId), error: '' }; }
  catch (error) { return { project: null, error: error instanceof Error ? error.message : '无法预览当前页面。' }; }
}

export function LayoutDeviceTransferDialog({ page, project, surface, customPageId, reader, ids, initialDevice, initialMode, onClose, onApply }: {
  readonly page: WebPageLayout;
  readonly project: CanonicalProject;
  readonly surface: WebLayoutSurface;
  readonly customPageId?: string | undefined;
  readonly reader: AssetLibraryReader | null;
  readonly ids: readonly string[];
  readonly initialDevice: LayoutDevice;
  readonly initialMode: LayoutDeviceTransferMode;
  readonly onClose: () => void;
  readonly onApply: (page: WebPageLayout, device: LayoutDevice) => void;
}) {
  const [from, setFrom] = useState(initialDevice);
  const [choices, setChoices] = useState<Readonly<Record<string, LayoutDeviceTransferMode>>>(() => Object.fromEntries(ids.map(id => [id, initialMode])));
  const [comparison, setComparison] = useState<'current' | 'candidate'>('candidate');
  const [pane, setPane] = useState<'edit' | 'preview'>('edit');
  const [previewRequest, setPreviewRequest] = useState(0);
  const plan = useMemo(() => layoutDeviceTransfer(page, ids, from, choices), [page, ids, from, choices]);
  const { to } = plan;
  const viewport = viewports[to];
  const original = useMemo(() => transferPreview(project, page, surface, customPageId), [project, page, surface, customPageId]);
  const candidate = useMemo(() => plan.page === page ? original : transferPreview(project, plan.page, surface, customPageId), [project, page, plan.page, original, surface, customPageId]);
  const preview = comparison === 'current' ? original : candidate;
  const title = readWebPlayerAppearance(project)?.skin?.layout?.pages?.find(row => row.id === customPageId)?.name;
  const editable = plan.rows.filter(row => !row.blocked);
  const bulk = (mode: LayoutDeviceTransferMode) => {
    setChoices(Object.fromEntries(editable.map(row => [row.component.id, mode])));
    setComparison('candidate');
  };
  return <WorkspaceDialog title="跨设备布局" location={[title, `${plan.rows.length} 个组件`].filter(Boolean).join(' · ')}
    className="layout-device-transfer-dialog" closeLabel="取消" onClose={onClose}>
    <nav className="layout-device-transfer-tabs" aria-label="跨设备编辑视图">
      <button type="button" aria-pressed={pane === 'edit'} onClick={() => setPane('edit')}>选择改动</button>
      <button type="button" aria-pressed={pane === 'preview'} onClick={() => setPane('preview')}>目标预览</button>
    </nav>
    <div className="layout-device-transfer-body" data-pane={pane}>
      <section className="layout-device-transfer-card layout-device-transfer-edit" aria-label="选择跨设备布局改动">
        <div className="layout-device-transfer-row"><h3>取用方向</h3><select aria-label="布局取用方向" value={from} onChange={event => {
          const next = event.currentTarget.value as LayoutDevice;
          setFrom(next);
          if (next === 'mobile') setChoices(current => Object.fromEntries(Object.entries(current).map(([id, mode]) => [id, mode === 'inherit' ? 'preserve' : mode])));
          setComparison('candidate');
        }}><option value="desktop">桌面 → 手机</option><option value="mobile">手机 → 桌面</option></select></div>
        <div className="layout-device-transfer-row"><h3>组件</h3>{plan.rows.length > 1 && <div className="layout-device-transfer-controls">
          <button type="button" disabled={!editable.length} onClick={() => bulk('all')}>全部取完整布局</button>
          <button type="button" disabled={!editable.length} onClick={() => bulk('preserve')}>全部保留</button>
        </div>}</div>
        <ul aria-label="跨设备组件清单">{plan.rows.map(row => {
          const label = componentLabel(row.component);
          const rule = matchingWebLayoutViewportRule(row.component.viewportRules, viewport);
          const separates = row.changed && to === 'mobile' && row.component.mobile === null && row.next.mobile !== null;
          const sizingChanged = row.next.sizing !== row.component.sizing;
          return <li key={row.component.id} data-changed={row.changed || undefined}>
            <div className="layout-device-transfer-row"><strong>{label}</strong>{row.blocked ? <small>{row.blocked}</small> :
              <select aria-label={`取用范围：${label}`} value={row.mode} onChange={event => {
                const mode = event.currentTarget.value as LayoutDeviceTransferMode;
                setChoices(current => ({ ...current, [row.component.id]: mode }));
                setComparison('candidate');
              }}>
                <option value="preserve">保留{name[to]}设置</option><option value="all">取位置、尺寸与规则</option>
                <option value="position">只取位置</option><option value="size">只取尺寸与规则</option>
                {to === 'mobile' && <option value="inherit">恢复跟随桌面</option>}
              </select>}</div>
            {!row.blocked && <><small>{name[from]}来源 · {boxText(row.source)}</small>
              <div className="layout-device-transfer-values"><div><b>{name[to]}当前</b><small>{boxText(row.before)}</small>{sizingChanged && <small>{sizingText(row.component, to)}</small>}</div>
                <div><b>{name[to]}候选</b><small>{boxText(row.after)}</small>{sizingChanged && <small>{sizingText(row.next, to)}</small>}</div></div>
              {sizingChanged && <small>同时取用来源的内容尺寸限制。</small>}
              {separates && <small>采用后手机可独立调整位置与框尺寸。</small>}
              {row.mode === 'inherit' && <small>手机位置与框尺寸随桌面变化，已有手机尺寸规则继续生效。</small>}
              {rule && <small>预览画幅会应用「{rule.name}」规则。</small>}
            </>}
          </li>;
        })}</ul>
      </section>
      <section className="layout-device-transfer-card layout-device-transfer-preview" aria-label="跨设备布局目标预览">
        <div className="layout-device-transfer-row"><h3>{name[to]}预览</h3><div className="layout-device-transfer-controls" aria-label="比较目标画面">
          <button type="button" aria-pressed={comparison === 'current'} onClick={() => setComparison('current')}>当前</button>
          <button type="button" aria-pressed={comparison === 'candidate'} onClick={() => setComparison('candidate')}>候选</button>
          <button type="button" aria-haspopup="dialog" disabled={!preview.project} onClick={() => setPreviewRequest(value => value + 1)}>放大预览</button>
        </div></div>
        <small>{viewport.width} × {viewport.height} · 真实页面</small>
        {preview.error ? <p role="alert">{preview.error}</p> : <PlayerSkinPreview project={preview.project} reader={reader} surface={surface}
          customPageId={customPageId} comparisonViewport={viewport} previewDevice={to} previewLabel={comparison === 'current' ? '当前布局' : '候选布局'}
          setSurface={() => {}} openRequest={previewRequest} fixedSurface fitHeight hideStateExperiment onlyViewportControls/>}
      </section>
    </div>
    <footer className="layout-device-transfer-footer"><small role={candidate.error ? 'alert' : 'status'}>{candidate.error || (plan.changed ? `${plan.changed} 个组件将更改，可一起撤销。` : '当前选择没有布局改动。')}</small>
      <button type="button" className="studio-primary" disabled={!plan.changed || !!candidate.error} onClick={() => onApply(plan.page, to)}>采用到{name[to]}布局</button>
    </footer>
  </WorkspaceDialog>;
}
