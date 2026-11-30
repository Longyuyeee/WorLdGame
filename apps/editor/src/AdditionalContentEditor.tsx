import { useId, useLayoutEffect, useMemo, useState } from 'react';
import type { CanonicalProject } from '@world-studio/project-domain';
import type { AssetIndex, AssetIndexEntry } from '@world-studio/project-persistence';
import { updateAdditionalContentCatalogOverride, type AdditionalContentCatalogOverridePatch } from '@world-studio/project-compiler';
import { createAdditionalContentAuthoringModel, type AdditionalContentAuthoringRow } from './additional-content-authoring';
import { AssetImagePreview, type AssetLibraryReader } from './asset-library-card';
import { productionLocationKey, type ProductionLocation } from './production-navigation';
import { ProductionEntryWorkspace } from './ProductionEntryWorkspace';
import { useProductionEntryView } from './production-view-state';
import { StudioIcon, type StudioIconName } from './studio-icon';

const labels = { gallery: 'CG 画廊', replay: '场景回想', music: '音乐室', ending: '结局' } as const;
const icons: Record<keyof typeof labels, StudioIconName> = { gallery: 'assets', replay: 'history', music: 'audio', ending: 'route' };
const filters = Object.entries(labels).map(([id, label]) => ({ id, label }));
const emptyByGroup = {
  '': '附加条目会随剧情生成。可以先在故事中编写结局，或添加使用图片和音乐的演出。',
  gallery: '在可到达的剧情中显示背景或立绘后，使用的图片会进入 CG 画廊。',
  replay: '写下相关结局后，对应场景会出现在场景回想。',
  music: '在可到达的剧情中播放背景音乐后，曲目会进入音乐室。',
  ending: '在故事中添加结局后，结局会出现在这里。',
};
const entryKey = (row: Pick<AdditionalContentAuthoringRow, 'catalog' | 'entryId'>) => `${row.catalog}:${row.entryId}`;

function AdditionalContentEntryForm({ row, covers, reader, onDirtyChange, onApply, onClose }: {
  row: AdditionalContentAuthoringRow;
  covers: readonly AssetIndexEntry[];
  reader: AssetLibraryReader | null;
  onDirtyChange: (dirty: boolean) => void;
  onApply: (patch: AdditionalContentCatalogOverridePatch) => void;
  onClose: () => void;
}) {
  const savedCover = row.override?.coverAssetId ?? '';
  const savedOrder = row.override?.order?.toString() ?? '';
  const savedReveal = row.override?.revealBeforeUnlock ?? false;
  const [title, setTitle] = useState(row.sourceTitle);
  const [coverId, setCoverId] = useState(savedCover);
  const [order, setOrder] = useState(savedOrder);
  const [reveal, setReveal] = useState(savedReveal);
  const [previewUnlocked, setPreviewUnlocked] = useState(true);
  const orderHelp = useId();
  const nextTitle = title.trim();
  const nextOrder = order.trim();
  const titleChanged = nextTitle !== row.sourceTitle.trim() && (nextTitle !== '' || !!row.override?.title);
  const orderChanged = nextOrder !== savedOrder;
  const orderValid = !orderChanged || nextOrder === '' || /^-?\d+$/u.test(nextOrder) && Math.abs(Number(nextOrder)) <= 10000;
  const dirty = titleChanged || coverId !== savedCover || orderChanged || reveal !== savedReveal;
  useLayoutEffect(() => { onDirtyChange(dirty); }, [dirty, onDirtyChange]);
  useLayoutEffect(() => () => onDirtyChange(false), [onDirtyChange]);

  const previewCoverId = coverId || (row.catalog === 'gallery' ? row.entryId : '');
  const showPreviewContent = previewUnlocked || reveal;
  const cover = showPreviewContent ? covers.find(asset => asset.assetId === previewCoverId) : undefined;
  return <form className="collections-entry-form" onSubmit={event => {
    event.preventDefault();
    if (!dirty || !orderValid) return;
    onApply({
      ...(titleChanged ? { title: nextTitle || undefined } : {}),
      coverAssetId: coverId || undefined,
      ...(orderChanged ? { order: nextOrder === '' ? undefined : Number(nextOrder) } : {}),
      revealBeforeUnlock: reveal,
    });
    onClose();
  }}>
    <div className="collections-editor-body">
      <div className="collections-fields">
        <label>玩家显示名称<input aria-label={`${row.entryId} 的玩家显示名称`} value={title} placeholder="留空使用原名称" onChange={event => setTitle(event.target.value)} /></label>
        <div className="collections-field-pair">
          <label>封面图片<select aria-label={`${row.entryId} 的封面`} data-production-location={productionLocationKey({ section: 'collections', catalog: row.catalog, entryId: row.entryId })}
            value={coverId} onChange={event => setCoverId(event.target.value)}>
            <option value="">{row.catalog === 'gallery' ? '自动使用原图' : '不设置封面'}</option>
            {coverId && !covers.some(asset => asset.assetId === coverId) && <option value={coverId}>封面文件已缺失</option>}
            {covers.map(asset => <option key={asset.assetId} value={asset.assetId}>{asset.displayName}</option>)}
          </select></label>
          <label>显示顺序<input aria-label={`${row.entryId} 的显示顺序`} inputMode="decimal" value={order} placeholder="自动"
            aria-invalid={!orderValid || undefined} aria-describedby={orderHelp} onChange={event => setOrder(event.target.value)} /></label>
        </div>
        <small id={orderHelp} className="collections-order-help" data-invalid={!orderValid} role={orderValid ? undefined : 'alert'}>−10000 至 10000 的整数，留空自动排序。</small>
        <label className="production-entry__check"><input aria-label={`${row.entryId} 解锁前显示标题`} type="checkbox" checked={reveal} onChange={event => setReveal(event.target.checked)} />解锁前显示标题和封面</label>
      </div>
      <section className="collections-entry-preview" aria-label="条目预览">
        <nav className="collections-preview-switch" aria-label="预览解锁状态">
          <button type="button" aria-pressed={!previewUnlocked} onClick={() => setPreviewUnlocked(false)}>解锁前</button>
          <button type="button" aria-pressed={previewUnlocked} onClick={() => setPreviewUnlocked(true)}>解锁后</button>
        </nav>
        <div className="collections-preview-card">
          {cover ? <AssetImagePreview key={cover.assetId} entry={cover} reader={reader} compact /> : <div className="collections-entry-placeholder">
            <StudioIcon name={icons[row.catalog]} /><small>{!showPreviewContent ? '封面隐藏' : previewCoverId ? '封面文件已缺失' : '无封面'}</small>
          </div>}
          <div className="collections-preview-caption"><strong>{showPreviewContent ? nextTitle || (titleChanged ? '使用原名称' : row.sourceTitle) : '未解锁'}</strong>
            <small>{previewUnlocked ? '玩家可查看条目' : reveal ? '标题和封面可见，条目尚未解锁' : '标题和封面在解锁后显示'}</small>
          </div>
        </div>
      </section>
    </div>
    <footer className="collections-editor-actions">
      {dirty && <small>未应用</small>}
      <button type="button" onClick={onClose}>{dirty ? '放弃修改' : '取消'}</button>
      <button type="submit" className="studio-primary" disabled={!dirty || !orderValid}>应用修改</button>
    </footer>
  </form>;
}

export function AdditionalContentEditor({ project, index, location, reader, onChange, onDraftChange }: {
  project: CanonicalProject;
  index: AssetIndex;
  location?: ProductionLocation | undefined;
  reader: AssetLibraryReader | null;
  onChange(project: CanonicalProject): void;
  onDraftChange(dirty: boolean): void;
}) {
  const model = useMemo(() => createAdditionalContentAuthoringModel(project), [project]);
  const [view, setView] = useProductionEntryView(project.manifest.projectId, 'collections');
  const [dirty, setDirty] = useState(false);
  useLayoutEffect(() => { onDraftChange(dirty); }, [dirty, onDraftChange]);
  useLayoutEffect(() => () => onDraftChange(false), [onDraftChange]);
  const selectedId = view.selectedId;
  const setSelectedId = (id: string | null) => setView(previous => ({ ...previous, selectedId: id }));
  const target = location?.section === 'collections' ? location : undefined;
  useLayoutEffect(() => { if (target) setSelectedId(entryKey(target)); }, [target]);
  const row = model.rows.find(entry => entryKey(entry) === selectedId);
  const covers = index.assets.filter(asset => asset.source.mimeType.startsWith('image/'));
  const coverIds = new Set(covers.map(asset => asset.assetId));
  const entries = model.rows.map(entry => ({
    id: entryKey(entry), title: entry.sourceTitle, subtitle: labels[entry.catalog], group: entry.catalog, icon: icons[entry.catalog],
    badge: entry.coverAssetId ? coverIds.has(entry.coverAssetId) ? '已设置封面' : '封面缺失' : '未设置封面', search: entry.entryId
  }));
  return <section className="additional-content-authoring" aria-labelledby="additional-content-authoring-title">
    <div className="production-table__heading">
      <h3 id="additional-content-authoring-title">附加内容展示</h3>
      <span>{model.rows.length} 项由剧情自动生成 · {model.missingCoverCount} 项缺少缩略图</span>
    </div>
    {model.error ? <p role="status">{model.error}</p> : <ProductionEntryWorkspace label="附加内容" alwaysDialog entries={entries}
      selectedId={selectedId} onSelect={setSelectedId} request={target} view={view} disabled={dirty}
      blockedReason="请先应用或放弃当前条目的修改" emptyByGroup={emptyByGroup}
      onViewChange={patch => setView(previous => ({ ...previous, ...patch }))} filters={filters}>
      {close => row && <AdditionalContentEntryForm key={entryKey(row)} row={row} covers={covers} reader={reader}
        onDirtyChange={setDirty} onClose={close} onApply={patch => onChange(updateAdditionalContentCatalogOverride(project, row.catalog, row.entryId, patch))} />}
    </ProductionEntryWorkspace>}
  </section>;
}
