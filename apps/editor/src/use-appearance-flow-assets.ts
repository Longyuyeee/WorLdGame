import { useEffect, useRef, useState } from "react";
import { webStoryStartImageIds, webPlayerSkinReferences, type CanonicalProject, type JsonObject, type WebPlayerAppearance } from "@world-studio/project-domain";
import type { BlobDigest } from "@world-studio/project-persistence";
import { browserBlobDigest } from "./browser-blob-digest";
import type { AssetLibraryReader } from "./asset-library-card";

const maxBytes = 64 * 1024 * 1024;
type FlowAsset = { assetId: string; displayName: string; mimeType: string; url: string };

export function useAppearanceFlowAssets(
  appearance: WebPlayerAppearance | null | undefined, latest: CanonicalProject | undefined,
  baseline: readonly JsonObject[], reader: AssetLibraryReader | null,
  extraImageIds: readonly string[] = [],
) {
  const cache = useRef(new Map<string, {url:string; size:number}>());
  const ids = new Set(appearance?.skin ? webPlayerSkinReferences(appearance.skin) : []);
  for (const id of extraImageIds) if (id) ids.add(id);
  if (appearance?.coverAssetId) ids.add(appearance.coverAssetId);
  for (const id of webStoryStartImageIds(appearance?.storyStarts)) ids.add(id);
  const assets = latest?.assets.assets.filter(asset => {
    const id = String(asset.assetId ?? asset.id);
    return ids.has(id) && !baseline.some(original => (original.assetId ?? original.id) === id && JSON.stringify(original.source) === JSON.stringify(asset.source));
  }) ?? [];
  const key = JSON.stringify(assets);
  const [loaded, setLoaded] = useState<{key:string; media:readonly FlowAsset[]}>({key:"[]",media:[]});
  const [error, setError] = useState("");
  useEffect(() => {
    const urls = cache.current;
    return () => { for (const row of urls.values()) URL.revokeObjectURL(row.url); urls.clear(); };
  }, []);
  useEffect(() => {
    if (!latest) return;
    let active = true;
    setError("");
    const load = async () => {
      const media: FlowAsset[] = [];
      let bytesInUse = [...cache.current.values()].reduce((sum,row)=>sum+row.size,0)
        + baseline.reduce((sum,row)=>sum+Number((row.source as JsonObject | undefined)?.byteLength ?? 0),0);
      for (const asset of assets) {
        const assetId = String(asset.assetId ?? asset.id), displayName = String(asset.displayName ?? assetId);
        const source = asset.source as JsonObject | undefined;
        if (!reader || !source || typeof source.digest!=="string" || typeof source.mimeType!=="string" || typeof source.byteLength!=="number")
          throw Error(`无法读取试玩素材「${displayName}」。`);
        const cacheKey = JSON.stringify([source.digest,source.mimeType,source.byteLength]);
        let entry = cache.current.get(cacheKey);
        if (!entry) {
          if (bytesInUse + source.byteLength > maxBytes) throw Error("试玩素材已达到 64 MB，请重新打开试玩以载入当前素材。");
          const bytes = await reader.read(source.digest as BlobDigest);
          if (!bytes || bytes.byteLength!==source.byteLength || await browserBlobDigest(bytes)!==source.digest)
            throw Error(`试玩素材「${displayName}」缺失或已损坏。`);
          if (!active) return;
          entry={url:URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:source.mimeType})),size:bytes.byteLength};
          cache.current.set(cacheKey,entry);
          bytesInUse+=entry.size;
        }
        media.push({assetId,displayName,mimeType:source.mimeType,url:entry.url});
      }
      if(active)setLoaded({key,media});
    };
    void load().catch(cause=>{if(active)setError((cause as Error).message);});
    return () => { active=false; };
  }, [key, reader, !!latest]);
  return { assets, media:loaded.media, ready:loaded.key===key, error };
}
