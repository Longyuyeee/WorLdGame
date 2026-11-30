import type { ProjectAssetUsage } from './project-asset-usages';
import { AssetUsageBrowser } from './AssetUsageList';
import { formatBytes } from './format-bytes';

export function AssetReplacementReview({ file, usages }: { file: File | null; usages: readonly ProjectAssetUsage[] }) {
  return <section className="asset-replacement-review" aria-label="替换影响范围">
    <aside className="asset-impact-summary" aria-label="替换前核对" tabIndex={0}>
      <h3>共 {usages.length} 处配置引用</h3>
      {file ? <dl><dt>新文件</dt><dd>{file.name}</dd><dd>{formatBytes(file.size)}</dd></dl> : <p>尚未选择替换文件。</p>}
      <p>返回后点击「更新此资源」，所有引用会一起改用新文件。</p>
      <small>素材 ID、用途和引用保留。画廊等自动收录内容也可能随文件更新。最近一次更新可在「素材引用与恢复」撤销。</small>
      {usages.some(row => row.label === '字体 · 自动字体候选') && <small>字体自动候选计入配置引用，具体字形以试玩为准。</small>}
    </aside>
    <AssetUsageBrowser usages={usages} />
  </section>;
}
