import {storyMotionReactionSteps,type StoryMotion} from "@world-studio/story-language";
import {applyCharacterFragmentSelection,type CharacterFragmentPart} from "./character-fragment-selection";
import {extractCharacterMotionFragment,validateCharacterMotionFragment,type CharacterMotionFragment} from "./character-motion-fragments";
import {setCharacterReactionSteps} from "./character-reaction-sequence";
import {reactionTimelineError} from "./character-reaction-timeline";

export interface ReactionFragmentTransfer {
 readonly sources:readonly number[];
 readonly mode:"insert"|"replace"|"borrow";
 readonly at:number;
 readonly remove:number;
 readonly before:number;
 readonly after:number;
 readonly gaps:"source"|"custom";
 readonly gap:number;
 readonly targets:readonly number[];
 readonly content:"all"|"rhythm"|"shape"|"parts";
 readonly parts:readonly CharacterFragmentPart[];
}
const gap=(n:number)=>{if(!Number.isInteger(n) || n<0 || n>5000)throw Error("前后间隔和段间等待应为0–5000ms的整数。");return n;};
/** Pick in source order. Unselected clips and their running time are omitted. */
export function selectReactionFragment(fragment:CharacterMotionFragment,indices:readonly number[],name=fragment.name):CharacterMotionFragment {
 if(!validateCharacterMotionFragment(fragment) || fragment.phase!=="reaction")throw Error("请选择有效的人物反应片段。");
 const steps=storyMotionReactionSteps(fragment.motion),ordered=[...indices].sort((a,b)=>a-b);
 if(!ordered.length || new Set(ordered).size!==ordered.length || ordered.some(i=>!Number.isInteger(i) || !steps[i]))throw Error("请至少选择一个仍存在的来源段。");
 const selected=ordered.map((i,index)=>({clip:structuredClone(steps[i]!.clip),delay:index===0?0:steps[i]!.delay}));
 return extractCharacterMotionFragment(setCharacterReactionSteps(fragment.motion,selected),"reaction",name);
}
/** Compose completely before returning: no library mutation, timing bake or phase-mode changes. */
export function transferReactionFragment(motion:StoryMotion,fragment:CharacterMotionFragment,request:ReactionFragmentTransfer):{motion:StoryMotion;index:number} {
 const picked=selectReactionFragment(fragment,request.sources),incoming=storyMotionReactionSteps(picked.motion),old=storyMotionReactionSteps(motion);
 if(old.length && reactionTimelineError(motion))throw Error(reactionTimelineError(motion));
 let result:StoryMotion,index:number;
 if(request.mode==="borrow"){
  const targets=[...request.targets].sort((a,b)=>a-b);
  if(!targets.length || new Set(targets).size!==targets.length || targets.some(i=>!Number.isInteger(i) || !old[i]))throw Error("请选择仍存在的接收段。");
  if(incoming.length!==1 && incoming.length!==targets.length)throw Error("选一段来源可用于多个目标；选择多段时，来源与接收段数须相同，按顺序对应。");
  if(!["all","rhythm","shape","parts"].includes(request.content))throw Error("请选择有效的取用内容。");
  if(request.content==="all")result=setCharacterReactionSteps(motion,old.map((s,i)=>{const at=targets.indexOf(i);return at<0?s:{...s,clip:structuredClone(incoming[incoming.length===1?0:at]!.clip)};}));
  else {
   const parts=request.content==="rhythm"?["playback" as const]:request.content==="shape"?["position","rotation","scale","pivot"] as const:request.parts;
   const target=extractCharacterMotionFragment(motion,"reaction","接收段"),merged=applyCharacterFragmentSelection(target.motion,picked,{parts,targets});
   result=setCharacterReactionSteps(motion,storyMotionReactionSteps(merged));
  }
  index=targets[0]!;
 }else if(request.mode==="insert" || request.mode==="replace"){
  const {at}=request,remove=request.mode==="insert"?0:request.remove;
  if(!Number.isInteger(at) || at<0 || at>old.length || !Number.isInteger(remove) || remove<0 || request.mode==="replace" && (remove<1 || at>=old.length || at+remove>old.length))throw Error("接收位置或替换范围已变化，请重新选择。");
  if(old.length-remove+incoming.length>6)throw Error("拼接后超过6段，请减少来源段或替换更多现有段。");
  if(!["source","custom"].includes(request.gaps))throw Error("请选择有效的内部间隔方式。");
  const before=gap(request.before),after=at+remove<old.length?gap(request.after):0;
  const chosen=incoming.map((s,i)=>({...s,delay:i===0?(at===0?0:before):request.gaps==="source"?s.delay:gap(request.gap)}));
  const steps=[...old.slice(0,at),...chosen,...old.slice(at+remove)];
  if(at+chosen.length<steps.length)steps[at+chosen.length]={...steps[at+chosen.length]!,delay:after};
  result=setCharacterReactionSteps(motion,steps);
  if(at===0)result={...result,composition:{...result.composition!,reactionDelay:before}};
  index=at;
 }else throw Error("请选择有效的拼接方式。");
 const error=reactionTimelineError(result);if(error)throw Error(error);
 return {motion:result,index};
}
