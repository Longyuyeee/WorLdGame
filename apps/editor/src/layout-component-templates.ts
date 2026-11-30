import { nextWebLayoutComponentId, WEB_LAYOUT_COMPONENT_LIMIT } from "@world-studio/project-domain";
import { isWebLayoutComponent, WEB_LAYOUT_TEMPLATE_LIMIT, webLayoutActions, type WebLayoutAction, type WebLayoutComponent, type WebLayoutComponentTemplate, type WebLayoutSurface, type WebPageLayout } from "@world-studio/project-domain";
import { updateLayoutComponent } from "./layout-component-authoring";

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const normalizedName = (name: string) => name.trim().toLocaleLowerCase();
export function layoutTemplateName(name: string): string {
  if (!name.trim() || name.trim().length > 60) throw Error("模板名称请输入 1–60 个字。");
  return name.trim();
}
export function saveLayoutTemplate(library: readonly WebLayoutComponentTemplate[], surface: WebLayoutSurface, component: WebLayoutComponent, name: string, mode: "copy" | "replace") {
  name = layoutTemplateName(name);
  if (!isWebLayoutComponent(component, surface)) throw Error("请先修正所选组件的内容、布局和样式，再保存模板。");
  const existing = library.find(row => normalizedName(row.name) === normalizedName(name));
  if ((!existing || mode !== "replace") && library.length >= WEB_LAYOUT_TEMPLATE_LIMIT) throw Error(`工程最多保存 ${WEB_LAYOUT_TEMPLATE_LIMIT} 个组件模板；可覆盖同名模板或移除不用的模板。`);
  if (existing && mode === "copy") {
    const base = name;
    for (let n = 1; n <= WEB_LAYOUT_TEMPLATE_LIMIT + 1; n++) {
      const suffix = n === 1 ? " · 副本" : ` · 副本 ${n}`;
      name = base.slice(0, 60 - suffix.length) + suffix;
      if (!library.some(row => normalizedName(row.name) === normalizedName(name))) break;
    }
  }
  const id = existing && mode === "replace" ? existing.id : Array.from({ length: WEB_LAYOUT_TEMPLATE_LIMIT + 1 }, (_, index) => `component_${index + 1}`).find(id => !library.some(row => row.id === id))!;
  const template: WebLayoutComponentTemplate = { id, name, surface, component: { ...clone(component), hidden: false, locked: false, visibility: "all" } };
  return { template, library: existing && mode === "replace" ? library.map(row => row.id === existing.id ? template : row) : [...library, template] };
}
export function renameLayoutTemplate(library: readonly WebLayoutComponentTemplate[], id: string, name: string): readonly WebLayoutComponentTemplate[] {
  name = layoutTemplateName(name);
  if (library.some(row => row.id !== id && normalizedName(row.name) === normalizedName(name))) throw Error("已有同名模板，请换一个名称。");
  return library.map(row => row.id === id ? { ...row, name } : row);
}
export function insertLayoutTemplate(page: WebPageLayout, surface: WebLayoutSurface, template: WebLayoutComponentTemplate, action?: WebLayoutAction) {
  if (page.components.length >= WEB_LAYOUT_COMPONENT_LIMIT) throw Error(`本页已有${WEB_LAYOUT_COMPONENT_LIMIT}个组件，请先移除不用的组件，或仅套用样式。`);
  const allowed = webLayoutActions(surface), source = template.component;
  const nextAction = source.kind !== "button" ? allowed[0]! : action ?? source.action;
  if (!allowed.includes(nextAction)) throw Error("原按钮动作在当前页面不可用，请先选择插入后的动作。");
  const id = nextWebLayoutComponentId(page.components)!;
  const component: WebLayoutComponent = { ...clone(source), id, name: template.name, action: nextAction, hidden: false, locked: false, visibility: "all" };
  if (!isWebLayoutComponent(component, surface)) throw Error("模板参数不受支持，当前页面未更改。");
  return { page: { ...page, enabled: true, components: [...page.components, component] }, selection: id };
}
export function applyLayoutTemplateStyle(page: WebPageLayout, target: string, template: WebLayoutComponentTemplate): WebPageLayout {
  const component = page.components.find(row => row.id === target);
  if (!component || component.kind !== template.component.kind) throw Error("请选择同类型组件，再套用样式。");
  const sourceMeter = template.component.meter, meter = component.meter && sourceMeter ? { ...component.meter, fill: sourceMeter.fill, track: sourceMeter.track, borderColor: sourceMeter.borderColor, borderWidth: sourceMeter.borderWidth, radius: sourceMeter.radius } : component.meter;
  return updateLayoutComponent(page, target, { appearance: template.component.appearance ? clone(template.component.appearance) : undefined, meter });
}
export function applyLayoutTemplateMotion(page: WebPageLayout, target: string, template: WebLayoutComponentTemplate): WebPageLayout {
  const component = page.components.find(row => row.id === target);
  if (!component || component.kind !== template.component.kind) throw Error("请选择同类型组件，再套用动效。");
  return updateLayoutComponent(page, target, { motion: template.component.motion ? clone(template.component.motion) : undefined });
}

const box = { anchor: "middle-center" as const, x: 0, y: 0, width: 36, height: 12 };
const starter = (id: string, name: string, kind: WebLayoutComponent["kind"], text: string, appearance: WebLayoutComponent["appearance"]): WebLayoutComponentTemplate => ({ id, name, surface: "title", component: { id: "layout_template", name, kind, text, assetId: "", action: "preferences", fit: "contain", desktop: box, mobile: null, ...(appearance ? { appearance } : {}) } });
export const BUILTIN_LAYOUT_TEMPLATES: readonly WebLayoutComponentTemplate[] = [
  starter("builtin_primary", "柔光主按钮", "button", "打开设置", { normal: { background: "#8463c5", color: "#ffffff", radius: 18, fontSize: 18, fontWeight: "bold", padding: 10, borderWidth: 0 }, hover: { background: "#a180dc" }, pressed: { background: "#63449e" }, disabled: { opacity: 40 } }),
  starter("builtin_outline", "描边次按钮", "button", "打开设置", { normal: { background: "transparent", color: "#d5c7f1", borderColor: "#ab91d6", borderWidth: 2, radius: 12, fontSize: 16, padding: 8 }, hover: { background: "#352944" }, pressed: { background: "#4b3762" }, disabled: { opacity: 40 } }),
  starter("builtin_chapter", "章节题签", "text", "第一章 · 故事从这里开始", { normal: { color: "#e6cf9d", fontSize: 28, fontWeight: "bold", align: "center", padding: 8 } }),
  starter("builtin_note", "柔和便签", "text", "写给玩家的一句话", { normal: { color: "#d6d2df", background: "#272238", fontSize: 16, align: "center", radius: 12, padding: 10, borderWidth: 1, borderColor: "#625673" } }),
  starter("builtin_image", "图片边框", "image", "选择一张自己的图片", { normal: { borderColor: "#a98ebd", borderWidth: 2, radius: 16, padding: 6 } })
];
