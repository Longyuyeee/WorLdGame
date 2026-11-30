import {PLACEMENT_FIELDS,placementStageDelta,validCharacterPlacement,type CharacterPlacement} from "./character-placement";
import {arrangementArtBounds,type ArrangementBounds,type ArrangementPositions} from "./character-arrangement";
import type {CharacterStageGeometry} from "./use-character-stage-geometry";

export type ArrangementTransformMode="move"|"scale"|"rotate";
export interface ArrangementTransformOptions {readonly mode:ArrangementTransformMode;readonly origin:"selection"|"reference"|"custom";readonly x:number;readonly y:number;readonly scalePortraits:boolean;readonly rotatePortraits:boolean;}
export const DEFAULT_ARRANGEMENT_TRANSFORM:ArrangementTransformOptions={mode:"move",origin:"selection",x:50,y:50,scalePortraits:true,rotatePortraits:true};
export function dragArrangementCenter(g:CharacterStageGeometry,from:{x:number;y:number},delta:{x:number;y:number},modifiers:{free:boolean;shift:boolean}){
 const world=placementStageDelta(g,delta);if(!world)throw Error("当前镜头无法定位变换中心。");
 if(modifiers.shift){if(Math.abs(world.x)>Math.abs(world.y))world.y=0;else world.x=0;}
 const axis=(n:number)=>{n=Math.max(0,Math.min(100,n));if(!modifiers.free){n=Math.round(n*10)/10;const guide=[0,50,100].find(value=>Math.abs(value-n)<=1);if(guide!==undefined)n=guide;}return Number(n.toFixed(4));};
 return {x:axis(from.x+world.x/g.path.stageWidth*100),y:axis(from.y+world.y/g.path.stageHeight*100)};
}
export interface ArrangementTransformMetrics {readonly ratio:number;readonly offsets:Readonly<Record<string,{readonly x:number;readonly y:number}>>;}
const round=(n:number)=>Number(n.toFixed(4));
export function arrangementTransformMetrics(geometry:Readonly<Record<string,CharacterStageGeometry>>,values:ArrangementPositions):ArrangementTransformMetrics|null {
 const first=Object.values(geometry)[0];if(!first)return null;
 const offsets=Object.fromEntries(Object.entries(geometry).filter(([slot])=>values[slot]).map(([slot,g])=>[slot,{x:(g.rest.originX/100-values[slot]!.anchorX)*g.rest.width/g.path.stageWidth*100,y:(g.rest.originY/100-values[slot]!.anchorY)*g.rest.height/g.path.stageHeight*100}]));
 return {ratio:first.path.stageWidth/first.path.stageHeight,offsets};
}
export function arrangementTransformOrigin(values:ArrangementPositions,slots:readonly string[],bounds:Readonly<Record<string,ArrangementBounds>>,reference:string,options:ArrangementTransformOptions):{x:number;y:number} {
 if(!slots.length || slots.some(slot=>!values[slot]))throw Error("请先选择舞台上的人物。");
 if(options.origin==="custom"){if(![options.x,options.y].every(n=>Number.isFinite(n) && n>=0 && n<=100))throw Error("请填写0–100%的变换中心。");return {x:options.x,y:options.y};}
 if(options.origin==="reference"){if(!values[reference])throw Error("请选择一位当前舞台人物作为变换基准。");return {x:values[reference]!.x,y:values[reference]!.y};}
 if(slots.some(slot=>!bounds[slot]))throw Error("等待选中立绘定位后，再围绕显示框中心变换。");
 return {x:(Math.min(...slots.map(slot=>bounds[slot]!.left))+Math.max(...slots.map(slot=>bounds[slot]!.right)))/2,y:(Math.min(...slots.map(slot=>bounds[slot]!.top))+Math.max(...slots.map(slot=>bounds[slot]!.bottom)))/2};
}
/** Work in stage pixel proportions and compensate each portrait's actual CSS transform origin. */
export function transformArrangement(values:ArrangementPositions,slots:readonly string[],metrics:ArrangementTransformMetrics,pivot:{x:number;y:number},factor:number,degrees:number,options:Pick<ArrangementTransformOptions,"scalePortraits"|"rotatePortraits">):ArrangementPositions {
 if(!slots.length || new Set(slots).size!==slots.length || slots.some(slot=>!values[slot] || !metrics.offsets[slot]) || ![metrics.ratio,pivot.x,pivot.y,factor,degrees].every(Number.isFinite) || metrics.ratio<=0 || factor<=0 || Math.abs(degrees)>360)throw Error("人物定位或变换参数无效，整组保持原样。");
 if(factor===1 && degrees===0)return values;
 const c=Math.cos(degrees*Math.PI/180),s=Math.sin(degrees*Math.PI/180),next={...values};
 for(const slot of slots){const p=values[slot]!,offset=metrics.offsets[slot]!,dx=(p.x+offset.x-pivot.x)*metrics.ratio,dy=p.y+offset.y-pivot.y,rotation=p.rotation+(options.rotatePortraits?degrees:0),n={...p,x:round(pivot.x+(dx*c-dy*s)*factor/metrics.ratio-offset.x),y:round(pivot.y+(dx*s+dy*c)*factor-offset.y),scale:round(p.scale*(options.scalePortraits?factor:1)),rotation:round(Math.abs(rotation)>360?rotation%360:rotation)};
  if(!validCharacterPlacement(n))throw Error("变换会让人物站位或大小超出范围，整组保持原样。请减小幅度或移动变换中心。");next[slot]=n;
 }return next;
}
export function measuredArrangementBounds(geometry:Readonly<Record<string,CharacterStageGeometry>>,values:ArrangementPositions){return Object.fromEntries(Object.entries(geometry).filter(([slot])=>values[slot]).map(([slot,g])=>[slot,arrangementArtBounds(g,values[slot]!)]));}
export const ARRANGEMENT_REUSE_FIELDS={x:"横向站位",y:"纵向站位",scale:"人物大小",rotation:"人物旋转",anchorX:"水平锚点",anchorY:"垂直锚点"} as const;
export function reuseArrangementFields(values:ArrangementPositions,source:ArrangementPositions,fields:readonly (keyof CharacterPlacement)[]):ArrangementPositions {
 if(!fields.length || new Set(fields).size!==fields.length || fields.some(field=>!PLACEMENT_FIELDS.includes(field)))throw Error("请至少选择一个有效的站位参数。");
 const next={...values};for(const [slot,p] of Object.entries(source)){if(!values[slot])throw Error("方案人物已失效，请重新对应。");const n={...values[slot]!,...Object.fromEntries(fields.map(field=>[field,p[field]]))};if(!validCharacterPlacement(n))throw Error("方案参数无效，当前站位保持。");next[slot]=n;}return next;
}
