import type { ActivityBoard, ShelfGood } from "./activity-board";
import type { CanonicalProject, JsonObject, JsonValue } from "./types";

export type ShelfRestockEdits = Readonly<Record<string, number | string>>;
export interface ShelfRestock extends JsonObject {
  sceneId:string; label:string;
  rules?:Record<string,import("./activity-cycle").DeliveryRule>;
}

export function isStockCount(value:unknown):value is number {
  return typeof value==="number" && Number.isSafeInteger(value) && value>=0;
}

// Only describe assignments that execute from the scene entrance on every path.
// A conditional reward, a sale or a calculated amount is not a replenishment.
export function shelfRestockSources(project:CanonicalProject, sceneId:string, goods:Record<string,ShelfGood>) {
  const rows = project.scripts[sceneId]?.statements ?? [];
  const stocks = new Set(Object.values(goods).map(g=>g.stock).filter((s):s is string=>!!s));
  const assignments = new Map<string,number>();
  const labels = new Map<unknown,number>();
  rows.forEach((row,i)=>{
    if (row.kind==="label") labels.set(row.name,i);
    if (row.kind==="set" && typeof row.variable==="string")
      assignments.set(row.variable,assignments.has(row.variable) ? -1 : i);
  });
  const sources = new Map<string,number|string>();
  let skipUntil = 0;
  for (const [i,row] of rows.entries()) {
    if (row.kind==="condition") {
      const end=labels.get(row.targetLabel);
      if (end===undefined || end<=i || row.targetSceneId && row.targetSceneId!==sceneId) break;
      skipUntil=Math.max(skipUntil,end);
    } else if (!["set","label","direction","dialogue","comment"].includes(String(row.kind))) break;
    const id=row.variable;
    if (i<skipUntil || row.kind!=="set" || typeof id!=="string" || !stocks.has(id) ||
        assignments.get(id)!==i || typeof row.expression!=="string") continue;
    const value=row.expression.trim();
    if (/^(0|[1-9][0-9]*)$/.test(value) && isStockCount(Number(value))) sources.set(id,Number(value));
    else if (id===value || restockVariable(project,sceneId,value)) sources.set(id,value);
  }
  return sources;
}

export function restockVariable(project:CanonicalProject,sceneId:string,id:string) {
  return /^[A-Za-z_][A-Za-z0-9_]*$/.test(id) && !["true","false"].includes(id) &&
    project.variables.variables.some(v=>v.type==="number" && v.id===id && isStockCount(v.defaultValue)) &&
    !project.scripts[sceneId]?.statements.some(s=>s.kind==="set" && s.variable===id);
}

function object(value:JsonValue | undefined):value is JsonObject {
  return !!value && typeof value==="object" && !Array.isArray(value);
}

// The script is authoritative. Preserve all unrelated statements, custom fields and
// forecasts. A linked forecast has the same stock, old source and overnight target.
export function applyShelfRestockEdits(project:CanonicalProject, board:ActivityBoard, edits:ShelfRestockEdits):CanonicalProject {
  const sceneId=board.restock?.sceneId;
  if (!sceneId || !Object.keys(edits).length) return project;
  const script=project.scripts[sceneId];
  if (!script || board.layout!=="counter" || !board.pageSize) throw Error("请重新选择补货场景。");
  const before=shelfRestockSources(project,sceneId,board.shelfGoods ?? {});
  for (const [stock,value] of Object.entries(edits)) {
    if (!before.has(stock) || !(isStockCount(value) || typeof value==="string" &&
      (stock===value || restockVariable(project,sceneId,value)))) throw Error("请检查商品的补货数量和来源。");
  }
  const scripts={...project.scripts,[sceneId]:{...script,statements:script.statements.map(s=>
    s.kind==="set" && typeof s.variable==="string" && Object.hasOwn(edits,s.variable)
      ? {...s,expression:String(edits[s.variable])} : s)}};
  for (const [id,doc] of Object.entries(scripts)) {
    const boards=doc.preservedFields?.activityBoards;
    if (!object(boards)) continue;
    const updated={...boards};
    let changed=false;
    for (const [key,entry] of Object.entries(boards)) {
      if (!object(entry) || !object(entry.summary) || !entry.summary.tomorrow || !Array.isArray(entry.summary.rows)) continue;
      const summary=entry.summary;
      const action=object(summary.review) ? summary.review.optionId : undefined;
      const options=doc.statements.find(s=>s.kind==="choice" && s.id===key)?.options;
      if (!Array.isArray(options) || !options.some(o=>object(o) && o.targetSceneId===sceneId &&
          (!o.targetLabel || o.targetLabel===sceneId) && (!action || o.id===action))) continue;
      const rows=entry.summary.rows.map(row=>{
        if (!object(row) || typeof row.variable!=="string" || !Object.hasOwn(edits,row.variable) ||
            row.next!==before.get(row.variable)) return row;
        changed=true;
        return {...row,next:edits[row.variable]!,restockScene:sceneId};
      });
      updated[key]={...entry,summary:{...summary,rows}};
    }
    if (changed) scripts[id]={...doc,preservedFields:{...doc.preservedFields,activityBoards:updated}};
  }
  return {...project,scripts};
}
