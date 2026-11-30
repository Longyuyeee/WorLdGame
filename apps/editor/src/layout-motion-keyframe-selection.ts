import { WEB_LAYOUT_MOTION_TRACKS,WEB_LAYOUT_MOTION_SEGMENT_EASINGS,webLayoutMotionTrackPoints,type WebLayoutMotionCustom,type WebLayoutMotionKeyframeTrack,type WebLayoutMotionSegmentEasing } from "@world-studio/project-domain";
import { layoutMotionKeyframeRange,writeLayoutMotionKeyframeRange } from "./layout-motion-keyframes";

export interface LayoutMotionKeyframeAdjustment {
 timeOffset?:number;
 valueOffset?:number;
 strength?:number;
 pivot?:number;
 easing?:WebLayoutMotionSegmentEasing;
}
const shift=(value:number,delta:number)=>delta===0?value:Number((value+delta).toFixed(9));
function selection(custom:WebLayoutMotionCustom,track:WebLayoutMotionKeyframeTrack,indices:readonly number[]){
 const range=layoutMotionKeyframeRange(custom,track),points=webLayoutMotionTrackPoints(range);
 if(!Array.isArray(indices) || !indices.length || new Set(indices).size!==indices.length || Array.from(indices).some(i=>!Number.isInteger(i) || !points[i]))throw Error("请先选择仍存在的关键帧。");
 return {range,points,chosen:[...indices].sort((a,b)=>a-b)};
}
export function layoutMotionKeyframeSelectionLimits(custom:WebLayoutMotionCustom,track:WebLayoutMotionKeyframeTrack,indices:readonly number[]){
 const {points,chosen}=selection(custom,track,indices),set=new Set(chosen),d=WEB_LAYOUT_MOTION_TRACKS[track];
 let timeMin=-100,timeMax=100,valueMin=-Infinity,valueMax=Infinity;
 const fixedTime=chosen.includes(0) || chosen.includes(points.length-1);
 for(const i of chosen){const p=points[i]!;
  if(i>0 && !set.has(i-1))timeMin=Math.max(timeMin,points[i-1]!.at+.1-p.at);
  if(i<points.length-1 && !set.has(i+1))timeMax=Math.min(timeMax,points[i+1]!.at-.1-p.at);
  valueMin=Math.max(valueMin,d.min-p.value);valueMax=Math.min(valueMax,d.max-p.value);
 }
 return {timeMin:fixedTime?0:timeMin,timeMax:fixedTime?0:timeMax,valueMin,valueMax,fixedTime};
}
export function adjustLayoutMotionKeyframeSelection(custom:WebLayoutMotionCustom,track:WebLayoutMotionKeyframeTrack,indices:readonly number[],options:LayoutMotionKeyframeAdjustment):WebLayoutMotionCustom {
 const {range,points,chosen}=selection(custom,track,indices),set=new Set(chosen),time=options.timeOffset ?? 0,offset=options.valueOffset ?? 0,strength=options.strength ?? 100,pivot=options.pivot ?? points[chosen[0]!]!.value;
 if(![time,offset,strength,pivot].every(Number.isFinite) || strength<0 || strength>200 || options.easing!==undefined && !Object.hasOwn(WEB_LAYOUT_MOTION_SEGMENT_EASINGS,options.easing))throw Error("请输入有效的偏移、中心数值、0–200%幅度与区段缓动。");
 const limits=layoutMotionKeyframeSelectionLimits(custom,track,chosen);
 if(time!==0 && limits.fixedTime)throw Error("所选包含起点或终点，整组进度固定；请只选择中间帧后移动时间。");
 if(time<limits.timeMin-1e-9 || time>limits.timeMax+1e-9)throw Error("时间偏移会越过未选的相邻点，整组未应用；请缩小偏移或扩大选择范围。");
 const next=points.map((p,i)=>!set.has(i)?p:{at:shift(p.at,time),value:strength===100?shift(p.value,offset):Number((pivot+(p.value-pivot)*strength/100+offset).toFixed(3))});
 const easings=points.slice(1).map((_,i)=>options.easing!==undefined && set.has(i)?options.easing:range.easings?.[i] ?? "linear");
 if(points.every((p,i)=>p.at===next[i]!.at && p.value===next[i]!.value) && easings.every((e,i)=>e===(range.easings?.[i] ?? "linear")))return custom;
 const {via:_via,easings:_e,...base}=range,via=next.slice(1,-1);
 try{return writeLayoutMotionKeyframeRange(custom,track,{...base,from:next[0]!.value,to:next[next.length-1]!.value,...(via.length?{via}:{}),...(range.easings || easings.some(e=>e!=="linear")?{easings}:{})});}
 catch{throw Error("调整后数值超出属性范围或关键帧过密，整组未应用；请缩小偏移或幅度。");}
}
/** A common delta preserves the distances within the selection, including noncontiguous selections. */
export function moveLayoutMotionKeyframeSelection(custom:WebLayoutMotionCustom,track:WebLayoutMotionKeyframeTrack,indices:readonly number[],time:number,value:number,free=false){
 if(!Number.isFinite(time) || !Number.isFinite(value))throw Error("请输入有效的移动距离。");
 const limits=layoutMotionKeyframeSelectionLimits(custom,track,indices),snap=(v:number)=>free?Number(v.toFixed(3)):Math.round(v),clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));
 return adjustLayoutMotionKeyframeSelection(custom,track,indices,{timeOffset:clamp(snap(time),limits.timeMin,limits.timeMax),valueOffset:clamp(snap(value),limits.valueMin,limits.valueMax)});
}
export function removeLayoutMotionKeyframeSelection(custom:WebLayoutMotionCustom,track:WebLayoutMotionKeyframeTrack,indices:readonly number[]){
 const {range,points,chosen}=selection(custom,track,indices),remove=new Set(chosen.filter(i=>i>0 && i<points.length-1));
 if(!remove.size)return custom;
 const {via:_v,easings:_e,...base}=range,via=range.via!.filter((_,i)=>!remove.has(i+1));
 return writeLayoutMotionKeyframeRange(custom,track,{...base,...(via.length?{via}:{}),...(range.easings?{easings:range.easings.filter((_,i)=>!remove.has(i))}:{})});
}
