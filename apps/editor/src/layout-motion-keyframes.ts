import { isWebLayoutMotionCustom,WEB_LAYOUT_MOTION_TRACKS,WEB_LAYOUT_MOTION_KEYFRAME_LIMIT,WEB_LAYOUT_MOTION_KEYFRAME_TRACKS,webLayoutMotionTrackPoints,webLayoutMotionTrackValue,type WebLayoutMotionCustom,type WebLayoutMotionKeyframeTrack,type WebLayoutMotionRange,type WebLayoutMotionSegmentEasing } from "@world-studio/project-domain";
const round=(v:number)=>Math.round(v*1000)/1000;
export function layoutMotionKeyframeProgressLabel(at:number){const rounded=Number(at.toFixed(3));return rounded===at?String(at):`≈${rounded}`;}
export function layoutMotionKeyframeRange(custom:WebLayoutMotionCustom,track:WebLayoutMotionKeyframeTrack):WebLayoutMotionRange{const d=WEB_LAYOUT_MOTION_TRACKS[track];return custom.tracks[track] ?? {from:d.neutral,to:d.neutral};}
export function writeLayoutMotionKeyframeRange(custom:WebLayoutMotionCustom,track:WebLayoutMotionKeyframeTrack,range:WebLayoutMotionRange){const next={...custom,tracks:{...custom.tracks,[track]:range}};if(!WEB_LAYOUT_MOTION_KEYFRAME_TRACKS.includes(track) || !isWebLayoutMotionCustom(next))throw Error("关键帧超出范围或进度重叠，本次未应用；相邻帧至少间隔0.1%。");return next;}
export function setLayoutMotionKeyframe(custom:WebLayoutMotionCustom,track:WebLayoutMotionKeyframeTrack,index:number,patch:{at?:number;value?:number}){
 const range=layoutMotionKeyframeRange(custom,track),points=webLayoutMotionTrackPoints(range),old=points[index];if(!old || Object.values(patch).some(v=>!Number.isFinite(v)))throw Error("请选择仍存在的关键帧并输入有效参数。");
 if((index===0 || index===points.length-1) && patch.at !== undefined && patch.at !== old.at)throw Error("起点和终点进度固定为0%与100%。");
 const p={at:patch.at === undefined?old.at:patch.at === old.at?old.at:round(patch.at),value:patch.value === undefined?old.value:patch.value === old.value?old.value:round(patch.value)};
 return writeLayoutMotionKeyframeRange(custom,track,index===0?{...range,from:p.value}:index===points.length-1?{...range,to:p.value}:{...range,via:range.via!.map((n,i)=>i===index-1?p:n)});
}
export function insertLayoutMotionKeyframe(custom:WebLayoutMotionCustom,track:WebLayoutMotionKeyframeTrack,segment:number){
 const r=layoutMotionKeyframeRange(custom,track),points=webLayoutMotionTrackPoints(r),a=points[segment],b=points[segment+1];if(!a || !b)throw Error("请选择仍存在的关键帧区段。");if((r.via?.length ?? 0)>=WEB_LAYOUT_MOTION_KEYFRAME_LIMIT)throw Error(`每个属性最多${WEB_LAYOUT_MOTION_KEYFRAME_LIMIT}个中间关键帧。`);if(b.at-a.at<.2-1e-9)throw Error("本段太短，请先扩大进度区间。");
 const at=round((a.at+b.at)/2),via=[...(r.via ?? [])];via.splice(segment,0,{at,value:round(webLayoutMotionTrackValue(r,at/100))});const easing=r.easings?.[segment] ?? "linear";
 return writeLayoutMotionKeyframeRange(custom,track,{...r,via,...(r.easings?{easings:[...r.easings.slice(0,segment),easing,easing,...r.easings.slice(segment+1)]}:{})});
}
export function removeLayoutMotionKeyframe(custom:WebLayoutMotionCustom,track:WebLayoutMotionKeyframeTrack,index:number){
 const r=layoutMotionKeyframeRange(custom,track);if(!r.via?.[index-1])throw Error("只可移除中间关键帧。");const {via:_v,easings:_e,...range}=r,via=r.via.filter((_,i)=>i!==index-1);return writeLayoutMotionKeyframeRange(custom,track,{...range,...(via.length?{via}:{}),...(r.easings?{easings:r.easings.filter((_,i)=>i!==index)}:{})});
}
export function setLayoutMotionKeyframeEasing(custom:WebLayoutMotionCustom,track:WebLayoutMotionKeyframeTrack,segment:number,easing:WebLayoutMotionSegmentEasing){const r=layoutMotionKeyframeRange(custom,track),points=webLayoutMotionTrackPoints(r);if(!points[segment+1])throw Error("请选择仍存在的关键帧区段。");return writeLayoutMotionKeyframeRange(custom,track,{...r,easings:points.slice(1).map((_,i)=>i===segment?easing:r.easings?.[i] ?? "linear")});}
export function clearLayoutMotionKeyframes(custom:WebLayoutMotionCustom,track:WebLayoutMotionKeyframeTrack){const r=layoutMotionKeyframeRange(custom,track);return writeLayoutMotionKeyframeRange(custom,track,{from:r.from,to:r.to});}
export const LAYOUT_MOTION_KEYFRAME_SHAPES={accent:"单次突出",double:"两次起伏",hold:"中段保持"} as const;
export function shapeLayoutMotionKeyframes(custom:WebLayoutMotionCustom,track:WebLayoutMotionKeyframeTrack,shape:keyof typeof LAYOUT_MOTION_KEYFRAME_SHAPES){
 const r=layoutMotionKeyframeRange(custom,track),d=WEB_LAYOUT_MOTION_TRACKS[track],amount={rotate:12,scale:14,opacity:-45,brightness:40}[track],nodes=shape === "double"?[[20,1],[40,0],[60,1],[80,0]]:shape === "hold"?[[30,1],[70,1]]:[[50,1]],peak=Math.max(d.min,Math.min(d.max,(r.from+r.to)/2+amount)),via=nodes.map(([at,b])=>({at:at!,value:round(shape === "hold"?peak:Math.max(d.min,Math.min(d.max,r.from+(r.to-r.from)*at!/100+amount*b!)))}));
 return writeLayoutMotionKeyframeRange(custom,track,{from:r.from,to:r.to,via,easings:Array.from({length:via.length+1},(_,i)=>i===0?"ease-out":"ease-in-out")});
}
export function layoutMotionKeyframeBounds(range:WebLayoutMotionRange,track:WebLayoutMotionKeyframeTrack){const d=WEB_LAYOUT_MOTION_TRACKS[track],values=webLayoutMotionTrackPoints(range).map(p=>p.value),min=Math.min(...values),max=Math.max(...values),pad=Math.max((max-min)*.2,{rotate:10,scale:10,opacity:15,brightness:15}[track]);return {min:Math.max(d.min,min-pad),max:Math.min(d.max,max+pad)};}
export function dragLayoutMotionKeyframe(custom:WebLayoutMotionCustom,track:WebLayoutMotionKeyframeTrack,index:number,dx:number,dy:number,width:number,height:number,bounds:{min:number;max:number},free=false){
 if(width<=0 || height<=0)return custom;const r=layoutMotionKeyframeRange(custom,track),points=webLayoutMotionTrackPoints(r),old=points[index];if(!old)return custom;const d=WEB_LAYOUT_MOTION_TRACKS[track],interior=index>0 && index<points.length-1,at=interior?Math.max(points[index-1]!.at+.1,Math.min(points[index+1]!.at-.1,old.at+dx/width*100)):old.at,value=Math.max(d.min,Math.min(d.max,old.value-dy/height*(bounds.max-bounds.min)));
 return setLayoutMotionKeyframe(custom,track,index,{...(interior && dx!==0?{at:free?at:Math.max(points[index-1]!.at+.1,Math.min(points[index+1]!.at-.1,Math.round(at)))}:{}),...(dy!==0?{value:free?value:Math.round(value)}:{})});
}
