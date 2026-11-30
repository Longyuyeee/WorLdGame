import { useMemo, useState } from 'react';
import { applyWebPlayerAppearance, defaultWebPlayerLayout, type CanonicalProject, type WebCustomPage, type WebPlayerAppearance, type WebPlayerSkin } from '@world-studio/project-domain';
import type { AssetLibraryReader } from './asset-library-card';
import { pageBorrowLayoutBlock, planCustomPageBorrow, suggestPageBorrowChoices, type PageBorrowChoices, type PageBorrowScope } from './custom-page-borrow';
import { componentLabel } from './layout-component-authoring';
import type { LayoutDevice } from './player-layout-edit';
import { PlayerSkinPreview } from './player-skin-preview';
import { WorkspaceDialog } from './WorkspaceDialog';
import './styles/custom-page-borrow.css';

const viewports = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 760 } };
const scopes = { layout: '只取布局', style: '只取样式', both: '布局与样式' } as const;

export function CustomPageBorrowDialog({ project, value, target, sources, reader, initialDevice, selectedComponentId, onClose, onApply }: {
  readonly project: CanonicalProject;
  readonly value: WebPlayerAppearance & { skin: WebPlayerSkin };
  readonly target: WebCustomPage;
  readonly sources: readonly [WebCustomPage, ...WebCustomPage[]];
  readonly reader: AssetLibraryReader | null;
  readonly initialDevice: LayoutDevice;
  readonly selectedComponentId: string;
  readonly onClose: () => void;
  readonly onApply: (page: WebCustomPage) => void;
}) {
  const [sourceId, setSourceId] = useState(sources[0].id);
  const [choices, setChoices] = useState<PageBorrowChoices>(() => suggestPageBorrowChoices(sources[0], target));
  const [withBackground, setWithBackground] = useState(false);
  const [comparison, setComparison] = useState<'current' | 'candidate'>('candidate');
  const [pane, setPane] = useState<'edit' | 'preview'>('edit');
  const [device, setDevice] = useState(initialDevice);
  const source = sources.find(page => page.id === sourceId) ?? sources[0];
  const plan = useMemo(() => planCustomPageBorrow(source, target, choices, withBackground), [source, target, choices, withBackground]);
  const candidate = useMemo(() => {
    if (plan.page === target) return { project, error: '' };
    const layout = value.skin.layout ?? defaultWebPlayerLayout();
    const pages = (layout.pages ?? []).map(page => page.id === target.id ? plan.page : page);
    try { return { project: applyWebPlayerAppearance(project, { ...value, skin: { ...value.skin, layout: { ...layout, pages } } }), error: '' }; }
    catch (error) { return { project: null, error: error instanceof Error ? error.message : String(error) }; }
  }, [plan.page, target, project, value]);
  const problem = plan.problems.values().next().value || candidate.error;
  const currentPreview = comparison === 'current';
  const preview = currentPreview ? project : candidate.project;
  const targetComponents = [...target.layout.components].sort((a, b) => Number(b.id === selectedComponentId) - Number(a.id === selectedComponentId));

  return <WorkspaceDialog title="从本作品取用页面布局" location={`目标页面 · ${target.name}`} className="custom-page-borrow-dialog"
    closeLabel="返回模板与复用" initialFocusLabel="来源页面" onClose={onClose}>
    <nav className="custom-page-borrow-tabs" aria-label="页面取用面板">
      <button type="button" aria-pressed={pane === 'edit'} onClick={() => setPane('edit')}>对应组件</button>
      <button type="button" aria-pressed={pane === 'preview'} onClick={() => setPane('preview')}>页面预览</button>
    </nav>
    <div className="custom-page-borrow-body" data-pane={pane}>
      <section className="custom-page-borrow-controls" aria-label="对应组件与取用范围">
        <label>来源页面<select aria-label="来源页面" value={source.id} onChange={event => {
          const next = sources.find(page => page.id === event.currentTarget.value);
          if (!next) return;
          setSourceId(next.id); setChoices(suggestPageBorrowChoices(next, target)); setWithBackground(false); setComparison('candidate');
        }}>{sources.map(page => <option key={page.id} value={page.id}>{page.name}</option>)}</select></label>
        <label className="custom-page-borrow-check"><input type="checkbox" checked={withBackground} onChange={event => {
          setWithBackground(event.currentTarget.checked); setComparison('candidate');
        }}/><span>取用页面背景与导航栏</span></label>
        <h3>目标组件</h3>
        {!target.layout.components.length && <p>当前页可取用页面背景与导航栏。添加组件后即可逐项对应。</p>}
        <ul className="custom-page-borrow-list">
          {targetComponents.map(current => {
            const name = componentLabel(current);
            const choice = choices[current.id];
            const compatible = source.layout.components.filter(component => component.kind === current.kind);
            const incoming = compatible.find(component => component.id === choice?.sourceId);
            const blocked = incoming ? pageBorrowLayoutBlock(source, target, incoming, current) : '';
            const warning = plan.problems.get(current.id);
            return <li key={current.id}><strong>{name}</strong><div className="custom-page-borrow-fields">
              <label>来源组件<select aria-label={`${name}的来源组件`} value={incoming?.id ?? ''} onChange={event => {
                const next = compatible.find(component => component.id === event.currentTarget.value);
                const updated = { ...choices };
                if (next) updated[current.id] = { sourceId: next.id, scope: pageBorrowLayoutBlock(source, target, next, current) ? 'style' : choice?.scope ?? 'layout' };
                else delete updated[current.id];
                setChoices(updated); setComparison('candidate');
              }}>
                <option value="">保留当前组件</option>
                {compatible.map(component => <option key={component.id} value={component.id}
                  disabled={Object.entries(choices).some(([id, row]) => id !== current.id && row.sourceId === component.id)}>{componentLabel(component)}</option>)}
              </select></label>
              <label>取用内容<select aria-label={`${name}的取用内容`} disabled={!incoming} value={choice?.scope ?? 'layout'} onChange={event => {
                if (!choice) return;
                setChoices({ ...choices, [current.id]: { ...choice, scope: event.currentTarget.value as PageBorrowScope } }); setComparison('candidate');
              }}>{Object.entries(scopes).map(([key, label]) => <option key={key} value={key} disabled={!!blocked && key !== 'style'}>{label}</option>)}</select></label>
            </div>
              {(warning || blocked || !compatible.length) && <small>{warning || blocked || '来源页没有同类组件。'}</small>}
              {!warning && incoming && choice?.scope !== 'style' && !!current.viewportRules?.length && <small>当前画幅规则仍会应用。</small>}
            </li>;
          })}
        </ul>
      </section>
      <section className="custom-page-borrow-stage" aria-label="目标页面预览">
        <div className="custom-page-borrow-stage-heading"><h3>目标页面预览</h3><div role="group" aria-label="比较页面版本">
          <button type="button" aria-pressed={currentPreview} onClick={() => setComparison('current')}>当前</button>
          <button type="button" aria-pressed={!currentPreview} onClick={() => setComparison('candidate')}>候选</button>
        </div></div>
        {preview && <PlayerSkinPreview project={preview} reader={reader} surface="menu" customPageId={target.id}
          comparisonViewport={viewports[device]} previewDevice={device} onPreviewDevice={setDevice} setSurface={() => undefined}
          previewLabel={currentPreview ? '当前页面' : '候选页面'} fixedSurface fitHeight hideStateExperiment/>}
      </section>
    </div>
    <footer className="custom-page-borrow-footer">
      <small role={problem ? 'alert' : 'status'}>{problem || (plan.changed || plan.backgroundChanged
        ? `${plan.changed} 个组件有改动${plan.backgroundChanged ? ' · 取用页面背景与导航栏' : ''}` : '选择要取用的布局或样式。')}</small>
      <button type="button" className="studio-primary" disabled={!!problem || plan.page === target} onClick={() => onApply(plan.page)}>采用到外观草稿</button>
    </footer>
  </WorkspaceDialog>;
}
