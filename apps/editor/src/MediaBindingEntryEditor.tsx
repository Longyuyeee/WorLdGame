import { useLayoutEffect, useMemo, useState } from 'react';
import type { CanonicalProject } from '@world-studio/project-domain';
import type { AssetIndex } from '@world-studio/project-persistence';
import { bindLocalizationVisualAsset, bindLocalizationVoiceAsset, createLocalizationMediaProductionModel, type LocalizationMediaReviewStatus } from './localization-media-production';
import { productionLocationKey, type ProductionLocation } from './production-navigation';
import { ProductionEntryWorkspace } from './ProductionEntryWorkspace';
import { useProductionEntryView } from './production-view-state';
import { productionTextPositions } from './production-text-order';
import { LocalizationEntryDetails } from './LocalizationDialogs';

const labels: Record<LocalizationMediaReviewStatus, string> = { missing: '未绑定', draft: '草稿', reviewed: '已审阅', locked: '已锁定' };
export function MediaBindingEntryEditor({ project, index, locale, kind, location, ready, drafts, dirty, onDraft, onChange }: {
  project: CanonicalProject; index: AssetIndex; locale: string; kind: 'voice' | 'visual'; location?: ProductionLocation | undefined;
  ready: boolean; drafts: Readonly<Record<string, string>>; dirty: boolean; onDraft(key: string, value: string | null): void; onChange(project: CanonicalProject): void;
}) {
  const model = useMemo(() => createLocalizationMediaProductionModel(project, index, locale), [project, index, locale]);
  const positions = useMemo(() => productionTextPositions(project), [project.scenes, project.scripts]);
  const [view, setView] = useProductionEntryView(project.manifest.projectId, `${kind}:${locale}`);
  const [message, setMessage] = useState('');
  const selectedId = view.selectedId;
  const setSelectedId = (id: string | null) => setView(previous => ({ ...previous, selectedId: id }));
  const request = location?.section === 'localization' && location.binding === kind && location.locale === locale ? location : undefined;
  useLayoutEffect(() => { if (request) setSelectedId(request.entryId); }, [request]);
  const voice = kind === 'voice' ? model.voiceRows.find(row => row.textId === selectedId) : undefined;
  const visual = kind === 'visual' ? model.visualRows.find(row => row.baseAssetId === selectedId) : undefined;
  const row = voice ?? visual;
  const key = `${locale}:${kind}:${selectedId}`;
  const selected = drafts[key] ?? row?.assetId ?? '';
  const pending = !!row && selected !== (row.assetId ?? '');
  const candidates = kind === 'voice' ? model.audioCandidates : (model.visualCandidates[visual?.kind ?? ''] ?? []).filter(asset => asset.assetId !== selectedId);
  const bind = (assetId: string | null, status: Exclude<LocalizationMediaReviewStatus, 'missing'> = 'draft') => {
    if (!selectedId) return;
    onChange(kind === 'voice' ? bindLocalizationVoiceAsset(project, selectedId, locale, assetId, status) : bindLocalizationVisualAsset(project, selectedId, locale, assetId, status));
    onDraft(key, null); setMessage(assetId ? '绑定已应用到工程。请在试玩中核对内容，并在确认后标记已审阅。' : '已解除绑定，可以重新选择文件。');
  };
  if (kind === 'visual' && locale === project.manifest.defaultLocale) return <div className="localization-language-empty"><p>源语言使用原素材。切换到目标语言后，可以设置对应的语言图片或视频。</p></div>;
  const entryRows = kind === 'voice' ? [...model.voiceRows].sort((a, b) => (positions.get(a.textId)?.order ?? Infinity) - (positions.get(b.textId)?.order ?? Infinity)).map(entry => ({ id: entry.textId, title: entry.sourceText, editorTitle: '台词配音', subtitle: positions.get(entry.textId)?.sceneTitle ?? '配音台词', badge: labels[entry.status], group: entry.status, search: entry.textId, icon: 'audio' as const })) : model.visualRows.map(entry => ({ id: entry.baseAssetId, title: entry.displayName, subtitle: '图片与视频', badge: labels[entry.status], group: entry.status, search: entry.baseAssetId, icon: 'assets' as const }));
  const fieldLabel = `${selectedId} 的 ${locale} ${kind === 'voice' ? '配音资源' : '语言资源'}`;
  return <ProductionEntryWorkspace alwaysDialog label={kind === 'voice' ? '配音' : '语言画面'} entries={entryRows} selectedId={selectedId} onSelect={id => { setSelectedId(id); setMessage(''); }} disabled={dirty} request={request} view={view} onViewChange={patch => setView(previous => ({ ...previous, ...patch }))} filters={Object.entries(labels).map(([id, label]) => ({ id, label }))}>
    {row && <div className="production-entry__fields">
      {voice && <div className="localization-text-pair">
        <div className="localization-source-text">
          <span>{locale === project.manifest.defaultLocale ? '配音台词' : '原文'}</span>
          <blockquote>{voice.sourceText}</blockquote>
        </div>
        {locale !== project.manifest.defaultLocale && <div className="localization-source-text">
          <span>{locale} 台词</span>
          <blockquote>{voice.localizedText || '译文尚未填写'}</blockquote>
        </div>}
      </div>}
      <label>{kind === 'voice' ? '配音文件' : '语言图片或视频'}<select aria-label={fieldLabel} data-production-location={productionLocationKey({ section: 'localization', locale, binding: kind, entryId: selectedId! })} value={selected} onChange={event => onDraft(key, event.target.value)}><option value="">未绑定</option>{row.assetId && !candidates.some(asset => asset.assetId === row.assetId) && <option value={row.assetId}>原绑定文件不可用，请重新选择</option>}{candidates.map(asset => <option key={asset.assetId} value={asset.assetId}>{asset.displayName}</option>)}</select></label>
      {!candidates.length && <small>还没有可选的已检查文件。请先导入{kind === 'voice' ? '音频' : '同类型图片或视频'}素材。</small>}
      <div className="production-entry__actions"><button type="button" className="studio-primary" disabled={!ready || !selected || !pending} aria-label={`绑定 ${selectedId} 的 ${locale} ${kind === 'voice' ? '配音' : '资源'}`} onClick={() => bind(selected)}>绑定/替换</button>{pending && <button type="button" onClick={() => onDraft(key, null)}>放弃选择</button>}{row.assetId && !pending && <button type="button" disabled={!ready} onClick={() => bind(null)}>解除绑定</button>}</div>
      {pending && <small role="status">当前文件选择尚未绑定。请先绑定或放弃选择。</small>}
      <div className="localization-entry-tools">
        <label>审阅状态<select aria-label={`${selectedId} 的 ${locale} ${kind === 'voice' ? '配音状态' : '语言资源状态'}`} value={row.status === 'missing' ? 'draft' : row.status} disabled={!ready || !row.assetAvailable || pending} onChange={event => bind(row.assetId, event.target.value as 'draft' | 'reviewed' | 'locked')}><option value="draft">草稿</option><option value="reviewed">已审阅</option><option value="locked">已锁定</option></select></label>
        <LocalizationEntryDetails title="内部标识与绑定信息"><span>条目 ID</span><code>{selectedId}</code>{row.assetId && <><span>素材 ID</span><code>{row.assetId}</code></>}</LocalizationEntryDetails>
      </div>
      {message && <p role="status">{message}</p>}
    </div>}
  </ProductionEntryWorkspace>;
}
