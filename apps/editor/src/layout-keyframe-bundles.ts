import { isWebLayoutKeyframeFragments,isWebLayoutMotionCustom,WEB_LAYOUT_MOTION_KEYFRAME_TRACKS,WEB_LAYOUT_MOTION_TRACKS,webLayoutMotionTrackPoints,webLayoutMotionTrackValue,reverseWebLayoutMotionRange,type WebLayoutKeyframeFragment,type WebLayoutMotionCustom,type WebLayoutMotionKeyframeTrack,type WebLayoutMotionRange } from "@world-studio/project-domain";
import { captureLayoutKeyframeFragment } from "./layout-keyframe-fragments";
import { layoutMotionKeyframeRange,writeLayoutMotionKeyframeRange } from "./layout-motion-keyframes";
export const KEYFRAME_BUNDLE_PARTS={time:"时间",value:"数值",easing:"缓动"} as const;
export type KeyframeBundlePart=keyof typeof KEYFRAME_BUNDLE_PARTS;
export interface KeyframeBundleSelection {
 readonly sourceFrom:number;readonly sourceTo:number;readonly targetFrom:number;readonly targetTo:number;
 readonly values:"relative"|"absolute";readonly strength:number;readonly reverse:boolean;
 readonly tracks:Partial<Record<WebLayoutMotionKeyframeTrack,readonly KeyframeBundlePart[]>>;
}
export function keyframeFragmentTracks(fragment:WebLayoutKeyframeFragment):Partial<Record<WebLayoutMotionKeyframeTrack,WebLayoutMotionRange>>{return {[fragment.track]:fragment.range,...fragment.tracks};}
export function keyframeFragmentLabel(fragment:WebLayoutKeyframeFragment){return WEB_LAYOUT_MOTION_KEYFRAME_TRACKS.filter(k=>keyframeFragmentTracks(fragment)[k]).map(k=>WEB_LAYOUT_MOTION_TRACKS[k].label).join("＋");}
const round=(n:number)=>Number(n.toFixed(9));
function checkWindow(from:number,to:number){if(!Number.isFinite(from) || !Number.isFinite(to) || from<0 || to>100 || to-from<.1-1e-9)throw Error("时间窗口须在0–100%内，结束至少比开始晚0.1%。");}
const easeAt=(range:WebLayoutMotionRange,at:number)=>{const points=webLayoutMotionTrackPoints(range);let index=points.findIndex(p=>p.at>at);if(index<0)index=points.length-1;return range.easings?.[Math.max(0,index-1)] ?? "linear";};
/** Boundaries are sampled; clipped segments keep their original outgoing easing family. */
export function sliceKeyframeRange(range:WebLayoutMotionRange,from:number,to:number):WebLayoutMotionRange{
 checkWindow(from,to);if(from===0 && to===100)return structuredClone(range);
 const points=webLayoutMotionTrackPoints(range),inside=points.filter(p=>p.at>from && p.at<to),all=[{at:from,value:webLayoutMotionTrackValue(range,from/100)},...inside,{at:to,value:webLayoutMotionTrackValue(range,to/100)}];
 return {from:all[0]!.value,to:all[all.length-1]!.value,...(inside.length?{via:inside.map(p=>({at:round((p.at-from)/(to-from)*100),value:p.value}))}:{}),...(range.easings?{easings:all.slice(0,-1).map(p=>easeAt(range,p.at))}:{})};
}
export function captureLayoutKeyframeBundle(custom:WebLayoutMotionCustom,track:WebLayoutMotionKeyframeTrack,indices:readonly number[],name:string,additional:readonly WebLayoutMotionKeyframeTrack[]):WebLayoutKeyframeFragment{
 if(!isWebLayoutMotionCustom(custom) || !Array.isArray(additional) || new Set(additional).size!==additional.length || Array.from(additional).some(k=>k===track || !WEB_LAYOUT_MOTION_KEYFRAME_TRACKS.includes(k)))throw Error("请选择有效且不重复的协同属性。");
 const primary=captureLayoutKeyframeFragment(custom,track,indices,name);if(!additional.length)return primary;
 const points=webLayoutMotionTrackPoints(layoutMotionKeyframeRange(custom,track)),chosen=[...indices].sort((a,b)=>a-b),from=points[chosen[0]!]!.at,to=points[chosen[chosen.length-1]!]!.at,tracks=Object.fromEntries(additional.map(k=>[k,sliceKeyframeRange(layoutMotionKeyframeRange(custom,k),from,to)])),fragment={...primary,tracks};
 if(!isWebLayoutKeyframeFragments([fragment]))throw Error("协同片段中有关键帧过密，请扩大选区或减少关键帧。");return structuredClone(fragment);
}
export function applyLayoutKeyframeBundle(custom:WebLayoutMotionCustom,fragment:WebLayoutKeyframeFragment,selection:KeyframeBundleSelection):WebLayoutMotionCustom{
 if(!isWebLayoutMotionCustom(custom) || !isWebLayoutKeyframeFragments([fragment]))throw Error("来源或目标无效，整次未应用。");
 const s=selection;checkWindow(s.sourceFrom,s.sourceTo);checkWindow(s.targetFrom,s.targetTo);
 if(!["relative","absolute"].includes(s.values) || !Number.isFinite(s.strength) || s.strength<0 || s.strength>200 || typeof s.reverse!=="boolean" || !s.tracks || typeof s.tracks!=="object" || Array.isArray(s.tracks))throw Error("请选择有效的取用方式、0–200%幅度与属性。");
 const sources=keyframeFragmentTracks(fragment),rows=Object.entries(s.tracks) as [WebLayoutMotionKeyframeTrack,readonly KeyframeBundlePart[]][];
 if(!rows.length || rows.some(([k,parts])=>!sources[k] || !Array.isArray(parts) || !parts.length || new Set(parts).size!==parts.length || Array.from(parts).some(p=>!Object.hasOwn(KEYFRAME_BUNDLE_PARTS,p))))throw Error("每个取用属性至少勾选时间、数值或缓动之一。");
 let result=custom;
 for(const [track,parts] of rows){
  const clipped=sliceKeyframeRange(sources[track]!,s.sourceFrom,s.sourceTo),src=s.reverse?reverseWebLayoutMotionRange(clipped):clipped,target=layoutMotionKeyframeRange(custom,track),tp=webLayoutMotionTrackPoints(target),sp=webLayoutMotionTrackPoints(src),a=s.targetFrom,b=s.targetTo,start=webLayoutMotionTrackValue(target,a/100),end=webLayoutMotionTrackValue(target,b/100),inside=parts.includes("time")?sp.slice(1,-1).map(p=>round(a+(b-a)*p.at/100)):tp.filter(p=>p.at>a && p.at<b).map(p=>p.at);
  const valueAt=(at:number)=>{if(!parts.includes("value"))return webLayoutMotionTrackValue(target,at/100);const u=(at-a)/(b-a),v=webLayoutMotionTrackValue(src,u);return s.values==="absolute"?v:round(start+(end-start)*u+(v-(src.from+(src.to-src.from)*u))*s.strength/100);};
  const existing=(at:number)=>tp.find(p=>p.at===at),all=parts.includes("time")?[...tp.filter(p=>p.at<a),existing(a) ?? {at:a,value:start},...inside.map(at=>({at,value:valueAt(at)})),existing(b) ?? {at:b,value:end},...tp.filter(p=>p.at>b)]:tp.map(p=>p.at>a && p.at<b && parts.includes("value")?{at:p.at,value:valueAt(p.at)}:p),easings=all.slice(0,-1).map(p=>p.at>=a && p.at<b && parts.includes("easing")?easeAt(src,(p.at-a)/(b-a)*100):easeAt(target,p.at)),via=all.slice(1,-1),next:WebLayoutMotionRange={from:all[0]!.value,to:all[all.length-1]!.value,...(via.length?{via}:{}),...(target.easings || easings.some(e=>e!=="linear")?{easings}:{})};
  if(!isWebLayoutMotionCustom({path:"once",tracks:{[track]:next}}))throw Error(`${WEB_LAYOUT_MOTION_TRACKS[track].label}结果越界、过密或超过6个中间帧；整次未应用，请缩小幅度或调整窗口。`);
  const np=webLayoutMotionTrackPoints(next),same=tp.length===np.length && tp.every((p,i)=>p.at===np[i]!.at && Math.abs(p.value-np[i]!.value)<1e-9 && (i===tp.length-1 || (target.easings?.[i] ?? "linear")===(next.easings?.[i] ?? "linear")));
  if(!same)result=writeLayoutMotionKeyframeRange(result,track,next);
 }
 return result;
}
