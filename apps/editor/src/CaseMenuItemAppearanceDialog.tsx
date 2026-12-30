import { useState, type CSSProperties } from 'react';
import { INVESTIGATION_MENU_ITEM_SUBTITLE_LIMIT, readInvestigationMenuItemAppearance, type InvestigationMenuItemAppearance } from '@world-studio/project-domain';
import type { CaseRecipe } from './interactive-case';
import { WorkspaceDialog } from './WorkspaceDialog';

const defaultItem: InvestigationMenuItemAppearance = { subtitle: '', accent: '', fullWidth: false };

export function CaseMenuItemAppearanceDialog({ kind, label, look, value, onApply, onClose }: {
  kind: 'move' | 'talk';
  label: string;
  look: CaseRecipe['look'];
  value?: InvestigationMenuItemAppearance | undefined;
  onApply: (value: InvestigationMenuItemAppearance | undefined) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(value ?? defaultItem);
  const appearance = readInvestigationMenuItemAppearance(draft);
  const hasEdits = !!(draft.subtitle || draft.accent || draft.fullWidth);
  const cards = look.locationPanels?.[kind]?.layout === 'cards';
  const defaultAccent = look.custom ? look.accent : '#d6b77e';
  const colors = look.custom ? {
    '--menu-preview-panel': look.panel,
    '--menu-preview-ink': look.ink,
    '--menu-preview-accent': look.accent,
  } as CSSProperties : undefined;

  return <WorkspaceDialog title={kind === 'move' ? '目的地卡片' : '话题卡片'} location={label}
    className="testimony-chapter-dialog case-menu-appearance-dialog" onClose={onClose}
    footer={<footer className="testimony-footer">
      <button type="button" disabled={!hasEdits} onClick={() => setDraft(defaultItem)}>恢复默认</button>
      <div className="case-actions">
        <button type="button" onClick={onClose}>取消</button>
        <button type="button" className="studio-primary" disabled={!appearance}
          onClick={() => onApply(appearance && (appearance.subtitle || appearance.accent || appearance.fullWidth) ? appearance : undefined)}>
          采用卡片设置
        </button>
      </div>
    </footer>}>
    <div className="testimony-body case-menu-appearance-body">
      <div className="case-menu-appearance-fields">
        <label>选项说明
          <input aria-label="选项说明" maxLength={INVESTIGATION_MENU_ITEM_SUBTITLE_LIMIT} value={draft.subtitle}
            onChange={event => setDraft({ ...draft, subtitle: event.currentTarget.value })} />
          <small>解锁后显示。锁定时沿用原有的解锁提示。</small>
        </label>
        <div className="case-actions">
          <label className="testimony-check">
            <input type="checkbox" checked={!!draft.accent}
              onChange={event => setDraft({ ...draft, accent: event.currentTarget.checked ? defaultAccent : '' })} />使用独立强调色
          </label>
          <input aria-label="条目强调色" type="color" disabled={!draft.accent} value={draft.accent || defaultAccent}
            onChange={event => setDraft({ ...draft, accent: event.currentTarget.value })} />
        </div>
        <label className="testimony-check">
          <input type="checkbox" checked={draft.fullWidth}
            onChange={event => setDraft({ ...draft, fullWidth: event.currentTarget.checked })} />宽屏双栏时独占一行
        </label>
        {!cards && <small>当前菜单为纵向列表。切换到双栏卡片后，宽屏会按这里设置排版。</small>}
      </div>
      <figure className="case-menu-look-preview" style={colors}>
        <figcaption>解锁后的显示效果</figcaption>
        <div className="case-menu-look-surface" aria-hidden="true">
          <div className="case-menu-look-options" data-layout={cards ? 'cards' : 'list'}>
            <span data-full-width={draft.fullWidth || undefined} data-item-accent={!!draft.accent || undefined}
              style={draft.accent ? { '--menu-item-accent': draft.accent } as CSSProperties : undefined}>
              {label}{draft.subtitle.trim() && <small>{draft.subtitle.trim()}</small>}
            </span>
          </div>
        </div>
      </figure>
    </div>
  </WorkspaceDialog>;
}
