import {stageParticleBurstGeometry,stageParticleBurstLook,type StageParticleBurst} from '@world-studio/story-core';
import type {ParticleBurstStageBase} from './particle-burst-stage';
export interface BurstPathNode {x:number;y:number}
export interface BurstShapePath {nodes:readonly BurstPathNode[];mode:'line'|'smooth';smoothness:number;closed:boolean;spacing:'distance'|'nodes';from:number;to:number}
export const DEFAULT_BURST_PATH:BurstShapePath={nodes:[{x:-18,y:8},{x:-6,y:-12},{x:6,y:12},{x:18,y:-8}],mode:'smooth',smoothness:100,closed:false,spacing:'distance',from:0,to:100};
const round=(n:number)=>Math.round(n*1e6)/1e6||0;
export function burstPathError(p:BurstShapePath):string{
 if(!Array.isArray(p.nodes)||p.nodes.length<2||p.nodes.length>8)return '路径需要2–8个节点。';
 if(p.nodes.some(n=>!n||![n.x,n.y].every(v=>Number.isFinite(v)&&Math.abs(v)<=100)))return '路径节点横纵偏移须为−100–100%。';
 if(!['line','smooth'].includes(p.mode)||!['distance','nodes'].includes(p.spacing))return '请选择有效的路径曲线与分布方式。';
 if(p.mode==='smooth'&&(!Number.isFinite(p.smoothness)||p.smoothness<0||p.smoothness>100))return '路径圆滑程度须为0–100%。';
 if(![p.from,p.to].every(n=>Number.isFinite(n)&&n>=0&&n<=100)||p.from>=p.to)return '路径取用区段须在0–100%，起点小于终点。';
 if(p.nodes.some((n,i)=>{const next=p.nodes[i+1]??(p.closed?p.nodes[0]:undefined);return next&&Math.hypot(n.x-next.x,(n.y-next.y)*.5625)<1e-6;}))return '相邻路径节点不能重合；闭合路径不需要重复首节点。';
 return '';
}
function segment(p:BurstShapePath,t:number){
 const count=p.closed?p.nodes.length:p.nodes.length-1,at=Math.max(0,Math.min(1,t))*count,index=Math.min(count-1,Math.floor(at)),u=at-index,a=p.nodes[index]!,b=p.nodes[(index+1)%p.nodes.length]!;
 if(p.mode==='line'||p.smoothness===0)return {x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u,dx:b.x-a.x,dy:b.y-a.y};
 const before=p.nodes[index-1]??(p.closed?p.nodes.at(-1)!:a),after=p.nodes[index+2]??(p.closed?p.nodes[(index+2)%p.nodes.length]!:b),factor=p.smoothness/600,c={x:a.x+(b.x-before.x)*factor,y:a.y+(b.y-before.y)*factor},d={x:b.x-(after.x-a.x)*factor,y:b.y-(after.y-a.y)*factor},v=1-u;
 return {x:v*v*v*a.x+3*v*v*u*c.x+3*v*u*u*d.x+u*u*u*b.x,y:v*v*v*a.y+3*v*v*u*c.y+3*v*u*u*d.y+u*u*u*b.y,dx:3*v*v*(c.x-a.x)+6*v*u*(d.x-c.x)+3*u*u*(b.x-d.x),dy:3*v*v*(c.y-a.y)+6*v*u*(d.y-c.y)+3*u*u*(b.y-d.y)};
}
/** Fixed-resolution arc-length lookup in native 1000×562.5 stage units. */
export function burstPathSampler(p:BurstShapePath){
 const steps=(p.closed?p.nodes.length:p.nodes.length-1)*64,lengths=[0];let before=segment(p,0);
 for(let i=1;i<=steps;i++){const next=segment(p,i/steps);lengths.push(lengths.at(-1)!+Math.hypot((next.x-before.x)*10,(next.y-before.y)*5.625));before=next;}
 return (progress:number)=>{let t=Math.max(0,Math.min(1,progress));if(p.spacing==='distance'){const distance=t*lengths.at(-1)!;let low=0,high=steps;while(low<high){const mid=(low+high)>>1;if(lengths[mid]!<distance)low=mid+1;else high=mid;}const i=Math.max(1,low),span=lengths[i]!-lengths[i-1]!;t=(i-1+(span?(distance-lengths[i-1]!)/span:0))/steps;}
  const r=segment(p,t);if(Math.hypot(r.dx,r.dy*.5625)<1e-8){const a=segment(p,Math.max(0,t-1e-4)),b=segment(p,Math.min(1,t+1e-4)),forward=Math.hypot(b.x-r.x,(b.y-r.y)*.5625)>1e-10;r.dx=forward?b.x-r.x:r.x-a.x;r.dy=forward?b.y-r.y:r.y-a.y;}
  return r;
 };
}
export const burstPathLoop=(p:BurstShapePath)=>p.closed&&p.from===0&&p.to===100;
export function insertBurstPathNode(p:BurstShapePath,index:number):BurstShapePath{
 if(p.nodes.length>=8)return p;const at=p.nodes[Math.min(index,p.nodes.length-1)]!,next=p.nodes[index+1]??(p.closed?p.nodes[0]:undefined),candidate=next?{x:round((at.x+next.x)/2),y:round((at.y+next.y)/2)}:{x:at.x<=95?round(at.x+5):round(at.x-5),y:at.y};
 return {...p,nodes:[...p.nodes.slice(0,index+1),candidate,...p.nodes.slice(index+1)]};
}
export function captureBurstPath(rows:readonly StageParticleBurst[],base:ParticleBurstStageBase,targets:readonly number[]):{path:BurstShapePath;center:BurstPathNode}{
 if(targets.length<2||targets.length>8||new Set(targets).size!==targets.length||targets.some(i=>!Number.isInteger(i)||!rows[i]))throw Error('至少选择两次有效爆发，才能从位置提取路径。');
 const points=targets.slice().sort((a,b)=>a-b).map(i=>{const g=stageParticleBurstGeometry(base,stageParticleBurstLook(rows[i]!,base));return {x:g.offsetX,y:g.offsetY};}),center={x:round((Math.min(...points.map(p=>p.x))+Math.max(...points.map(p=>p.x)))/2),y:round((Math.min(...points.map(p=>p.y))+Math.max(...points.map(p=>p.y)))/2)},path={...DEFAULT_BURST_PATH,nodes:points.map(p=>({x:round(p.x-center.x),y:round(p.y-center.y)})),mode:'line' as const,spacing:'nodes' as const},error=burstPathError(path);if(error)throw Error(error);return {path,center};
}
