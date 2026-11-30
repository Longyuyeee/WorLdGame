import { effectiveWebLayoutComponentImage, readWebPlayerAppearance, type CanonicalProject, type WebLayoutComponent, type WebLayoutComponentStyle, type WebLayoutVisualState } from "@world-studio/project-domain";
import { patchLayoutComponentStyle, type LayoutComponentStylePatch } from "./layout-component-style";

type Key = keyof LayoutComponentStylePatch;
const fontName = (value: string, project: CanonicalProject) => value === "inherit" ? "作品字体" : value === "sans" ? "系统黑体" : value === "serif" ? "系统宋体" : String(project.assets.assets.find(row => (row.assetId ?? row.id) === value.slice(6))?.displayName ?? "缺失的工程字体");
export function layoutStyleSource(component: WebLayoutComponent, state: WebLayoutVisualState, key: Key, project: CanonicalProject) {
  const active = component.kind === "button" ? state : "normal", own = component.appearance?.[active]?.[key], normal = component.appearance?.normal?.[key];
  const native = /^reading_(dialogue|text|name|indicator|choicePrompt|choice|choiceNumber)$/u.test(component.id);
  const uiFont = component.kind === "button" || ["reading_choicePrompt", "reading_choiceNumber", "reading_indicator"].includes(component.id);
  const role = component.id === "reading_name" ? "作品姓名字体" : uiFont ? "作品菜单字体" : "作品正文字体";
  const describe = (value: unknown): string => {
    if (key === "font") return value === "inherit" ? role : fontName(String(value), project);
    if (key === "imageAssetId") return value === "" ? "不使用图片" : String(project.assets.assets.find(row => (row.assetId ?? row.id) === value)?.displayName ?? "缺失的图片");
    if (key === "frame") { const frame = value as NonNullable<WebLayoutComponentStyle["frame"]>; return frame.enabled ? `九宫格 ${frame.top}/${frame.right}/${frame.bottom}/${frame.left} px` : "关闭九宫格"; }
    if (key === "opacity") return `${value}%`;
    if (["fontSize", "radius", "padding", "borderWidth"].includes(key)) return `${value} px`;
    return ({ transparent: "透明", normal: "常规", bold: "加粗", left: "左对齐", center: "居中", right: "右对齐", stretch: "拉伸填满", cover: "铺满并裁切", contain: "完整显示" } as Record<string, string>)[String(value)] ?? String(value);
  };
  if (own !== undefined) return { own: true, source: active === "normal" ? native ? "本对象覆盖" : "本组件覆盖" : "本状态覆盖", value: describe(own) };
  if (key === "opacity" && active === "disabled") return { own: false, source: "禁用默认 · 普通不透明度 × 50%", value: `${Number(normal ?? 100) * .5}%` };
  if (active !== "normal" && normal !== undefined) return { own: false, source: "继承普通状态", value: describe(normal) };
  if (key === "font") return { own: false, source: role, value: fontName(readWebPlayerAppearance(project)?.skin?.fonts[component.id === "reading_name" ? "name" : uiFont ? "ui" : "body"] ?? "inherit", project) };
  if (key === "imageAssetId") {
    const skin = readWebPlayerAppearance(project)?.skin;
    const resolved = effectiveWebLayoutComponentImage(component, active, skin?.images?.buttons, skin?.template?.frames.buttons);
    return { own: false, source: "作品按钮图片", value: describe(resolved.assetId) };
  }
  if (key === "frame") {
    const skin = readWebPlayerAppearance(project)?.skin;
    const ownImage = component.appearance?.[active]?.imageAssetId !== undefined || component.appearance?.normal?.imageAssetId !== undefined;
    return { own: false, source: ownImage ? "独立图片默认切边" : "作品按钮九宫格", value: describe(effectiveWebLayoutComponentImage(component, active, skin?.images?.buttons, skin?.template?.frames.buttons).frame) };
  }
  return { own: false, source: native ? "作品基础样式" : component.kind === "button" ? "作品按钮样式" : "组件默认样式", value: key === "imageFit" ? "拉伸填满" : "随作品显示" };
}
export function LayoutStyleSource({ component, state, property, label, project, onChange }: {
  component: WebLayoutComponent; state: WebLayoutVisualState; property: Key; label: string; project: CanonicalProject;
  onChange: (value: WebLayoutComponent["appearance"]) => void;
}) {
  const source = layoutStyleSource(component, state, property, project);
  return <div className="layout-style-source" aria-label={`${label}来源`}><small><span>{source.source}</span> · {source.value}</small>{source.own && <button type="button" aria-label={`恢复${label}继承`} onClick={() => onChange(patchLayoutComponentStyle(component, state, { [property]: undefined }))}>恢复继承</button>}</div>;
}
