import type { JsonObject } from "./types";
import { isWebPlayerNineSlice, type WebPlayerNineSlice } from "./web-player-skin-template";

export type WebLayoutVisualState = "normal" | "selected" | "hover" | "pressed" | "disabled";
export type WebLayoutComponentFont = "inherit" | "sans" | "serif" | `asset:${string}`;
export interface WebLayoutComponentStyle extends JsonObject {
  readonly color?: string;
  readonly background?: string;
  readonly borderColor?: string;
  readonly fontSize?: number;
  readonly fontWeight?: "normal" | "bold";
  readonly align?: "left" | "center" | "right";
  readonly radius?: number;
  readonly padding?: number;
  readonly borderWidth?: number;
  readonly opacity?: number;
  readonly font?: WebLayoutComponentFont;
  readonly imageAssetId?: string;
  readonly imageFit?: "stretch" | "cover" | "contain";
  readonly frame?: WebPlayerNineSlice;
}
export interface WebLayoutComponentAppearance extends JsonObject {
  readonly normal?: WebLayoutComponentStyle;
  readonly hover?: WebLayoutComponentStyle;
  readonly pressed?: WebLayoutComponentStyle;
  readonly disabled?: WebLayoutComponentStyle;
  readonly selected?: WebLayoutComponentStyle;
}
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const ranges = { fontSize: [10, 96], radius: [0, 48], padding: [0, 40], borderWidth: [0, 8], opacity: [0, 100] } as const;
export function isWebLayoutComponentStyle(value: unknown): value is WebLayoutComponentStyle {
  return object(value) && Object.entries(value).every(([key, field]) => {
    if (key === "font") return typeof field === "string" && (["inherit", "sans", "serif"].includes(field) || /^asset:[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/u.test(field));
    if (key === "imageAssetId") return typeof field === "string" && (field === "" || /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/u.test(field));
    if (key === "imageFit") return typeof field === "string" && ["stretch", "cover", "contain"].includes(field);
    if (key === "frame") return isWebPlayerNineSlice(field);
    if (key === "color" || key === "background" || key === "borderColor") return typeof field === "string" && (/^#[a-f\d]{6}$/iu.test(field) || key !== "color" && field === "transparent");
    if (key === "fontWeight") return field === "normal" || field === "bold";
    if (key === "align") return typeof field === "string" && ["left", "center", "right"].includes(field);
    if (!Object.hasOwn(ranges, key)) return false;
    const [min, max] = ranges[key as keyof typeof ranges];
    return typeof field === "number" && Number.isInteger(field) && field >= min && field <= max;
  });
}
export function isWebLayoutComponentAppearance(value: unknown, button: boolean, textual = true): value is WebLayoutComponentAppearance {
  return object(value) && Object.entries(value).every(([key, field]) => (key === "normal" || button && ["selected", "hover", "pressed", "disabled"].includes(key)) && isWebLayoutComponentStyle(field) &&
    (button || !["imageAssetId", "imageFit", "frame"].some(key => Object.hasOwn(field, key))) && (textual || !Object.hasOwn(field, "font")));
}
