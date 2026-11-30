import { characterMotionComposition, storyMotionError, storyMotionParameters, STORY_MOTION_PHASES, type StoryMotion, type StoryMotionClip, type StoryMotionComposition, type StoryMotionPhase, type StoryMotionPhaseMode, type StoryMotionPhaseModes } from "@world-studio/story-language";

export const CHARACTER_PHASE_LABELS: Record<StoryMotionPhase,string> = {entrance:"入场",idle:"持续表现",reaction:"人物反应",exit:"退场"};
export const CHARACTER_PHASE_MODE_LABELS = {keep:"保留",replace:"替换",cancel:"取消"};
export const KEEP_CHARACTER_PHASES: StoryMotionPhaseModes = {entrance:"keep",idle:"keep",reaction:"keep",exit:"keep"};
const still:StoryMotion = {kind:"none",duration:700,strength:1,easing:"ease-in-out",repeat:1};
const clip = (kind:StoryMotionClip["kind"],duration=700):StoryMotionClip => ({kind,duration,strength:1,easing:"ease-in-out",repeat:1});
export const emptyCharacterComposition = ():StoryMotionComposition => ({sequence:"together",idleDelay:0,reactionDelay:0});

export function hasCharacterPhase(motion:StoryMotion|undefined,phase:StoryMotionPhase):boolean {
  if(!motion)return false;
  const m=characterMotionComposition(motion);
  return phase === "idle"?m.kind !== "none":!!m.composition?.[phase];
}
export function characterPhaseSource(motion:StoryMotion,previous:StoryMotion|undefined,phase:StoryMotionPhase):StoryMotion|undefined {
  if(motion.handoff === "phases")return motion.phaseModes?.[phase] === "keep"?previous:motion.phaseModes?.[phase] === "cancel"?undefined:motion;
  if(motion.handoff === "keep")return previous;
  if(motion.handoff === "reaction" && phase !== "reaction" && !(phase === "exit" && motion.composition?.exit))return previous;
  return motion;
}
export function beginCharacterPhaseEditing(motion:StoryMotion):StoryMotion {
  if(motion.handoff === "phases")return motion;
  const m=characterMotionComposition(motion);
  const phaseModes=Object.fromEntries(STORY_MOTION_PHASES.map(phase=>[phase,motion.handoff === "keep"?"keep":motion.handoff === "reaction"?(phase === "reaction" || phase === "exit" && !!m.composition?.exit?"replace":"keep"):hasCharacterPhase(m,phase)?"replace":"cancel"])) as unknown as StoryMotionPhaseModes;
  return {...m,handoff:"phases",phaseModes};
}
export function copyCharacterPhase(target:StoryMotion,source:StoryMotion,phase:StoryMotionPhase):StoryMotion {
  const m=characterMotionComposition(target),s=characterMotionComposition(source),c={...emptyCharacterComposition(),...m.composition},sc=s.composition;
  if(phase === "idle") {
    const {shape:_shape,loop:_loop,...base}=m;
    return {...base,kind:s.kind,duration:s.duration,strength:s.strength,easing:s.easing,repeat:s.repeat,...(s.shape?{shape:s.shape}:{}),...(s.loop?{loop:true}:{}),...(m.composition || sc?.idleDelay?{composition:{...c,idleDelay:sc?.idleDelay ?? 0}}:{})};
  }
  if(phase === "entrance"){const {entranceDelay:_delay,...base}=c;return {...m,composition:{...base,entrance:sc!.entrance!,...(sc?.entranceDelay === undefined?{}:{entranceDelay:sc.entranceDelay})}};}
  if(phase === "reaction") {
    const {reactionTail:_tail,...base}=c;
    return {...m,composition:{...base,reaction:sc!.reaction!,...(sc?.reactionTail?.length?{reactionTail:sc.reactionTail}:{}),reactionDelay:sc?.reactionDelay ?? 0}};
  }
  return {...m,composition:{...c,exit:sc!.exit!,exitAfter:sc?.exitAfter ?? "at-time",exitDelay:sc?.exitDelay ?? 0}};
}
export function setCharacterPhaseMode(motion:StoryMotion,phase:StoryMotionPhase,mode:StoryMotionPhaseMode,previous?:StoryMotion):StoryMotion {
  let m=beginCharacterPhaseEditing(motion);
  if(mode !== "replace") {
    const trial=hasCharacterPhase(m,phase)?copyCharacterPhase({...still,handoff:"phases",phaseModes:{...KEEP_CHARACTER_PHASES,[phase]:"replace"}},m,phase):undefined;
    const valid=trial && !storyMotionError("show","show",storyMotionParameters(phase === "exit"?{...trial,composition:{...trial.composition!,exitAfter:"at-time"}}:trial));
    // An abandoned empty/invalid field must not prevent keeping or cancelling it.
    // Complete phase drafts stay available when switching back to replacement.
    if(!valid) {
      const c={...emptyCharacterComposition(),...m.composition};
      if(phase === "idle") {const {shape:_shape,loop:_loop,...base}=m;m={...base,...still,composition:{...c,idleDelay:0}};}
      else if(phase === "reaction") {const {reaction:_reaction,reactionTail:_tail,...rest}=c;m={...m,composition:{...rest,reactionDelay:0}};}
      else if(phase === "exit") {const {exit:_exit,exitAfter:_after,exitDelay:_delay,...rest}=c;m={...m,composition:rest};}
      else {const {entrance:_entrance,entranceDelay:_delay,...rest}=c;m={...m,composition:rest};}
    }
  }
  if(mode === "replace" && !hasCharacterPhase(m,phase)) {
    const seed=previous && hasCharacterPhase(previous,phase)?previous:phase === "idle"?{...still,...clip("breathe",2400),loop:true}:phase === "entrance"?{...still,composition:{...emptyCharacterComposition(),entrance:clip("rise-in")}}:phase === "reaction"?{...still,composition:{...emptyCharacterComposition(),reaction:clip("nod",600)}}:{...still,composition:{...emptyCharacterComposition(),exit:{...clip("fade-out"),kind:"fade-out" as const,direction:"right" as const,distance:48,scale:.75},exitAfter:"at-time" as const,exitDelay:1000}};
    m=copyCharacterPhase(m,seed,phase);
  }
  const next={...m,phaseModes:{...m.phaseModes!,[phase]:mode}};
  const anchor=next.composition?.exitAfter,anchorPhase=anchor === "after-entry"?"entrance":anchor === "after-reaction"?"reaction":anchor === "after-idle"?"idle":undefined;
  if(next.phaseModes.exit === "replace" && anchorPhase && next.phaseModes[anchorPhase] === "cancel")return {...next,composition:{...next.composition!,exitAfter:"at-time"}};
  return next;
}
