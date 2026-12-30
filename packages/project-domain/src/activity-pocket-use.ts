import type { CanonicalProject, JsonObject, JsonValue } from "./types";
import type { WebLayoutVariableValues } from "./web-layout-component-conditions";
import { readSharedInventory, sharedItemHolding, type SharedItem } from "./shared-items";
import type { ActivityBoard } from "./activity-board";

export interface PocketUse extends JsonObject {
  label:string;
  cost:number;
  variable:string;
  gain:number;
  limit:number;
}
export interface PocketLink extends JsonObject {
  sceneId:string;
  choiceId:string;
  itemId:string;
}
export interface PocketAction {
  item:SharedItem;
  rule:PocketUse;
  attribute:string;
}

function record(value:JsonValue|undefined) {
  return value && typeof value==="object" && !Array.isArray(value) ? value as JsonObject : undefined;
}
function positive(value:unknown):value is number {
  return typeof value==="number" && Number.isSafeInteger(value) && value>0;
}

export function pocketUseProblem(project:CanonicalProject,items:readonly SharedItem[],item:SharedItem,raw:JsonValue) {
  const rule=record(raw);
  if(item.caseKey)return "证物的核验状态不能当作消耗数量。";
  if(!rule || typeof rule.label!=="string" || !rule.label.trim() || rule.label.length>16 ||
      !positive(rule.cost) || !positive(rule.gain) || !positive(rule.limit))
    return "请填写使用按钮名称，消耗、增加量和上限都应为正整数。";
  if(rule.cost>item.limit)return "每次消耗不能超过道具持有上限。";
  if(typeof rule.variable!=="string" || !project.variables.variables.some(v=>v.type==="number" && v.id===rule.variable) ||
     items.some(other=>other.stock===rule.variable))
    return "请选择独立的数值属性，不能使用道具库存。";
  return "";
}

// Snapshot an offer before confirmation. Stock and stat are changed together
// by one ordinary layout interaction, so save and rollback see a single edit.
export function pocketOffer({item,rule}:PocketAction,values:WebLayoutVariableValues) {
  const count=sharedItemHolding(item,values).quantity;
  const current=values[rule.variable];
  if(typeof current!=="number" || !Number.isFinite(current))return {reason:"属性暂不可用"} as const;
  if(count<rule.cost)return {reason:"需要 "+rule.cost+" 份，持有 "+count} as const;
  if(current>=rule.limit)return {reason:"已达上限"} as const;
  const next=Math.min(rule.limit,current+rule.gain);
  return {
    count, current, next, left:count-rule.cost,
    operations:[
      {variableId:item.stock,operation:"subtract",value:rule.cost},
      {variableId:rule.variable,operation:"set",value:next}
    ]
  } as const;
}

function action(project:CanonicalProject,items:readonly SharedItem[],id:JsonValue|undefined,raw:JsonValue|undefined) {
  const item=items.find(i=>i.id===id);
  if(!item || !raw || pocketUseProblem(project,items,item,raw))return;
  const rule=raw as PocketUse;
  const stat=project.variables.variables.find(v=>v.id===rule.variable);
  return {item,rule,attribute:String(stat?.name || rule.variable)};
}

export function pocketSources(project:CanonicalProject) {
  const items=readSharedInventory(project).items;
  const sources:{link:PocketLink;title:string;action:PocketAction}[]=[];
  for(const scene of project.scenes){
    const script=project.scripts[scene.id];
    if(!script)continue;
    const boards=record(script.preservedFields?.activityBoards);
    if(!boards)continue;
    for(const [choiceId,raw] of Object.entries(boards)){
      const board=record(raw);
      const rows=record(board?.missionPocket)?.items;
      if(board?.layout!=="map" || !Array.isArray(rows) ||
        !script.statements.some(step=>step.kind==="choice" && step.id===choiceId))continue;
      for(const value of rows){
        const row=record(value);
        const available=action(project,items,row?.id,row?.use);
        if(available)sources.push({link:{sceneId:scene.id,choiceId,itemId:available.item.id},title:scene.title,action:available});
      }
    }
  }
  return sources;
}
export function samePocketLink(link:PocketLink,raw:JsonValue|undefined){
  const target=record(raw);
  return target?.sceneId===link.sceneId && target.choiceId===link.choiceId && target.itemId===link.itemId;
}
export function resolvePocketLink(project:CanonicalProject,raw:JsonValue|undefined) {
  const link=record(raw);
  if(!link || typeof link.sceneId!=="string" || typeof link.choiceId!=="string" || typeof link.itemId!=="string")return;
  const {sceneId,choiceId,itemId}=link;
  const script=project.scripts[sceneId];
  const board=record(record(script?.preservedFields?.activityBoards)?.[choiceId]);
  const rows=record(board?.missionPocket)?.items;
  if(board?.layout!=="map" || !Array.isArray(rows) ||
    !script?.statements.some(step=>step.kind==="choice" && step.id===choiceId))return;
  const row=rows.map(record).find(entry=>entry?.id===itemId);
  const use=action(project,readSharedInventory(project).items,itemId,row?.use);
  return use && {link:{sceneId,choiceId,itemId},action:use};
}
export function boardPocketActions(project:CanonicalProject,board:ActivityBoard,items:readonly SharedItem[]):PocketAction[]{
  if(board.layout==="journal"){
    const source=resolvePocketLink(project,board.pocketLink);
    return source ? [source.action] : [];
  }
  return board.missionPocket?.items.flatMap(entry=>{
    const use=action(project,items,entry.id,entry.use);
    return use ? [use] : [];
  }) ?? [];
}
export function validatePocketLinks(project:CanonicalProject){
  let sources:ReturnType<typeof pocketSources>|undefined;
  for(const [sceneId,script] of Object.entries(project.scripts)){
    for(const raw of Object.values(record(script.preservedFields?.activityBoards) ?? {})){
      const board=record(raw);
      if(board?.layout!=="journal" || board.pocketLink===undefined)continue;
      sources ??=pocketSources(project);
      if(!sources.some(source=>samePocketLink(source.link,board.pocketLink))){
        const title=project.scenes.find(scene=>scene.id===sceneId)?.title || sceneId;
        throw Error("请先在「"+title+"」解除或重新选择背包快捷操作。");
      }
    }
  }
}
