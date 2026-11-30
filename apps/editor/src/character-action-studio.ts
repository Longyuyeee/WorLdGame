import {characterMotionComposition,STORY_REACTION_LIMIT,STORY_REACTION_MOTIONS,storyMotionError,storyMotionParameters,storyMotionReactionSteps,type StoryMotion,type StoryMotionClip} from '@world-studio/story-language';
import {setCharacterReactionSteps} from './character-reaction-sequence';
import {beginCharacterPhaseEditing,characterPhaseSource,copyCharacterPhase,hasCharacterPhase,setCharacterPhaseMode} from './character-motion-phases';
import type {StoryMotionPhase,StoryMotionPhaseMode} from '@world-studio/story-language';
import {extractCharacterMotionFragment} from './character-motion-fragments';

export const actionStudioSteps=(motion:StoryMotion)=>storyMotionReactionSteps(characterMotionComposition(motion));
export const actionStudioSignature=(motion:StoryMotion)=>JSON.stringify(motion);
export const actionStudioEditable=(motion:StoryMotion)=>motion.handoff!=='keep'&&(motion.handoff!=='phases'||motion.phaseModes?.reaction==='replace');
export function validateActionStudioMotion(motion:StoryMotion){const error=storyMotionError('show','show',storyMotionParameters(motion));if(error)throw Error(error);return motion;}
export function writeActionStudioClip(motion:StoryMotion,index:number,clip:StoryMotionClip):StoryMotion {
 if(!actionStudioEditable(motion))throw Error('先明确替换本阶段，再编辑动作。');const steps=actionStudioSteps(motion);if(!steps[index]||!STORY_REACTION_MOTIONS.includes(clip.kind))throw Error('请选择有效的反应段。');
 if(JSON.stringify(steps[index]!.clip)===JSON.stringify(clip))return motion;
 // Keep the standalone representation until the creator deliberately adds another segment.
 if(!motion.composition&&STORY_REACTION_MOTIONS.includes(motion.kind)){const {shape:_shape,...base}=motion;return validateActionStudioMotion({...base,...clip});}
 return validateActionStudioMotion(setCharacterReactionSteps(motion,steps.map((s,i)=>i===index?{...s,clip}:s)));
}
export function changeActionStudioStructure(motion:StoryMotion,index:number,operation:'append'|'duplicate'|'remove'|'up'|'down'){
 if(!actionStudioEditable(motion))throw Error('先明确替换本阶段，再整理动作。');const steps=actionStudioSteps(motion),next=steps.map(s=>structuredClone(s));
 if(operation!=='append'&&!steps[index])throw Error('请选择有效的反应段。');
 let selected=index;
 if(operation==='append'||operation==='duplicate'){if(steps.length>=STORY_REACTION_LIMIT)throw Error('最多编排6段反应。');selected=operation==='append'?steps.length:index+1;next.splice(selected,0,{clip:operation==='duplicate'?structuredClone(steps[index]!.clip):{kind:'nod',duration:700,strength:1,easing:'ease-in-out',repeat:1},delay:steps.length?200:0});}
 else if(operation==='remove'){if(steps.length<=1)throw Error('至少保留一段动作；取消整个阶段请到阶段设置。');next.splice(index,1);selected=Math.min(index,next.length-1);}
 else {selected=index+(operation==='up'?-1:1);if(!next[selected])return {motion,index,order:steps.map((_,i)=>i)};const clip=next[index]!.clip;next[index]={...next[index]!,clip:next[selected]!.clip};next[selected]={...next[selected]!,clip};}
 const order=steps.map((_,i)=>i);if(operation==='append'||operation==='duplicate')order.splice(selected,0,-1);else if(operation==='remove')order.splice(index,1);else [order[index],order[selected]]=[order[selected]!,order[index]!];
 return {motion:validateActionStudioMotion(setCharacterReactionSteps(characterMotionComposition(motion),next)),index:selected,order};
}
export function startActionStudioReaction(motion:StoryMotion,previous?:StoryMotion){return validateActionStudioMotion(setCharacterPhaseMode(motion,'reaction','replace',previous));}

/** Reading the phase state must never normalize the authored motion. */
export const actionStudioPhaseMode=(motion:StoryMotion,phase:StoryMotionPhase)=>beginCharacterPhaseEditing(motion).phaseModes![phase];
export function actionStudioSetPhaseMode(motion:StoryMotion,phase:StoryMotionPhase,mode:StoryMotionPhaseMode,previous?:StoryMotion){return validateActionStudioMotion(setCharacterPhaseMode(motion,phase,mode,previous));}
/** Only the selected phase is copied: a parked candidate may predate edits to other phases. */
export function writeActionStudioPhase(motion:StoryMotion,phase:StoryMotionPhase,candidate:StoryMotion,previous?:StoryMotion):StoryMotion {
 if(!hasCharacterPhase(candidate,phase))return actionStudioSetPhaseMode(motion,phase,'cancel',previous);
 const base=setCharacterPhaseMode(motion,phase,'replace',previous);
 return validateActionStudioMotion(copyCharacterPhase(base,candidate,phase));
}
export function actionStudioPhaseSignature(motion:StoryMotion,phase:StoryMotionPhase){
 const m=characterMotionComposition(motion),c=m.composition;
 return JSON.stringify([actionStudioPhaseMode(motion,phase),phase==='idle'?[m.kind,m.duration,m.strength,m.easing,m.repeat,m.loop,m.shape,c?.idleDelay]:phase==='reaction'?[actionStudioSteps(motion),c?.reactionDelay]:phase==='entrance'?[c?.entrance,c?.entranceDelay]:[c?.exit,c?.exitAfter,c?.exitDelay]]);
}
/** Native isolated playback uses each phase's actual channel, with no wait or endless loop. */
export function actionStudioPhasePreview(motion:StoryMotion,phase:StoryMotionPhase,previous?:StoryMotion):StoryMotion {
 const source=characterPhaseSource(motion,previous,phase);if(!source)throw Error('本阶段没有可试看的动作。');
 const fragment=extractCharacterMotionFragment(source,phase,'阶段独立试看'),m=fragment.motion;
 if(phase==='idle'){const {loop:_loop,...base}=m;return {...base,repeat:1};}
 return m;
}
