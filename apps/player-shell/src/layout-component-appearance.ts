import type { CSSProperties } from "react";
import { effectiveWebLayoutComponentImage, WEB_LAYOUT_VISUAL_STATES, type WebLayoutComponent, type WebLayoutVisualState, type WebPlayerNineSlice, type WebPlayerSkinImages } from "@world-studio/project-domain";
import type { PlayerMediaAssetSourceV1 } from "./player-presentation-adapter";
import type { WebLayoutMotionPhase } from "@world-studio/project-domain";

export interface LayoutMotionPreview { readonly phase: WebLayoutMotionPhase; readonly effectId?: string; readonly effectIds?: readonly string[]; readonly serial: number; readonly includeEntranceOffset?: boolean; }
export interface LayoutStatePreview { readonly customListId?:string; readonly componentId: string; readonly state: WebLayoutVisualState; readonly exitPreview?: number | undefined; readonly emphasisPreview?: number | undefined; readonly triggerTest?: boolean | undefined; readonly motionPreview?: LayoutMotionPreview | undefined; }
const names = { color: "color", background: "background", borderColor: "border-color", fontSize: "font-size", fontWeight: "font-weight", align: "align", radius: "radius", padding: "padding", borderWidth: "border-width", opacity: "opacity" } as const;
export function layoutComponentAppearance<T extends Pick<WebLayoutComponent, 'kind' | 'appearance'>>(component: T, selected = false): CSSProperties {
  const style: Record<string, string | number> = {};
  const appearance = selected ? { ...component.appearance, normal: { ...component.appearance?.normal, ...component.appearance?.selected } } : component.appearance;
  for (const [state, values] of Object.entries(appearance ?? {})) for (const [key, value] of Object.entries(values ?? {})) {
    if (key === "font" && typeof value === "string") {
      const fallback = component.kind === "button" ? "var(--skin-font-ui)" : "var(--player-font-family)";
      style[`--layout-${state === "normal" ? "" : `${state}-`}font`] = value === "inherit" ? fallback : value.startsWith("asset:") ? `var(--layout-font-${value.slice(6)}, ${fallback})` : `var(--layout-font-${value}, ${fallback})`;
      continue;
    }
    const name = names[key as keyof typeof names];
    if (!name || value === undefined) continue;
    style[`--layout-${state === "normal" ? "" : `${state}-`}${name}`] = typeof value === "number" ? key === "opacity" ? value / 100 : `${value}px` : String(value);
  }
  return style as CSSProperties;
}
export function hasLayoutComponentImages(component: Pick<WebLayoutComponent, "kind" | "appearance">): boolean {
  return component.kind === "button" && WEB_LAYOUT_VISUAL_STATES.some(state => { const style = component.appearance?.[state]; return style && ["imageAssetId", "imageFit", "frame"].some(key => Object.hasOwn(style, key)); });
}
export function layoutComponentImageStyle(component: Pick<WebLayoutComponent, "kind" | "appearance">, media: readonly PlayerMediaAssetSourceV1[], buttons?: WebPlayerSkinImages["buttons"], buttonFrame?: WebPlayerNineSlice, selected = false): CSSProperties {
  if (!hasLayoutComponentImages(component)) return {};
  if (selected) component = { ...component, appearance: { ...component.appearance, normal: { ...component.appearance?.normal, ...component.appearance?.selected } } };
  const result: Record<string, string> = {};
  for (const state of WEB_LAYOUT_VISUAL_STATES) {
    const resolved = effectiveWebLayoutComponentImage(component, state, buttons, buttonFrame);
    const source = media.find(row => row.assetId === resolved.assetId && ["image/png", "image/jpeg", "image/webp"].includes(row.mimeType));
    const image = source ? `url(${JSON.stringify(source.url)})` : "none", frame = resolved.frame, sliced = frame.enabled && !!source;
    const key = `--layout-${state}-`;
    result[key + "image"] = sliced ? "none" : image;
    result[key + "image-size"] = resolved.fit === "stretch" ? "100% 100%" : resolved.fit;
    result[key + "frame-source"] = sliced ? image : "none";
    result[key + "frame-slice"] = `${frame.top} ${frame.right} ${frame.bottom} ${frame.left} fill`;
    result[key + "frame-width"] = `${frame.top}px ${frame.right}px ${frame.bottom}px ${frame.left}px`;
    result[key + "image-radius"] = sliced ? "0px" : "var(--layout-current-radius, var(--layout-radius, var(--skin-button-radius, 12px)))";
    result[key + "image-padding"] = sliced ? (["top", "right", "bottom", "left"] as const).map(edge => `max(var(--layout-current-padding, var(--layout-padding, ${edge === "top" || edge === "bottom" ? 8 : 12}px)), ${frame[edge]}px)`).join(" ") : "var(--layout-current-padding, var(--layout-padding, 8px 12px))";
    result[key + "image-border-width"] = sliced ? "max(1px, var(--layout-current-border-width, var(--layout-border-width, 1px)))" : "var(--layout-current-border-width, var(--layout-border-width, 1px))";
  }
  return result as CSSProperties;
}
