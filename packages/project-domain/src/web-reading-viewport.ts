import { validateWebLayoutViewportRules, type WebLayoutViewportRule } from "./web-layout-viewport-rules";
import { isWebLayoutComponentStyle, type WebLayoutComponentStyle } from "./web-layout-component-appearance";
import { defaultWebLayoutPair, defaultWebPageLayout, type WebLayoutBox, type WebLayoutPair, type WebPageLayout } from "./web-player-layout";
import type { WebPlayerSkin } from "./web-player-skin";

type ReadingTarget = "dialogue" | "text" | "name" | "choice";
type ReadingViewportControl =
  | { readonly kind: "number"; readonly label: string; readonly min: number; readonly max: number }
  | { readonly kind: "color"; readonly label: string }
  | { readonly kind: "font"; readonly label: string }
  | { readonly kind: "select"; readonly label: string; readonly values: Readonly<Record<string, string>> };

const number = (label: string, min: number, max: number): ReadingViewportControl => ({ kind: "number", label, min, max });
const color = (label: string): ReadingViewportControl => ({ kind: "color", label });
const font: ReadingViewportControl = { kind: "font", label: "字体" };
const lettering = { font, fontSize: number("字号", 12, 48), color: color("文字颜色") };
const panel = { background: color("背景颜色"), padding: number("内边距", 0, 40), radius: number("圆角", 0, 48) };
const anchors: Readonly<Record<WebLayoutBox["anchor"], string>> = {
  "top-left": "左上", "top-center": "上方居中", "top-right": "右上",
  "middle-left": "左侧居中", "middle-center": "画面居中", "middle-right": "右侧居中",
  "bottom-left": "左下", "bottom-center": "下方居中", "bottom-right": "右下",
};

export const WEB_READING_VIEWPORT_REGIONS = { primary: "对白区", secondary: "快捷栏" } as const;
export const WEB_READING_VIEWPORT_BOX_FIELDS = ["anchor", "x", "y", "width", "height"] as const;
function boxFields(region: keyof typeof WEB_READING_VIEWPORT_REGIONS): Record<string, ReadingViewportControl> {
  const label = WEB_READING_VIEWPORT_REGIONS[region];
  return {
    [region + ".anchor"]: { kind: "select", label: label + "锚点", values: anchors },
    [region + ".x"]: number(label + "横向偏移（%）", -50, 50),
    [region + ".y"]: number(label + "纵向偏移（%）", -50, 50),
    [region + ".width"]: number(label + "宽度（%）", 12, 100),
    [region + ".height"]: number(label + "高度（%）", 8, 90),
  };
}

export const WEB_READING_VIEWPORT_GROUPS: Readonly<Record<ReadingTarget | "toolbar" | "layout", {
  readonly label: string; readonly fields: Readonly<Record<string, ReadingViewportControl>>;
}>> = {
  layout: { label: "阅读区域布局", fields: { inset: number("安全留白（px）", 12, 40), ...boxFields("primary"), ...boxFields("secondary") } },
  dialogue: { label: "对白框", fields: panel },
  text: { label: "正文", fields: lettering },
  name: { label: "姓名条", fields: { ...lettering, ...panel } },
  choice: { label: "选项", fields: { ...lettering, ...panel, layout: { kind: "select", label: "排列", values: { vertical: "单列", columns: "响应双列" } } } },
  toolbar: { label: "阅读快捷操作", fields: { gap: number("按钮间距", 0, 24), justify: { kind: "select", label: "对齐", values: { start: "靠左", center: "居中", end: "靠右" } } } },
};

const fields: ReadonlyMap<string, ReadingViewportControl> = new Map(
  Object.entries(WEB_READING_VIEWPORT_GROUPS).flatMap(([target, group]) =>
    Object.entries(group.fields).map(([key, control]) => [target + "." + key, control] as const)),
);

export function isWebReadingViewportRules(value: unknown): value is readonly WebLayoutViewportRule[] {
  return validateWebLayoutViewportRules(value, patch => Object.entries(patch).every(([key, value]) => {
    const control = fields.get(key);
    if (!control) return false;
    switch (control.kind) {
      case "number": return typeof value === "number" && Number.isInteger(value) && value >= control.min && value <= control.max;
      case "color": return typeof value === "string" && /^#[a-f\d]{6}$/iu.test(value);
      case "font": return isWebLayoutComponentStyle({ font: value });
      case "select": return typeof value === "string" && Object.hasOwn(control.values, value);
    }
  }));
}

export function hasWebReadingViewportLayout(rule: WebLayoutViewportRule | undefined): boolean {
  return !!rule && Object.keys(rule.patch).some(key => key.startsWith("layout."));
}

/** An inactive free layout must not reactivate its hidden components when a rule positions the native regions. */
export function webReadingViewportLayoutBase(skin: WebPlayerSkin): WebPageLayout {
  const page = skin.layout?.reading;
  if (page?.enabled) return page;
  const fallback = defaultWebPageLayout("reading");
  const fromNative = (compact: boolean): WebLayoutPair => {
    const pair = defaultWebLayoutPair("reading", compact);
    return { ...pair, primary: { ...pair.primary, anchor: `${skin.reading.position}-center`, width: skin.reading.width } };
  };
  return { ...fallback, inset: page?.inset ?? fallback.inset, desktop: fromNative(false), mobile: fromNative(true) };
}

/** Project matching geometry onto both effective pairs. The shared player resolver chooses the live pair and applies safety. */
export function resolveWebReadingViewportLayout(skin: WebPlayerSkin | undefined, rule: WebLayoutViewportRule | undefined): WebPageLayout | undefined {
  if (!skin || !rule || !hasWebReadingViewportLayout(rule)) return skin?.layout?.reading;
  const base = webReadingViewportLayoutBase(skin);
  const box = (pair: WebLayoutPair, region: keyof typeof WEB_READING_VIEWPORT_REGIONS): WebLayoutBox => {
    const prefix = "layout." + region + ".";
    return { ...pair[region], ...Object.fromEntries(WEB_READING_VIEWPORT_BOX_FIELDS.flatMap(field => {
      const value = rule.patch[prefix + field];
      return value === undefined ? [] : [[field, value]];
    })) };
  };
  const projectPair = (pair: WebLayoutPair): WebLayoutPair => ({ primary: box(pair, "primary"), secondary: box(pair, "secondary") });
  return {
    ...base, enabled: true, inset: typeof rule.patch["layout.inset"] === "number" ? rule.patch["layout.inset"] : base.inset,
    desktop: projectPair(base.desktop), mobile: projectPair(base.mobile ?? defaultWebLayoutPair("reading", true)),
  };
}

/** Apply sparse appearance fields after the effective device and performance have been selected. */
export function resolveWebReadingViewportSkin(skin: WebPlayerSkin, rule: WebLayoutViewportRule | undefined): WebPlayerSkin {
  if (!rule) return skin;
  const readingObjects = { ...skin.readingObjects };
  let reading = skin.reading;
  for (const [key, value] of Object.entries(rule.patch)) {
    const [target, field] = key.split(".");
    if (target === "toolbar" || target === "layout") continue;
    if (key === "choice.layout") {
      reading = { ...reading, choiceLayout: value as "vertical" | "columns" };
      continue;
    }
    const id = target as ReadingTarget;
    const object = readingObjects[id];
    const normal: WebLayoutComponentStyle = { ...object?.appearance?.normal, [field!]: value };
    readingObjects[id] = { ...object, appearance: { ...object?.appearance, normal } };
  }
  return { ...skin, reading, readingObjects };
}

export function webReadingViewportFontReferences(rules: readonly WebLayoutViewportRule[] | undefined): readonly string[] {
  return (rules ?? []).flatMap(rule => Object.entries(rule.patch).flatMap(([key, value]) =>
    fields.get(key)?.kind === "font" && typeof value === "string" && value.startsWith("asset:") ? [value.slice(6)] : []));
}

export function remapWebReadingViewportFonts(rules: readonly WebLayoutViewportRule[], map: (id: string) => string): readonly WebLayoutViewportRule[] {
  return rules.map(rule => {
    const patch = { ...rule.patch };
    for (const [key, value] of Object.entries(patch)) {
      if (fields.get(key)?.kind !== "font" || typeof value !== "string" || !value.startsWith("asset:")) continue;
      const id = map(value.slice(6));
      patch[key] = id ? `asset:${id}` : "sans";
    }
    return { ...rule, patch };
  });
}
