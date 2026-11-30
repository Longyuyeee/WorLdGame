import { resolveStoryMotionHandoff, storyMotionReactionSteps, type StoryMotion, type StoryMotionReactionStep } from "@world-studio/story-language";

export function setCharacterReactionSteps(motion:StoryMotion,steps:readonly StoryMotionReactionStep[]):StoryMotion {
  const {reaction:_reaction,reactionTail:_tail,...rest}=motion.composition ?? {sequence:"together" as const,idleDelay:0,reactionDelay:0};
  const first=steps[0];
  if(!first && !rest.entrance && !rest.exit){const {composition:_composition,...base}=motion;return base;}
  return {...motion,composition:{...rest,...(first?{reaction:first.clip}:{}),...(steps.length>1?{reactionTail:steps.slice(1)}:{})}};
}
/** Reordering keeps the spacing at each position and the whole group's start delay. */
export function moveCharacterReaction(motion:StoryMotion,from:number,to:number):StoryMotion {
  const steps=storyMotionReactionSteps(motion).map(step=>({...step}));
  if(!steps[from] || !steps[to])return motion;
  const clip=steps[from]!.clip;steps[from]={...steps[from]!,clip:steps[to]!.clip};steps[to]={...steps[to]!,clip};
  return setCharacterReactionSteps(motion,steps);
}
/** Isolated preview omits entry/exit and gap, while apply/save continue to use the full draft. */
export function characterReactionPreview(motion:StoryMotion,index:number,previous?:StoryMotion):StoryMotion {
  const step=storyMotionReactionSteps(motion)[index];if(!step)return motion;
  const resolved=resolveStoryMotionHandoff(previous,motion),{handoff:_handoff,portraitFade:_fade,composition:_composition,...base}=resolved;
  const {shape:_shape,loop:_loop,...still}=base;
  return {...still,kind:"none",composition:{reaction:step.clip,sequence:"together",idleDelay:0,reactionDelay:0}};
}
