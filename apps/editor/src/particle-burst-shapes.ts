import {readStageParticleBursts,stageParticleBurstLook,stageParticleBurstGeometry,stageParticleBurstsText,type StageParticleBurst} from '@world-studio/story-core';
import type {ParticleBurstStageBase} from './particle-burst-stage';
import type {BurstLayoutOrigin} from './particle-burst-layout';
import {DEFAULT_BURST_PATH,burstPathError,burstPathSampler,burstPathLoop,type BurstShapePath} from './particle-burst-path';
import {dragBurstPathRange,type BurstPathRangeHandle} from './particle-burst-path-edit';
export interface BurstShapeOptions {kind:'line'|'arc'|'grid'|'path';x:number;y:number;span:number;angle:number;radiusX:number;radiusY:number;start:number;sweep:number;closed:boolean;columns:number;gapX:number;gapY:number;centerLast:boolean;reverse:boolean;direction:'keep'|'out'|'in'|'tangent';path?:BurstShapePath;apply?:'both'|'position'|'direction'}
export const DEFAULT_BURST_SHAPE:BurstShapeOptions={kind:'line',x:0,y:0,span:30,angle:0,radiusX:18,radiusY:32,start:-90,sweep:180,closed:false,columns:3,gapX:14,gapY:20,centerLast:true,reverse:false,direction:'keep'};
export type BurstShapeHandle='center'|'extent'|`node:${number}`|`range:${BurstPathRangeHandle}`;
const round=(n:number)=>Math.round(n*1e6)/1e6||0;
const angle=(x:number,y:number)=>round(((Math.atan2(x,y)*180/Math.PI+540)%360)-180);
export function burstShapeError(p:BurstShapeOptions):string{
 if(!['line','arc','grid','path'].includes(p.kind)||p.apply!==undefined&&!['both','position','direction'].includes(p.apply)||p.apply!=='position'&&!['keep','out','in','tangent'].includes(p.direction))return '请选择有效的形状、应用内容和方向方式。';
 if(![p.x,p.y].every(n=>Number.isFinite(n)&&Math.abs(n)<=100))return '排布中心偏移须为−100–100%。';
 if(p.kind==='line'&&(!Number.isFinite(p.span)||p.span<0||p.span>200||!Number.isFinite(p.angle)||Math.abs(p.angle)>180))return '直线跨度须为0–200%，角度须为−180–180°。';
 if(p.kind==='arc'&&(![p.radiusX,p.radiusY].every(n=>Number.isFinite(n)&&n>=.1&&n<=100)||!Number.isFinite(p.start)||Math.abs(p.start)>360||!p.closed&&(!Number.isFinite(p.sweep)||Math.abs(p.sweep)>360||Math.abs(p.sweep)<.1)))return '圆弧半径须为0.1–100%，起始角须为−360–360°，非闭合弧度须为±0.1–360°。';
 if(p.kind==='grid'&&(!Number.isInteger(p.columns)||p.columns<1||p.columns>8||![p.gapX,p.gapY].every(n=>Number.isFinite(n)&&n>=0&&n<=200)))return '网格列数须为1–8整数，间距须为0–200%。';
 if(p.kind==='path')return burstPathError(p.path??DEFAULT_BURST_PATH);
 return '';
}
export function burstShapePoints(p:BurstShapeOptions,count:number):readonly {x:number;y:number;direction:number|null}[]{
 const step=p.closed?360:p.sweep,columns=Math.min(p.columns,count),rows=Math.ceil(count/columns),path=p.path??DEFAULT_BURST_PATH,sample=p.kind==='path'?burstPathSampler(path):null;
 const points=Array.from({length:count},(_,i)=>{
  let x=0,y=0,dx=1,dy=0;
  if(p.kind==='line'){const a=p.angle*Math.PI/180,t=count===1?0:i/(count-1)-.5;x=Math.cos(a)*p.span*t;y=Math.sin(a)*p.span*t/ .5625;dx=Math.cos(a);dy=Math.sin(a);}
  if(p.kind==='arc'){const a=(p.start+(count===1?0:i/(p.closed?count:count-1)*step))*Math.PI/180;x=Math.cos(a)*p.radiusX;y=Math.sin(a)*p.radiusY;dx=-Math.sin(a)*p.radiusX*Math.sign(step);dy=Math.cos(a)*p.radiusY*.5625*Math.sign(step);}
  if(p.kind==='grid'){const row=Math.floor(i/columns),n=Math.min(columns,count-row*columns);x=(i%columns-((p.centerLast?n:columns)-1)/2)*p.gapX;y=(row-(rows-1)/2)*p.gapY;}
  if(sample){const t=(path.from+(count===1?0:i/(burstPathLoop(path)?count:count-1))*(path.to-path.from))/100,r=sample(t);x=r.x;y=r.y;dx=r.dx;dy=r.dy*.5625;}
  const radial=Math.hypot(x,y)>.000001,direction=p.apply==='position'||p.direction==='keep'?null:p.direction==='tangent'?angle(dx*(p.reverse?-1:1),dy*(p.reverse?-1:1)):radial?angle(x*(p.direction==='in'?-1:1),y*.5625*(p.direction==='in'?-1:1)):null;
  return {x:round(p.x+x),y:round(p.y+y),direction};
 });return p.reverse?points.reverse():points;
}
export function arrangeBurstShapes(rows:readonly StageParticleBurst[],base:ParticleBurstStageBase,targets:readonly number[],p:BurstShapeOptions):{rows:readonly StageParticleBurst[]|null;error:string}{
 const fail=(error:string)=>({rows:null,error}),error=burstShapeError(p);if(error)return fail(error);
 if(!targets.length||targets.some(i=>!Number.isInteger(i)||!rows[i])||new Set(targets).size!==targets.length)return fail('请先选择要沿形状排布的有效批次。');
 const ordered=targets.slice().sort((a,b)=>a-b),points=burstShapePoints(p,ordered.length),changes=new Map(ordered.map((i,n)=>[i,points[n]!]));
 for(const [i,point] of changes)if(p.apply!=='direction'&&(Math.abs(point.x)>100||Math.abs(point.y)>100))return fail(`第${i+1}次排布后偏移超出−100–100%，整份草稿尚未应用。`);
 const next=rows.map((r,i)=>{const point=changes.get(i);if(!point)return r;const look=stageParticleBurstLook(r,base),g=stageParticleBurstGeometry(base,look),moved=p.apply!=='direction'&&(Math.abs(point.x-g.offsetX)>1e-7||Math.abs(point.y-g.offsetY)>1e-7),turned=point.direction!==null&&Math.abs(((point.direction-g.direction+540)%360)-180)>1e-7;return moved||turned?{...r,look:{...look,...(moved?{offsetEnabled:true,offsetX:point.x,offsetY:point.y}:{}),...(turned?{directionEnabled:true,direction:point.direction!}:{})}}:r;});
 return readStageParticleBursts(stageParticleBurstsText(next))?{rows:next,error:''}:fail('排布结果无效，整份草稿尚未应用。');
}
/** Native guide coordinates are 1000×562.5, before camera and viewport transforms. */
export function burstShapeHandles(p:BurstShapeOptions,base:ParticleBurstStageBase,count:number):{center:BurstLayoutOrigin;extent:BurstLayoutOrigin}{
 const center={x:base.emitterX+p.x,y:base.emitterY+p.y},columns=Math.min(p.columns,count),gridRows=Math.ceil(count/columns),a=p.angle*Math.PI/180;
 if(p.kind==='path'){const anchor=(p.path??DEFAULT_BURST_PATH).nodes.reduce((a,b)=>Math.hypot(b.x,b.y*.5625)>Math.hypot(a.x,a.y*.5625)?b:a);return {center,extent:{x:center.x+anchor.x,y:center.y+anchor.y}};}
 return {center,extent:{x:center.x+(p.kind==='line'?Math.cos(a)*p.span/2:p.kind==='arc'?p.radiusX:(columns-1)*p.gapX/2),y:center.y+(p.kind==='line'?Math.sin(a)*p.span/2/.5625:p.kind==='arc'?p.radiusY:(gridRows-1)*p.gapY/2)}};
}
export function burstShapeGesture(p:BurstShapeOptions,base:ParticleBurstStageBase,count:number,handle:BurstShapeHandle,delta:BurstLayoutOrigin,shift:boolean,free:boolean):BurstShapeOptions{
 if(handle.startsWith('range:'))return {...p,path:dragBurstPathRange(p.path??DEFAULT_BURST_PATH,handle.slice(6) as BurstPathRangeHandle,delta,shift)};
 const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,Math.round(n*10)/10))||0,{center,extent}=burstShapeHandles(p,base,count);
 if(handle==='center'||handle.startsWith('node:')){let {x,y}=delta;if(shift){if(Math.abs(x*10)>=Math.abs(y*5.625))y=0;else x=0;}const moved=(n:number,d:number)=>d?round(Math.max(-100,Math.min(100,n+d))):n;if(handle==='center')return {...p,x:moved(p.x,x),y:moved(p.y,y)};const path=p.path??DEFAULT_BURST_PATH,index=Number(handle.slice(5));return {...p,path:{...path,nodes:path.nodes.map((n,i)=>i===index?{x:moved(n.x,x),y:moved(n.y,y)}:n)}};}
 const dx=(extent.x+delta.x-center.x)*10,dy=(extent.y+delta.y-center.y)*5.625;
 if(p.kind==='path'){const path=p.path??DEFAULT_BURST_PATH,ax=(extent.x-center.x)*10,ay=(extent.y-center.y)*5.625,max=Math.max(...path.nodes.flatMap(n=>[Math.abs(n.x),Math.abs(n.y)])),factor=Math.max(.01,Math.min(10,100/(max||1),(dx*ax+dy*ay)/(ax*ax+ay*ay||1)));return {...p,path:{...path,nodes:path.nodes.map(n=>({x:round(n.x*factor),y:round(n.y*factor)}))}};}
 if(p.kind==='line'){const a=p.angle*Math.PI/180,rawAngle=Math.atan2(dy,dx)*180/Math.PI;return {...p,span:clamp(shift?2*(dx*Math.cos(a)+dy*Math.sin(a))/10:Math.hypot(dx,dy)/5,0,200),angle:shift?p.angle:clamp(free?rawAngle:Math.round(rawAngle/15)*15,-180,180)};}
 if(p.kind==='arc'){const scale=shift?Math.max(.001,(dx*p.radiusX*10+dy*p.radiusY*5.625)/(Math.pow(p.radiusX*10,2)+Math.pow(p.radiusY*5.625,2))):1;return {...p,radiusX:clamp(shift?p.radiusX*scale:dx/10,.1,100),radiusY:clamp(shift?p.radiusY*scale:dy/5.625,.1,100)};}
 const columns=Math.min(p.columns,count),gridRows=Math.ceil(count/columns);return {...p,gapX:columns>1?clamp(dx/5/(columns-1),0,200):p.gapX,gapY:gridRows>1?clamp(dy/2.8125/(gridRows-1),0,200):p.gapY};
}
