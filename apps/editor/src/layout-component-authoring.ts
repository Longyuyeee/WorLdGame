import { nextWebLayoutComponentId } from "@world-studio/project-domain";
import type { WebLayoutComponent, WebPageLayout } from "@world-studio/project-domain";

const componentFieldLabels:Readonly<Record<string,string>>={
  viewportRules:'画幅覆盖',desktop:'桌面位置',mobile:'手机位置',sizing:'尺寸规则',appearance:'外观与状态',appearanceStates:'条件外观',
  imageStates:'图片状态',text:'文字',name:'名称',assetId:'图片',fit:'图片适配',action:'按钮动作',navigation:'页面去向',itemCommandIds:'道具命令',itemCommandOnly:'仅在命中时显示',choiceBindings:'剧情选项',choiceBindingsOnly:'仅在命中剧情选项时显示',
  conditions:'显示与交互条件',interaction:'变量动作',textBinding:'变量文字',motion:'动效',meter:'数值条',
  hidden:'隐藏',locked:'位置锁定',visibility:'设备显示',layer:'图层',kind:'组件类型',
};
export const layoutComponentFieldLabel=(field:string)=>componentFieldLabels[field]??'组件参数';

export const componentLabel = (component: WebLayoutComponent) => component.name || component.text.slice(0, 24);
type ComponentFields = Pick<WebLayoutComponent, "sizing" | "navigation" | "itemCommandIds" | "itemCommandOnly" | "choiceBindings" | "choiceBindingsOnly" | "name" | "text" | "assetId" | "action" | "fit" | "desktop" | "mobile" | "visibility" | "hidden" | "locked" | "appearance" | "motion" | "conditions" | "interaction" | "textBinding" | "layer" | "meter" | "imageStates" | "appearanceStates">;
type ComponentPatch = { readonly [K in keyof ComponentFields]?: ComponentFields[K] | undefined };
export function updateLayoutComponent(page: WebPageLayout, id: string, patch: ComponentPatch): WebPageLayout {
  return { ...page, components: page.components.map(row => row.id === id ? Object.fromEntries(Object.entries({ ...row, ...patch }).filter(([, value]) => value !== undefined)) as unknown as WebLayoutComponent : row) };
}
export function copyLayoutComponent(page: WebPageLayout, id: string): { page: WebPageLayout; selection: string } | null {
  const source = page.components.find(row => row.id === id);
  const nextId = nextWebLayoutComponentId(page.components);
  if (!source || !nextId) return null;
  const copy = JSON.parse(JSON.stringify(source)) as WebLayoutComponent;
  const suffix = " · 副本";
  const shift = (box: WebLayoutComponent["desktop"]) => ({ ...box, x: Math.min(50, box.x + 4), y: Math.min(50, box.y + 4) });
  return { selection: nextId, page: { ...page, components: [...page.components, { ...copy, id: nextId, name: componentLabel(source).slice(0, 60 - suffix.length) + suffix, hidden: false, locked: false, desktop: shift(copy.desktop), mobile: copy.mobile ? shift(copy.mobile) : null }] } };
}
export function reorderLayoutComponent(page: WebPageLayout, id: string, direction: -1 | 1): WebPageLayout {
  const index = page.components.findIndex(row => row.id === id), next = index + direction;
  if (index < 0 || next < 0 || next >= page.components.length) return page;
  const components = [...page.components]; [components[index], components[next]] = [components[next]!, components[index]!];
  return { ...page, components };
}
