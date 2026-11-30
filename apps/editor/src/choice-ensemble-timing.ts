import { webLayoutMotionCycleDuration,webLayoutMotionSchedule,type WebChoiceEnsemblePhase,type WebLayoutMotionCue,type WebPlayerSkin } from "@world-studio/project-domain";
import { applyEnsembleStages,choiceEnsembleMembers,ensembleCue,ensembleCueStart,moveEnsembleCue,type ChoiceEnsembleMember } from "./choice-ensemble";
import type { ChoiceEffectBranch } from "./choice-option-effects";

export interface EnsembleTimingRow {readonly member:ChoiceEnsembleMember;readonly cue:WebLayoutMotionCue|undefined;readonly start:number;readonly end:number;readonly movable:boolean;}
export function ensembleTimingRows(skin:WebPlayerSkin,branch:ChoiceEffectBranch,phase:WebChoiceEnsemblePhase):readonly EnsembleTimingRow[] {
  return choiceEnsembleMembers(branch).map(member=>{const cue=ensembleCue(skin,branch,member,phase),movable=!!cue && webLayoutMotionSchedule(cue,phase).some(row=>row.start!==null);return {member,cue,start:movable?ensembleCueStart(cue!,phase):0,end:movable?webLayoutMotionCycleDuration(cue!,phase):0,movable};});
}
export interface EnsembleTimingRange {readonly member:{readonly key:string};readonly start:number;readonly end:number;readonly movable:boolean;}
function selectedRows<T extends EnsembleTimingRange>(rows:readonly T[],keys:readonly string[]):readonly T[] {
  const unique=[...new Set(keys)];if(unique.length>64 || unique.some(key=>!rows.some(row=>row.member.key===key)))throw Error("请选择当前分支内的1–64个对象。");
  return rows.filter(row=>unique.includes(row.member.key) && row.movable);
}
export function ensembleShiftBounds(rows:readonly EnsembleTimingRange[],keys:readonly string[]):{min:number;max:number} {
  const selected=selectedRows(rows,keys);if(!selected.length)return {min:0,max:0};
  const min=-Math.min(...selected.map(row=>row.start)),max=5000-Math.max(...selected.map(row=>row.end));
  if(min>max)throw Error("所选动作总跨度超过5000ms，请先缩短动作或减少选择。");return {min,max};
}
/** A common delta keeps every selected object's offsets and internal composition intact. */
export function shiftEnsembleTiming(skin:WebPlayerSkin,branch:ChoiceEffectBranch,phase:WebChoiceEnsemblePhase,keys:readonly string[],milliseconds:number):WebPlayerSkin {
  if(!Number.isInteger(milliseconds))throw Error("移动时间须为整数毫秒。");
  const rows=ensembleTimingRows(skin,branch,phase),selected=selectedRows(rows,keys),bounds=ensembleShiftBounds(rows,keys),delta=Math.max(bounds.min,Math.min(bounds.max,milliseconds));
  if(!delta)return skin;
  return applyEnsembleStages(skin,branch,selected.map(row=>({member:row.member,phase,cue:moveEnsembleCue(row.cue!,phase,row.start+delta)})));
}
export type EnsembleTimingAlignment="start"|"end"|"after";
export function alignEnsembleTiming(skin:WebPlayerSkin,branch:ChoiceEffectBranch,phase:WebChoiceEnsemblePhase,keys:readonly string[],referenceKey:string,mode:EnsembleTimingAlignment,gap=0):WebPlayerSkin {
  if(!Number.isInteger(gap) || gap<0 || gap>2000)throw Error("跟随间隔须为0–2000ms的整数。");
  const rows=ensembleTimingRows(skin,branch,phase),reference=rows.find(row=>row.member.key===referenceKey && row.movable),selected=selectedRows(rows,keys).filter(row=>row.member.key!==referenceKey);
  if(!reference)throw Error("请先选择有动作的参照对象。");if(!selected.length)throw Error("请勾选参照对象以外的可移动对象。");
  const changes=selected.flatMap(row=>{const start=mode==="start"?reference.start:mode==="end"?reference.end-(row.end-row.start):reference.end+gap;if(start<0 || start+row.end-row.start>5000)throw Error("对齐后动作超出0–5000ms，本轮未写入。请改用其他参照或缩短动作。");return start===row.start?[]:[{member:row.member,phase,cue:moveEnsembleCue(row.cue!,phase,start)}];});
  return applyEnsembleStages(skin,branch,changes);
}
/** Snap the dragged start/end to unselected object edges before falling back to the time grid. */
export function snapEnsembleTiming(rows:readonly EnsembleTimingRange[],keys:readonly string[],anchorKey:string,rawDelta:number,step:number,tolerance:number):{delta:number;guide?:number} {
  const bounds=ensembleShiftBounds(rows,keys),anchor=rows.find(row=>row.member.key===anchorKey && row.movable),clamp=(n:number)=>Math.max(bounds.min,Math.min(bounds.max,Math.round(n)));
  if(!anchor || !step)return {delta:clamp(rawDelta)};
  const marks=[0,5000,...rows.filter(row=>row.movable && !keys.includes(row.member.key)).flatMap(row=>[row.start,row.end])];
  let best:{delta:number;guide:number;distance:number}|undefined;
  for(const edge of [anchor.start,anchor.end])for(const guide of marks){const delta=guide-edge,distance=Math.abs(delta-rawDelta);if(delta>=bounds.min && delta<=bounds.max && distance<=tolerance && (!best || distance<best.distance))best={delta,guide,distance};}
  return best?{delta:best.delta,guide:best.guide}:{delta:clamp(Math.round((anchor.start+rawDelta)/step)*step-anchor.start)};
}
