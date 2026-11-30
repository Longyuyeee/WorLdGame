import { useMemo, useState } from "react";
import type { CanonicalProject, JsonObject } from "@world-studio/project-domain";
import { parseAssetIndex, type AssetIndex, type AssetIndexEntry } from "@world-studio/project-persistence";
import { AssetLibraryCard, type AssetLibraryReader } from "./asset-library-card";
import { StudioIcon } from "./studio-icon";
function Picture({ asset, entry, reader, selected, onSelect, mask }: { asset: JsonObject; entry?: AssetIndexEntry | undefined; reader: AssetLibraryReader | null; selected: boolean; onSelect: () => void; mask: boolean }) {
  const parsed = useMemo(() => { if (entry) return entry; try { const { assetIndexMetadata, ...raw } = asset; return parseAssetIndex(JSON.stringify({ schemaVersion: 1, indexRevision: 0, assets: [{ ...raw, ...(assetIndexMetadata ? { preservedFields: assetIndexMetadata } : {}) }] })).assets[0]; } catch { return undefined; } }, [asset, entry]);
  const label = String(asset.displayName ?? asset.assetId ?? asset.id);
  return parsed ? <AssetLibraryCard entry={parsed} reader={reader} selected={selected} actionLabel={`选择${mask ? "遮罩" : "背景"}图片：${label}`} onOpen={onSelect}/> : <button type="button" className="background-text-card" aria-label={`选择${mask ? "遮罩" : "背景"}图片：${label}`} aria-pressed={selected} onClick={onSelect}><StudioIcon name="assets"/><strong>{label}</strong><small>已选后在右侧查看画面</small></button>;
}
export function BackgroundAssetPicker({ project, assetIndex, reader, value, onChange, mask = false }: { project: CanonicalProject; assetIndex?: AssetIndex | undefined; reader: AssetLibraryReader | null; value: string | null; onChange: (id: string | null) => void; mask?: boolean }) {
  const [query, setQuery] = useState(""), [kind, setKind] = useState("all"), [page, setPage] = useState(0);
  const all = project.assets.assets.filter(a => (mask ? !["audio", "video", "font"].includes(String(a.kind)) : a.kind === "background" || a.kind === "cg") && (!a.source || String((a.source as JsonObject).mimeType).startsWith("image/")));
  const rows = all.filter(a => (kind === "all" || a.kind === kind) && `${a.displayName ?? ""} ${a.assetId ?? a.id}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const pages = Math.max(1, Math.ceil(rows.length / 8)), currentPage = Math.min(page, pages - 1);
  const current = all.find(a => (a.assetId ?? a.id) === value);
  return <section aria-label={mask ? "遮罩图片库" : "背景图片库"} className="background-image-picker"><div className="background-selection"><StudioIcon name="assets"/><div><strong>{value === null ? mask ? "尚未选择遮罩图片" : "本步不显示背景" : String(current?.displayName ?? "图片已缺失，请重新选择")}</strong><small>当前选择始终保留，搜索或筛选不会替换图片。</small></div></div>
    <div className="background-picker-filters"><label>查找图片<input type="search" aria-label={mask ? "搜索遮罩图片" : "搜索背景图片"} placeholder="名称或素材标识" value={query} onChange={e => { setQuery(e.target.value); setPage(0); }}/></label><label>图片用途<select aria-label={mask ? "遮罩图片用途" : "背景图片用途"} value={kind} onChange={e => { setKind(e.target.value); setPage(0); }}><option value="all">{mask ? "全部图片" : "背景和CG"}</option>{mask && <><option value="ui">界面图片</option><option value="other">其他图片</option><option value="character">人物图片</option></>}<option value="background">场景背景</option><option value="cg">CG插图</option></select></label></div>
    <div className="background-picture-grid">{rows.slice(currentPage * 8, (currentPage + 1) * 8).map(a => { const id = String(a.assetId ?? a.id); return <Picture mask={mask} key={id} asset={a} entry={assetIndex?.assets.find(e => e.assetId === id)} reader={reader} selected={value === id} onSelect={() => onChange(id)}/>; })}</div>
    {!rows.length && <p>{query ? "没有匹配的图片，试试其他名称。" : mask ? "先在素材页导入黑白／灰度图片，用途可选界面或其他；彩色图片也会按明暗读取。" : "这里显示你已导入的背景和CG图片。可先在素材页导入自己的图片，再回来选择。"}</p>}
    <div className="background-actions"><button type="button" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>{mask ? "上一页遮罩" : "上一页背景"}</button><span>{rows.length}张 · {currentPage + 1}/{pages}</span><button type="button" disabled={currentPage === pages - 1} onClick={() => setPage(currentPage + 1)}>{mask ? "下一页遮罩" : "下一页背景"}</button></div>
    <button type="button" className="background-clear" aria-pressed={value === null} onClick={() => onChange(null)}>{mask ? "取消遮罩图片" : "本步清除背景"}</button><small>{mask ? "图片明暗决定揭示顺序，遮罩会铺满背景；取消图片后需重新选择才能应用遮罩转场。" : "清除只移除背景图片，人物、镜头和声音保持；可在“调转场”设置离开方式。"}</small>
  </section>;
}
