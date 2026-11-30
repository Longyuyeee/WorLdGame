import {storyMotionReactionSchedule,storyMotionReactionSteps,type StoryMotion} from "@world-studio/story-language";
import {setCharacterReactionSteps} from "./character-reaction-sequence";
import {extractCharacterMotionFragment} from "./character-motion-fragments";
import {applyCharacterFragmentSelection,type CharacterFragmentPart} from "./character-fragment-selection";

export const reactionTimelineKey=(motion:StoryMotion)=>JSON.stringify(motion,(_k,v)=>typeof v==="number" && !Number.isFinite(v)?String(v):v && typeof v==="object" && !Array.isArray(v)?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b))):v);
export const reactionTimelineSchedule=(motion:StoryMotion)=>storyMotionReactionSchedule(motion,motion.handoff==="reaction"?motion.composition?.reactionDelay:undefined);
export function reactionTimelineError(motion:StoryMotion):string {
 try{extractCharacterMotionFragment(motion,"reaction","反应时间轨道");return "";}catch{return "请先修正反应段参数：每次100–5000ms、1–8次，间隔0–5000ms，最多6段、总长120秒。";}
}
/** Move a sequential segment by editing its preceding gap. Width includes repetitions. */
export function editReactionTimeline(motion:StoryMotion,index:number,kind:"start"|"duration",requested:number,follow=true) {
 if(reactionTimelineError(motion))throw Error(reactionTimelineError(motion));
 if(!Number.isInteger(index) || !Number.isInteger(requested))throw Error("请填写有效的段落和整数毫秒。");
 const schedule=reactionTimelineSchedule(motion),current=schedule[index];if(!current)throw Error("所选反应段已变化，请重新选择。");
 if(requested===(kind==="start"?current.start:current.end-current.start))return {motion,actual:requested,requested};
 const steps=storyMotionReactionSteps(motion).map(s=>({...s}));let result=motion,actual=requested,delta:number;
 if(kind==="start"){
  delta=requested-current.start;const old=index===0?motion.composition?.reactionDelay ?? 0:current.delay,next=old+delta;
  if(next<0 || next>5000)throw Error(index===0?"整组开始延迟须在0–5000ms内；入场后的基准起点保持。":"段落不能重叠，段前间隔须在0–5000ms内。");
  if(index===0)result={...motion,composition:{...motion.composition!,reactionDelay:next}};
  else steps[index]={...steps[index]!,delay:next};
 }else{
  const duration=Math.round(requested/current.clip.repeat);actual=duration*current.clip.repeat;delta=actual-(current.end-current.start);
  if(requested<100*current.clip.repeat || requested>5000*current.clip.repeat || duration<100 || duration>5000)throw Error(`当前重复${current.clip.repeat}次，段总时长须在${100*current.clip.repeat}–${5000*current.clip.repeat}ms内。`);
  steps[index]={...steps[index]!,clip:{...current.clip,duration}};
 }
 if(!follow && steps[index+1]){
  const delay=steps[index+1]!.delay-delta;
  if(delay<0 || delay>5000)throw Error("保持后续段落起点需要0–5000ms的可用间隔；请启用跟随后再调整，或缩小范围。");
  steps[index+1]={...steps[index+1]!,delay};
 }
 result=setCharacterReactionSteps(result,steps);
 const error=reactionTimelineError(result);if(error)throw Error(error);
 return {motion:result,actual,requested};
}
/** Borrow clips only; gaps, phase delay, order and unrelated phases remain authored locally. */
export function reuseReactionClips(motion:StoryMotion,sourceIndex:number,targets:readonly number[],content:"all"|"rhythm"|"shape"|"parts",parts:readonly CharacterFragmentPart[]=[]) {
 const steps=storyMotionReactionSteps(motion),source=steps[sourceIndex];
 if(!source || !targets.length || new Set(targets).size!==targets.length || targets.some(i=>!Number.isInteger(i) || !steps[i] || i===sourceIndex))throw Error("请选择来源段和不同的接收段。");
 let next=steps;
 if(content==="all")next=steps.map((s,i)=>targets.includes(i)?{...s,clip:structuredClone(source.clip)}:s);
 else {
  const fragment=extractCharacterMotionFragment(motion,"reaction","反应段来源",sourceIndex),target=extractCharacterMotionFragment(motion,"reaction","反应段目标");
  const chosen=content==="rhythm"?["playback" as const]:content==="shape"?["position","rotation","scale","pivot"] as const:parts;
  const merged=applyCharacterFragmentSelection(target.motion,fragment,{parts:chosen,targets,sourceStep:0});next=storyMotionReactionSteps(merged);
 }
 const value=setCharacterReactionSteps(motion,next),error=reactionTimelineError(value);if(error)throw Error(error);return value;
}
