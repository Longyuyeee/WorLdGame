import { useEffect, useState } from "react";
import type { CanonicalProject } from "@world-studio/project-domain";
import { atlasExportGroups, setAtlasExportGroups } from "./atlas-export";
import { nativeAtlasEnabled, setNativeAtlas } from "./native-atlas-export";

export function AtlasExportSettings({ project, reader, disabled, onChange }: { project: CanonicalProject; disabled: boolean; onChange(project: CanonicalProject): void;
  reader: { loadLifecycle(): Promise<{ readonly roots: readonly { readonly rootId: string; readonly digests?: readonly string[] }[]; readonly nodes?: readonly { readonly digest: string; readonly parents: readonly string[] }[] }> } | null }) {
  const [available, setAvailable] = useState<string[]>([]), [error, setError] = useState(""), [refresh, setRefresh] = useState(0);
  const [matches, setMatches] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(reader !== null);
  const selected = atlasExportGroups(project);
  useEffect(() => {
    setError("");
    if (reader === null) {
      setAvailable([]); setMatches({}); setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    void reader.loadLifecycle().then(manifest => {
      if (!active) return;
      const roots = manifest.roots.filter(root => root.rootId.startsWith("build:dicing:"));
      setAvailable(roots.map(root => root.rootId.slice(13)));
      setMatches(Object.fromEntries(roots.map(root => {
        const parents = new Set((manifest.nodes ?? []).filter(node => root.digests?.includes(node.digest)).flatMap(node => node.parents));
        const names = project.assets.assets.filter(asset => { const source = asset.source as { readonly digest?: unknown } | null; return source && typeof source.digest === "string" && parents.has(source.digest); }).map(asset => String(asset.displayName ?? asset.assetId ?? asset.id));
        return [root.rootId.slice(13), names];
      })));
    }).catch(() => {
      if (!active) return;
      setAvailable([]); setMatches({});
      setError("读取图集列表失败。可刷新重试，或使用原素材生成。");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [reader, refresh, project.assets]);
  const availableIds = new Set(available);
  const choices = [...availableIds, ...selected.filter(id => !availableIds.has(id))];
  return <fieldset aria-label="Atlas 兼容导出设置" className="publication-atlas-settings">
    <div className="publication-atlas-controls">
      <label className="publication-option">
        <input type="checkbox" aria-label="原生 Atlas 绘制与离线原图回退" checked={nativeAtlasEnabled(project)} disabled={disabled} onChange={event => onChange(setNativeAtlas(project, event.target.checked))} />
        <span><strong>原生 Atlas 绘制与离线原图回退</strong><small>在试玩与游戏中绘制图块，随包保留普通纹理用于回退。</small></span>
      </label>
      <div className="publication-atlas-toolbar">
        <strong aria-live="polite">已选 {selected.length} / 8 组</strong>
        <button type="button" disabled={disabled} aria-disabled={loading || undefined} onClick={() => { if (!loading) setRefresh(value => value + 1); }}>刷新已发布 Atlas 组</button>
      </div>
    </div>
    <div className="publication-atlas-group-list" role="region" aria-busy={loading} aria-label="可选图集" tabIndex={0}>
      {error && <p className="publication-option-note" role="alert">{error}</p>}
      {choices.map(id => <label className="publication-option" key={id}>
        <input type="checkbox" aria-label={`Atlas 兼容导出组：${id}`} checked={selected.includes(id)} disabled={disabled || (!selected.includes(id) && (loading || selected.length >= 8))} onChange={event => onChange(setAtlasExportGroups(project, event.target.checked ? [...selected, id] : selected.filter(value => value !== id)))} />
        <span><strong>{id}</strong><small>{availableIds.has(id) ? matches[id]?.join("、") || "构建时会核对当前原图。" : loading ? "正在核对本机派生…" : "本机派生缺失，生成时回退到原素材。"}</small></span>
      </label>)}
      {choices.length === 0 && !error && <p className="publication-option-note" role="status">{loading ? "正在读取本机图集…" : "本机暂无已发布的图集。可在素材库生成图集，也可继续用原图导出。"}</p>}
    </div>
  </fieldset>;
}
