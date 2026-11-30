import {webLayoutContainerOwner,webLayoutSizingRules,webLayoutWidthMode} from '@world-studio/project-domain';
import { type WebLayoutComponent, type WebLayoutComponentStyle, type WebLayoutSurface, type WebPageLayout } from "@world-studio/project-domain";
import { layoutBoxFromRect, layoutBoxRect, layoutMinimum, type LayoutRect } from "@world-studio/player-shell/layout";
import { selectedLayoutBox, type LayoutDevice } from "./player-layout-edit";
import { patchLayoutComponentStyle, withLayoutComponentAppearance, type LayoutComponentStylePatch } from "./layout-component-style";

export const selectedLayoutComponents = (page: WebPageLayout, ids: readonly string[]) => page.components.filter(row => ids.includes(row.id));
export const layoutSelectionBounds = (rects: readonly LayoutRect[]): LayoutRect | null => rects.length ? { left: Math.min(...rects.map(row => row.left)), top: Math.min(...rects.map(row => row.top)), width: Math.max(...rects.map(row => row.left + row.width)) - Math.min(...rects.map(row => row.left)), height: Math.max(...rects.map(row => row.top + row.height)) - Math.min(...rects.map(row => row.top)) } : null;
const geometry = (page: WebPageLayout, surface: WebLayoutSurface, device: LayoutDevice, ids: readonly string[], area: LayoutRect) => selectedLayoutComponents(page, ids).filter(row => !row.locked&&!webLayoutContainerOwner(page,row.id,true,device)&&webLayoutWidthMode(webLayoutSizingRules(row,device==='mobile'))==='box').map(row => { const box = selectedLayoutBox(page, surface, device, row.id)!; return { row, box, rect: layoutBoxRect(box, area, ...layoutMinimum(surface, row.id, row.kind)) }; });
const usable = (area: LayoutRect) => [area.left, area.top, area.width, area.height].every(Number.isFinite) && area.width > 0 && area.height > 0;
function replaceGeometry(page: WebPageLayout, device: LayoutDevice, rows: ReturnType<typeof geometry>, area: LayoutRect, next: (rect: LayoutRect, index: number) => LayoutRect): WebPageLayout {
  const boxes = new Map(rows.map(({ row, box, rect }, index) => [row.id, { ...layoutBoxFromRect(box, next(rect, index), area), width: box.width, height: box.height }]));
  const components = page.components.map(row => boxes.has(row.id) ? { ...row, [device]: boxes.get(row.id)! } : row);
  return JSON.stringify(components) === JSON.stringify(page.components) ? page : { ...page, components };
}
export function moveLayoutSelection(page: WebPageLayout, surface: WebLayoutSurface, device: LayoutDevice, ids: readonly string[], area: LayoutRect, dx: number, dy: number): WebPageLayout {
  if (!usable(area) || !Number.isFinite(dx) || !Number.isFinite(dy) || dx === 0 && dy === 0) return page;
  const rows = geometry(page, surface, device, ids, area), bounds = layoutSelectionBounds(rows.map(row => row.rect)); if (!bounds) return page;
  // Use a common integer-percent step so rounding at the boundary cannot deform the selection.
  const step = (delta: number, size: number, low: number, high: number) => Math.max(Math.ceil(low / size * 100 - 1e-7), Math.min(Math.floor(high / size * 100 + 1e-7), Math.round(delta / size * 100))) * size / 100;
  const x = step(dx, area.width, area.left - bounds.left, area.left + area.width - bounds.left - bounds.width), y = step(dy, area.height, area.top - bounds.top, area.top + area.height - bounds.top - bounds.height);
  if (!x && !y) return page;
  return replaceGeometry(page, device, rows, area, rect => ({ ...rect, left: rect.left + x, top: rect.top + y }));
}
export type LayoutArrangeOperation = "left" | "center" | "right" | "top" | "middle" | "bottom" | "horizontal" | "vertical";
export function arrangeLayoutSelection(page: WebPageLayout, surface: WebLayoutSurface, device: LayoutDevice, ids: readonly string[], area: LayoutRect, operation: LayoutArrangeOperation, reference: "selection" | "stage"): WebPageLayout {
  if (!usable(area)) return page;
  const rows = geometry(page, surface, device, ids, area), bounds = layoutSelectionBounds(rows.map(row => row.rect)); if (!bounds) return page;
  if (operation === "horizontal" || operation === "vertical") {
    if (rows.length < 3) throw Error("等距排列至少需要3个未锁定对象。");
    const horizontal = operation === "horizontal", start = horizontal ? "left" : "top", size = horizontal ? "width" : "height";
    rows.sort((a, b) => a.rect[start] - b.rect[start]);
    const first = rows[0]!.rect[start], last = rows.at(-1)!.rect, extent = last[start] + last[size] - first, gap = (extent - rows.reduce((sum, row) => sum + row.rect[size], 0)) / (rows.length - 1);
    if (gap < -.01) throw Error("选中对象之间空间不足，请先拉开首尾位置或缩小尺寸，再等距排列。");
    let cursor = first;
    return replaceGeometry(page, device, rows, area, rect => { const result = { ...rect, [start]: cursor }; cursor += rect[size] + Math.max(0, gap); return result; });
  }
  if (reference === "selection" && rows.length < 2) throw Error("按选中对象边界对齐至少需要2个未锁定对象。");
  const target = reference === "stage" ? area : bounds;
  return replaceGeometry(page, device, rows, area, rect => ({ ...rect,
    left: operation === "left" ? target.left : operation === "center" ? target.left + (target.width - rect.width) / 2 : operation === "right" ? target.left + target.width - rect.width : rect.left,
    top: operation === "top" ? target.top : operation === "middle" ? target.top + (target.height - rect.height) / 2 : operation === "bottom" ? target.top + target.height - rect.height : rect.top }));
}
export function resizeLayoutSelection(page: WebPageLayout, device: LayoutDevice, ids: readonly string[], patch: { width?: number; height?: number }): WebPageLayout {
  for (const [key, value] of Object.entries(patch)) if (!Number.isInteger(value) || value < (key === "width" ? 12 : 8) || value > (key === "width" ? 100 : 90)) throw Error("宽度请输入12–100，高度请输入8–90的整数百分比。");
  return { ...page, components: page.components.map(row => {if(!ids.includes(row.id)||row.locked||webLayoutContainerOwner(page,row.id,true,device))return row;const rules=webLayoutSizingRules(row,device==='mobile'),allowed={...(patch.width!==undefined&&webLayoutWidthMode(rules)==='box'?{width:patch.width}:{}),...(patch.height!==undefined&&rules.heightMode!=='content'?{height:patch.height}:{})};return Object.keys(allowed).length?{...row,[device]:{...(device==='mobile'?row.mobile??row.desktop:row.desktop),...allowed}}:row;}) };
}
export function batchLayoutComponentStyle(page: WebPageLayout, ids: readonly string[], patch: LayoutComponentStylePatch): WebPageLayout {
  return { ...page, components: page.components.map(row => {
    if (!ids.includes(row.id)) return row;
    const allowed = row.kind === "image" ? Object.fromEntries(Object.entries(patch).filter(([key]) => !["font", "fontSize", "fontWeight", "align", "color"].includes(key))) : patch;
    return Object.keys(allowed).length ? withLayoutComponentAppearance(row, patchLayoutComponentStyle(row, "normal", allowed)) : row;
  }) };
}
export function sharedLayoutStyle(rows: readonly WebLayoutComponent[], key: keyof WebLayoutComponentStyle) {
  const first = rows[0]?.appearance?.normal?.[key];
  return { value: first, mixed: rows.some(row => JSON.stringify(row.appearance?.normal?.[key]) !== JSON.stringify(first)), defined: rows.length > 0 && rows.every(row => row.appearance?.normal?.[key] !== undefined), any: rows.some(row => row.appearance?.normal?.[key] !== undefined) };
}
