import {burstPathError,burstPathSampler,type BurstShapePath,type BurstPathNode} from './particle-burst-path';
export type BurstPathRangeHandle='start'|'end'|'window';
const round=(n:number)=>Math.round(n*1e6)/1e6||0;
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
/** Full-path progress, in the author's chosen distribution, independent of the used interval. */
export function nearestBurstPathProgress(path:BurstShapePath,point:BurstPathNode,around:number):number {
 const sample=burstPathSampler(path),steps=(path.closed?path.nodes.length:path.nodes.length-1)*64;
 let best=clamp(around/100,0,1),distance=Infinity;
 const consider=(t:number)=>{const p=sample(t),d=Math.pow((p.x-point.x)*10,2)+Math.pow((p.y-point.y)*5.625,2);if(d<distance-1e-8||Math.abs(d-distance)<=1e-8&&Math.abs(t-around/100)<Math.abs(best-around/100)){distance=d;best=t;}};
 consider(best);for(let i=0;i<=steps;i++)consider(i/steps);
 let radius=1/steps;for(let pass=0;pass<5;pass++){const a=clamp(best-radius,0,1),b=clamp(best+radius,0,1);for(let i=0;i<=8;i++)consider(a+(b-a)*i/8);radius/=4;}
 return round(best*100);
}
export function shiftBurstPathRange(path:BurstShapePath,handle:BurstPathRangeHandle,delta:number):BurstShapePath {
 if(!delta)return path;
 if(handle==='start')return {...path,from:round(clamp(path.from+delta,0,Math.max(0,path.to-.1)))};
 if(handle==='end')return {...path,to:round(clamp(path.to+delta,Math.min(100,path.from+.1),100))};
 const shift=clamp(delta,-path.from,100-path.to);return {...path,from:round(path.from+shift),to:round(path.to+shift)};
}
export function dragBurstPathRange(path:BurstShapePath,handle:BurstPathRangeHandle,delta:BurstPathNode,snap=false):BurstShapePath {
 if(!delta.x&&!delta.y)return path;
 const at=handle==='start'?path.from:handle==='end'?path.to:(path.from+path.to)/2,p=burstPathSampler(path)(at/100),raw=nearestBurstPathProgress(path,{x:p.x+delta.x,y:p.y+delta.y},at),progress=path.closed?raw+100*Math.round((at-raw)/100):raw,tick=snap?5:.1,target=Math.round(progress/tick)*tick;
 return shiftBurstPathRange(path,handle,handle==='window'?Math.round((progress-at)/tick)*tick:target-at);
}
export function burstPathNodeRange(path:BurstShapePath,index:number):Pick<BurstShapePath,'from'|'to'> {
 const error=burstPathError({...path,from:0,to:100});if(error)throw Error(error);
 if(!Number.isInteger(index)||index<0||index>=path.nodes.length)throw Error('请选择有效的路径节点。');
 const segments=path.closed?path.nodes.length:path.nodes.length-1,segment=Math.min(index,segments-1);
 if(path.spacing==='nodes')return {from:round(segment/segments*100),to:round((segment+1)/segments*100)};
 const sample=burstPathSampler({...path,spacing:'nodes'}),lengths=[0];let before=sample(0);
 for(let i=1;i<=segments*64;i++){const next=sample(i/(segments*64));lengths.push(lengths.at(-1)!+Math.hypot((next.x-before.x)*10,(next.y-before.y)*5.625));before=next;}
 return {from:round(lengths[segment*64]!/lengths.at(-1)!*100),to:round(lengths[(segment+1)*64]!/lengths.at(-1)!*100)};
}
