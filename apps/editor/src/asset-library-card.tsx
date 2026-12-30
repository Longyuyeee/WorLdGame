import { useEffect, useRef, useState } from "react";
import { type AssetIndexEntry, type AssetKind, type BlobDigest } from "@world-studio/project-persistence";
import { browserBlobDigest } from './browser-blob-digest';
import { assetInspectionPassed } from "./production-workspace";
import { AssetAudioPreview } from './asset-audio-preview';
import { StudioIcon } from './studio-icon';
import './styles/asset-usage.css';

export interface AssetLibraryReader { read(digest: BlobDigest): Promise<Uint8Array | null>; }
export const ASSET_KIND_LABELS: Record<AssetKind, string> = {
  background: "背景", character: "角色立绘", cg: "CG", audio: "音频",
  video: "视频", font: "字体", ui: "界面", other: "其他"
};
export function useAssetImage(entry: AssetIndexEntry | undefined, reader: AssetLibraryReader | null, visible: boolean, attempt = 0) {
  const [url, setUrl] = useState<string | null>(null);
  const [status, setStatus] = useState('正在准备图片…');
  useEffect(() => {
    let active = true; let objectUrl: string | undefined;
    setUrl(null); setStatus('正在准备图片…');
    if (visible && reader && entry && entry.source.byteLength <= 8 * 1024 * 1024 && assetInspectionPassed(entry) && ["image/png", "image/jpeg", "image/webp", "image/gif", "image/svg+xml"].includes(entry.source.mimeType)) {
      void reader.read(entry.source.digest).then(async bytes => {
        if (!active) return;
        if (!bytes || bytes.length !== entry.source.byteLength || await browserBlobDigest(bytes) !== entry.source.digest) throw Error('图片缺失或不完整');
        if (!active) return;
        objectUrl = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: entry.source.mimeType })); setUrl(objectUrl); setStatus('当前文件图片预览，不会修改故事中的画面。');
      }).catch(() => { if (active) setStatus('图片读取失败，可重试或重新导入素材。'); });
    } else setStatus('图片预览暂不可用。仅预览已检查、8 MB 以内的 PNG、JPEG、WebP、GIF 或 SVG；可在素材页检查文件。');
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [visible, reader, entry?.source.digest, entry?.source.mimeType, entry?.source.byteLength, entry?.preservedFields, attempt]);
  return { url, status };
}
export function AssetLibraryPreview({ entry, reader, compact = false }: { readonly entry: AssetIndexEntry; readonly reader: AssetLibraryReader | null; readonly compact?: boolean }) {
  if (entry.kind === "audio") return <AssetAudioPreview entry={entry} reader={reader} />;
  if (entry.kind === 'font' || entry.kind === 'video' || entry.kind === 'other') return <div className="asset-file-preview">
    <span className="asset-file-preview__symbol" aria-hidden="true">{entry.kind === 'font' ? 'Aa 文' : entry.kind === 'video' ? '▶' : '◇'}</span>
    <strong>{entry.kind === 'font' ? '游戏字体' : entry.kind === 'video' ? '视频素材' : '素材文件'}</strong>
    <p>{entry.kind === 'font' ? '在游戏外观的字体页分配用途，并通过真实播放器查看字形效果。' : entry.kind === 'video' ? '在故事中添加视频演出，通过静音试玩查看实际效果。' : '可以管理文件和查看使用位置。'}</p>
    <small>{entry.source.mimeType} · {assetInspectionPassed(entry) ? '已通过媒体检查' : '待检查'}</small>
  </div>;
  return <AssetImagePreview entry={entry} reader={reader} compact={compact} />;
}
export function AssetImagePreview({ entry, reader, compact = false }: { readonly entry: AssetIndexEntry; readonly reader: AssetLibraryReader | null; readonly compact?: boolean }) {
  const [attempt, setAttempt] = useState(0), [failed, setFailed] = useState(false);
  const { url, status } = useAssetImage(entry, reader, true, attempt);
  useEffect(() => { setFailed(false); }, [url]);
  return <div className="asset-image-preview">
    <div className="asset-detail-preview">{url && !failed ? <img src={url} alt={entry.displayName} onError={() => setFailed(true)} /> : <span aria-hidden="true">◇</span>}</div>
    {(!compact || !url || failed) && <p role="status">{failed ? '图片无法显示，可重试或重新导入支持的格式。' : status}</p>}
    {(!compact || failed || status.startsWith('图片读取失败')) && <button type="button" onClick={() => { setFailed(false); setAttempt(value => value + 1); }}>重新准备图片预览</button>}
  </div>;
}
export function AssetLibraryCard({ entry, reader, onOpen, actionLabel, selected, disabled }: { readonly entry: AssetIndexEntry; readonly reader: AssetLibraryReader | null; readonly onOpen: (trigger: HTMLButtonElement) => void; readonly actionLabel?: string; readonly selected?: boolean; readonly disabled?: boolean }) {
  const [visible, setVisible] = useState(false);
  const card = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") { setVisible(true); return; }
    const observer = new IntersectionObserver(entries => { if (entries.some(item => item.isIntersecting)) { setVisible(true); observer.disconnect(); } }, { rootMargin: "100px" });
    if (card.current) observer.observe(card.current);
    return () => observer.disconnect();
  }, []);
  const { url } = useAssetImage(entry, reader, visible);
  const label = ASSET_KIND_LABELS[entry.kind];
  const icon = entry.kind === "audio" ? "audio" : entry.kind === "video" ? "director" : entry.kind === "other" ? "folder" : "assets";
  return <button type="button" ref={card} className="asset-library-card" disabled={disabled} data-asset-kind={entry.kind}
    aria-label={actionLabel ?? `管理素材：${entry.displayName}`} aria-pressed={selected} onClick={event => onOpen(event.currentTarget)}>
    <div className="asset-library-card__preview">
      {url ? <img src={url} alt={entry.displayName} loading="lazy" /> : entry.kind === "font" ?
        <span className="asset-library-card__font-sample" aria-hidden="true">Aa 文</span> : <StudioIcon name={icon} />}
      <span className="asset-kind-badge">{label}</span>
    </div>
    <div className="asset-library-card__caption">
      <strong title={entry.displayName}>{entry.displayName}</strong>
      <span><span className="asset-library-card__kind">{label} · </span>{(entry.source.byteLength / 1024).toFixed(1)} KB</span>
      <small data-inspected={assetInspectionPassed(entry)}>{assetInspectionPassed(entry) ? "已通过检查" : "需要检查"}</small>
    </div>
  </button>;
}
