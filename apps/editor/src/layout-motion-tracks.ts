import { isWebLayoutMotionCustom,isWebLayoutKeyframeFragments,WEB_LAYOUT_MOTION_KEYFRAME_TRACKS,WEB_LAYOUT_MOTION_TRACKS,WEB_LAYOUT_MOTION_SEGMENT_EASINGS,webLayoutMotionTrackPoints,webLayoutMotionTrackValue,type WebLayoutMotionCustom,type WebLayoutMotionKeyframeTrack,type WebLayoutMotionRange,type WebLayoutMotionSegmentEasing,type WebLayoutKeyframeFragment } from "@world-studio/project-domain";
import { layoutMotionKeyframeRange,writeLayoutMotionKeyframeRange } from "./layout-motion-keyframes";
import { adjustLayoutMotionKeyframeSelection,layoutMotionKeyframeSelectionLimits,removeLayoutMotionKeyframeSelection } from "./layout-motion-keyframe-selection";
export type LayoutMotionTracksSelection=Partial<Record<WebLayoutMotionKeyframeTrack,readonly number[]>>;
export type LayoutMotionTracksAnchor="first"|"center"|"last";
export type LayoutMotionTracksTimeSide="from"|"to";
export type LayoutMotionTracksOperation=
 | {kind:"move";delta:number;clamp?:boolean}
 | {kind:"range";from:number;to:number}
 | {kind:"scale";percent:number;anchor:LayoutMotionTracksAnchor|number}
 | {kind:"align";at:number;anchor:LayoutMotionTracksAnchor;each:boolean}
 | {kind:"easing";easing:WebLayoutMotionSegmentEasing}
 | {kind:"remove"};
const precise=(n:number)=>Number(n.toFixed(9));
export function checkedLayoutMotionTracks(custom:WebLayoutMotionCustom,selection:LayoutMotionTracksSelection,locked:readonly WebLayoutMotionKeyframeTrack[]=[]){
 if(!isWebLayoutMotionCustom(custom) || !selection || typeof selection!=="object" || Array.isArray(selection) || !Array.isArray(locked) || new Set(locked).size!==locked.length || Array.from(locked).some(k=>!WEB_LAYOUT_MOTION_KEYFRAME_TRACKS.includes(k)))throw Error("请选择有效的轨道和关键帧。");
 for(const [key,indices] of Object.entries(selection)){
  if(!WEB_LAYOUT_MOTION_KEYFRAME_TRACKS.includes(key as WebLayoutMotionKeyframeTrack) || !Array.isArray(indices) || new Set(indices).size!==indices.length || Array.from(indices).some(i=>!Number.isInteger(i) || !webLayoutMotionTrackPoints(layoutMotionKeyframeRange(custom,key as WebLayoutMotionKeyframeTrack))[i]))throw Error("选择中有已不存在的关键帧，请重新选择。");
 }
 const rows=WEB_LAYOUT_MOTION_KEYFRAME_TRACKS.filter(k=>!locked.includes(k) && selection[k]?.length).map(track=>({track,indices:[...selection[track]!].sort((a,b)=>a-b),range:layoutMotionKeyframeRange(custom,track),points:webLayoutMotionTrackPoints(layoutMotionKeyframeRange(custom,track))}));
 if(!rows.length)throw Error("请先选择未锁定轨道上的关键帧。");return rows;
}
export function layoutMotionTracksBounds(custom:WebLayoutMotionCustom,selection:LayoutMotionTracksSelection,locked:readonly WebLayoutMotionKeyframeTrack[]=[]){
 const rows=checkedLayoutMotionTracks(custom,selection,locked),times=rows.flatMap(r=>r.indices.map(i=>r.points[i]!.at)),limits=rows.map(r=>layoutMotionKeyframeSelectionLimits(custom,r.track,r.indices));
 return {from:Math.min(...times),to:Math.max(...times),count:times.length,tracks:rows.length,min:Math.max(...limits.map(l=>l.timeMin)),max:Math.min(...limits.map(l=>l.timeMax))};
}
export function layoutMotionTracksHandleLimits(custom:WebLayoutMotionCustom,selection:LayoutMotionTracksSelection,side:LayoutMotionTracksTimeSide,locked:readonly WebLayoutMotionKeyframeTrack[]=[]){
 if(side!=="from" && side!=="to")throw Error("请选择有效的时间边界。");
 const rows=checkedLayoutMotionTracks(custom,selection,locked),{from,to}=layoutMotionTracksBounds(custom,selection,locked);if(to<=from)throw Error("请先选择至少两个不同时间的点。");
 if(rows.some(r=>side==="from"?r.indices.includes(0):r.indices.includes(r.points.length-1))){const value=side==="from"?from:to;return {min:value,max:value,fixed:true};}
 let min=0,max=100,span=.1;
 for(const row of rows){const set=new Set(row.indices);for(let n=0;n<row.indices.length;n++){const i=row.indices[n]!,p=row.points[i]!,u=(p.at-from)/(to-from),coefficient=side==="from"?1-u:u,constant=side==="from"?u*to:(1-u)*from;
  if(coefficient>0){const low=i===0?0:!set.has(i-1)?row.points[i-1]!.at+.1:0,high=i===row.points.length-1?100:!set.has(i+1)?row.points[i+1]!.at-.1:100;min=Math.max(min,(low-constant)/coefficient);max=Math.min(max,(high-constant)/coefficient);}
  if(n>0 && row.indices[n-1]===i-1)span=Math.max(span,.1/((p.at-row.points[i-1]!.at)/(to-from)));
 }}
 if(side==="from")max=Math.min(max,to-span);else min=Math.max(min,from+span);return {min,max,fixed:false};
}
export function dragLayoutMotionTracksHandle(custom:WebLayoutMotionCustom,selection:LayoutMotionTracksSelection,side:LayoutMotionTracksTimeSide,at:number,locked:readonly WebLayoutMotionKeyframeTrack[]=[],free=false){
 if(!Number.isFinite(at))throw Error("请输入有效的边界进度。");const bounds=layoutMotionTracksBounds(custom,selection,locked),limits=layoutMotionTracksHandleLimits(custom,selection,side,locked);if(at===bounds[side] || limits.fixed)return custom;const value=precise(Math.max(limits.min,Math.min(limits.max,free?at:Math.round(at))));return transformLayoutMotionTracks(custom,selection,{kind:"range",from:side==="from"?value:bounds.from,to:side==="to"?value:bounds.to},locked);
}
const anchorAt=(from:number,to:number,anchor:LayoutMotionTracksAnchor)=>anchor==="first"?from:anchor==="last"?to:anchor==="center"?(from+to)/2:NaN;
/** Every selected track is calculated locally; a failure returns no partially modified project. */
export function transformLayoutMotionTracks(custom:WebLayoutMotionCustom,selection:LayoutMotionTracksSelection,operation:LayoutMotionTracksOperation,locked:readonly WebLayoutMotionKeyframeTrack[]=[]):WebLayoutMotionCustom{
 const rows=checkedLayoutMotionTracks(custom,selection,locked),bounds=layoutMotionTracksBounds(custom,selection,locked);let result=custom;
 let map:((at:number,from:number,to:number)=>number)|undefined;
 if(operation.kind==="move"){
  if(!Number.isFinite(operation.delta) || operation.clamp!==undefined && typeof operation.clamp!=="boolean")throw Error("请输入有效的时间偏移。");
  const delta=operation.clamp?Math.max(bounds.min,Math.min(bounds.max,operation.delta)):operation.delta;
  if(delta<bounds.min-1e-9 || delta>bounds.max+1e-9)throw Error("共同移动会越过未选邻点或固定端点，整次未应用。请缩小偏移或扩大选择。");
  if(delta===0)return custom;map=at=>precise(at+delta);
 }else if(operation.kind==="range"){
  if(!Number.isFinite(operation.from) || !Number.isFinite(operation.to) || operation.from<0 || operation.to>100 || operation.to<=operation.from || bounds.to<=bounds.from)throw Error("请选至少两个不同时间的点，并输入0–100%内有序的目标窗口。");
  if(operation.from===bounds.from && operation.to===bounds.to)return custom;
  map=at=>precise(operation.from+(at-bounds.from)/(bounds.to-bounds.from)*(operation.to-operation.from));
 }else if(operation.kind==="scale"){
  const center=typeof operation.anchor==="number"?operation.anchor:anchorAt(bounds.from,bounds.to,operation.anchor);
  if(!Number.isFinite(operation.percent) || operation.percent<=0 || operation.percent>1000 || !Number.isFinite(center) || center<0 || center>100 || bounds.from===bounds.to)throw Error("请选至少两个不同时间的点，比例须大于0且不超过1000%，中心须在0–100%。");
  if(operation.percent===100)return custom;map=at=>precise(center+(at-center)*operation.percent/100);
 }else if(operation.kind==="align"){
  if(!Number.isFinite(operation.at) || operation.at<0 || operation.at>100 || !Number.isFinite(anchorAt(0,100,operation.anchor)) || typeof operation.each!=="boolean")throw Error("请输入0–100%内的对齐进度和有效的对齐方式。");
  map=(at,from,to)=>{const delta=operation.at-anchorAt(operation.each?from:bounds.from,operation.each?to:bounds.to,operation.anchor);return delta===0?at:precise(at+delta);};
 }else if(operation.kind!=="remove" && (operation.kind!=="easing" || !Object.hasOwn(WEB_LAYOUT_MOTION_SEGMENT_EASINGS,operation.easing)))throw Error("请选择有效的多轨操作。");
 for(const row of rows){
  if(operation.kind==="remove"){result=removeLayoutMotionKeyframeSelection(result,row.track,row.indices);continue;}
  if(operation.kind==="easing"){result=adjustLayoutMotionKeyframeSelection(result,row.track,row.indices,{easing:operation.easing});continue;}
  const set=new Set(row.indices),first=row.points[row.indices[0]!]!.at,last=row.points[row.indices[row.indices.length-1]!]!.at,times=row.points.map((p,i)=>set.has(i)?map!(p.at,first,last):p.at);
  if(times[0]!==0 || times[times.length-1]!==100)throw Error("起点0%和终点100%固定；请只选中间帧，或围绕固定端调整。整次未应用。");
  if(times.every((at,i)=>at===row.points[i]!.at))continue;
  try{result=writeLayoutMotionKeyframeRange(result,row.track,{...row.range,via:row.range.via!.map((p,i)=>times[i+1]===p.at?p:{...p,at:times[i+1]!})});}
  catch{throw Error(`${WEB_LAYOUT_MOTION_TRACKS[row.track].label}会越过未选邻点、超出0–100%或间隔小于0.1%；整次未应用。`);}
 }
 return result;
}
/** Selected interior points share global boundaries; omitted interior points are not captured. */
export function captureLayoutMotionTracksFragment(custom:WebLayoutMotionCustom,selection:LayoutMotionTracksSelection,locked:readonly WebLayoutMotionKeyframeTrack[],name:string):WebLayoutKeyframeFragment{
 const rows=checkedLayoutMotionTracks(custom,selection,locked),bounds=layoutMotionTracksBounds(custom,selection,locked);if(bounds.to-bounds.from<.1-1e-9)throw Error("保存片段至少需要两个不同时间的点。");
 const ranges=rows.map(row=>{const points=[{at:bounds.from,value:webLayoutMotionTrackValue(row.range,bounds.from/100)},...row.indices.map(i=>row.points[i]!).filter(p=>p.at>bounds.from && p.at<bounds.to),{at:bounds.to,value:webLayoutMotionTrackValue(row.range,bounds.to/100)}],via=points.slice(1,-1).map(p=>({at:precise((p.at-bounds.from)/(bounds.to-bounds.from)*100),value:p.value})),range:WebLayoutMotionRange={from:points[0]!.value,to:points[points.length-1]!.value,...(via.length?{via}:{}),...(row.range.easings?{easings:points.slice(0,-1).map(p=>{const next=row.points.findIndex(q=>q.at>p.at);return row.range.easings![next<0?row.points.length-2:Math.max(0,next-1)]!;})}:{})};return {track:row.track,range};});
 const first=ranges[0]!,fragment:WebLayoutKeyframeFragment={id:"keyframes_draft",name:name.trim(),track:first.track,range:first.range,...(ranges.length>1?{tracks:Object.fromEntries(ranges.slice(1).map(r=>[r.track,r.range]))}:{})};
 if(!isWebLayoutKeyframeFragments([fragment]))throw Error("请输入1–60字的片段名称，并检查所选点间距。");return structuredClone(fragment);
}
