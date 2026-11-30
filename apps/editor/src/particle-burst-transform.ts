import {stageParticleBurstLook,stageParticleBurstGeometry,stageParticleBurstStyle,stageParticleBurstsText,readStageParticleBursts,type StageParticleBurst} from '@world-studio/story-core';
import type {ParticleBurstStageBase} from './particle-burst-stage';
import {burstLayoutItems,burstLayoutBounds,type BurstLayoutOrigin} from './particle-burst-layout';
export type BurstTransformPivot={kind:'selection';x:number;y:number}|{kind:'emitter'}|{kind:'stage'}|{kind:'burst';stage:number}|{kind:'custom';x:number;y:number};
export interface BurstTransformValues {scaleX:number;scaleY:number;angle:number}
export interface BurstTransformOptions {pivot:BurstTransformPivot;uniform:boolean;scaleRanges:boolean;scaleSize:boolean;rotateDirections:boolean;scaleSnap:number;angleSnap:number}
export const DEFAULT_BURST_TRANSFORM: BurstTransformOptions={pivot:{kind:'selection',x:.5,y:.5},uniform:true,scaleRanges:true,scaleSize:false,rotateDirections:true,scaleSnap:5,angleSnap:15};
export const IDENTITY_BURST_TRANSFORM: BurstTransformValues={scaleX:1,scaleY:1,angle:0};
const round=(n:number)=>Number(n.toFixed(6)),different=(a:number,b:number)=>Math.abs(a-b)>1e-6;
export function burstTransformPoint(at:BurstLayoutOrigin,pivot:BurstLayoutOrigin,values:BurstTransformValues){const theta=values.angle*Math.PI/180,c=Math.cos(theta),s=Math.sin(theta),dx=(at.x-pivot.x)*10*values.scaleX,dy=(at.y-pivot.y)*5.625*values.scaleY;return {x:pivot.x+(dx*c-dy*s)/10,y:pivot.y+(dx*s+dy*c)/5.625};}
export function burstTransformPivot(rows:readonly StageParticleBurst[],base:ParticleBurstStageBase,targets:readonly number[],pivot:BurstTransformPivot,origin?:BurstLayoutOrigin|null):BurstLayoutOrigin|null{
 if(pivot.kind==='emitter')return {x:base.emitterX,y:base.emitterY};
 if(pivot.kind==='stage')return origin?{x:50-origin.x,y:50-origin.y}:null;
 if(pivot.kind==='custom')return [pivot.x,pivot.y].every(n=>Number.isFinite(n)&&n>=-200&&n<=200)?{x:base.emitterX+pivot.x,y:base.emitterY+pivot.y}:null;
 if(pivot.kind==='burst'){const i=burstLayoutItems(rows,base,[pivot.stage])[0];return i?{x:i.x,y:i.y}:null;}
 const b=burstLayoutBounds(burstLayoutItems(rows,base,targets));return b&&[pivot.x,pivot.y].every(n=>Number.isFinite(n)&&n>=0&&n<=1)?{x:b.left+b.width*pivot.x,y:b.top+b.height*pivot.y}:null;
}
function buildTransform(rows:readonly StageParticleBurst[],base:ParticleBurstStageBase,targets:readonly number[],values:BurstTransformValues,options:BurstTransformOptions,pivot:BurstLayoutOrigin){
 const fail=(error:string)=>({rows:null,error} as const);
 if(!targets.length||targets.some(i=>!Number.isInteger(i)||!rows[i]))return fail('请先选择有效的爆发。');
 if(![values.scaleX,values.scaleY].every(n=>Number.isFinite(n)&&n>=.01&&n<=10)||!Number.isFinite(values.angle)||Math.abs(values.angle)>360)return fail('缩放须为1–1000%，旋转须为−360–360°。');
 const selected=new Set(targets);let error='';
 const next=rows.map((row,i)=>{
  if(!selected.has(i))return row;
  const look=stageParticleBurstLook(row,base),g=stageParticleBurstGeometry(base,look),position=burstTransformPoint({x:base.emitterX+g.offsetX,y:base.emitterY+g.offsetY},pivot,values);
  const x=round(position.x-base.emitterX),y=round(position.y-base.emitterY),width=round(options.scaleRanges?g.width*values.scaleX:g.width),height=round(options.scaleRanges?g.height*values.scaleY:g.height),rawDirection=((g.direction-values.angle+540)%360+360)%360-180,direction=options.rotateDirections&&different(((rawDirection-g.direction+540)%360)-180,0)?round(rawDirection):g.direction;
  if(![x,y].every(v=>v>=-100&&v<=100))error=`第${i+1}次位置超出−100–100%。`;
  else if(![width,height].every(v=>v>=1&&v<=200))error=`第${i+1}次发射范围超出1–200%。`;
  const moved=different(x,g.offsetX)||different(y,g.offsetY),ranged=different(width,g.width)||different(height,g.height),turned=different(direction,g.direction);
  let nextRow:StageParticleBurst=moved||ranged||turned?{...row,look:{...look,...(moved?{offsetEnabled:true,offsetX:x,offsetY:y}:{}),...(ranged?{rangeEnabled:true,width,height}:{}),...(turned?{directionEnabled:true,direction}:{})}}:row;
  if(options.scaleSize){const style=stageParticleBurstStyle(row,{color:base.color??'#ffffff',...(base.particleTravelDuration===undefined?{}:{particleTravelDuration:base.particleTravelDuration})}),size=round((style.sizeEnabled?style.size:100)*Math.sqrt(values.scaleX*values.scaleY));if(size<10||size>300)error=`第${i+1}次粒子大小倍率超出10–300%。`;if(different(size,style.sizeEnabled?style.size:100))nextRow={...nextRow,style:{...style,sizeEnabled:true,size}};}
  return nextRow;
 });
 return error?fail(`${error}整组尚未应用，请调整参数。`):{rows:next,error:''};
}
export function transformBurstLayouts(rows:readonly StageParticleBurst[],base:ParticleBurstStageBase,targets:readonly number[],values:BurstTransformValues,options:BurstTransformOptions,origin?:BurstLayoutOrigin|null,pinnedPivot?:BurstLayoutOrigin){
 const pivot=pinnedPivot??burstTransformPivot(rows,base,targets,options.pivot,origin);if(!pivot)return {rows:null,error:'请定位舞台或设置有效的中心点。',pivot:null};
 const result=buildTransform(rows,base,targets,values,options,pivot);if(result.rows&&!readStageParticleBursts(stageParticleBurstsText(result.rows)))return {rows:null,error:'变换结果包含无效参数，整组尚未应用。',pivot};return {...result,pivot};
}
/** Project one common transform toward its boundary; never clamp stages independently. */
export function boundedBurstTransform(rows:readonly StageParticleBurst[],base:ParticleBurstStageBase,targets:readonly number[],requested:BurstTransformValues,options:BurstTransformOptions,origin?:BurstLayoutOrigin|null,pinnedPivot?:BurstLayoutOrigin){
 const pivot=pinnedPivot??burstTransformPivot(rows,base,targets,options.pivot,origin);if(!pivot)return {rows,values:IDENTITY_BURST_TRANSFORM,limited:true,error:'请定位有效的中心点。'};
 const values={scaleX:Math.max(.01,Math.min(10,requested.scaleX)),scaleY:Math.max(.01,Math.min(10,requested.scaleY)),angle:Math.max(-360,Math.min(360,requested.angle))};
 if(!Object.values(values).every(Number.isFinite))return {rows,values:IDENTITY_BURST_TRANSFORM,limited:true,error:'变换数值无效。'};
 const full=buildTransform(rows,base,targets,values,options,pivot);if(full.rows)return {rows:full.rows,values,limited:JSON.stringify(values)!==JSON.stringify(requested),error:''};
 let low=0,high=1,best=rows,bestValues=IDENTITY_BURST_TRANSFORM;
 for(let n=0;n<20;n++){const t=(low+high)/2,v={scaleX:1+(values.scaleX-1)*t,scaleY:1+(values.scaleY-1)*t,angle:values.angle*t},result=buildTransform(rows,base,targets,v,options,pivot);if(result.rows){low=t;best=result.rows;bestValues=v;}else high=t;}
 return {rows:best,values:bestValues,limited:true,error:full.error};
}
export function burstTransformHandle(rows:readonly StageParticleBurst[],base:ParticleBurstStageBase,targets:readonly number[],pivot:BurstLayoutOrigin,mode:'scale'|'rotate'){
 const b=burstLayoutBounds(burstLayoutItems(rows,base,targets));if(!b)return null;
 const corners=[{x:b.left,y:b.top},{x:b.right,y:b.top},{x:b.right,y:b.bottom},{x:b.left,y:b.bottom}],farthest=corners.sort((a,b)=>Math.hypot((b.x-pivot.x)*10,(b.y-pivot.y)*5.625)-Math.hypot((a.x-pivot.x)*10,(a.y-pivot.y)*5.625))[0]!;
 if(mode==='scale')return farthest;const dx=(farthest.x-pivot.x)*10,dy=(farthest.y-pivot.y)*5.625,length=Math.max(1,Math.hypot(dx,dy)),reach=length+55;return {x:pivot.x+dx/length*reach/10,y:pivot.y+dy/length*reach/5.625};
}
export function burstTransformGesture(mode:'scale'|'rotate',start:BurstLayoutOrigin,at:BurstLayoutOrigin,pivot:BurstLayoutOrigin,options:BurstTransformOptions,modifiers:{shift?:boolean;alt?:boolean}={}){
 const a={x:(start.x-pivot.x)*10,y:(start.y-pivot.y)*5.625},b={x:(at.x-pivot.x)*10,y:(at.y-pivot.y)*5.625};
 if(mode==='rotate'){let angle=(Math.atan2(b.y,b.x)-Math.atan2(a.y,a.x))*180/Math.PI;angle=((angle+540)%360)-180;if(!modifiers.alt&&options.angleSnap>0)angle=Math.round(angle/options.angleSnap)*options.angleSnap;return {scaleX:1,scaleY:1,angle};}
 let scaleX=1,scaleY=1;if(options.uniform||modifiers.shift){const length=a.x*a.x+a.y*a.y,scale=length<1e-6?1:(a.x*b.x+a.y*b.y)/length;scaleX=scaleY=scale;}else{scaleX=Math.abs(a.x)<1e-6?1:b.x/a.x;scaleY=Math.abs(a.y)<1e-6?1:b.y/a.y;}
 if(!modifiers.alt&&options.scaleSnap>0){const step=options.scaleSnap/100;scaleX=Math.round(scaleX/step)*step;scaleY=Math.round(scaleY/step)*step;}return {scaleX:Math.max(.01,scaleX),scaleY:Math.max(.01,scaleY),angle:0};
}
