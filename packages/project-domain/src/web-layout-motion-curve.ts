import { webLayoutMotionTrackValue,webLayoutMotionTrackOffsets } from "./web-layout-motion-track";
import { webLayoutMotionSegmentProgress } from "./web-layout-motion-easing";
export { webLayoutMotionSegmentProgress } from "./web-layout-motion-easing";
import { WEB_LAYOUT_MOTION_TRACKS,type WebLayoutMotionCustom,type WebLayoutMotionSegmentEasing,type WebLayoutMotionTrack } from "./web-layout-motion-custom";
export const WEB_LAYOUT_MOTION_CURVE_STEPS=32;
export function webLayoutMotionCurveSegments(custom:WebLayoutMotionCustom){
 const from={x:custom.tracks.x?.from ?? 0,y:custom.tracks.y?.from ?? 0},to={x:custom.tracks.x?.to ?? 0,y:custom.tracks.y?.to ?? 0},straight={outgoing:{x:(to.x-from.x)/3,y:(to.y-from.y)/3},incoming:{x:(from.x-to.x)/3,y:(from.y-to.y)/3}},curve=custom.curve ?? straight,nodes=custom.curve?.via ?? [],points=[{...from,at:0,hold:0,incoming:{x:0,y:0},outgoing:curve.outgoing},...nodes,{...to,at:100,hold:0,incoming:curve.incoming,outgoing:{x:0,y:0}}];
 return points.slice(0,-1).map((p,i)=>({from:{x:p.x,y:p.y},to:{x:points[i+1]!.x,y:points[i+1]!.y},outgoing:p.outgoing,incoming:points[i+1]!.incoming,arrival:p.at/100,start:(p.at+(p.hold ?? 0))/100,end:points[i+1]!.at/100,easing:custom.curve?.easings?.[i] ?? "linear" as WebLayoutMotionSegmentEasing}));
}
/** Include each authored boundary exactly; native interpolation and sampling share these offsets. */
export function webLayoutMotionCurveOffsets(custom:WebLayoutMotionCustom){return [0,...webLayoutMotionCurveSegments(custom).flatMap(s=>[...(s.start>s.arrival?[s.start]:[]),...Array.from({length:WEB_LAYOUT_MOTION_CURVE_STEPS},(_,i)=>s.start+(s.end-s.start)*(i+1)/WEB_LAYOUT_MOTION_CURVE_STEPS)])];}
/** Both WAAPI keyframes and editor samples use the same per-segment polyline, including overshoot. */
export function webLayoutMotionCurvePoint(custom:WebLayoutMotionCustom,ratio:number) {
 const from={x:custom.tracks.x?.from ?? 0,y:custom.tracks.y?.from ?? 0},to={x:custom.tracks.x?.to ?? 0,y:custom.tracks.y?.to ?? 0};
 if(!custom.curve)return {x:from.x+(to.x-from.x)*ratio,y:from.y+(to.y-from.y)*ratio};
 const segments=webLayoutMotionCurveSegments(custom),s=segments.find(s=>ratio<=s.end) ?? segments[segments.length-1]!,local=(ratio-s.start)/(s.end-s.start),c1={x:s.from.x+s.outgoing.x,y:s.from.y+s.outgoing.y},c2={x:s.to.x+s.incoming.x,y:s.to.y+s.incoming.y};
 if(ratio>=s.arrival && ratio<s.start)return {...s.from};
 const point=(progress:number)=>{const t=webLayoutMotionSegmentProgress(progress,s.easing),u=1-t;return {x:u*u*u*s.from.x+3*u*u*t*c1.x+3*u*t*t*c2.x+t*t*t*s.to.x,y:u*u*u*s.from.y+3*u*u*t*c1.y+3*u*t*t*c2.y+t*t*t*s.to.y};};
 const index=Math.max(0,Math.min(WEB_LAYOUT_MOTION_CURVE_STEPS-1,Math.floor(local*WEB_LAYOUT_MOTION_CURVE_STEPS))),a=point(index/WEB_LAYOUT_MOTION_CURVE_STEPS),b=point((index+1)/WEB_LAYOUT_MOTION_CURVE_STEPS),t=local*WEB_LAYOUT_MOTION_CURVE_STEPS-index;
 return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
}
/** Progress has already passed through the effect's CSS timing function. */
export function webLayoutMotionPoseAt(custom:WebLayoutMotionCustom,progress:number):Record<WebLayoutMotionTrack,number> {
 const ratio=custom.path === "roundtrip"?(progress<=.5?progress*2:2-progress*2):progress;
 const pose=Object.fromEntries(Object.entries(WEB_LAYOUT_MOTION_TRACKS).map(([key,d])=>{const range=custom.tracks[key as WebLayoutMotionTrack];return [key,range?webLayoutMotionTrackValue(range,ratio):d.neutral];})) as Record<WebLayoutMotionTrack,number>;
 return {...pose,...webLayoutMotionCurvePoint(custom,ratio)};
}

/** Union every trajectory and property breakpoint so native interpolation matches editor sampling. */
export function webLayoutMotionOffsets(custom:WebLayoutMotionCustom){
 const values=[0,1,...(custom.curve?webLayoutMotionCurveOffsets(custom):[]),...Object.values(custom.tracks).flatMap(r=>r && (r.via || r.easings)?webLayoutMotionTrackOffsets(r):[])].sort((a,b)=>a-b);
 return values.filter((v,i)=>i===0 || v-values[i-1]!>1e-12);
}
