import type {BurstShapeOptions} from './particle-burst-shapes';
import {stageParticleBurstGeometry,type StageParticleBurstLook,type StageParticleBurst} from "@world-studio/story-core";
import type {BurstLayoutOrigin,BurstLayoutSnap} from './particle-burst-layout';
import type {BurstSelectionOptions} from './particle-burst-selection';
import type {BurstTransformOptions,BurstTransformPivot} from './particle-burst-transform';
export type ParticleBurstStageMode="offset"|"range"|"direction";
export interface ParticleBurstStageBase {readonly emitterX:number;readonly emitterY:number;readonly emitterWidth:number;readonly emitterHeight:number;readonly particleDirection:number;readonly color?:string;readonly particleTravelDuration?:number}
export interface ParticleBurstSingleStageBinding {readonly kind?:'single';readonly stage:number;readonly value:StageParticleBurstLook;readonly base:ParticleBurstStageBase;readonly mode:ParticleBurstStageMode;readonly onPreview:(v:StageParticleBurstLook|null)=>void;readonly onCommit:(v:StageParticleBurstLook)=>void}
export interface ParticleBurstBatchStageBinding {readonly kind:'batch';readonly locked?:boolean;readonly mode?:'select'|'move'|'scale'|'rotate'|'shape';readonly shape?:{readonly source:readonly StageParticleBurst[];readonly options:BurstShapeOptions;readonly node?:number;readonly pathTool?:'nodes'|'range';readonly onPathTool?:((tool:'nodes'|'range')=>void)|undefined;readonly onNode?:((i:number)=>void)|undefined;readonly onChange:(v:BurstShapeOptions)=>void};readonly selection?:BurstSelectionOptions;readonly onSelect?:((targets:readonly number[])=>void)|undefined;readonly transform?:BurstTransformOptions;readonly transformOrigin?:BurstLayoutOrigin|null;readonly onPivot?:((pivot:BurstTransformPivot)=>void)|undefined;readonly stage:number;readonly rows:readonly StageParticleBurst[];readonly targets:readonly number[];readonly base:ParticleBurstStageBase;readonly snap:BurstLayoutSnap;readonly onOrigin:(origin:BurstLayoutOrigin|null)=>void;readonly onGesture:(active:boolean)=>void;readonly onPreview:(v:readonly StageParticleBurst[]|null)=>void;readonly onCommit:(v:readonly StageParticleBurst[])=>void}
export type ParticleBurstStageBinding=ParticleBurstSingleStageBinding|ParticleBurstBatchStageBinding;
export const burstStageNumber=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,Math.round(n*10)/10))||0;
export function burstStageGesture(value:StageParticleBurstLook,base:ParticleBurstStageBase,mode:ParticleBurstStageMode,start:{x:number;y:number},at:{x:number;y:number},snap:boolean,lock:boolean){
 const g=stageParticleBurstGeometry(base,value);let dx=at.x-start.x,dy=at.y-start.y;
 if(lock&&mode==="offset"){if(Math.abs(dx)>Math.abs(dy))dy=0;else dx=0;}
 if(mode==="offset")return {...value,offsetEnabled:true,offsetX:burstStageNumber(g.offsetX+dx/10,-100,100),offsetY:burstStageNumber(g.offsetY+dy/5.625,-100,100)};
 if(mode==="range")return {...value,rangeEnabled:true,width:burstStageNumber(g.width+dx/5,1,200),height:burstStageNumber(g.height+dy/2.8125,1,200)};
 const center={x:(base.emitterX+g.offsetX)*10,y:(base.emitterY+g.offsetY)*5.625},angle=(p:{x:number;y:number})=>Math.atan2(p.x-center.x,p.y-center.y)*180/Math.PI;
 if(Math.hypot(start.x-center.x,start.y-center.y)<.01||Math.hypot(at.x-center.x,at.y-center.y)<.01)return value;
 let direction=((g.direction+angle(at)-angle(start)+540)%360)-180;if(snap)direction=Math.round(direction/15)*15;
 return {...value,directionEnabled:true,direction:burstStageNumber(direction,-180,180)};
}
export function burstStageKey(value:StageParticleBurstLook,base:ParticleBurstStageBase,mode:ParticleBurstStageMode,key:string,shift:boolean){
 const g=stageParticleBurstGeometry(base,value),step=shift?1:.1,x=key==="ArrowLeft"?-step:key==="ArrowRight"?step:0,y=key==="ArrowUp"?-step:key==="ArrowDown"?step:0;
 const move=(n:number,delta:number,min:number,max:number)=>delta?(Math.max(min,Math.min(max,Math.round((n+delta)*1e6)/1e6))||0):n;
 if(mode==="offset")return {...value,offsetEnabled:true,offsetX:move(g.offsetX,x,-100,100),offsetY:move(g.offsetY,y,-100,100)};
 if(mode==="range")return {...value,rangeEnabled:true,width:move(g.width,x,1,200),height:move(g.height,y,1,200)};
 return {...value,directionEnabled:true,direction:move(g.direction,(["ArrowLeft","ArrowDown"].includes(key)?-1:1)*(shift?15:1),-180,180)};
}
