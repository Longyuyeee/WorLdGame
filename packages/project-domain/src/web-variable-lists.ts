import type { JsonObject } from "./types";

export const listKinds = ["records", "contacts", "tasks", "items", "shelf"] as const;
export type ListKind = typeof listKinds[number];
export const listLabels = { records:"证物册", contacts:"联系人", tasks:"任务", items:"背包", shelf:"货架" };

export interface VariableListLayout extends JsonObject {
  readonly width: number;
  readonly align: "start" | "center" | "end";
  readonly columns: number;
  readonly rows: number;
  readonly gap: number;
  readonly selected: string;
  readonly disabled: string;
  readonly empty: string;
}
export type VariableLayouts = JsonObject & Partial<Record<ListKind, VariableListLayout>>;

export function listLimits(kind: ListKind) {
  return kind === "records" ? {columns:6, rows:2} :
    kind === "shelf" ? {columns:3, rows:4} : {columns:2, rows:4};
}

export function defaultListLayout(kind: ListKind): VariableListLayout {
  const [columns, rows] = {records:[4,1],contacts:[1,3],tasks:[1,3],items:[2,2],shelf:[2,3]}[kind] as [number,number];
  return {width:100, align:"center", columns, rows, gap:8, selected:"#84ebd6", disabled:"#96b0c7",
    empty:{records:"暂未收录证物",contacts:"暂无联系人",tasks:"暂无任务",items:"暂无随身物品",shelf:"暂无在售商品"}[kind]};
}

function integer(v: unknown, min: number, max: number) {
  return typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;
}
function color(v:unknown) {
  return typeof v === "string" && /^#[a-f0-9]{6}$/i.test(v);
}
export function isVariableLayouts(value:unknown): value is VariableLayouts {
  if (!value || typeof value !== "object" || Array.isArray(value) || !Object.keys(value).length) return false;
  return Object.entries(value).every(([key, row]) => {
    if (!listKinds.includes(key as ListKind) || !row || typeof row !== "object" || Array.isArray(row)) return false;
    const limit = listLimits(key as ListKind);
    return Object.keys(row).length === 8 && integer(row.width,60,100) && ["start","center","end"].includes(row.align)
      && integer(row.columns,1,limit.columns) && integer(row.rows,1,limit.rows) && integer(row.gap,0,16)
      && color(row.selected) && color(row.disabled) && typeof row.empty === "string" && !!row.empty.trim()
      && row.empty.length <= 48 && !/[\r\n]/.test(row.empty);
  });
}

// Keep the selected object through inserts and reordering. Removal selects the nearest survivor.
export function listWindow(ids: readonly string[], layout: VariableListLayout, anchor?: {id:string;index:number}) {
  const capacity = layout.columns * layout.rows;
  const found = anchor ? ids.indexOf(anchor.id) : -1;
  const index = found >= 0 ? found : Math.max(0,Math.min(ids.length - 1,anchor?.index ?? 0));
  const page = Math.floor(index / capacity);
  return {index, page, capacity, start:page*capacity, pages:Math.max(1,Math.ceil(ids.length/capacity))};
}
