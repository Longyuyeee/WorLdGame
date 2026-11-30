import type {CanonicalProject,JsonObject} from "@world-studio/project-domain";
import {arrangementEqual,type ArrangementActor,type ArrangementPositions} from "./character-arrangement";
import type {ArrangementLayers} from "./character-arrangement-layers";

export interface CharacterArrangementLock {readonly sceneId:string;readonly slot:string;readonly assetId:string;}
export interface ArrangementDraft {readonly values:ArrangementPositions;readonly layers:ArrangementLayers;}
const id=(v:unknown):v is string=>typeof v==="string" && v.trim()===v && v.length>0 && v.length<=128;
function validLocks(list:unknown):list is readonly CharacterArrangementLock[] {
  return Array.isArray(list) && list.length<=512 && list.every(v=>v && typeof v==="object" && !Array.isArray(v) && Object.keys(v).sort().join()==="assetId,sceneId,slot" && id(v.sceneId) && id(v.slot) && id(v.assetId)) && new Set(list.map(v=>JSON.stringify([v.sceneId,v.slot]))).size===list.length;
}
export function readCharacterArrangementLocks(project:CanonicalProject):readonly CharacterArrangementLock[] {
  if(!Object.hasOwn(project.ui.preservedFields ?? {},"characterArrangementLocks"))return [];
  const list=project.ui.preservedFields?.characterArrangementLocks;if(!validLocks(list))throw Error("人物锁定配置无效，请保留工程并修正配置。");return list;
}
export function writeCharacterArrangementLocks(project:CanonicalProject,list:readonly CharacterArrangementLock[]):CanonicalProject {
  if(!validLocks(list))throw Error("人物锁定记录无效；最多512条，同一场景人物位置不能重复。");
  return {...project,ui:{...project.ui,preservedFields:{...project.ui.preservedFields,characterArrangementLocks:JSON.parse(JSON.stringify(list)) as JsonObject[]}}};
}
export function activeArrangementLocks(list:readonly CharacterArrangementLock[],sceneId:string,actors:readonly ArrangementActor[]):string[] {
  return actors.filter(a=>list.some(v=>v.sceneId===sceneId && v.slot===a.slot && v.assetId===a.assetId)).map(a=>a.slot);
}
export function changeArrangementLocks(project:CanonicalProject,sceneId:string,actors:readonly ArrangementActor[],slots:readonly string[],lock:boolean):CanonicalProject {
  if(!id(sceneId) || new Set(slots).size!==slots.length || slots.some(s=>!actors.some(a=>a.slot===s)))throw Error("请先选择当前舞台上的人物。");
  const next=readCharacterArrangementLocks(project).filter(v=>v.sceneId!==sceneId || !slots.includes(v.slot));
  return writeCharacterArrangementLocks(project,lock?[...next,...slots.map(slot=>({sceneId,slot,assetId:actors.find(a=>a.slot===slot)!.assetId}))]:next);
}
/** Locking freezes the current draft, including edits made before the lock, across all later commands/history. */
export function protectArrangementDraft(current:ArrangementDraft,next:ArrangementDraft,locked:readonly string[]):ArrangementDraft {
  const values={...next.values},layers={...next.layers};for(const slot of locked){if(current.values[slot])values[slot]=current.values[slot]!;if(current.layers[slot]!==undefined)layers[slot]=current.layers[slot]!;}return {values,layers};
}
export function sameArrangementDraft(a:ArrangementDraft,b:ArrangementDraft):boolean {
  return arrangementEqual(a.values,b.values) && Object.keys(a.layers).length===Object.keys(b.layers).length && Object.keys(a.layers).every(slot=>a.layers[slot]===b.layers[slot]);
}
