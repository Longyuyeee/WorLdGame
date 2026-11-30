import { useState } from 'react';
import type { RecentProject } from '@world-studio/project-domain';
import { StudioIcon } from './studio-icon';

export function ProjectArchiveList({ items, query, busy, onRestore }: { items: readonly RecentProject[]; query: string; busy: boolean; onRestore(item: RecentProject): void }) {
  const [limit, setLimit] = useState(12);
  const filtered = items.filter(item => item.title.toLocaleLowerCase().includes(query.toLocaleLowerCase()));
  return <div className="home-archive-list">
    <p>恢复后可在「我的项目」重新打开工程。</p>
    {!filtered.length ? <div className="home-archive-empty">{query ? `没有找到“${query}”。` : '还没有归档入口。可以从项目卡片右上角的更多菜单归档。'}</div> : <ul aria-label="归档项目">{filtered.slice(0, limit).map(item => <li key={item.reference.referenceId}>
      <span className="home-archive-list__icon"><StudioIcon name="folder" /></span><div><strong>{item.title}</strong><small>{item.reference.hostKind === 'web-file-system' ? '本地目录' : '本机项目'} · 最近打开 {new Date(item.lastOpenedAtMs).toLocaleDateString()} · {item.reference.displayLocation}</small></div>
      <button type="button" disabled={busy} aria-label={`恢复项目：${item.title}`} onClick={() => onRestore(item)}>恢复到我的项目<StudioIcon name="arrow" /></button>
    </li>)}</ul>}
    {filtered.length > limit && <button type="button" className="home-archive-more" disabled={busy} onClick={() => setLimit(value => value + 12)}>再显示12个 · 剩余{filtered.length - limit}个</button>}
  </div>;
}
