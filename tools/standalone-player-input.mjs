import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

export async function readStandaloneGame(path) {
  const html = await readFile(path);
  const marker = Buffer.from('<script id="world-project" type="application/json">');
  const start = html.indexOf(marker);
  const end = start < 0 ? -1 : html.indexOf('</script>', start + marker.length);
  let payload;
  if (end >= 0) {
    try { payload = JSON.parse(html.toString('utf8', start + marker.length, end)); } catch { /* explain the input format below */ }
  }
  const manifest = payload?.project?.manifest;
  if (typeof manifest?.projectId !== 'string' || !manifest.projectId.trim()
    || typeof manifest.title !== 'string' || !manifest.title.trim() || !Array.isArray(payload.mediaAssets)
    || !/^<script>(?!\s*<\/script>)/.test(html.toString('utf8', end + 9, end + 45))
    || !html.subarray(-80).toString().trimEnd().endsWith('</script></body></html>')) {
    throw Error('请选择在「发布游戏 → 单文件 HTML」下载的完整游戏。工程 ZIP 和网页目录的 index.html 不能作为单文件游戏。');
  }
  const publication = manifest.preservedFields?.webPublication;
  const iconAsset = publication?.iconAssetId && payload.mediaAssets.find(item => item.assetId === publication.iconAssetId);
  const icon = iconAsset?.url?.startsWith('data:image/png;base64,') ? Buffer.from(iconAsset.url.slice(22), 'base64') : undefined;
  return { html, projectId: manifest.projectId, title: manifest.title, version: publication?.version || '1.0.0', icon };
}

export function androidGameId(projectId, release) {
  const id = createHash('sha256').update(projectId).digest('hex').slice(0, 24);
  return 'games.worldstudio.g' + id + (release ? '' : '.preview');
}
