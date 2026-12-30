import {customListItemComponent} from './web-custom-page-lists';
import type { WebLayoutComponent, WebPlayerLayout } from "./web-player-layout";
import { webPlayerLayoutPages } from "./web-player-layout";
import type { WebLayoutComponentAppearance, WebLayoutComponentStyle, WebLayoutVisualState } from "./web-layout-component-appearance";
import type { WebPlayerNineSlice } from "./web-player-skin-template";
import { WEB_LAYOUT_METER_ARTWORK_LABELS } from "./web-layout-meter";

export const WEB_LAYOUT_VISUAL_STATES: readonly WebLayoutVisualState[] = ["normal", "selected", "hover", "pressed", "disabled"];
const appearances = (component: WebLayoutComponent) => [component.appearance, ...(component.appearanceStates?.rules.map(row => row.appearance) ?? [])];
export function webLayoutComponentImageReferences(component: WebLayoutComponent): readonly string[] {
  const meterImages = Object.keys(WEB_LAYOUT_METER_ARTWORK_LABELS).map(key => component.meter?.artwork?.[key as keyof typeof WEB_LAYOUT_METER_ARTWORK_LABELS] ?? "");
  return [...new Set([component.assetId, ...meterImages, ...(component.imageStates?.rules.map(row => row.assetId) ?? []), ...appearances(component).flatMap(appearance => WEB_LAYOUT_VISUAL_STATES.map(state => appearance?.[state]?.imageAssetId ?? ""))].filter(Boolean))];
}
export function webLayoutComponentFontReferences(component: WebLayoutComponent): readonly string[] {
  return [...new Set(appearances(component).flatMap(appearance => WEB_LAYOUT_VISUAL_STATES.flatMap(state => { const font = appearance?.[state]?.font; return font?.startsWith("asset:") ? [font.slice(6)] : []; })))];
}
export const webLayoutPlacedComponents = (layout: WebPlayerLayout | undefined): readonly WebLayoutComponent[] => layout ? [...webPlayerLayoutPages(layout).flatMap(page => page.components),...(layout.pages??[]).flatMap(page=>(page.lists??[]).flatMap(list=>list.items.map(customListItemComponent)))] : [];
export function effectiveWebLayoutComponentImage(component: Pick<WebLayoutComponent, "appearance">, state: WebLayoutVisualState, buttons: Partial<Record<WebLayoutVisualState, string>> = {}, frame?: WebPlayerNineSlice) {
  const normal = component.appearance?.normal, current = component.appearance?.[state];
  const ownImage = current?.imageAssetId !== undefined || normal?.imageAssetId !== undefined;
  return { assetId: current?.imageAssetId ?? normal?.imageAssetId ?? (buttons[state] || buttons.normal || ""), fit: current?.imageFit ?? normal?.imageFit ?? "stretch",
    frame: current?.frame ?? normal?.frame ?? (ownImage ? undefined : frame) ?? { enabled: false, top: 0, right: 0, bottom: 0, left: 0 } };
}
export function remapWebLayoutAppearanceResources(appearance: WebLayoutComponentAppearance, replacement: (id: string) => string): WebLayoutComponentAppearance {
  return Object.fromEntries(Object.entries(appearance).map(([state, style]) => {
    const value = style as WebLayoutComponentStyle, fontId = value.font?.startsWith("asset:") ? value.font.slice(6) : "";
    const font = fontId ? replacement(fontId) : "";
    return [state, { ...value, ...(Object.hasOwn(value, "imageAssetId") ? { imageAssetId: value.imageAssetId ? replacement(value.imageAssetId) : "" } : {}), ...(fontId ? { font: font ? `asset:${font}` : "sans" } : {}) }];
  }));
}
export function remapWebLayoutComponentResources(component: WebLayoutComponent, replacement: (id: string) => string): WebLayoutComponent {
  const meter = component.meter, artwork = meter?.artwork;
  return { ...component, assetId: component.assetId ? replacement(component.assetId) : "",
    ...(meter && artwork ? { meter: { ...meter, artwork: { ...artwork,
      trackAssetId: artwork.trackAssetId ? replacement(artwork.trackAssetId) : "",
      fillAssetId: artwork.fillAssetId ? replacement(artwork.fillAssetId) : "",
      lowAssetId: artwork.lowAssetId ? replacement(artwork.lowAssetId) : "",
    } } } : {}),
    ...(component.appearance ? { appearance: remapWebLayoutAppearanceResources(component.appearance, replacement) } : {}),
    ...(component.appearanceStates ? { appearanceStates: { rules: component.appearanceStates.rules.map(row => ({ ...row, appearance: remapWebLayoutAppearanceResources(row.appearance, replacement) })) } } : {}),
    ...(component.imageStates ? { imageStates: { ...component.imageStates, rules: component.imageStates.rules.map(row => ({ ...row, assetId: row.assetId ? replacement(row.assetId) : "" })) } } : {}) };
}
