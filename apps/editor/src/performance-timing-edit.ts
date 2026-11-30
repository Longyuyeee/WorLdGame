import {performanceDuration,validatePerformance,type PerformanceArrangement,type PerformanceCue} from './performance-arrangement';

export function selectedPerformanceCues(a:PerformanceArrangement,ids:readonly string[]){
 const selected=a.cues.filter(c=>ids.includes(c.id)).sort((x,y)=>x.at-y.at);
 if(!selected.length||new Set(ids).size!==ids.length||selected.length!==ids.length)throw Error('请先选择仍在本段中的动作。');
 return selected;
}
export function performanceSelectionBounds(a:PerformanceArrangement,ids:readonly string[]){const cues=selectedPerformanceCues(a,ids);return {start:Math.min(...cues.map(c=>c.at)),end:Math.max(...cues.map(c=>c.at+performanceDuration(c)))};}
function withTimes(a:PerformanceArrangement,times:ReadonlyMap<string,number>){const next={...a,cues:a.cues.map(c=>times.has(c.id)?{...c,at:times.get(c.id)!}:c)};validatePerformance(next);return next;}
/** A single rigid translation: spacing, duration, parameters and equal-time order remain unchanged. */
export function dragPerformanceSelection(a:PerformanceArrangement,ids:readonly string[],requested:number,{step=25,magnet=0,anchorId=ids[0]}:{step?:number;magnet?:number;anchorId?:string|undefined}={}){
 validatePerformance(a);const cues=selectedPerformanceCues(a,ids);if(!Number.isFinite(requested)||!Number.isFinite(step)||step<1||!Number.isFinite(magnet)||magnet<0)throw Error('时间移动量或吸附设置无效。');
 const min=-Math.min(...cues.map(c=>c.at)),max=Math.min(...cues.map(c=>120000-a.hold-c.at-(a.waitForEnd?performanceDuration(c):0)));
 const rounded=Math.round(requested/step)*step;let delta=Math.min(max,Math.max(min,rounded)),snapped:number|null=null;
 if(magnet>0){const bounds=performanceSelectionBounds(a,ids),anchor=cues.find(c=>c.id===anchorId)??cues[0]!,edges=[bounds.start,bounds.end,anchor.at,anchor.at+performanceDuration(anchor)],targets=[0,...a.cues.filter(c=>!ids.includes(c.id)).flatMap(c=>[c.at,c.at+performanceDuration(c)])];let distance=magnet;
  for(const edge of edges)for(const target of targets){const next=target-edge,diff=Math.abs(next-delta);if(diff<=distance&&next>=min&&next<=max){distance=diff;delta=next;snapped=target;}}
 }
 return {arrangement:delta===0?a:withTimes(a,new Map(cues.map(c=>[c.id,c.at+delta]))),delta,snapped,clamped:rounded<min||rounded>max};
}
export function editPerformanceTiming(a:PerformanceArrangement,ids:readonly string[],mode:'shift'|'start'|'end'|'sequence'|'zero',amount:number,anchorId:string){
 validatePerformance(a);const cues=selectedPerformanceCues(a,ids),anchor=cues.find(c=>c.id===anchorId)??cues[0]!;
 if(!Number.isSafeInteger(amount)||mode==='sequence'&&amount<0)throw Error('请填写整数毫秒；顺排间隔不能为负数。');
 let cursor=cues[0]!.at;const first=cursor,times=new Map<string,number>();
 for(const c of cues){let at=c.at;if(mode==='shift')at+=amount;else if(mode==='zero')at-=first;else if(mode==='start')at=anchor.at;else if(mode==='end')at=anchor.at+performanceDuration(anchor)-performanceDuration(c);else {at=cursor;cursor+=performanceDuration(c)+amount;}if(at<0)throw Error(mode==='end'?'终点对齐会让较长动作早于0ms；请换一个参考动作，或先把整组向后平移。':'本次调整会让动作早于0ms；请减少向前的偏移量。');times.set(c.id,at);}
 return withTimes(a,times);
}
export function copyPerformanceSelection(a:PerformanceArrangement,ids:readonly string[],offset:number,createId:()=>string){
 const cues=selectedPerformanceCues(a,ids);if(!Number.isSafeInteger(offset))throw Error('复制偏移需要整数毫秒。');const copies:PerformanceCue[]=cues.map(c=>({...structuredClone(c),id:createId(),at:c.at+offset}));const next={...a,cues:[...a.cues,...copies]};validatePerformance(next);return {arrangement:next,ids:copies.map(c=>c.id)};
}
export function removePerformanceSelection(a:PerformanceArrangement,ids:readonly string[]){selectedPerformanceCues(a,ids);return {...a,cues:a.cues.filter(c=>!ids.includes(c.id))};}
