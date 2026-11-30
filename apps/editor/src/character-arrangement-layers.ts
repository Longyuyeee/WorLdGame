import {MAX_STAGE_Z,MIN_STAGE_Z} from "@world-studio/story-language";
import type {ArrangementActor} from "./character-arrangement";
export type ArrangementLayers=Readonly<Record<string,number>>;
export const arrangementLayers=(actors:readonly ArrangementActor[]):ArrangementLayers=>Object.fromEntries(actors.map(actor=>[actor.slot,actor.z]));
export function validateArrangementLayers(actors:readonly ArrangementActor[],layers:ArrangementLayers){if(Object.keys(layers).length!==actors.length || actors.some(a=>!Number.isInteger(layers[a.slot]) || layers[a.slot]!<MIN_STAGE_Z || layers[a.slot]!>MAX_STAGE_Z))throw Error("人物图层无效，请填写−100到100的整数，整批保持。");}
export function orderedArrangementActors(actors:readonly ArrangementActor[],layers:ArrangementLayers){validateArrangementLayers(actors,layers);return actors.map(a=>({...a,z:layers[a.slot]!})).sort((a,b)=>b.z-a.z || b.slot.localeCompare(a.slot));}
/** Retain the current z palette where possible; separate tied layers only when an order really changes. */
export function setArrangementOrder(actors:readonly ArrangementActor[],layers:ArrangementLayers,order:readonly string[],fixed:readonly string[]=[]):ArrangementLayers {
 const current=orderedArrangementActors(actors,layers).map(a=>a.slot);
 if(order.length!==current.length || new Set(order).size!==order.length || order.some(slot=>!current.includes(slot)))throw Error("图层对应已失效，当前顺序保持。");
 if(new Set(fixed).size!==fixed.length || fixed.some(slot=>!current.includes(slot)))throw Error("锁定人物对应已失效，当前图层保持。");
 if(order.every((slot,i)=>current[i]===slot))return layers;
 if(fixed.length)return pinnedArrangementOrder(layers,order,fixed);
 const palette=current.map(slot=>layers[slot]!);for(let i=1;i<palette.length;i++)palette[i]=Math.min(palette[i]!,palette[i-1]!-1);
 const shift=Math.max(0,MIN_STAGE_Z-(palette.at(-1) ?? MIN_STAGE_Z));if((palette[0] ?? 0)+shift>MAX_STAGE_Z)throw Error("当前人物过多，无法在允许图层范围内排序。");
 return Object.fromEntries(order.map((slot,i)=>[slot,palette[i]!+shift]));
}
export function reorderArrangement(actors:readonly ArrangementActor[],layers:ArrangementLayers,selected:readonly string[],operation:"forward"|"backward"|"front"|"back",fixed:readonly string[]=[]):ArrangementLayers {
 const order=orderedArrangementActors(actors,layers).map(a=>a.slot),chosen=new Set(selected);if(!chosen.size || selected.some(slot=>!order.includes(slot)))throw Error("请先选择有效的人物。");
 if(selected.some(slot=>fixed.includes(slot)))throw Error("请先解锁要调整的人物。");
 if(operation==="front" || operation==="back"){const active=order.filter(slot=>chosen.has(slot)),rest=order.filter(slot=>!chosen.has(slot));return setArrangementOrder(actors,layers,operation==="front"?[...active,...rest]:[...rest,...active],fixed);}
 if(operation==="forward"){for(let i=1;i<order.length;i++)if(chosen.has(order[i]!) && !chosen.has(order[i-1]!))[order[i-1],order[i]]=[order[i]!,order[i-1]!];}
 else{for(let i=order.length-2;i>=0;i--)if(chosen.has(order[i]!) && !chosen.has(order[i+1]!))[order[i],order[i+1]]=[order[i+1]!,order[i]!];}
 return setArrangementOrder(actors,layers,order,fixed);
}
export function reuseArrangementOrder(actors:readonly ArrangementActor[],layers:ArrangementLayers,sourceOrder:readonly string[],mapping:Readonly<Record<string,string>>,fixed:readonly string[]=[]){
 const desired=sourceOrder.flatMap(key=>mapping[key]?[mapping[key]!]:[]),used=new Set(desired);if(desired.length<2 || used.size!==desired.length)throw Error("取用前后顺序需要对应至少两位不同的当前人物。");
 if(desired.some(slot=>fixed.includes(slot)))throw Error("请先解锁要对应的人物。");
 const current=orderedArrangementActors(actors,layers).map(a=>a.slot);if(desired.some(slot=>!current.includes(slot)))throw Error("方案人物对应已失效。");let index=0;return setArrangementOrder(actors,layers,current.map(slot=>used.has(slot)?desired[index++]!:slot),fixed);
}
/** Choose nearest legal integer layers without moving any fixed z; equal z follows the Player's slot order. */
function pinnedArrangementOrder(layers:ArrangementLayers,order:readonly string[],fixed:readonly string[]):ArrangementLayers {
 const count=MAX_STAGE_Z-MIN_STAGE_Z+1,parents:Int16Array[]=[],locked=new Set(fixed);let costs=new Float64Array(count).fill(Infinity);
 for(let i=0;i<order.length;i++){
  const slot=order[i]!,next=new Float64Array(count).fill(Infinity),parent=new Int16Array(count).fill(-1),allowTie=i>0 && order[i-1]!.localeCompare(slot)>0;let best=-1;
  for(let k=count-1;k>=0;k--){if(i && Number.isFinite(costs[k]!) && (best<0 || costs[k]!<costs[best]!))best=k;
   const z=k+MIN_STAGE_Z;if(locked.has(slot) && z!==layers[slot])continue;
   let previous=best;if(i && !allowTie && previous===k){previous=-1;for(let j=k+1;j<count;j++)if(Number.isFinite(costs[j]!) && (previous<0 || costs[j]!<costs[previous]!))previous=j;}
   if(i && previous<0)continue;next[k]=(i?costs[previous!]!:0)+Math.abs(z-layers[slot]!);parent[k]=i?previous!:-1;
  }parents.push(parent);costs=next;
 }
 let last=-1;for(let k=0;k<count;k++)if(Number.isFinite(costs[k]!) && (last<0 || costs[k]!<costs[last]!))last=k;
 if(last<0)throw Error("锁定人物附近没有可用图层，整批保持。请先解锁相关人物或调整层级范围。");
 const next:Record<string,number>={};for(let i=order.length-1;i>=0;i--){next[order[i]!]=last+MIN_STAGE_Z;last=parents[i]![last]!;}return next;
}
