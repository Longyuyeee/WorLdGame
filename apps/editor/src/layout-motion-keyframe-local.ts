import { isWebLayoutMotionCustom,webLayoutMotionTrackPoints,reverseWebLayoutMotionRange,type WebLayoutMotionRange,type WebLayoutMotionKeyframeTrack } from "@world-studio/project-domain";
export const LAYOUT_MOTION_POINT_PARTS={value:"数值",progress:"进度",easing:"下一段缓动"} as const;
export interface LayoutMotionKeyframeLocalSelection {
 readonly sourcePoint?:number;readonly targetPoint?:number;readonly pointParts?:readonly (keyof typeof LAYOUT_MOTION_POINT_PARTS)[];
 readonly sourceFrom?:number;readonly sourceTo?:number;readonly targetFrom?:number;readonly targetTo?:number;
 readonly segmentValues?:"relative"|"absolute";readonly strength?:number;readonly reverse?:boolean;
}
export interface LayoutMotionKeyframeClipboard {readonly track:WebLayoutMotionKeyframeTrack;readonly range:WebLayoutMotionRange;readonly mode:"point"|"segment";readonly selection:LayoutMotionKeyframeLocalSelection;}
const round=(n:number)=>Math.round(n*1000)/1000;
const valid=(r:WebLayoutMotionRange,k:WebLayoutMotionKeyframeTrack)=>isWebLayoutMotionCustom({path:"once",tracks:{[k]:r}});
const easing=(r:WebLayoutMotionRange,i:number)=>r.easings?.[i] ?? "linear";
function finish(target:WebLayoutMotionRange,next:WebLayoutMotionRange,track:WebLayoutMotionKeyframeTrack){
 if(!valid(next,track))throw Error("取用结果超出属性范围、关键帧过密或超过6个中间帧；整次未应用。可缩小幅度或选择更小的区间。");
 const a=webLayoutMotionTrackPoints(target),b=webLayoutMotionTrackPoints(next);return a.length===b.length && a.every((p,i)=>p.at===b[i]!.at && p.value===b[i]!.value && (i===a.length-1 || easing(target,i)===easing(next,i)))?target:next;
}
/** All inputs are checked before a new range is returned. Unselected points retain exact imported precision. */
export function borrowLayoutMotionKeyframes(target:WebLayoutMotionRange,source:WebLayoutMotionRange,track:WebLayoutMotionKeyframeTrack,mode:"point"|"segment",selection:LayoutMotionKeyframeLocalSelection={}):WebLayoutMotionRange {
 if(!valid(target,track) || !valid(source,track))throw Error("来源或目标属性轨道无效，当前内容保持。");
 const sp=webLayoutMotionTrackPoints(source),tp=webLayoutMotionTrackPoints(target),index=(value:number|undefined,fallback:number,points:typeof sp)=>{const i=value ?? fallback;if(!Number.isInteger(i) || i<0 || !points[i])throw Error("所选关键帧已不存在，请重新选择来源和目标。");return i;};
 if(mode === "point"){
  const si=index(selection.sourcePoint,1,sp),ti=index(selection.targetPoint,1,tp),s=sp[si]!,t=tp[ti]!,parts=selection.pointParts ?? ["value"];
  if(!Array.isArray(parts) || !parts.length || new Set(parts).size!==parts.length || Array.from(parts).some(k=>!Object.hasOwn(LAYOUT_MOTION_POINT_PARTS,k)))throw Error("请至少选择一项有效的单点参数。");
  if(parts.includes("progress") && (ti===0 || ti===tp.length-1) && s.at!==t.at)throw Error("目标起点／终点进度固定，请只借数值，或改选中间帧。");
  if(parts.includes("progress") && ti>0 && ti<tp.length-1 && (s.at<tp[ti-1]!.at+.1-1e-9 || s.at>tp[ti+1]!.at-.1+1e-9))throw Error(`所取进度须在${tp[ti-1]!.at+ .1}%至${tp[ti+1]!.at-.1}%之间，不能越过相邻关键帧；整次未应用。`);
  if(parts.includes("easing") && (si===sp.length-1 || ti===tp.length-1))throw Error("终点没有下一段缓动，请取消该项或选择前面的点。");
  const value=parts.includes("value")?s.value:t.value,at=parts.includes("progress")?s.at:t.at;
  const next={...target,...(ti===0?{from:value}:ti===tp.length-1?{to:value}:{via:target.via!.map((p,i)=>i===ti-1?{at,value}:p)}),...(parts.includes("easing") && easing(source,si)!==easing(target,ti)?{easings:tp.slice(1).map((_,i)=>i===ti?easing(source,si):easing(target,i))}:{})};
  return finish(target,next,track);
 }
 if(mode !== "segment")throw Error("请选择有效的局部取用方式。");
 const sf=index(selection.sourceFrom,0,sp),st=index(selection.sourceTo,sp.length-1,sp),tf=index(selection.targetFrom,0,tp),tt=index(selection.targetTo,tp.length-1,tp);
 if(st<=sf || tt<=tf)throw Error("区间终点必须在起点之后，请重新选择。");
 const strength=selection.strength ?? 100,valueMode=selection.segmentValues ?? "relative";
 if(!Number.isFinite(strength) || strength<0 || strength>200 || !["relative","absolute"].includes(valueMode) || selection.reverse!==undefined && typeof selection.reverse!=="boolean")throw Error("请选择有效的区间数值方式、0–200%幅度与反向选项。");
 const src={from:sp[sf]!.value,to:sp[st]!.value,via:sp.slice(sf+1,st).map(p=>({at:(p.at-sp[sf]!.at)/(sp[st]!.at-sp[sf]!.at)*100,value:p.value})),easings:sp.slice(sf,st).map((_,i)=>easing(source,sf+i))};
 const reversed=selection.reverse?reverseWebLayoutMotionRange(src):src,points=webLayoutMotionTrackPoints(reversed),a=tp[tf]!,b=tp[tt]!,middle=points.slice(1,-1).map(p=>{const u=p.at/100,deviation=p.value-(reversed.from+(reversed.to-reversed.from)*u);return {at:round(a.at+(b.at-a.at)*u),value:valueMode === "absolute"?p.value:round(a.value+(b.value-a.value)*u+deviation*strength/100)};});
 const all=[...tp.slice(0,tf+1),...middle,...tp.slice(tt)],via=all.slice(1,-1),{via:_via,easings:_e,...base}=target,easings=[...tp.slice(0,tf).map((_,i)=>easing(target,i)),...reversed.easings!,...tp.slice(tt,-1).map((_,i)=>easing(target,tt+i))];
 return finish(target,{...base,...(via.length?{via}:{}),...(target.easings || easings.some(e=>e!=="linear")?{easings}:{})},track);
}
