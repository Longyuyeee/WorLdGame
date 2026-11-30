import {stageParticleBurstLook,stageParticleBurstGeometry,stageParticleBurstsText,readStageParticleBursts,type StageParticleBurst} from '@world-studio/story-core';
import type {ParticleBurstStageBase} from './particle-burst-stage';
export interface BurstLayoutOrigin {x:number;y:number}
export interface BurstLayoutSnap {guides:boolean;grid:number;distance:number}
export interface BurstLayoutGuide {axis:'x'|'y';at:number;label:string}
export type BurstLayoutReference='selection'|'emitter'|'stage'|`burst:${number}`;
export type BurstLayoutAction='left'|'centerX'|'right'|'top'|'centerY'|'bottom'|'moveX'|'moveY'|'moveBoth'|'spaceX'|'spaceY'|'gapX'|'gapY';
const round=(n:number)=>Number(n.toFixed(6));
export function burstLayoutItems(rows:readonly StageParticleBurst[],base:ParticleBurstStageBase,targets:readonly number[]){
 return [...new Set(targets)].filter(i=>rows[i]).sort((a,b)=>a-b).map(stage=>{const row=rows[stage]!,look=stageParticleBurstLook(row,base),g=stageParticleBurstGeometry(base,look),x=base.emitterX+g.offsetX,y=base.emitterY+g.offsetY;return {stage,row,look,...g,x,y,left:x-g.width/2,right:x+g.width/2,top:y-g.height/2,bottom:y+g.height/2};});
}
export function burstLayoutBounds(items:ReturnType<typeof burstLayoutItems>){
 if(!items.length)return null;const left=Math.min(...items.map(i=>i.left)),right=Math.max(...items.map(i=>i.right)),top=Math.min(...items.map(i=>i.top)),bottom=Math.max(...items.map(i=>i.bottom));return {left,right,top,bottom,x:(left+right)/2,y:(top+bottom)/2,width:right-left,height:bottom-top};
}
function changeOffsets(rows:readonly StageParticleBurst[],base:ParticleBurstStageBase,positions:ReadonlyMap<number,{x:number;y:number}>){
 return rows.map((row,i)=>{const p=positions.get(i);if(!p)return row;const look=stageParticleBurstLook(row,base),g=stageParticleBurstGeometry(base,look);if(Math.abs(p.x-g.offsetX)<1e-7&&Math.abs(p.y-g.offsetY)<1e-7)return row;return {...row,look:{...look,offsetEnabled:true,offsetX:round(p.x),offsetY:round(p.y)}};});
}
export function moveBurstLayouts(rows:readonly StageParticleBurst[],base:ParticleBurstStageBase,targets:readonly number[],delta:BurstLayoutOrigin,options?:{snap?:BurstLayoutSnap;origin?:BurstLayoutOrigin;tolerance?:BurstLayoutOrigin;lock?:boolean;free?:boolean}){
 const items=burstLayoutItems(rows,base,targets),bounds=burstLayoutBounds(items),guides:BurstLayoutGuide[]=[];
 if(!bounds||![delta.x,delta.y].every(Number.isFinite))return {rows,delta:{x:0,y:0},guides,limited:false};
 const limits={x:[Math.max(...items.map(i=>-100-i.offsetX)),Math.min(...items.map(i=>100-i.offsetX))],y:[Math.max(...items.map(i=>-100-i.offsetY)),Math.min(...items.map(i=>100-i.offsetY))]};
 let x=round(Math.round(delta.x*10)/10),y=round(Math.round(delta.y*10)/10),locked:'x'|'y'|null=null;
 if(options?.lock){if(Math.abs(x)>=Math.abs(y)){y=0;locked='y';}else{x=0;locked='x';}}
 const requested={x,y},clamp=(n:number,axis:'x'|'y')=>Math.max(limits[axis][0]!,Math.min(limits[axis][1]!,n));x=clamp(x,'x');y=clamp(y,'y');
 const snap=options?.snap,origin=options?.origin??{x:0,y:0};
 if(snap&&!options?.free){
  const others=burstLayoutItems(rows,base,rows.flatMap((_,i)=>targets.includes(i)?[]:[i]));
  for(const axis of ['x','y'] as const){
   if(axis===locked)continue;
   const current=axis==='x'?x:y,center=bounds[axis],anchors=axis==='x'?[bounds.left,center,bounds.right]:[bounds.top,center,bounds.bottom],candidates:{value:number;label:string;grid?:boolean}[]=[];
   if(snap.guides){candidates.push({value:axis==='x'?base.emitterX:base.emitterY,label:'整层中心'});if(options?.origin)for(const [i,v] of [0,50,100].entries())candidates.push({value:v-origin[axis],label:i===1?'舞台中心':'舞台边缘'});for(const other of others)for(const v of axis==='x'?[other.left,other.x,other.right]:[other.top,other.y,other.bottom])candidates.push({value:v,label:`第${other.stage+1}次参考`});}
   if(snap.grid>0)candidates.push({value:Math.round((center+current+origin[axis])/snap.grid)*snap.grid-origin[axis],label:`${snap.grid}%网格`,grid:true});
   let nearest:{delta:number;at:number;label:string;distance:number}|null=null;
   for(const c of candidates)for(const anchor of c.grid?[center]:anchors){const d=round(c.value-anchor),distance=Math.abs(d-current);if(d<limits[axis][0]!-1e-7||d>limits[axis][1]!+1e-7||distance>(options?.tolerance?.[axis]??1))continue;if(!nearest||distance<nearest.distance-1e-7)nearest={delta:d,at:c.value,label:c.label,distance};}
   if(nearest){if(axis==='x')x=nearest.delta;else y=nearest.delta;guides.push({axis,at:nearest.at,label:nearest.label});}
  }
 }
 const positions=new Map(items.map(i=>[i.stage,{x:i.offsetX+x,y:i.offsetY+y}]));
 return {rows:changeOffsets(rows,base,positions),delta:{x:round(x),y:round(y)},guides,limited:Math.abs(requested.x-clamp(requested.x,'x'))>1e-7||Math.abs(requested.y-clamp(requested.y,'y'))>1e-7};
}
export function arrangeBurstLayouts(rows:readonly StageParticleBurst[],base:ParticleBurstStageBase,targets:readonly number[],action:BurstLayoutAction,reference:BurstLayoutReference,origin?:BurstLayoutOrigin|null):{rows:readonly StageParticleBurst[]|null;error:string;note:string}{
 const fail=(error:string)=>({rows:null,error,note:''}),items=burstLayoutItems(rows,base,targets),bounds=burstLayoutBounds(items);if(!bounds)return fail('请先选择要排布的爆发。');
 const distribution=['spaceX','spaceY','gapX','gapY'].includes(action);if(reference==='stage'&&!origin&&!distribution)return fail('开启舞台共同拖动，定位当前参照后再对齐舞台。');
 const ref=distribution||reference==='selection'?bounds:reference==='emitter'?{x:base.emitterX,y:base.emitterY,left:base.emitterX-base.emitterWidth/2,right:base.emitterX+base.emitterWidth/2,top:base.emitterY-base.emitterHeight/2,bottom:base.emitterY+base.emitterHeight/2}:reference==='stage'?{x:50-origin!.x,y:50-origin!.y,left:-origin!.x,right:100-origin!.x,top:-origin!.y,bottom:100-origin!.y}:burstLayoutItems(rows,base,[Number(reference.slice(6))])[0];
 if(!ref)return fail('基准爆发已变化，请重新选择。');
 const positions=new Map<number,{x:number;y:number}>(),put=(i:typeof items[number],axis:'x'|'y',value:number)=>positions.set(i.stage,{x:i.offsetX,y:i.offsetY,...positions.get(i.stage),[axis]:round(value-(axis==='x'?base.emitterX:base.emitterY))});let note='';
 if(['spaceX','spaceY','gapX','gapY'].includes(action)){
  if(items.length<3)return fail('等距分布至少选择三次爆发。');const axis=action.endsWith('X')?'x':'y',size=axis==='x'?'width':'height',sorted=items.slice().sort((a,b)=>a[axis]-b[axis]||a.stage-b.stage),first=sorted[0]!,last=sorted.at(-1)!;
  if(action.startsWith('space')){const step=(last[axis]-first[axis])/(items.length-1);sorted.forEach((i,n)=>put(i,axis,first[axis]+step*n));}
  else {const start=first[axis]-first[size]/2,end=last[axis]+last[size]/2,gap=(end-start-sorted.reduce((n,i)=>n+i[size],0))/(items.length-1);let cursor=start;for(const i of sorted){put(i,axis,cursor+i[size]/2);cursor+=i[size]+gap;}for(let n=1;n<sorted.length;n++)if(positions.get(sorted[n]!.stage)![axis]<positions.get(sorted[n-1]!.stage)![axis]-1e-7)return fail('范围过宽，无法在当前跨度保持顺序等距；请先扩展位置或缩小范围。');if(gap<0)note='当前跨度不足，等间距后发射范围仍会重叠。';}
 }else if(action.startsWith('move')){const dx=action==='moveY'?0:ref.x-bounds.x,dy=action==='moveX'?0:ref.y-bounds.y;for(const i of items)positions.set(i.stage,{x:round(i.offsetX+dx),y:round(i.offsetY+dy)});}
 else for(const i of items){if(action==='left')put(i,'x',ref.left+i.width/2);if(action==='centerX')put(i,'x',ref.x);if(action==='right')put(i,'x',ref.right-i.width/2);if(action==='top')put(i,'y',ref.top+i.height/2);if(action==='centerY')put(i,'y',ref.y);if(action==='bottom')put(i,'y',ref.bottom-i.height/2);}
 for(const [i,p] of positions)if(![p.x,p.y].every(n=>Number.isFinite(n)&&n>=-100&&n<=100))return fail(`第${i+1}次对齐后偏移超出−100–100%，本次排布未加入草稿。`);
 const next=changeOffsets(rows,base,positions);if(!readStageParticleBursts(stageParticleBurstsText(next)))return fail('排布结果无效，本次未应用。');return {rows:next,error:'',note};
}
