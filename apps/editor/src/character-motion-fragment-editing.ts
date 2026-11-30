import { PATH_EASING_LABELS } from "./character-path-timing";
import { storyMotionPathSegments,type StoryMotionExitPath } from "@world-studio/story-language";
import { storyMotionReactionSteps, storyMotionShape, type StoryMotion, type StoryMotionClip } from "@world-studio/story-language";
import { type CharacterMotionFragment } from "./character-motion-fragments";
import { setCharacterReactionSteps } from "./character-reaction-sequence";

/** The library keeps its timing separate, so even an exit referencing another phase is portable. */
export function characterFragmentEditingMotion(fragment:CharacterMotionFragment):StoryMotion {
  const m=fragment.motion;
  if(fragment.phase === "entrance")return {...m,composition:{...m.composition!,...(fragment.delay?{entranceDelay:fragment.delay}:{})}};
  const composition={sequence:"together" as const,idleDelay:0,reactionDelay:0,...m.composition};
  return {...m,composition:{...composition,...(fragment.phase === "idle"?{idleDelay:fragment.delay}:fragment.phase === "reaction"?{reactionDelay:fragment.delay}:{exitAfter:fragment.exitAfter!,exitDelay:fragment.delay})}};
}
/** Do not validate while typing: incomplete numbers remain editable but cannot be saved or previewed. */
export function editCharacterMotionFragment(fragment:CharacterMotionFragment,motion:StoryMotion):CharacterMotionFragment {
  const c=motion.composition;
  const delay=fragment.phase === "entrance"?c?.entranceDelay ?? 0:fragment.phase === "idle"?c?.idleDelay ?? 0:fragment.phase === "reaction"?c?.reactionDelay ?? 0:fragment.phase === "exit"?c?.exitDelay ?? 0:0;
  const {entranceDelay:_entranceDelay,...portable}=c ?? {};
  const {composition:_composition,...base}=motion;
  return {...fragment,delay,motion:fragment.phase === "idle"?base:{...base,...(c?{composition:{...portable,idleDelay:0,reactionDelay:0,...(fragment.phase === "exit"?{exitAfter:"at-time" as const,exitDelay:0}:{})}}:{})},...(fragment.phase === "exit"?{exitAfter:c?.exitAfter ?? "at-time"}:{})};
}
/** A library preview plays only this fragment. Cross-phase exit anchors require a destination. */
export function characterFragmentPreview(fragment:CharacterMotionFragment,reactionIndex?:number):StoryMotion {
  const motion=characterFragmentEditingMotion(fragment);
  if(fragment.phase === "idle")return {...motion,handoff:"phases",phaseModes:{entrance:"cancel",idle:"replace",reaction:"cancel",exit:"cancel"}};
  if(fragment.phase === "exit")return {...motion,composition:{...motion.composition!,exitAfter:"at-time",exitDelay:fragment.delay}};
  if(fragment.phase === "reaction" && reactionIndex !== undefined){
    const step=storyMotionReactionSteps(motion)[reactionIndex];
    if(!step)throw Error("所选反应已不存在，请重新选择。");
    return setCharacterReactionSteps({...motion,composition:{...motion.composition!,reactionDelay:0}},[{...step,delay:0}]);
  }
  return motion;
}
export function characterFragmentEqual(a:CharacterMotionFragment,b:CharacterMotionFragment):boolean {
  const ordered=(value:unknown):unknown=>Array.isArray(value)?value.map(ordered):value && typeof value === "object"?Object.fromEntries(Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([key,v])=>[key,ordered(v)])):value;
  return JSON.stringify(ordered(a)) === JSON.stringify(ordered(b));
}
const kinds:Partial<Record<StoryMotionClip["kind"],string>>={"fade-in":"柔和入场","rise-in":"轻步入场",breathe:"呼吸",float:"浮动",sway:"摇摆",nod:"点头",shake:"轻颤",pulse:"强调"};
const easings={linear:"匀速","ease-in":"缓入","ease-out":"缓出","ease-in-out":"缓入缓出"};
const anchors={"at-time":"本次演出起点","after-entry":"入场结束后","after-idle":"持续表现结束后","after-reaction":"整组反应结束后"};
function routeFields(result:Record<string,string>,prefix:string,path:StoryMotionExitPath) {
  if(!path.via && path.time === undefined && path.hold === undefined && path.easing === undefined)return;
  storyMotionPathSegments(path).forEach((p,i)=>{result[`${prefix}路径第${i+1}段`]=`到点(${p.x}, ${p.y}) · 控制点(${p.control1X}, ${p.control1Y})／(${p.control2X}, ${p.control2Y}) · 移动${p.time}份／停留${p.hold}份 · ${PATH_EASING_LABELS[p.easing ?? "linear"]}${p.tangent?` · 切线${p.tangent === "smooth"?"平滑":p.tangent === "symmetric"?"对称":"折角"}`:""}`;});
}
function fields(fragment:CharacterMotionFragment):Record<string,string> {
  const result:Record<string,string>={"片段名称":fragment.name};
  const m=fragment.motion,c=m.composition;
  if(fragment.phase === "entrance")result["入场等待"]=`${fragment.delay}ms`;
  if(fragment.phase !== "entrance")result[fragment.phase === "exit"?"退场等待":"开始延迟"]=`${fragment.delay}ms`;
  if(fragment.phase === "exit"){
    const e=c?.exit;if(!e)return result;
    result["退场效果"]={"fade-out":"柔和淡出","slide-out":"移出并淡出","shrink-out":"缩小离开"}[e.kind];
    result["退场节奏"]=`${e.duration}ms · ${easings[e.easing]}`;
    result["退场方向与幅度"]=`${{left:"向左",right:"向右",up:"向上",down:"向下"}[e.direction]} · ${e.distance}${e.unit === "stage"?"%舞台":e.unit === "character"?"%立绘":"px"} × ${e.strength} · 缩放${e.scale}`;
    if(e.pivotX !== undefined)result["退场动作中心"]=`横向${e.pivotX}% · 纵向${e.pivotY}%`;
    if(e.path)result["退场路径"]=`终点(${e.path.x}, ${e.path.y}) · 控制点1(${e.path.control1X}, ${e.path.control1Y}) · 控制点2(${e.path.control2X}, ${e.path.control2Y})`;
    if(e.path)routeFields(result,"退场",e.path);
    result["退场参考点"]=anchors[fragment.exitAfter!];return result;
  }
  const clips=fragment.phase === "idle"?[{clip:m,delay:0}]:fragment.phase === "entrance"?c?.entrance?[{clip:c.entrance,delay:0}]:[]:storyMotionReactionSteps(m);
  clips.forEach(({clip,delay},index)=>{
    const prefix=fragment.phase === "reaction"?`第${index+1}段`:fragment.phase === "idle"?"持续表现":"入场",s=storyMotionShape(clip);
    result[`${prefix}效果`]=kinds[clip.kind] ?? clip.kind;
    result[`${prefix}节奏`]=`${clip.duration}ms × ${fragment.phase === "idle" && m.loop?"持续循环":clip.repeat} · ${easings[clip.easing]}`;
    const unit=s.unit === "stage"?"%舞台":s.unit === "character"?"%立绘":"px";
    result[`${prefix}方向与幅度`]=`横移${s.x}${unit} · 纵移${s.y}${unit} · ${s.rotation}° · 缩放${s.scale}`;
    if(s.tracks)for(const [axis,points] of Object.entries(s.tracks))result[`${prefix}独立轨道${axis}`]=points.map(p=>`${p.at}%:${p.value} · ${easings[p.easing]}`).join(" → ");
    if(s.envelope && !s.tracks)result[`${prefix}动作节奏关键帧`]=s.envelope.map(p=>`${p.at}%:${p.value*100}% · ${easings[p.easing]}${p.pose?` · 位移(${p.pose.x},${p.pose.y}) · ${p.pose.rotation}° · ${p.pose.scale}×`:""}`).join(" → ");
    if(s.path)result[`${prefix}路径`]=`控制点1(${s.path.control1X}, ${s.path.control1Y}) · 控制点2(${s.path.control2X}, ${s.path.control2Y})`;
    if(s.path)routeFields(result,prefix,{x:s.x,y:s.y,...s.path});
    if(s.pivotX !== undefined)result[`${prefix}动作中心`]=`横向${s.pivotX}% · 纵向${s.pivotY}%`;
    if(index>0)result[`${prefix}段前间隔`]=`${delay}ms`;
  });return result;
}
export function characterFragmentChanges(original:CharacterMotionFragment,draft:CharacterMotionFragment):readonly {label:string;before:string;after:string}[] {
  const before=fields(original),after=fields(draft);
  const display=(value:string|undefined)=>value?.replace(/NaN|Infinity/gu,"待填写") ?? "无";
  return [...new Set([...Object.keys(before),...Object.keys(after)])].filter(key=>before[key] !== after[key]).map(label=>({label,before:display(before[label]),after:display(after[label])}));
}
