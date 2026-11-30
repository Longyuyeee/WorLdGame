import { useRef, useState, type ReactNode } from 'react';
import type { AssetUsageTarget, ProjectAssetUsage } from './project-asset-usages';
import { StudioIcon } from './studio-icon';

const USAGE_GROUPS: Record<AssetUsageTarget['kind'], string> = {
  story: '故事演出',
  appearance: '游戏界面与字体',
  production: '附加内容与语言',
  publication: '发布图标'
};
const PAGE_SIZE = 20;

export function AssetUsageBrowser({ usages, disabled = false, missing = false, onOpen, footerActions }: {
  usages: readonly ProjectAssetUsage[];
  disabled?: boolean;
  missing?: boolean;
  onOpen?: (target: AssetUsageTarget, assetId: string) => void;
  footerActions?: ReactNode;
}) {
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<AssetUsageTarget['kind'] | 'all'>('all');
  const [page, setPage] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const counts = new Map<AssetUsageTarget['kind'], number>();
  const normalizedQuery = query.normalize('NFKC').trim().toLowerCase();
  for (const usage of usages) {
    const kind = usage.target.kind;
    counts.set(kind, (counts.get(kind) ?? 0) + 1);
  }
  const selectedGroup = group !== 'all' && counts.has(group) ? group : 'all';
  const matching = usages.filter(usage => {
    if (selectedGroup !== 'all' && usage.target.kind !== selectedGroup) return false;
    const text = missing ? `${usage.label} ${usage.assetId}` : usage.label;
    return text.normalize('NFKC').toLowerCase().includes(normalizedQuery);
  });
  const availablePages = Math.max(1, Math.ceil(matching.length / PAGE_SIZE));
  const currentPage = Math.min(page, availablePages - 1);
  const shown = matching.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);
  const moveTo = (index: number, focusList = false) => {
    setPage(index);
    if (list.current) {
      list.current.scrollTop = 0;
      if (focusList) list.current.focus({ preventScroll: true });
    }
  };

  return <div className="asset-reference-browser">
    {(!missing || usages.length > 0) && <div className="asset-reference-toolbar" role="search" aria-label="查找素材引用">
      <label><StudioIcon name="search" /><input type="search" aria-label="搜索使用位置"
        placeholder={missing ? '搜索素材 ID 或使用位置' : '搜索页面名或步骤'}
        value={query} autoComplete="off" onChange={event => { setQuery(event.target.value); moveTo(0); }}
        onKeyDown={event => {
          if (event.key !== 'Escape' || !query || event.nativeEvent.isComposing || event.keyCode === 229) return;
          event.preventDefault();
          setQuery('');
          moveTo(0);
        }} /></label>
      <select aria-label="筛选使用范围" value={selectedGroup} onChange={event => { setGroup(event.target.value as typeof group); moveTo(0); }}>
        <option value="all">全部范围</option>
        {Object.entries(USAGE_GROUPS).map(([key, label]) => {
          const kind = key as AssetUsageTarget['kind'];
          const count = counts.get(kind);
          return count ? <option key={kind} value={kind}>{label} · {count}</option> : null;
        })}
      </select>
    </div>}
    <div ref={list} className="asset-reference-results" role="region" aria-label="引用位置清单" tabIndex={0}>
      {shown.length === 0 && <p className="asset-reference-empty">{
        usages.length ? '没有匹配的使用位置。' : missing ? '当前引用都能在素材库中找到对应素材。' : '尚未配置使用位置。'
      }</p>}
      {shown.map(usage => {
        const info = <>
          <span className="asset-reference-label">{usage.label}{missing && <small>{usage.assetId}</small>}</span>
          <span className="asset-reference-group" data-kind={usage.target.kind}>{USAGE_GROUPS[usage.target.kind]}</span>
        </>;
        return onOpen
          ? <button key={usage.key} className="asset-reference-row" type="button" aria-label={missing ? `缺失素材 ${usage.assetId} · ${usage.label}` : usage.label} disabled={disabled} onClick={() => onOpen(usage.target, usage.assetId)}>
            {info}<StudioIcon name="arrow" />
          </button>
          : <div key={usage.key} className="asset-reference-row">{info}</div>;
      })}
    </div>
    <footer className="asset-reference-footer">
      <output aria-live="polite">{matching.length === usages.length ? (missing ? '' : `${usages.length} 处引用`) : `${matching.length} / ${usages.length} 处`}</output>
      {availablePages > 1 && <nav aria-label="引用位置分页">
        <button type="button" disabled={currentPage === 0} onClick={() => moveTo(currentPage - 1, true)}>上一页</button>
        <span role="status">{currentPage + 1} / {availablePages} 页</span>
        <button type="button" disabled={currentPage === availablePages - 1} onClick={() => moveTo(currentPage + 1, true)}>下一页</button>
      </nav>}
      {footerActions && <div className="asset-reference-actions" role="group" aria-label="资源更新记录">{footerActions}</div>}
    </footer>
  </div>;
}
