import { borrowLayoutMotionKeyframes,type LayoutMotionKeyframeLocalSelection } from "./layout-motion-keyframe-local";
import { editLayoutMotionRouteSegment,layoutMotionRouteSegment,setLayoutMotionRouteEasing,setLayoutMotionRouteNode } from "./layout-motion-route";
import { isWebLayoutComponentMotion,isWebLayoutMotionTemplates,WEB_LAYOUT_MOTION_KEYFRAME_TRACKS,type WebLayoutMotionKeyframeTrack,WEB_LAYOUT_MOTION_TRACKS,WEB_LAYOUT_MOTION_PRESETS,WEB_LAYOUT_MOTION_EASINGS,webLayoutMotionEffects,type WebLayoutMotionCue,type WebLayoutMotionEffect,type WebLayoutMotionPhase,type WebLayoutMotionTemplate,type WebLayoutMotionTrack } from "@world-studio/project-domain";
import { mergeLayoutMotionCurve,DEFAULT_LAYOUT_MOTION_CURVE_SCOPE,type LayoutMotionCurveScope } from "./layout-motion-curve-edit";
import { singleMotion,withMotionEffects } from "./layout-motion-composition";
export const LAYOUT_MOTION_SELECTION_FIELDS={x:"水平位移",y:"垂直位移",scale:"缩放",rotate:"旋转",opacity:"透明度",brightness:"亮度",originX:"动作中心横向",originY:"动作中心纵向",path:"运动方式",curve:"路径形状",routeEasing:"区段缓动",nodeHold:"区段末尾节点停留",duration:"单次时长",delay:"开始前等待",easing:"缓动",repeats:"重复次数",strength:"预设强度",finish:"结束方式"} as const;
export type LayoutMotionSelectionField=keyof typeof LAYOUT_MOTION_SELECTION_FIELDS;
export interface LayoutMotionSelection {readonly keyframeMode?:"endpoints"|"middle"|"track"|"point"|"segment";readonly keyframeLocal?:Partial<Record<WebLayoutMotionKeyframeTrack,LayoutMotionKeyframeLocalSelection>>;readonly fields:readonly LayoutMotionSelectionField[];readonly sourceId?:string;readonly targets?:readonly string[];readonly endpoint?:"both"|"from"|"to";readonly clearMissing?:boolean;readonly curveScope?:LayoutMotionCurveScope;readonly curveSourceSegment?:number;readonly curveTargetSegment?:number;readonly curveMirrorX?:boolean;readonly curveMirrorY?:boolean;}
const tracks=Object.keys(WEB_LAYOUT_MOTION_TRACKS) as WebLayoutMotionTrack[];
function tune(target:WebLayoutMotionEffect,source:WebLayoutMotionEffect,selection:LayoutMotionSelection):WebLayoutMotionEffect {
 const result=structuredClone(target),fields=new Set(selection.fields),spatial=tracks.some(key=>fields.has(key)) || fields.has("path") || fields.has("originX") || fields.has("originY") || fields.has("curve") || fields.has("routeEasing") || fields.has("nodeHold");
 if(spatial){
  if(target.preset !== "custom" || source.preset !== "custom")throw Error("位移等属性分项需要来源和目标都使用“自定属性”；播放参数可直接取用任意预设。");
  const input=source.custom!,current=target.custom!,next={...current.tracks};
  for(const key of tracks)if(fields.has(key)){
   const range=input.tracks[key],advanced=WEB_LAYOUT_MOTION_KEYFRAME_TRACKS.includes(key as WebLayoutMotionKeyframeTrack),mode=advanced?selection.keyframeMode ?? "endpoints":"endpoints";
   if(!range){if(mode === "point" || mode === "segment")throw Error(`${WEB_LAYOUT_MOTION_TRACKS[key].label}来源未启用，无法局部取用；请选择其他属性或来源。`);if(selection.clearMissing){if(mode === "middle" && next[key])next[key]={from:next[key]!.from,to:next[key]!.to};else delete next[key];}continue;}
   const old=current.tracks[key] ?? {from:WEB_LAYOUT_MOTION_TRACKS[key].neutral,to:WEB_LAYOUT_MOTION_TRACKS[key].neutral},endpoint=selection.endpoint ?? "both";
   next[key]=mode === "point" || mode === "segment"?borrowLayoutMotionKeyframes(old,range,key as WebLayoutMotionKeyframeTrack,mode,selection.keyframeLocal?.[key as WebLayoutMotionKeyframeTrack]):mode === "track"?structuredClone(range):mode === "middle"?{from:old.from,to:old.to,...(range.via?{via:structuredClone(range.via)}:{}),...(range.easings?{easings:[...range.easings]}:{})}:{...old,from:endpoint === "to"?old.from:range.from,to:endpoint === "from"?old.to:range.to};
  }
  const origin=fields.has("originX") || fields.has("originY")?{x:fields.has("originX")?input.origin?.x ?? 50:current.origin?.x ?? 50,y:fields.has("originY")?input.origin?.y ?? 50:current.origin?.y ?? 50}:current.origin;
  let tuned={...current,path:fields.has("path")?input.path:current.path,tracks:next,...(origin?{origin}:{})};
  if(fields.has("curve"))tuned=editLayoutMotionRouteSegment(tuned,selection.curveTargetSegment ?? 0,part=>{const sourcePart=layoutMotionRouteSegment(input,selection.curveSourceSegment ?? 0);return mergeLayoutMotionCurve(part,input.curve?sourcePart.curve:undefined,selection.curveScope ?? DEFAULT_LAYOUT_MOTION_CURVE_SCOPE,{x:selection.curveMirrorX ?? false,y:selection.curveMirrorY ?? false});});
  if(fields.has("routeEasing")){const sourcePart=layoutMotionRouteSegment(input,selection.curveSourceSegment ?? 0);tuned=setLayoutMotionRouteEasing(tuned,selection.curveTargetSegment ?? 0,sourcePart.curve?.easings?.[0] ?? "linear");}
  if(fields.has("nodeHold")){const src=input.curve?.via?.[selection.curveSourceSegment ?? 0],dst=tuned.curve?.via?.[selection.curveTargetSegment ?? 0];if(!src || !dst)throw Error("停留取用需要来源和目标区段都以中间节点结束；终点没有节点停留。请选择前面的区段。");tuned=setLayoutMotionRouteNode(tuned,selection.curveTargetSegment ?? 0,{hold:src.hold ?? 0});}
  Object.assign(result,{custom:tuned});
 }
 for(const key of ["duration","delay","easing","repeats","strength"] as const)if(fields.has(key))Object.assign(result,{[key]:source[key]});
 if(fields.has("finish")){if(source.finish)Object.assign(result,{finish:source.finish});else delete (result as {finish?:string}).finish;}
 return result;
}
/** All changes are built and validated before a caller can write a draft. Policy is never borrowed. */
export function applyLayoutMotionSelection(target:WebLayoutMotionCue|undefined,phase:WebLayoutMotionPhase,source:WebLayoutMotionTemplate,selection:LayoutMotionSelection):WebLayoutMotionCue {
 if(!isWebLayoutMotionTemplates([{...source,id:"motion_validation"}]))throw Error("来源动效预设无效，当前草稿保持。");
 if(!target || !isWebLayoutComponentMotion({[phase]:target},true))throw Error("当前阶段需要已有有效动作；可先完整套用一个效果，再进行分项取用。");
 if(!selection.fields.length || selection.fields.some(key=>!Object.hasOwn(LAYOUT_MOTION_SELECTION_FIELDS,key)))throw Error("请至少勾选一项有效的取用参数。");
 if(selection.fields.some(k=>["curve","routeEasing","nodeHold"].includes(k)) && [selection.curveSourceSegment,selection.curveTargetSegment].some(v=>v !== undefined && (!Number.isInteger(v) || v<0)))throw Error("请选择有效的来源和目标路径区段。");
 if(selection.fields.includes("curve") && [selection.curveMirrorX,selection.curveMirrorY].some(v=>v !== undefined && typeof v !== "boolean"))throw Error("请选择有效的路径镜像方式。");
 if(selection.keyframeMode !== undefined && !["endpoints","middle","track","point","segment"].includes(selection.keyframeMode))throw Error("请选择有效的属性轨道取用方式。");
 if(selection.endpoint !== undefined && !["both","from","to"].includes(selection.endpoint))throw Error("请选择有效的起点／终点取用方式。");
 const rows=webLayoutMotionEffects(target,phase),incoming=webLayoutMotionEffects(source.cue,source.phase),ids=selection.targets ?? rows.map(row=>row.id),ordered=rows.filter(row=>ids.includes(row.id));
 if(!ids.length || new Set(ids).size !== ids.length || ordered.length !== ids.length)throw Error("请选择仍存在的目标效果项。");
 const chosen=selection.sourceId === undefined?incoming:incoming.filter(row=>row.id === selection.sourceId);
 if(!chosen.length)throw Error("来源效果项已不存在，请重新选择。");
 if(chosen.length !== 1 && chosen.length !== ordered.length)throw Error("整组来源需与勾选目标数量相同；也可只取来源一项，用于多个目标。");
 const next=rows.map(row=>{const index=ordered.indexOf(row);return index<0?row:tune(row,chosen[chosen.length === 1?0:index]!,selection);});
 const result=target.mode?withMotionEffects(target,next)!:singleMotion(target,next[0]!);
 if(!isWebLayoutComponentMotion({[phase]:result},true))throw Error("取用结果不适用于本阶段：请检查次数、取值范围，并至少保留一种自定属性；曲线路径需要同时保留水平和垂直位移。");
 return result;
}
function fields(cue:WebLayoutMotionCue|undefined,phase:WebLayoutMotionPhase){
 const data:Record<string,string>={"组合顺序":cue?.mode === "sequence"?"依次播放":"同时播放"};
 if(!cue)return {};
 for(const [i,row] of webLayoutMotionEffects(cue,phase).entries()){
  const prefix=`第${i+1}项`,put=(label:string,value:string)=>{data[`${prefix} · ${label}`]=value;};
  put("名称",row.name);put("启用",row.enabled?"开启":"停用");put("效果类型",(WEB_LAYOUT_MOTION_PRESETS[phase] as Record<string,string>)[row.preset] ?? row.preset);
  put("单次时长",`${row.duration}ms`);put("开始前等待",`${row.delay}ms`);put("缓动",WEB_LAYOUT_MOTION_EASINGS[row.easing]);put("重复次数",String(row.repeats));put("预设强度",`${row.strength}%`);
  put("结束方式",(row.finish ?? (phase === "exit"?"hold":"restore")) === "hold"?"保留终点":"恢复原状");
  if(row.custom){
   const count=(row.custom.curve?.via?.length ?? 0)+1;for(let j=0;j<count;j++)put(`第${j+1}段缓动`,WEB_LAYOUT_MOTION_EASINGS[row.custom.curve?.easings?.[j] ?? "linear"]);
   row.custom.curve?.via?.forEach((n,j)=>put(`节点${j+1}停留`,`${n.hold ?? 0}% 单程进度`));
   put("路径形状",row.custom.curve?`曲线 · 起侧 ${row.custom.curve.outgoing.x}/${row.custom.curve.outgoing.y} · 终侧 ${row.custom.curve.incoming.x}/${row.custom.curve.incoming.y}${row.custom.curve.via?.map((n,i)=>`；节点${i+1} ${n.x}/${n.y} @${n.at}% 入${n.incoming.x}/${n.incoming.y} 出${n.outgoing.x}/${n.outgoing.y}`).join("") ?? ""}`:"直线");put("动作中心",`${row.custom.origin?.x ?? 50}% / ${row.custom.origin?.y ?? 50}%`);put("运动方式",row.custom.path === "once"?"从起点到终点":"到终点后返回");for(const key of tracks){const range=row.custom.tracks[key];if(range){put(WEB_LAYOUT_MOTION_TRACKS[key].label,`${range.from} → ${range.to} ${WEB_LAYOUT_MOTION_TRACKS[key].unit}`);if(WEB_LAYOUT_MOTION_KEYFRAME_TRACKS.includes(key as WebLayoutMotionKeyframeTrack))put(`${WEB_LAYOUT_MOTION_TRACKS[key].label}关键帧`,`${range.via?.map(n=>`${n.at}%: ${n.value}`).join("；") || "仅起终点"} · ${range.easings?.some(e=>e!=="linear")?range.easings.map(e=>WEB_LAYOUT_MOTION_EASINGS[e]).join(" / "):"匀速"}`);}}}
 }
 return data;
}
export function layoutMotionSelectionChanges(before:WebLayoutMotionCue|undefined,after:WebLayoutMotionCue,phase:WebLayoutMotionPhase){const a=fields(before,phase),b=fields(after,phase);return [...new Set([...Object.keys(a),...Object.keys(b)])].filter(key=>a[key] !== b[key]).map(label=>({label,before:a[label] ?? "未设置",after:b[label] ?? "未设置"}));}
