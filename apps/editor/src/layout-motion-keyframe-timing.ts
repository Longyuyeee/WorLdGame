import { webLayoutMotionTrackPoints,type WebLayoutMotionCustom,type WebLayoutMotionKeyframeTrack } from "@world-studio/project-domain";
import { layoutMotionKeyframeRange,writeLayoutMotionKeyframeRange } from "./layout-motion-keyframes";
export type KeyframeTimeSide="from"|"to";
export type KeyframeTimeAnchor="first"|"center"|"last";
export interface KeyframeTimeRange {from:number;to:number;spacing?:"relative"|"even";}
const precise=(value:number)=>Number(value.toFixed(9));
function selected(custom:WebLayoutMotionCustom,track:WebLayoutMotionKeyframeTrack,indices:readonly number[]){
 const range=layoutMotionKeyframeRange(custom,track),points=webLayoutMotionTrackPoints(range);
 if(!Array.isArray(indices) || indices.length<2 || new Set(indices).size!==indices.length || Array.from(indices).some(i=>!Number.isInteger(i) || !points[i]))throw Error("请先选择至少两个仍存在的关键帧。");
 const chosen=[...indices].sort((a,b)=>a-b),from=points[chosen[0]!]!.at,to=points[chosen[chosen.length-1]!]!.at;
 return {range,points,chosen,from,to};
}
export function layoutMotionKeyframeTimeRange(custom:WebLayoutMotionCustom,track:WebLayoutMotionKeyframeTrack,indices:readonly number[]){const {from,to}=selected(custom,track,indices);return {from,to};}
export function retimeLayoutMotionKeyframes(custom:WebLayoutMotionCustom,track:WebLayoutMotionKeyframeTrack,indices:readonly number[],target:KeyframeTimeRange){
 const {range,points,chosen,from,to}=selected(custom,track,indices),spacing=target.spacing ?? "relative";
 if(![target.from,target.to].every(Number.isFinite) || target.from<0 || target.to>100 || target.from>=target.to || !["relative","even"].includes(spacing))throw Error("请输入0–100%内先后有序的时间区间和有效排布方式。");
 const mapped=new Map(chosen.map((i,n)=>{const u=spacing==="even"?n/(chosen.length-1):(points[i]!.at-from)/(to-from),at=n===0?target.from:n===chosen.length-1?target.to:from===target.from && to===target.to && spacing==="relative"?points[i]!.at:precise(target.from+(target.to-target.from)*u);return [i,at];}));
 if(chosen.includes(0) && mapped.get(0)!==0 || chosen.includes(points.length-1) && mapped.get(points.length-1)!==100)throw Error("起点进度固定0%，终点固定100%；可围绕固定端缩放或只选择中间帧。");
 if(chosen.every(i=>mapped.get(i)===points[i]!.at))return custom;
 const next={...range,...(range.via?{via:range.via.map((p,i)=>mapped.has(i+1)?{...p,at:mapped.get(i+1)!}:p)}:{})};
 try{return writeLayoutMotionKeyframeRange(custom,track,next);}catch{throw Error("时间调整会越过未选邻点或使关键帧间隔小于0.1%，整组未应用；请扩大区间或调整选择。");}
}
export function scaleLayoutMotionKeyframeTime(custom:WebLayoutMotionCustom,track:WebLayoutMotionKeyframeTrack,indices:readonly number[],percent:number,anchor:KeyframeTimeAnchor|number="first"){
 const {from,to}=selected(custom,track,indices),center=typeof anchor==="number"?anchor:anchor==="first"?from:anchor==="last"?to:anchor==="center"?(from+to)/2:NaN;
 if(!Number.isFinite(percent) || percent<=0 || percent>1000 || !Number.isFinite(center) || center<0 || center>100)throw Error("请输入大于0且不超过1000%的时间比例，以及0–100%内的缩放中心。");
 if(percent===100)return custom;
 return retimeLayoutMotionKeyframes(custom,track,indices,{from:precise(center+(from-center)*percent/100),to:precise(center+(to-center)*percent/100)});
}
export function alignLayoutMotionKeyframeTime(custom:WebLayoutMotionCustom,track:WebLayoutMotionKeyframeTrack,indices:readonly number[],anchor:KeyframeTimeAnchor,at:number){
 const {from,to}=selected(custom,track,indices),current=anchor==="first"?from:anchor==="last"?to:anchor==="center"?(from+to)/2:NaN;
 if(!Number.isFinite(current) || !Number.isFinite(at) || at<0 || at>100)throw Error("请选择有效的对齐边界和0–100%内的参照进度。");
 const offset=at-current;
 return offset===0?custom:retimeLayoutMotionKeyframes(custom,track,indices,{from:precise(from+offset),to:precise(to+offset)});
}
export function spaceLayoutMotionKeyframeTime(custom:WebLayoutMotionCustom,track:WebLayoutMotionKeyframeTrack,indices:readonly number[],from:number,step:number){
 const {chosen}=selected(custom,track,indices);
 if(!Number.isFinite(step) || step<.1)throw Error("逐点间隔至少0.1%，请输入有效的正数。");
 return retimeLayoutMotionKeyframes(custom,track,indices,{from,to:precise(from+step*(chosen.length-1)),spacing:"even"});
}
/** With one edge fixed, every point and minimum gap gives a linear constraint on the other edge. */
export function layoutMotionKeyframeTimeHandleLimits(custom:WebLayoutMotionCustom,track:WebLayoutMotionKeyframeTrack,indices:readonly number[],side:KeyframeTimeSide){
 if(side!=="from" && side!=="to")throw Error("请选择有效的时间边界。");
 const {points,chosen,from,to}=selected(custom,track,indices),set=new Set(chosen),fixed=side==="from"?chosen[0]===0:chosen[chosen.length-1]===points.length-1;
 if(fixed){const at=side==="from"?from:to;return {min:at,max:at,fixed:true};}
 let min=0,max=100,span=.1;
 for(let n=0;n<chosen.length;n++){
  const i=chosen[n]!,p=points[i]!,u=(p.at-from)/(to-from),coefficient=side==="from"?1-u:u,constant=side==="from"?u*to:(1-u)*from;
  if(coefficient>0){const low=i===0?0:!set.has(i-1)?points[i-1]!.at+.1:0,high=i===points.length-1?100:!set.has(i+1)?points[i+1]!.at-.1:100;min=Math.max(min,(low-constant)/coefficient);max=Math.min(max,(high-constant)/coefficient);}
  if(n>0 && chosen[n-1]===i-1)span=Math.max(span,.1/((p.at-points[i-1]!.at)/(to-from)));
 }
 if(side==="from")max=Math.min(max,to-span);else min=Math.max(min,from+span);
 return {min,max,fixed:false};
}
export function dragLayoutMotionKeyframeTimeHandle(custom:WebLayoutMotionCustom,track:WebLayoutMotionKeyframeTrack,indices:readonly number[],side:KeyframeTimeSide,at:number,free=false){
 if(!Number.isFinite(at))throw Error("请输入有效的边界进度。");
 const range=layoutMotionKeyframeTimeRange(custom,track,indices),limits=layoutMotionKeyframeTimeHandleLimits(custom,track,indices,side),value=precise(Math.max(limits.min,Math.min(limits.max,free?precise(at):Math.round(at))));
 return limits.fixed?custom:retimeLayoutMotionKeyframes(custom,track,indices,{...range,[side]:value});
}
