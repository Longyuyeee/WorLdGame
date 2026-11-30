import { isWebLayoutMotionCustom,WEB_LAYOUT_MOTION_PHASE_RECIPES,WEB_LAYOUT_MOTION_TRACKS,webLayoutMotionTrackPoints,webLayoutMotionTrackValue,type WebLayoutMotionRecipe,type WebLayoutMotionKeyframeTrack,type WebLayoutMotionRange,type WebLayoutMotionCustom } from "@world-studio/project-domain";
import { layoutMotionKeyframeRange,writeLayoutMotionKeyframeRange } from "./layout-motion-keyframes";
const round=(n:number)=>Number(n.toFixed(9));
const easeAt=(range:WebLayoutMotionRange,at:number)=>{const points=webLayoutMotionTrackPoints(range),next=points.findIndex(p=>p.at>at);return range.easings?.[next<0?points.length-2:Math.max(0,next-1)] ?? "linear";};
/** Explicitly applies directional endpoint offsets. The caller has validated/generated the recipe atomically. */
export function applyLayoutMotionRecipeBoundaries(custom:WebLayoutMotionCustom,recipe:WebLayoutMotionRecipe,sources:Partial<Record<WebLayoutMotionKeyframeTrack,WebLayoutMotionRange>>,baselines:Partial<Record<WebLayoutMotionKeyframeTrack,number>>,keys:readonly WebLayoutMotionKeyframeTrack[]):WebLayoutMotionCustom {
 const definition=WEB_LAYOUT_MOTION_PHASE_RECIPES[recipe.id as keyof typeof WEB_LAYOUT_MOTION_PHASE_RECIPES],{from:a,to:b}=recipe.window;
 if(!definition || !isWebLayoutMotionCustom(custom) || !Number.isFinite(a) || !Number.isFinite(b) || a<0 || b>100 || b-a<.1-1e-9)throw Error("配方应用窗口须在0–100%内，至少间隔0.1%。");
 const anchor=recipe.options.reverse?(definition.anchor==="start"?"end":definition.anchor==="end"?"start":"line"):definition.anchor;
 let result=custom;
 for(const track of keys){
  const source=sources[track]!,base=baselines[track]!,parts=recipe.options.tracks[track].parts,target=layoutMotionKeyframeRange(custom,track),old=webLayoutMotionTrackPoints(target),sp=webLayoutMotionTrackPoints(source),start=webLayoutMotionTrackValue(target,a/100),end=webLayoutMotionTrackValue(target,b/100);
  const valueAt=(at:number)=>{if(!parts.includes("value"))return webLayoutMotionTrackValue(target,at/100);const u=(at-a)/(b-a),targetBase=anchor==="start"?start:anchor==="end"?end:start+(end-start)*u;const factor=track==="opacity" && (definition.from<0 || definition.to<0)?targetBase/100:1;return round(targetBase+(webLayoutMotionTrackValue(source,u)-base)*factor);};
  const all=parts.includes("time")?[
   ...old.filter(p=>p.at<a),{at:a,value:valueAt(a)},...sp.slice(1,-1).map(p=>{const at=round(a+(b-a)*p.at/100);return {at,value:valueAt(at)};}),{at:b,value:valueAt(b)},...old.filter(p=>p.at>b)
  ]:old.map(p=>p.at>=a && p.at<=b && parts.includes("value")?{at:p.at,value:valueAt(p.at)}:p);
  const easings=all.slice(0,-1).map(p=>p.at>=a && p.at<b && parts.includes("easing")?easeAt(source,(p.at-a)/(b-a)*100):easeAt(target,p.at)),via=all.slice(1,-1),next:WebLayoutMotionRange={from:all[0]!.value,to:all[all.length-1]!.value,...(via.length?{via}:{}),...(target.easings || easings.some(e=>e!=="linear")?{easings}:{})};
  if(!isWebLayoutMotionCustom({path:"once",tracks:{[track]:next}}))throw Error(`${WEB_LAYOUT_MOTION_TRACKS[track].label}的配方起止或曲线越界、过密或超过6个中间帧；整次未应用，请缩小幅度或调整窗口。`);
  const np=webLayoutMotionTrackPoints(next),same=old.length===np.length && old.every((p,i)=>p.at===np[i]!.at && Math.abs(p.value-np[i]!.value)<1e-9 && (i===old.length-1 || (target.easings?.[i] ?? "linear")===(next.easings?.[i] ?? "linear")));
  if(!same)result=writeLayoutMotionKeyframeRange(result,track,next);
 }
 return result;
}
