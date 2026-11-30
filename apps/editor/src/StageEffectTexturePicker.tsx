import { useMemo, useRef, useState } from "react";
import type { CanonicalProject, JsonObject } from "@world-studio/project-domain";
import { parseAssetIndex, type AssetIndex, type AssetIndexEntry } from "@world-studio/project-persistence";
import { AssetLibraryCard, type AssetLibraryReader } from "./asset-library-card";
function TextureCard({ asset, entry, reader, selected, onSelect }: { asset: JsonObject; entry?: AssetIndexEntry | undefined; reader: AssetLibraryReader | null; selected: boolean; onSelect: () => void }) {
  const parsed = useMemo(() => { if (entry) return entry; try { const { assetIndexMetadata, ...raw } = asset; return parseAssetIndex(JSON.stringify({ schemaVersion: 1, indexRevision: 0, assets: [{ ...raw, ...(assetIndexMetadata ? { preservedFields: assetIndexMetadata } : {}) }] })).assets[0]; } catch { return undefined; } }, [asset, entry]);
  const name = String(asset.displayName ?? asset.assetId ?? asset.id);
  return parsed ? <AssetLibraryCard entry={parsed} reader={reader} selected={selected} actionLabel={`选择特效图片：${name}`} onOpen={onSelect}/> : <button type="button" aria-label={`选择特效图片：${name}`} aria-pressed={selected} onClick={onSelect}>{name}</button>;
}
export function StageEffectTexturePicker({ project, assetIndex, reader, value, onChange, onImport, onBusyChange, importScope }: { project: CanonicalProject; assetIndex?: AssetIndex | undefined; reader: AssetLibraryReader | null; value?: string | undefined; onChange: (id: string | undefined) => void; onImport?: ((file: File) => Promise<string>) | undefined; onBusyChange: (busy: boolean) => void; importScope?:string|undefined }) {
  const [query, setQuery] = useState(""), [page, setPage] = useState(0), [busy, setBusy] = useState(false), [notice, setNotice] = useState("");
  const change = useRef(onChange); change.current = onChange; const scope=useRef(importScope);scope.current=importScope;
  const all = project.assets.assets.filter(a => !["audio", "video", "font"].includes(String(a.kind)) && (!a.source || String((a.source as JsonObject).mimeType).startsWith("image/"))), current = all.find(a => (a.assetId ?? a.id) === value);
  const rows = all.filter(a => `${a.displayName ?? ""} ${a.assetId ?? a.id}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())), pages = Math.max(1, Math.ceil(rows.length / 4)), currentPage = Math.min(page, pages - 1);
  return <section aria-label="特效图片库" className="effect-texture-picker"><strong>{value ? String(current?.displayName ?? "图片缺失，请重新选择") : "使用内置粒子形状"}</strong><small>可用透明花瓣、星点、雨滴或雾团图片；保留原图颜色和比例，大小、密度、倾角仍可调整。</small>
    {onImport && <label className="effect-texture-import">{busy ? "正在导入并检查图片…" : "导入自己的特效图片"}<input aria-label="导入特效图片" type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" disabled={busy} onChange={async e => { const file = e.currentTarget.files?.[0]; e.currentTarget.value = ""; if (!file || busy) return; setBusy(true); onBusyChange(true); setNotice(""); const targetScope=importScope; try { const id = await onImport(file); if(scope.current===targetScope)change.current(id); setNotice(`已导入 ${file.name} 并放入当前草稿。`); } catch (error) { setNotice((error as Error).message); } finally { setBusy(false); onBusyChange(false); } }}/></label>}
    <label>查找图片<input type="search" aria-label="搜索特效图片" value={query} onChange={e => { setQuery(e.target.value); setPage(0); }}/></label>
    <div className="effect-texture-grid">{rows.slice(currentPage * 4, (currentPage + 1) * 4).map(a => { const id = String(a.assetId ?? a.id); return <TextureCard key={id} asset={a} entry={assetIndex?.assets.find(e => e.assetId === id)} reader={reader} selected={id === value} onSelect={() => { if (!busy) onChange(id); }}/>; })}</div>
    {!rows.length && <p>{query ? "没有匹配的图片，试试其他名称。" : "导入一张图片，即可替换雨雪或薄雾的内置形状。"}</p>}
    {pages > 1 && <div className="effect-texture-pages"><button type="button" disabled={busy || !currentPage} onClick={() => setPage(currentPage - 1)}>上一页特效图片</button><span>{currentPage + 1}/{pages}</span><button type="button" disabled={busy || currentPage === pages - 1} onClick={() => setPage(currentPage + 1)}>下一页特效图片</button></div>}
    <button type="button" disabled={busy || !value} onClick={() => onChange(undefined)}>恢复内置粒子形状</button><small>导入文件保存在本工程素材库中；放弃效果草稿后仍可再次选用。</small>{notice && <p role="status">{notice}</p>}
  </section>;
}
