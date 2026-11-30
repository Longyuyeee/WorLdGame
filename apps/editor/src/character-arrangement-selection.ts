import type {CanonicalProject,JsonObject} from "@world-studio/project-domain";
import type {ArrangementActor} from "./character-arrangement";

export type SelectionPoint={readonly x:number;readonly y:number};
export type SelectionPolygon={readonly slot:string;readonly points:readonly SelectionPoint[]};
export type ArrangementSelectionMode="replace"|"add"|"subtract";
export interface CharacterSelectionGroup {
  readonly name:string;readonly sceneId:string;
  readonly members:readonly {readonly slot:string;readonly assetId:string}[];
  readonly reference:string;
}
export function combineArrangementSelection(before:readonly string[],hits:readonly string[],mode:ArrangementSelectionMode):string[] {
  return mode==="replace"?[...new Set(hits)]:mode==="add"?[...new Set([...before,...hits])]:before.filter(s=>!hits.includes(s));
}
function separated(a:readonly SelectionPoint[],b:readonly SelectionPoint[]) {
  return a.some((p,i)=>{const q=a[(i+1)%a.length]!,axis={x:q.y-p.y,y:p.x-q.x};if(!axis.x && !axis.y)return false;const pa=a.map(v=>v.x*axis.x+v.y*axis.y),pb=b.map(v=>v.x*axis.x+v.y*axis.y);return Math.max(...pa)<Math.min(...pb)-1e-7 || Math.max(...pb)<Math.min(...pa)-1e-7;});
}
/** Convex projected artwork, including rotation, viewport and camera. Transparent margins remain selectable. */
export function marqueeArrangement(polygons:readonly SelectionPolygon[],from:SelectionPoint,to:SelectionPoint,contain=false):string[] {
  const left=Math.min(from.x,to.x),right=Math.max(from.x,to.x),top=Math.min(from.y,to.y),bottom=Math.max(from.y,to.y),rect=[{x:left,y:top},{x:right,y:top},{x:right,y:bottom},{x:left,y:bottom}];
  return polygons.filter(({points})=>points.length>=3 && (contain?points.every(p=>p.x>=left && p.x<=right && p.y>=top && p.y<=bottom):!separated(points,rect) && !separated(rect,points))).map(p=>p.slot);
}
export function overlapArrangement(polygons:readonly SelectionPolygon[],point:SelectionPoint):string[] {
  return polygons.filter(({points})=>{if(points.length<3)return false;const cross=points.map((p,i)=>{const q=points[(i+1)%points.length]!;return (q.x-p.x)*(point.y-p.y)-(q.y-p.y)*(point.x-p.x);});return cross.every(v=>v>=-1e-7) || cross.every(v=>v<=1e-7);}).map(p=>p.slot);
}
const id=(v:unknown):v is string=>typeof v==="string" && v.trim()===v && v.length>0 && v.length<=128;
function validGroup(value:unknown):value is CharacterSelectionGroup {
  if(!value || typeof value!=="object" || Array.isArray(value))return false;const g=value as CharacterSelectionGroup;
  return Object.keys(g).sort().join()==="members,name,reference,sceneId" && typeof g.name==="string" && g.name.trim()===g.name && g.name.length>0 && g.name.length<=60 && id(g.sceneId) && id(g.reference) && Array.isArray(g.members) && g.members.length>0 && g.members.length<=24 && g.members.every(m=>m && typeof m==="object" && !Array.isArray(m) && Object.keys(m).sort().join()==="assetId,slot" && id(m.slot) && id(m.assetId)) && new Set(g.members.map(m=>m.slot)).size===g.members.length && g.members.some(m=>m.slot===g.reference);
}
const validGroups=(list:unknown):list is readonly CharacterSelectionGroup[]=>Array.isArray(list) && list.length<=64 && list.every(validGroup) && new Set(list.map(g=>JSON.stringify([g.sceneId,g.name]))).size===list.length;
export function readCharacterSelectionGroups(project:CanonicalProject):readonly CharacterSelectionGroup[] {
  const list=project.ui.preservedFields?.characterSelectionGroups;if(list===undefined && !Object.hasOwn(project.ui.preservedFields ?? {},"characterSelectionGroups"))return [];
  if(!validGroups(list))throw Error("人物组配置无效，请保留工程并修正配置。");return list;
}
export function writeCharacterSelectionGroups(project:CanonicalProject,list:readonly CharacterSelectionGroup[]):CanonicalProject {
  if(!validGroups(list))throw Error("最多保存64个人物组，每组1–24人，同一场景名称不能重复。");
  return {...project,ui:{...project.ui,preservedFields:{...project.ui.preservedFields,characterSelectionGroups:JSON.parse(JSON.stringify(list)) as JsonObject[]}}};
}
export function resolveCharacterSelectionGroup(group:CharacterSelectionGroup,sceneId:string,actors:readonly ArrangementActor[]) {
  const slots=sceneId===group.sceneId?group.members.filter(m=>actors.some(a=>a.slot===m.slot && a.assetId===m.assetId)).map(m=>m.slot):[];
  return {slots,reference:slots.includes(group.reference)?group.reference:slots[0] ?? "",missing:group.members.filter(m=>!slots.includes(m.slot)).map(m=>m.slot)};
}
