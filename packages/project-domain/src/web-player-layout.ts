import { isWebLayoutViewportRules, type WebLayoutViewportRule } from './web-layout-viewport-rules';
import {isWebLayoutContainers,type WebLayoutContainer} from './web-layout-containers';
import {isWebLayoutSizing,webLayoutSizingRules,type WebLayoutSizing} from './web-layout-sizing';
import {isWebLayoutNavigation,isWebCustomPages,validWebCustomPageLinks,type WebLayoutNavigation,type WebCustomPage} from './web-custom-pages';
import { isWebLayoutAppearanceStates, type WebLayoutAppearanceStates } from "./web-layout-appearance-states";
import { isWebLayoutImageStates, type WebLayoutImageStates } from "./web-layout-image-states";
import { isWebLayoutMeter, type WebLayoutMeter } from "./web-layout-meter";
import type { JsonObject } from "./types";
import { isWebLayoutComponentAppearance, type WebLayoutComponentAppearance } from "./web-layout-component-appearance";
import { isWebLayoutComponentMotion, type WebLayoutComponentMotion } from "./web-layout-component-motion";
import { isWebLayoutComponentConditions, type WebLayoutComponentConditions } from "./web-layout-component-conditions";
import { isWebLayoutInteraction, type WebLayoutInteraction } from "./web-layout-variable-actions";
import { isWebLayoutTextBinding, type WebLayoutTextBinding } from "./web-layout-text-binding";
import type { WebChoiceOptionScope } from "./web-player-reading-objects";

export const WEB_LAYOUT_COMPONENT_LIMIT = 32;
export const WEB_LAYOUT_CHOICE_BINDING_LIMIT = 32;
export const WEB_LAYOUT_COMPACT_WIDTH = 800;
export const WEB_LAYOUT_COMPACT_HEIGHT = 480;

/** Custom pages only use width. System surfaces also support short viewports. */
export function webLayoutViewportDevice(width: number, height: number, customPage = false): "desktop" | "mobile" {
  return width <= WEB_LAYOUT_COMPACT_WIDTH || (!customPage && height <= WEB_LAYOUT_COMPACT_HEIGHT)
    ? "mobile"
    : "desktop";
}
export const nextWebLayoutComponentId = (components: readonly { readonly id: string }[]): string | null => components.length >= WEB_LAYOUT_COMPONENT_LIMIT ? null : Array.from({ length: WEB_LAYOUT_COMPONENT_LIMIT + 1 }, (_, index) => `layout_${index + 1}`).find(id => !components.some(row => row.id === id)) ?? null;

export const WEB_ADDITIONAL_LAYOUT_LABELS = { additional: "收藏总览", gallery: "CG 画廊", music: "音乐室", replay: "场景回想", endings: "结局收集" } as const;
export type WebAdditionalLayoutSurface = keyof typeof WEB_ADDITIONAL_LAYOUT_LABELS;
export type WebLayoutSurface = "title" | "reading" | "menu" | "save" | "history" | "preferences" | "credits" | "ending" | WebAdditionalLayoutSurface;
export const WEB_LAYOUT_SURFACE_LABELS = { title: "标题", reading: "阅读", menu: "阅读菜单", save: "存读档", history: "剧情历史", preferences: "玩家设置", credits: "制作名单", ending: "结局", ...WEB_ADDITIONAL_LAYOUT_LABELS } as const;
export const WEB_OPTIONAL_LAYOUT_SURFACES = ["menu", "save", "history", "preferences", "credits", "ending", "additional", "gallery", "music", "replay", "endings"] as const;
export const webLayoutIsAdditional = (surface: string): surface is WebAdditionalLayoutSurface => Object.hasOwn(WEB_ADDITIONAL_LAYOUT_LABELS, surface);
export const webLayoutIsPanel = (surface: WebLayoutSurface) => surface !== "title" && surface !== "reading";
export function webLayoutRegionNames(surface: WebLayoutSurface) {
  if (webLayoutIsAdditional(surface)) return { primary: surface === "additional" ? "收藏分组与发现进度" : "分组内容与原操作", secondary: surface === "additional" ? "收藏标题与返回游戏" : "分组标题、返回总览与游戏" };
  return { title: { primary: "作品信息", secondary: "开始与作品操作" }, reading: { primary: "对白与姓名头像", secondary: "阅读常用操作" }, menu: { primary: "阅读操作与进度", secondary: "菜单标题与返回" }, save: { primary: "槽位、确认与备份", secondary: "存档标题与返回" }, history: { primary: "查找与剧情记录", secondary: "历史标题与返回" }, preferences: { primary: "阅读、声音与显示设置", secondary: "设置标题与返回" }, credits: { primary: "制作人员、链接与鸣谢", secondary: "名单标题与返回" }, ending: { primary: "结局信息、收藏与读档", secondary: "返回标题／原剧情" } }[surface];
}
export const WEB_LAYOUT_COLLECTION_VIEWS = {
  additional: "overview", gallery: "gallery", music: "music", replay: "replay", endings: "endings", currentEnding: "endings",
} as const;
export type WebLayoutCollectionAction = keyof typeof WEB_LAYOUT_COLLECTION_VIEWS;
export type WebLayoutAction = "start" | "load" | "save" | "menu" | "history" | "readingLog" | "routeMap" | "preferences" | "credits" | "artwork" | "resume" | "caseMove" | "caseTalk" | WebLayoutCollectionAction;
export const WEB_LAYOUT_ACTION_LABELS = {
  start: "开始故事", load: "读取存档", save: "保存进度", menu: "阅读菜单", history: "剧情历史", readingLog: "直接打开阅读记录", routeMap: "直接打开路线图", preferences: "玩家设置", credits: "制作名单", artwork: "欣赏画面", resume: "返回原页面",
  caseMove: "打开现场移动", caseTalk: "打开现场交谈",
  ...WEB_ADDITIONAL_LAYOUT_LABELS, currentEnding: "查看当前结局",
} as const;
export function webLayoutLocationMenu(action: WebLayoutAction): "move" | "talk" | undefined {
  if (action === "caseMove") return "move";
  if (action === "caseTalk") return "talk";
}
export const webLayoutIsCollectionAction = (action: WebLayoutAction): action is WebLayoutCollectionAction => Object.hasOwn(WEB_LAYOUT_COLLECTION_VIEWS, action);
const collectionCategories = ["gallery", "music", "replay", "endings"] as const;
function collectFrom(...actions: WebLayoutAction[]): readonly WebLayoutAction[] {
  return [...actions, "additional", ...collectionCategories];
}
const actionsBySurface: Partial<Record<WebLayoutSurface, readonly WebLayoutAction[]>> = {
  title: collectFrom("start", "load", "preferences", "credits"),
  reading: collectFrom("menu", "save", "load", "history", "readingLog", "routeMap", "preferences", "artwork", "caseMove", "caseTalk"),
  menu: collectFrom("resume", "save", "load", "history", "readingLog", "routeMap", "preferences", "credits"),
  ending: [...collectFrom("resume", "load"), "currentEnding"],
  additional: ["resume", ...collectionCategories],
};
export const webLayoutActions = (surface: WebLayoutSurface): readonly WebLayoutAction[] => actionsBySurface[surface] ?? ["resume"];
export interface WebLayoutBox extends JsonObject {
  readonly anchor: "top-left" | "top-center" | "top-right" | "middle-left" | "middle-center" | "middle-right" | "bottom-left" | "bottom-center" | "bottom-right";
  readonly x: number; readonly y: number; readonly width: number; readonly height: number;
}
export interface WebLayoutPair extends JsonObject { readonly primary: WebLayoutBox; readonly secondary: WebLayoutBox; }
export interface WebLayoutComponent extends JsonObject {
  readonly sizing?:WebLayoutSizing;
  readonly viewportRules?: readonly WebLayoutViewportRule[];
  readonly id: string; readonly kind: "text" | "image" | "button" | "meter"; readonly text: string;
  readonly assetId: string; readonly action: WebLayoutAction; readonly fit: "cover" | "contain";
  readonly desktop: WebLayoutBox; readonly mobile: WebLayoutBox | null;
  readonly visibility?: "all" | "desktop" | "mobile";
  readonly name?: string;
  readonly hidden?: boolean;
  readonly locked?: boolean;
  readonly appearance?: WebLayoutComponentAppearance;
  readonly appearanceStates?: WebLayoutAppearanceStates;
  readonly motion?: WebLayoutComponentMotion;
  readonly conditions?: WebLayoutComponentConditions;
  readonly interaction?: WebLayoutInteraction;
  readonly navigation?:WebLayoutNavigation;
  readonly itemCommandIds?: readonly string[];
  readonly itemCommandOnly?: boolean;
  readonly choiceBindings?: readonly WebChoiceOptionScope[];
  readonly choiceBindingsOnly?: boolean;
  readonly imageStates?: WebLayoutImageStates;
  readonly meter?: WebLayoutMeter;
  readonly textBinding?: WebLayoutTextBinding;
  readonly layer?: "background" | "foreground";
}
export interface WebPageLayout extends JsonObject {
  readonly containers?:readonly WebLayoutContainer[];
  readonly enabled: boolean; readonly inset: number; readonly desktop: WebLayoutPair; readonly mobile: WebLayoutPair | null;
  readonly components: readonly WebLayoutComponent[];
}
export interface WebPlayerLayout extends JsonObject { readonly pages?:readonly WebCustomPage[]; readonly title: WebPageLayout; readonly reading: WebPageLayout; readonly menu?: WebPageLayout; readonly save?: WebPageLayout; readonly history?: WebPageLayout; readonly preferences?: WebPageLayout; readonly credits?: WebPageLayout; readonly ending?: WebPageLayout; readonly additional?: WebPageLayout; readonly gallery?: WebPageLayout; readonly music?: WebPageLayout; readonly replay?: WebPageLayout; readonly endings?: WebPageLayout; }
export const webPlayerLayoutPages = (layout: WebPlayerLayout): readonly WebPageLayout[] => [layout.title, layout.reading, ...WEB_OPTIONAL_LAYOUT_SURFACES.flatMap(surface => layout[surface] ? [layout[surface]!] : []),...(layout.pages??[]).map(p=>p.layout)];
export function defaultWebLayoutPair(surface: WebLayoutSurface, mobile = false): WebLayoutPair {
  if (webLayoutIsPanel(surface)) return { primary: { anchor: "bottom-center", x: 0, y: 0, width: mobile ? 100 : 88, height: 70 }, secondary: { anchor: "top-center", x: 0, y: 0, width: mobile ? 100 : 88, height: mobile ? 24 : 20 } };
  return surface === "title" ? { primary: { anchor: "top-center", x: 0, y: 0, width: 92, height: 32 }, secondary: { anchor: "bottom-center", x: 0, y: 0, width: 92, height: 62 } }
    : { primary: { anchor: "bottom-center", x: 0, y: 0, width: 96, height: mobile ? 64 : 40 }, secondary: { anchor: "top-right", x: 0, y: 0, width: 68, height: 18 } };
}
export function defaultWebPlayerLayout(): WebPlayerLayout {
  return { title: defaultWebPageLayout("title"), reading: defaultWebPageLayout("reading") };
}
export const defaultWebPageLayout = (surface: WebLayoutSurface): WebPageLayout => ({ enabled: false, inset: 16, desktop: defaultWebLayoutPair(surface), mobile: null, components: [] });
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const keys = (value: unknown, names: readonly string[]): value is Record<string, unknown> => object(value) && Object.keys(value).length === names.length && names.every(name => Object.hasOwn(value, name));
const enumeration = (value: unknown, values: readonly string[]) => typeof value === "string" && values.includes(value);
const choiceBindings = (value: unknown) => Array.isArray(value) && value.length <= WEB_LAYOUT_CHOICE_BINDING_LIMIT &&
  value.every(row => keys(row, ["sceneId", "choiceId", "optionId"]) &&
    [row.sceneId, row.choiceId, row.optionId].every(id => typeof id === "string" && id.trim().length > 0 && id.length <= 256)) &&
  new Set(value.map(row => JSON.stringify([row.sceneId, row.choiceId]))).size === value.length;
const componentKeys = (value: unknown): value is Record<string, unknown> => object(value) && keys(Object.fromEntries(Object.entries(value).filter(([key]) => !["sizing", "viewportRules", "visibility", "name", "hidden", "locked", "appearance", "appearanceStates", "motion", "conditions", "interaction", "navigation", "itemCommandIds", "itemCommandOnly", "choiceBindings", "choiceBindingsOnly", "textBinding", "layer", "meter", "imageStates"].includes(key))), ["id", "kind", "text", "assetId", "action", "fit", "desktop", "mobile"]) &&
  (!Object.hasOwn(value,"sizing")||isWebLayoutSizing(value.sizing,String(value.kind))) &&
  (!Object.hasOwn(value,"viewportRules") || enumeration(value.kind, ["text", "image", "button", "meter"]) &&
    isWebLayoutViewportRules(value.viewportRules, value.kind as WebLayoutComponent["kind"], [
      webLayoutSizingRules(value as Pick<WebLayoutComponent,"sizing">,false),
      webLayoutSizingRules(value as Pick<WebLayoutComponent,"sizing">,true),
    ])) &&
  (!Object.hasOwn(value, "visibility") || enumeration(value.visibility, ["all", "desktop", "mobile"])) &&
  (!Object.hasOwn(value, "name") || typeof value.name === "string" && value.name.trim().length > 0 && value.name.length <= 60) &&
  (!Object.hasOwn(value, "hidden") || typeof value.hidden === "boolean") && (!Object.hasOwn(value, "locked") || typeof value.locked === "boolean") &&
  (!Object.hasOwn(value, "appearance") || isWebLayoutComponentAppearance(value.appearance, value.kind === "button", value.kind !== "image")) &&
  (!Object.hasOwn(value, "appearanceStates") || isWebLayoutAppearanceStates(value.appearanceStates, String(value.kind))) &&
  (!Object.hasOwn(value, "motion") || isWebLayoutComponentMotion(value.motion, value.kind === "button")) &&
  (!Object.hasOwn(value, "conditions") || isWebLayoutComponentConditions(value.conditions, value.kind === "button")) &&
  (!Object.hasOwn(value,"navigation")||value.kind==="button"&&isWebLayoutNavigation(value.navigation)) &&
  (!Object.hasOwn(value, "interaction") || value.kind === "button" && isWebLayoutInteraction(value.interaction)) &&
  (!Object.hasOwn(value, "itemCommandOnly") || (value.kind === "button" && typeof value.itemCommandOnly === "boolean")) &&
  (!Object.hasOwn(value, "choiceBindings") || value.kind === "button" && choiceBindings(value.choiceBindings)) &&
  (!Object.hasOwn(value, "choiceBindingsOnly") || value.kind === "button" && typeof value.choiceBindingsOnly === "boolean") &&
  (!Object.hasOwn(value, "itemCommandIds") || value.kind === "button" && Array.isArray(value.itemCommandIds) &&
    new Set(value.itemCommandIds).size === value.itemCommandIds.length &&
    value.itemCommandIds.every(id => typeof id === "string" && /^[A-Za-z][A-Za-z0-9_.-]{0,127}$/u.test(id))) &&
  (!Object.hasOwn(value, "textBinding") || ["text", "button"].includes(String(value.kind)) && isWebLayoutTextBinding(value.textBinding)) &&
  (!Object.hasOwn(value, "layer") || value.kind !== "button" && enumeration(value.layer, ["background", "foreground"])) &&
  (!Object.hasOwn(value, "imageStates") || value.kind === "image" && isWebLayoutImageStates(value.imageStates)) &&
  (value.kind === "meter" ? isWebLayoutMeter(value.meter) : !Object.hasOwn(value, "meter"));
const number = (value: unknown, min: number, max: number) => typeof value === "number" && Number.isFinite(value) && Number.isInteger(value) && value >= min && value <= max;
export function isWebLayoutBox(value: unknown): value is WebLayoutBox {
  return keys(value, ["anchor", "x", "y", "width", "height"]) && typeof value.anchor === "string" && /^(top|middle|bottom)-(left|center|right)$/u.test(value.anchor) && number(value.x, -50, 50) && number(value.y, -50, 50) && number(value.width, 12, 100) && number(value.height, 8, 90);
}
const pair = (value: unknown) => keys(value, ["primary", "secondary"]) && isWebLayoutBox(value.primary) && isWebLayoutBox(value.secondary);
export function isWebLayoutComponent(component: unknown, surface: WebLayoutSurface): component is WebLayoutComponent {
  return componentKeys(component) && typeof component.id === "string" && /^layout_[a-zA-Z0-9_-]{1,48}$/u.test(component.id) && enumeration(component.kind, ["text", "image", "button", "meter"]) && typeof component.text === "string" && component.text.trim().length > 0 && component.text.length <= (component.kind === "button" ? 48 : 200) && typeof component.assetId === "string" && (component.assetId === "" || /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/u.test(component.assetId)) && (component.kind === "image" || component.assetId === "") && webLayoutActions(surface).includes(component.action as WebLayoutAction) && enumeration(component.fit, ["cover", "contain"]) && isWebLayoutBox(component.desktop) && (component.mobile === null || isWebLayoutBox(component.mobile));
}
export function isWebPlayerLayout(value: unknown): value is WebPlayerLayout {
  return object(value) && keys(value, ["title", "reading", ...WEB_OPTIONAL_LAYOUT_SURFACES.filter(surface => Object.hasOwn(value, surface)),...(Object.hasOwn(value,"pages")?["pages"]:[])]) && (!Object.hasOwn(value,"pages")||isWebCustomPages(value.pages)) && (["title", "reading", ...WEB_OPTIONAL_LAYOUT_SURFACES] as const).filter(surface => Object.hasOwn(value, surface)).every(surface => {
    const page = value[surface];
    return object(page) && keys(page, ["enabled", "inset", "desktop", "mobile", "components",...(Object.hasOwn(page,"containers")?["containers"]:[])]) && typeof page.enabled === "boolean" && number(page.inset, 12, 40) && pair(page.desktop) && (page.mobile === null || pair(page.mobile)) && Array.isArray(page.components) && page.components.length <= WEB_LAYOUT_COMPONENT_LIMIT && new Set(page.components.map(component => object(component) ? component.id : null)).size === page.components.length && page.components.every(component => isWebLayoutComponent(component, surface)) && (!Object.hasOwn(page,"containers")||isWebLayoutContainers(page.containers,page.components as WebLayoutComponent[],isWebLayoutBox));
  }) && validWebCustomPageLinks(value as unknown as WebPlayerLayout);
}
