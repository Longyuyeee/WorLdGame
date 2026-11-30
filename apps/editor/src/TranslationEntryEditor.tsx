import { useMemo } from 'react';
import type { CanonicalProject } from '@world-studio/project-domain';
import { localizationTranslations, updateLocalizationTranslation, type LocalizationReviewStatus } from './localization-production';
import { ProductionEntryWorkspace } from './ProductionEntryWorkspace';
import { useProductionEntryView } from './production-view-state';
import { productionTextPositions } from './production-text-order';
import { LocalizationEntryDetails } from './LocalizationDialogs';

const statusLabel: Record<LocalizationReviewStatus, string> = { missing: '缺失', draft: '草稿', reviewed: '已审阅', outdated: '已过期', locked: '已锁定' };
const kinds = { narration: '旁白', dialogue: '对白', 'choice-prompt': '选择提示', 'choice-option': '选项', ending: '结局名称', 'gallery-title': '画廊名称', 'music-title': '音乐名称', 'replay-title': '回想名称' };
export function TranslationEntryEditor({ project, locale, onChange }: { project: CanonicalProject; locale: string; onChange(project: CanonicalProject): void }) {
  const positions = useMemo(() => productionTextPositions(project), [project.scenes, project.scripts]);
  const entries = useMemo(() => [...localizationTranslations(project, locale)].sort((a, b) => (positions.get(a.key)?.order ?? Infinity) - (positions.get(b.key)?.order ?? Infinity)), [project, locale, positions]);
  const [view, setView] = useProductionEntryView(project.manifest.projectId, `translation:${locale}`);
  const selectedId = view.selectedId, setSelectedId = (id: string | null) => setView(previous => ({ ...previous, selectedId: id }));
  const entry = entries.find(row => row.key === selectedId);
  const sceneNames = new Map(project.scenes.map(scene => [scene.id, scene.title]));
  return <ProductionEntryWorkspace alwaysDialog label="翻译" entries={entries.map(row => ({ id: row.key, title: row.sourceText || '未命名文本', editorTitle: `${kinds[row.kind]}翻译`, subtitle: sceneNames.get(row.sceneId) ?? '附加内容', badge: statusLabel[row.status], group: row.status, search: `${row.key}\n${row.translation}`, icon: 'write' }))} selectedId={selectedId} onSelect={setSelectedId} view={view} onViewChange={patch => setView(previous => ({ ...previous, ...patch }))} filters={Object.entries(statusLabel).map(([id, label]) => ({ id, label }))}>
    {entry && <div className="production-entry__fields">
      <div className="localization-text-pair">
        <div className="localization-source-text">
          <span>原文</span>
          <blockquote tabIndex={0} aria-label="原文">{entry.sourceText}</blockquote>
        </div>
        <label>{locale} 翻译<textarea aria-label={`${entry.key} 的 ${locale} 翻译`} value={entry.translation} disabled={entry.status === 'locked'} onChange={event => onChange(updateLocalizationTranslation(project, locale, entry.key, event.target.value, 'draft'))} /></label>
      </div>
      <div className="localization-entry-tools">
        <label>审阅状态<select aria-label={`${entry.key} 的状态`} value={entry.status === 'missing' || entry.status === 'outdated' ? 'draft' : entry.status} disabled={!entry.translation.trim()} onChange={event => onChange(updateLocalizationTranslation(project, locale, entry.key, entry.translation, event.target.value as 'draft' | 'reviewed' | 'locked'))}><option value="draft">草稿</option><option value="reviewed">已审阅</option><option value="locked">已锁定</option></select></label>
        {(entry.status === 'missing' || entry.status === 'outdated') && <span className="localization-review-status" data-status={entry.status}>{statusLabel[entry.status]}</span>}
        <LocalizationEntryDetails title="文本来源与内部标识"><p>{sceneNames.get(entry.sceneId) ?? '附加内容'} · {kinds[entry.kind]}</p><code>{entry.key}</code></LocalizationEntryDetails>
      </div>
      {entry.status === 'locked' && <small>这项翻译已锁定。将审阅状态改为草稿后可以编辑。</small>}
      {entry.status === 'outdated' && <small>源文已经变化，请核对译文后再标记已审阅。</small>}
    </div>}
  </ProductionEntryWorkspace>;
}
