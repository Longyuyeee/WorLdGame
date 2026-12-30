import { useState } from 'react';
import { gameplaySurfaces, WEB_ADDITIONAL_LAYOUT_LABELS, WEB_PLAYER_SCREEN_LABELS, type GameplaySurface, type WebCustomPage } from '@world-studio/project-domain';
import type { SkinPreviewSurface } from './player-skin-preview';
import { StudioIcon, type StudioIconName } from './studio-icon';
import { WorkspaceDialog } from './WorkspaceDialog';

export type PageWorkbenchTarget = { readonly kind: 'builtin'; readonly surface: SkinPreviewSurface }
  | { readonly kind: 'gameplay'; readonly surface: GameplaySurface }
  | { readonly kind: 'route-map' }
  | { readonly kind: 'custom'; readonly pageId?: string };

interface PageCard { readonly label: string; readonly icon: StudioIconName; readonly target: PageWorkbenchTarget }
const surfaceIcons: Partial<Record<SkinPreviewSurface, StudioIconName>> = {
  title: 'appearance', reading: 'story', choice: 'route', menu: 'script', history: 'history', preferences: 'settings',
  gallery: 'assets', music: 'audio', replay: 'history', ending: 'checks', endings: 'checks',
};

function builtIn(surface: SkinPreviewSurface, label: string): PageCard {
  return { label, icon: surfaceIcons[surface] ?? 'folder', target: { kind: 'builtin', surface } };
}

const basicGroups = [
  { name: '主流程', cards: [builtIn('title', '标题画面'), builtIn('reading', '阅读对白'), builtIn('choice', '分支选项')] },
  { name: '系统页面', cards: (Object.keys(WEB_PLAYER_SCREEN_LABELS) as (keyof typeof WEB_PLAYER_SCREEN_LABELS)[])
    .filter(id => id !== 'additional').map(id => builtIn(id, WEB_PLAYER_SCREEN_LABELS[id]))
    .concat({ label: '剧情路线图', icon: 'route', target: { kind: 'route-map' } }) },
  { name: '收藏页面', cards: (Object.keys(WEB_ADDITIONAL_LAYOUT_LABELS) as (keyof typeof WEB_ADDITIONAL_LAYOUT_LABELS)[])
    .map(id => builtIn(id, WEB_ADDITIONAL_LAYOUT_LABELS[id])) },
  { name: '玩法页面', cards: Object.entries(gameplaySurfaces).map(([surface, label]): PageCard => ({
    label, icon: surface === 'itemBook' ? 'assets' : 'route',
    target: { kind: 'gameplay', surface: surface as GameplaySurface },
  })) },
];

const targetKey = (target: PageWorkbenchTarget) => target.kind === 'custom' ? `custom:${target.pageId ?? ''}` :
  target.kind === 'route-map' ? target.kind : `${target.kind}:${target.surface}`;

export function PageWorkbenchSwitcher({ pages, current, onChoose, onClose }: {
  readonly pages: readonly WebCustomPage[];
  readonly current: PageWorkbenchTarget | undefined;
  readonly onChoose: (target: PageWorkbenchTarget) => void;
  readonly onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const normalize = (text: string) => text.normalize('NFKC').toLowerCase().trim();
  const custom: PageCard[] = pages.map(page => ({ label: page.name, icon: 'write', target: { kind: 'custom', pageId: page.id } }));
  custom.push({ label: '管理自定义页面', icon: 'plus', target: { kind: 'custom' } });
  const groups = [...basicGroups, { name: '自定义页面', cards: custom }].map(group => ({ ...group,
    cards: group.cards.filter(card => normalize(`${card.label} ${group.name}`).includes(normalize(query))),
  })).filter(group => group.cards.length);
  const active = current && targetKey(current);

  return <WorkspaceDialog title="页面工作台" className="page-workbench-switcher" initialFocusLabel="查找页面" onClose={onClose}>
    <div className="page-workbench-directory">
      <label>查找页面<input aria-label="查找页面" type="search" placeholder="输入页面名称" value={query} onChange={event => setQuery(event.target.value)}
        onKeyDown={event => {
          if (event.key === 'Escape' && query) { event.preventDefault(); event.stopPropagation(); setQuery(''); }
          if (event.key === 'Enter' && !event.nativeEvent.isComposing && groups.reduce((count, group) => count + group.cards.length, 0) === 1) {
            event.preventDefault();event.stopPropagation();onChoose(groups[0]!.cards[0]!.target);
          }
        }}/></label>
      {groups.length === 0 && <p role="status">没有找到这个页面。</p>}
      {groups.map(group => <section key={group.name} aria-label={group.name}>
        <h3>{group.name}</h3>
        <div className="page-workbench-cards">{group.cards.map(card => {
          const key = targetKey(card.target);
          return <button type="button" key={key} aria-current={active === key ? 'page' : undefined} onClick={() => onChoose(card.target)}>
            <StudioIcon name={card.icon}/><span>{card.label}</span>
          </button>;
        })}</div>
      </section>)}
    </div>
    <footer><small>选择一个页面，打开对应的预览和布局。</small></footer>
  </WorkspaceDialog>;
}
