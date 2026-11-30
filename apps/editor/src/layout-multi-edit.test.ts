import { expect, it } from "vitest";
import { defaultWebPageLayout, defaultWebLayoutMotionCue, defaultWebLayoutMeter, isWebLayoutComponent, type WebLayoutComponent } from "@world-studio/project-domain";
import { layoutBoxRect, layoutMinimum } from "@world-studio/player-shell/layout";
import { arrangeLayoutSelection, batchLayoutComponentStyle, moveLayoutSelection, resizeLayoutSelection, sharedLayoutStyle } from "./layout-multi-edit";
const area = { left: 16, top: 16, width: 1000, height: 600 };
const component = (id: string, x: number, y: number, width = 20): WebLayoutComponent => ({ id, name: id, kind: "text", text: "状态", assetId: "", action: "preferences", fit: "contain", desktop: { anchor: "top-left", x, y, width, height: 10 }, mobile: null, appearance: { normal: { color: "#aabbcc", radius: 12 } } });
const rows: WebLayoutComponent[] = [component("layout_1", 5, 5), { ...component("layout_2", 0, 25, 12), desktop: { anchor: "middle-center", x: 10, y: 5, width: 12, height: 10 } }, { ...component("layout_3", 0, 0), desktop: { anchor: "bottom-right", x: -5, y: -5, width: 20, height: 10 } }], ids = rows.map(row => row.id), page = { ...defaultWebPageLayout("title"), enabled: true, components: rows };
const rect = (row: WebLayoutComponent, mobile = false) => layoutBoxRect(mobile ? row.mobile ?? row.desktop : row.desktop, area, ...layoutMinimum("title", row.id, row.kind));
it("aligns different anchors against selection or stage using actual geometry while preserving sizes and content", () => {
  const aligned = arrangeLayoutSelection(page, "title", "desktop", ids, area, "left", "selection"); expect(aligned.components.map(row => rect(row).left)).toEqual([66, 66, 66]);
  const centered = arrangeLayoutSelection(page, "title", "desktop", ids, area, "center", "stage"); for (const row of centered.components) expect(rect(row).left + rect(row).width / 2).toBe(516);
  for (let i = 0; i < rows.length; i++) { expect(aligned.components[i]!.desktop.width).toBe(rows[i]!.desktop.width); expect(aligned.components[i]!.desktop.height).toBe(rows[i]!.desktop.height); expect(aligned.components[i]!.text).toBe(rows[i]!.text); expect(aligned.components[i]!.mobile).toBeNull(); }
});
it("distributes gaps without changing endpoints and refuses overlaps or too few movable objects", () => {
  const spaced = arrangeLayoutSelection(page, "title", "desktop", ids, area, "horizontal", "selection"), boxes = spaced.components.map(row => rect(row)); expect(boxes[0]!.left).toBe(rect(rows[0]!).left); expect(boxes[2]!.left).toBe(rect(rows[2]!).left); expect(Math.abs((boxes[1]!.left - boxes[0]!.left - boxes[0]!.width) - (boxes[2]!.left - boxes[1]!.left - boxes[1]!.width))).toBeLessThanOrEqual(10);
  expect(() => arrangeLayoutSelection(page, "title", "desktop", ids.slice(0, 2), area, "vertical", "stage")).toThrow("至少需要3");
  const crowded = { ...page, components: rows.map(row => ({ ...row, desktop: { ...row.desktop, anchor: "top-left" as const, x: 10 } })) }; expect(() => arrangeLayoutSelection(crowded, "title", "desktop", ids, area, "horizontal", "selection")).toThrow("空间不足"); expect(page.components).toBe(rows);
});
it("moves a selection with a common boundary limit, skips locked objects, and creates only current-device overrides", () => {
  const locked = { ...page, components: rows.map((row, i) => i === 1 ? { ...row, locked: true } : row) }, moved = moveLayoutSelection(locked, "title", "mobile", ids, area, 500, 500);
  expect(moved.components[1]).toBe(locked.components[1]); expect(moved.components[0]!.desktop).toEqual(rows[0]!.desktop); expect(moved.components[2]!.desktop).toEqual(rows[2]!.desktop);
  const a = rect(moved.components[0]!, true), b = rect(moved.components[2]!, true); expect(a.left - rect(rows[0]!).left).toBe(b.left - rect(rows[2]!).left); expect(a.top - rect(rows[0]!).top).toBe(b.top - rect(rows[2]!).top); expect(b.left + b.width).toBe(area.left + area.width); expect(b.top + b.height).toBe(area.top + area.height);
  expect(moveLayoutSelection(page, "title", "desktop", ids, area, NaN, 1)).toBe(page);
  const sized = resizeLayoutSelection(locked, "mobile", ids, { width: 30, height: 15 }); expect(sized.components[1]).toBe(locked.components[1]); expect(sized.components[0]!.mobile).toMatchObject({ width: 30, height: 15 }); expect(sized.components[0]!.desktop).toEqual(rows[0]!.desktop); expect(() => resizeLayoutSelection(page, "desktop", ids, { width: 101 })).toThrow("宽度");
});
it("patches eligible default properties and shows mixed inheritance without replacing conditions, image states or motion", () => {
  const button: WebLayoutComponent = { ...rows[0]!, kind: "button", appearance: { normal: { color: "#112233" }, hover: { color: "#ffccaa" } }, conditions: { enabled: { match: "all", rules: [{ variableId: "flag", operator: "eq", value: true }] } }, appearanceStates: { rules: [{ id: "style_1", name: "线索", when: { match: "all", rules: [{ variableId: "flag", operator: "eq", value: true }] }, appearance: { normal: { color: "#ffffff" } } }] }, motion: { entrance: defaultWebLayoutMotionCue("entrance", "rise") } }, image: WebLayoutComponent = { ...rows[1]!, kind: "image" }, meter: WebLayoutComponent = { ...rows[2]!, kind: "meter", meter: defaultWebLayoutMeter("score") }, source = { ...page, components: [button, image, meter] };
  const result = batchLayoutComponentStyle(source, ids, { font: "serif", color: "#ffeedd", radius: 18 }); expect(result.components[0]!.appearance!.normal).toMatchObject({ font: "serif", color: "#ffeedd", radius: 18 }); expect(result.components[1]!.appearance!.normal!.font).toBeUndefined(); expect(result.components[1]!.appearance!.normal!.color).toBe("#aabbcc"); expect(result.components[1]!.appearance!.normal!.radius).toBe(18); expect(result.components[2]!.meter).toEqual(meter.meter);
  expect(result.components[0]!.conditions).toEqual(button.conditions); expect(result.components[0]!.appearanceStates).toEqual(button.appearanceStates); expect(result.components[0]!.motion).toEqual(button.motion); expect(result.components[0]!.appearance!.hover).toEqual(button.appearance!.hover);
  const reset = batchLayoutComponentStyle(result, ids, { radius: undefined }); expect(reset.components.every(row => row.appearance?.normal?.radius === undefined)).toBe(true); expect(sharedLayoutStyle(source.components, "color").mixed).toBe(true); expect(sharedLayoutStyle(result.components, "radius")).toMatchObject({ mixed: false, defined: true, value: 18 });
  for (const row of result.components) expect(isWebLayoutComponent(row, "title")).toBe(true);
});
it("keeps relative spacing when an odd-width centered object reaches a fractional-percent boundary", () => {
  const first = component("layout_1", 5, 5), centered = { ...component("layout_2", 0, 5, 13), desktop: { anchor: "top-center" as const, x: 34, y: 5, width: 13, height: 10 } }, source = { ...page, components: [first, centered] };
  const moved = moveLayoutSelection(source, "title", "desktop", [first.id, centered.id], area, 500, 0), delta = moved.components.map((row, i) => rect(row).left - rect(source.components[i]!).left);
  expect(delta).toEqual([90, 90]); expect(rect(moved.components[1]!).left + rect(moved.components[1]!).width).toBeLessThanOrEqual(area.left + area.width);
});
