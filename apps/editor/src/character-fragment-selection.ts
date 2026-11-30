import {copyCharacterFrameTiming,copyCharacterFrameGeometry} from "./character-pose-frame-reuse";
import {copyCharacterPoseTracks} from './character-pose-tracks';
import { storyMotionReactionSteps, storyMotionShape, type StoryMotion, type StoryMotionClip, type StoryMotionCurve, type StoryMotionExit } from "@world-studio/story-language";
import { characterPhaseSource } from "./character-motion-phases";
import { applyCharacterMotionFragment, extractCharacterMotionFragment, validateCharacterMotionFragment, type CharacterMotionFragment } from "./character-motion-fragments";
import { setCharacterReactionSteps } from "./character-reaction-sequence";

export const CHARACTER_FRAGMENT_PARTS = {
  poses:"逐帧姿态与节奏（含位移单位）", envelope:"动作节奏关键帧", position:"位移、单位与路径形状", rotation:"旋转角度", scale:"相对缩放", pivot:"动作中心", playback:"时长、缓动与次数", "path-timing":"路径移动、停留与段内缓动"
} as const;
export type CharacterFragmentPart = keyof typeof CHARACTER_FRAGMENT_PARTS;
export interface CharacterFragmentSelection { readonly parts:readonly CharacterFragmentPart[]; readonly sourceStep?:number; readonly targets?:readonly number[]; }

function pathParts<T extends StoryMotionCurve>(target:T|undefined,source:T|undefined,position:boolean,timing:boolean):T|undefined {
  if(!position && !timing)return target;
  if(timing && !source)throw Error("来源没有路径，不能取用路径节奏。");
  if(!position && !target)throw Error("目标没有路径，请同时取用位移与路径形状。");
  if(position && !source)return undefined;
  if(position && timing)return source;
  if(target && (target.via?.length ?? 0) !== (source!.via?.length ?? 0))throw Error("路径段数不同：请同时取用路径形状与路径节奏，或先调整段数。");
  const geometry=position?source!:target!,clock=timing?source:target;
  return {...geometry,time:clock?.time ?? 1,hold:clock?.hold ?? 0,easing:clock?.easing ?? "linear",...(geometry.via?{via:geometry.via.map((node,i)=>({...node,time:clock?.via?.[i]?.time ?? 1,hold:clock?.via?.[i]?.hold ?? 0,easing:clock?.via?.[i]?.easing ?? "linear"}))}:{})};
}
function clipParts(target:StoryMotionClip,source:StoryMotionClip,parts:ReadonlySet<CharacterFragmentPart>):StoryMotionClip {
  const a=storyMotionShape(target),b=storyMotionShape(source),{unit:_unit,path:_path,pivotX:_x,pivotY:_y,envelope:_envelope,tracks:_tracks,...base}=a;
  const tracks=copyCharacterPoseTracks(target,source,parts);
  const position=parts.has("position"),pivot=parts.has("pivot"),path=pathParts(a.path,b.path,position,parts.has("path-timing")),unit=position || parts.has("poses")?b.unit:a.unit,center=pivot?b:a;
  const geometry=copyCharacterFrameGeometry(target,source,parts),envelope=parts.has("poses")?geometry:parts.has("envelope")?copyCharacterFrameTiming({...target,shape:{...a,...(geometry?{envelope:geometry}:{})}},source):geometry;
  const spatial=parts.has("poses") || parts.has("envelope") || parts.has("position") || parts.has("rotation") || parts.has("scale") || parts.has("pivot") || parts.has("path-timing");
  return {...target,...(parts.has("playback")?{duration:source.duration,easing:source.easing,repeat:source.repeat}:{}),...(spatial?{shape:{...base,...(envelope?{envelope}:{}),...(tracks?{tracks}:{}),...(position?{x:b.x,y:b.y}:{}),...(parts.has("rotation")?{rotation:b.rotation}:{}),...(parts.has("scale")?{scale:b.scale}:{}),...(unit === undefined?{}:{unit}),...(path?{path}:{}),...(center.pivotX === undefined?{}:{pivotX:center.pivotX,pivotY:center.pivotY!})}}:{})};
}
function exitParts(target:StoryMotionExit,source:StoryMotionExit,parts:ReadonlySet<CharacterFragmentPart>):StoryMotionExit {
  if(parts.has("rotation"))throw Error("退场没有独立旋转参数，请选择其他取用内容。");
  const {unit:_unit,path:_path,pivotX:_x,pivotY:_y,...base}=target,position=parts.has("position"),center=parts.has("pivot")?source:target,unit=position?source.unit:target.unit,path=pathParts(target.path,source.path,position,parts.has("path-timing"));
  return {...base,...(position?{direction:source.direction,distance:source.distance,strength:source.strength}:{}),...(parts.has("scale")?{scale:source.scale}:{}),...(parts.has("playback")?{duration:source.duration,easing:source.easing}:{}),...(unit === undefined?{}:{unit}),...(path?{path}:{}),...(center.pivotX === undefined?{}:{pivotX:center.pivotX,pivotY:center.pivotY!})};
}
/** Build the entire result before returning it. Selected reactions map in display order;
 * one source can be reused at several positions. Gaps, looping and phase anchors stay local. */
export function applyCharacterFragmentSelection(current:StoryMotion,fragment:CharacterMotionFragment,selection:CharacterFragmentSelection,previous?:StoryMotion):StoryMotion {
  if(!validateCharacterMotionFragment(fragment))throw Error("片段参数无效，当前草稿保留。");
  const parts=new Set(selection.parts);
  if(!parts.size || [...parts].some(p=>!Object.hasOwn(CHARACTER_FRAGMENT_PARTS,p)))throw Error("请至少选择一项有效的取用内容。");
  if((parts.has("envelope") || parts.has("poses")) && fragment.phase !== "reaction")throw Error("动作节奏关键帧只用于人物反应阶段。");
  const source=characterPhaseSource(current,previous,fragment.phase);
  if(!source)throw Error("目标阶段没有动作，请先套用全部参数。");
  let local=extractCharacterMotionFragment(source,fragment.phase,fragment.name),motion=local.motion;
  if(fragment.phase === "reaction") {
    const old=storyMotionReactionSteps(motion),incoming=storyMotionReactionSteps(fragment.motion),targets=selection.targets ?? old.map((_,i)=>i),indices=[...targets].sort((a,b)=>a-b);
    if(!indices.length || new Set(indices).size !== indices.length || indices.some(i=>!Number.isInteger(i) || !old[i]))throw Error("请选择仍存在的目标反应段。");
    if(selection.sourceStep !== undefined && (!Number.isInteger(selection.sourceStep) || !incoming[selection.sourceStep]))throw Error("来源反应段已不存在，请重新选择。");
    const chosen=selection.sourceStep === undefined?incoming:[incoming[selection.sourceStep]!];
    if(chosen.length !== 1 && chosen.length !== indices.length)throw Error("整组来源需与勾选的目标段数相同；也可只选来源的一段，重复用于多个目标。");
    const merged=old.map((step,i)=>{const at=indices.indexOf(i);return at<0?step:{...step,clip:clipParts(step.clip,chosen[chosen.length === 1?0:at]!.clip,parts)};});
    motion=setCharacterReactionSteps(motion,merged);
  } else if(fragment.phase === "idle")motion={...motion,...clipParts(motion,fragment.motion,parts)};
  else if(fragment.phase === "entrance")motion={...motion,composition:{...motion.composition!,entrance:clipParts(motion.composition!.entrance!,fragment.motion.composition!.entrance!,parts)}};
  else motion={...motion,composition:{...motion.composition!,exit:exitParts(motion.composition!.exit!,fragment.motion.composition!.exit!,parts)}};
  local={...local,motion};
  return applyCharacterMotionFragment(current,local,"all","replace",previous);
}
