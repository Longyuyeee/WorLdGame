import { useEffect, useState } from "react";
import { isWebPlayerAppearance, WEB_PLAYER_SKIN_MAX_ASSETS, type JsonObject, type WebPlayerAppearance } from "@world-studio/project-domain";
import type { PlayerMediaAssetSourceV1 } from "./player-presentation-adapter";

interface FlowStyleUpdate {
  readonly appearance: WebPlayerAppearance | null;
  readonly assets: readonly JsonObject[];
  readonly media: readonly PlayerMediaAssetSourceV1[];
}

function isFlowStyleUpdate(value: FlowStyleUpdate): boolean {
  if (value.appearance!==null && !isWebPlayerAppearance(value.appearance)) return false;
  if (!Array.isArray(value.assets) || !Array.isArray(value.media) || value.assets.length!==value.media.length || value.assets.length>WEB_PLAYER_SKIN_MAX_ASSETS) return false;
  return value.media.every((source,index)=>{
    const asset=value.assets[index], metadata=asset?.source as JsonObject|undefined;
    return asset && source && typeof source.assetId==="string" && /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/u.test(source.assetId)
      && (asset.assetId??asset.id)===source.assetId && source.mimeType===metadata?.mimeType
      && ["image/png","image/jpeg","image/webp","font/woff","font/woff2","font/otf","font/ttf"].includes(source.mimeType)
      && typeof source.displayName==="string" && typeof source.url==="string" && source.url.startsWith("blob:");
  });
}

/** Apply a validated authoring draft in the running preview without restarting its story session. */
export function useAppearanceFlowStyle(enabled: boolean, token: string | undefined, projectId: string) {
  const [update, setUpdate] = useState<{ token: string; projectId: string; value: FlowStyleUpdate }>();
  const [selection, setSelection] = useState<{ token: string; projectId: string; active: boolean }>();
  useEffect(() => {
    if (!enabled || !token || window.parent === window) return;
    const receive = (event: MessageEvent) => {
      const value = event.data;
      if (event.source !== window.parent || value?.token !== token || value.projectId !== projectId) return;
      if (value.kind === "world-appearance-flow-picking" && typeof value.active === "boolean") {
        setSelection({ token, projectId, active: value.active });
        return;
      }
      if (value.kind !== "world-appearance-flow-style" || !isFlowStyleUpdate(value)) return;
      setUpdate({ token, projectId, value:{appearance:value.appearance,assets:value.assets,media:value.media} });
    };
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, [enabled, token, projectId]);
  return {
    style: enabled && update?.token === token && update?.projectId === projectId ? update.value : undefined,
    picking: enabled && selection?.token === token && selection?.projectId === projectId && selection.active,
  };
}
