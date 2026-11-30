import type { WebLayoutComponent, WebLayoutComponentAppearance, WebLayoutComponentStyle, WebLayoutVisualState } from "@world-studio/project-domain";

type StyleFields = Pick<WebLayoutComponentStyle, "font" | "imageAssetId" | "imageFit" | "frame" | "color" | "background" | "borderColor" | "fontSize" | "fontWeight" | "align" | "radius" | "padding" | "borderWidth" | "opacity">;
export type LayoutComponentStylePatch = { [K in keyof StyleFields]?: StyleFields[K] | undefined };
export function patchLayoutComponentStyle(component: WebLayoutComponent, state: WebLayoutVisualState, patch: LayoutComponentStylePatch): WebLayoutComponentAppearance | undefined {
  const active = component.kind === "button" ? state : "normal", next = { ...component.appearance };
  const values = Object.fromEntries(Object.entries({ ...next[active], ...patch }).filter(([, value]) => value !== undefined)) as WebLayoutComponentStyle;
  if (Object.keys(values).length) next[active] = values; else delete next[active];
  return Object.keys(next).length ? next : undefined;
}
export function withLayoutComponentAppearance(component: WebLayoutComponent, appearance: WebLayoutComponentAppearance | undefined): WebLayoutComponent {
  const next = { ...component }; if (appearance) next.appearance = appearance; else delete next.appearance; return next;
}
