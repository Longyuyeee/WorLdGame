import type { WebLayoutMotionRange,WebLayoutMotionSegmentEasing } from "./web-layout-motion-custom";
import { webLayoutMotionSegmentProgress } from "./web-layout-motion-easing";
export const WEB_LAYOUT_MOTION_TRACK_STEPS=32;
export function webLayoutMotionTrackPoints(range:WebLayoutMotionRange){return [{at:0,value:range.from},...(range.via ?? []),{at:100,value:range.to}];}
export function webLayoutMotionTrackSegments(range:WebLayoutMotionRange){const p=webLayoutMotionTrackPoints(range);return p.slice(0,-1).map((from,i)=>({from,to:p[i+1]!,easing:range.easings?.[i] ?? "linear" as WebLayoutMotionSegmentEasing}));}
export function webLayoutMotionTrackOffsets(range:WebLayoutMotionRange){return [0,...webLayoutMotionTrackSegments(range).flatMap(s=>Array.from({length:WEB_LAYOUT_MOTION_TRACK_STEPS},(_,i)=>(s.from.at+(s.to.at-s.from.at)*(i+1)/WEB_LAYOUT_MOTION_TRACK_STEPS)/100))];}
/** Shared time-linear polyline with exact authored boundaries, also extrapolating global overshoot. */
export function webLayoutMotionTrackValue(range:WebLayoutMotionRange,ratio:number){
 if(!range.via && !range.easings)return range.from+(range.to-range.from)*ratio;
 const segments=webLayoutMotionTrackSegments(range),s=segments.find(s=>ratio<=s.to.at/100) ?? segments[segments.length-1]!,local=(ratio*100-s.from.at)/(s.to.at-s.from.at),index=Math.max(0,Math.min(WEB_LAYOUT_MOTION_TRACK_STEPS-1,Math.floor(local*WEB_LAYOUT_MOTION_TRACK_STEPS))),point=(i:number)=>s.from.value+(s.to.value-s.from.value)*webLayoutMotionSegmentProgress(i/WEB_LAYOUT_MOTION_TRACK_STEPS,s.easing),a=point(index),b=point(index+1);
 return a+(b-a)*(local*WEB_LAYOUT_MOTION_TRACK_STEPS-index);
}
export function reverseWebLayoutMotionRange(range:WebLayoutMotionRange):WebLayoutMotionRange{return {...range,from:range.to,to:range.from,...(range.via?{via:[...range.via].reverse().map(p=>({...p,at:Math.round((100-p.at)*1000)/1000}))}:{}),...(range.easings?{easings:[...range.easings].reverse().map(e=>e === "ease-in"?"ease-out":e === "ease-out"?"ease-in":e)}:{})};}
