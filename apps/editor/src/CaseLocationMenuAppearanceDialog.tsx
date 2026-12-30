import { useState, type CSSProperties } from 'react';
import { DEFAULT_INVESTIGATION_MENU_APPEARANCE, readInvestigationMenuAppearance, type InvestigationMenuAppearance } from '@world-studio/project-domain';
import type { CaseRecipe } from './interactive-case';
import { WorkspaceDialog } from './WorkspaceDialog';

type MenuAppearances = NonNullable<CaseRecipe['look']['locationPanels']>;
const defaultLook = DEFAULT_INVESTIGATION_MENU_APPEARANCE;

export function CaseLocationMenuAppearanceDialog({ recipe, onApply, onClose }: {
  recipe: CaseRecipe;
  onApply: (value: MenuAppearances | undefined) => void;
  onClose: () => void;
}) {
  const [kind, setKind] = useState<'move' | 'talk'>('move');
  const [draft, setDraft] = useState<MenuAppearances>(recipe.look.locationPanels ?? {});
  const current = draft[kind] ?? defaultLook;
  const edit = (patch: Partial<InvestigationMenuAppearance>) =>
    setDraft({ ...draft, [kind]: { ...current, ...patch } });
  const fallbackTitle = kind === 'move' ? recipe.look.locationMenu?.label || '换地点'
    : recipe.places.find(place => place.conversation)?.conversation?.label || '交谈';
  const hints = kind === 'move'
    ? { open: '营业厅', locked: '封存室', reason: '需要交班登记簿' }
    : { open: '交班时间', locked: '值班钥匙', reason: '先找到值班钥匙' };
  const valid = Object.values(draft).every(value => !!readInvestigationMenuAppearance(value));
  const colors = recipe.look.custom ? {
    '--menu-preview-panel': recipe.look.panel,
    '--menu-preview-ink': recipe.look.ink,
    '--menu-preview-accent': recipe.look.accent,
  } as CSSProperties : undefined;

  return <WorkspaceDialog title="现场菜单外观" location={recipe.title}
    className="testimony-chapter-dialog case-menu-appearance-dialog" onClose={onClose}
    footer={<footer className="testimony-footer">
      <button type="button" disabled={!draft[kind]} onClick={() => {
        const next = { ...draft };
        delete next[kind];
        setDraft(next);
      }}>恢复当前菜单默认</button>
      <div className="case-actions">
        <button type="button" onClick={onClose}>取消</button>
        <button type="button" className="studio-primary" disabled={!valid} onClick={() => {
          const next: MenuAppearances = {};
          for (const name of ['move', 'talk'] as const) {
            const value = readInvestigationMenuAppearance(draft[name]);
            if (value && (value.layout !== 'list' || value.title || value.closeLabel || !value.showLocation))
              next[name] = value;
          }
          onApply(Object.keys(next).length ? next : undefined);
        }}>采用菜单外观</button>
      </div>
    </footer>}>
    <div className="testimony-tabs" role="group" aria-label="正在编辑的现场菜单">
      <button type="button" aria-pressed={kind === 'move'} onClick={() => setKind('move')}>移动菜单</button>
      <button type="button" aria-pressed={kind === 'talk'} onClick={() => setKind('talk')}>交谈菜单</button>
    </div>
    <div className="testimony-body case-menu-appearance-body">
      <div className="case-menu-appearance-fields">
        <label>选项排布
          <select aria-label="选项排布" value={current.layout}
            onChange={event => edit({ layout: event.currentTarget.value === 'cards' ? 'cards' : 'list' })}>
            <option value="list">纵向列表</option>
            <option value="cards">双栏卡片（窄屏单列）</option>
          </select>
        </label>
        <label>弹窗标题
          <input aria-label="弹窗标题" maxLength={48} value={current.title} placeholder={fallbackTitle}
            onChange={event => edit({ title: event.currentTarget.value })} />
        </label>
        <label>关闭按钮文字
          <input aria-label="关闭按钮文字" maxLength={48} value={current.closeLabel} placeholder="返回现场"
            onChange={event => edit({ closeLabel: event.currentTarget.value })} />
        </label>
        <label className="testimony-check">
          <input type="checkbox" checked={current.showLocation}
            onChange={event => edit({ showLocation: event.currentTarget.checked })} />显示当前位置
        </label>
        <small>留空时沿用原文案。卡片和列表都保留锁定原因与已交谈状态。</small>
        {!valid && <p role="alert">标题和按钮文字须为 48 字以内的单行文字。</p>}
      </div>
      <figure className="case-menu-look-preview" style={colors}>
        <figcaption>版式预览</figcaption>
        <div className="case-menu-look-surface" aria-hidden="true">
          <div className="case-menu-look-header">
            <strong>{current.title.trim() || fallbackTitle}</strong>
            <span>{current.closeLabel.trim() || '返回现场'}</span>
          </div>
          {current.showLocation && <small>当前位置 · 值班室</small>}
          <div className="case-menu-look-options" data-layout={current.layout}>
            <span>{hints.open}{kind === 'talk' && <small>已交谈</small>}</span>
            <span data-locked>{hints.locked}<small>{hints.reason} · 未解锁</small></span>
          </div>
          {kind === 'move' && <span className="case-menu-look-back">返回地点选择</span>}
        </div>
      </figure>
    </div>
  </WorkspaceDialog>;
}
