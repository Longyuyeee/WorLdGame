import { characterMotionComposition, readStoryMotion, resolveStoryMotionHandoff, storyMotionParameters, storyMotionReactionDuration, storyMotionTimings, STORY_MOTION_PARAMETERS, type StoryMotion } from "@world-studio/story-core";
import type { RuntimeEffectIntentV1, RuntimeScalar } from "@world-studio/runtime";

/** Store a resolved, scalar-only presentation in the active channel and checkpoints. */
export function mergeCharacterPresentationEffectV1(previous: RuntimeEffectIntentV1 | undefined, effect: RuntimeEffectIntentV1): RuntimeEffectIntentV1 {
  if (effect.kind === "show.move" && effect.payload.facing === undefined && previous?.payload.facing === "mirror" &&
      (previous.kind === "show.show" || previous.kind === "show.move") && previous.payload.asset === effect.payload.asset)
    return { ...effect, payload: { ...effect.payload, facing: "mirror" } };
  if (effect.kind !== "show.show" || effect.payload.motionResolved === true) return effect;
  const next=readStoryMotion("show","show",effect.payload);
  if (!next || next.handoff !== "keep" && next.handoff !== "reaction" && next.handoff !== "phases") return effect;
  const prior=previous?.kind === "show.show" || previous?.kind === "show.move" ? previous : undefined;
  const old=prior ? readStoryMotion("show",String(prior.payload.action ?? "show"),prior.payload) : undefined;
  if(next.handoff === "phases")return mergeCharacterPhases(prior,old,effect,next);
  const motion=resolveStoryMotionHandoff(old,next), payload:Record<string,RuntimeScalar>={...effect.payload};
  for(const key of STORY_MOTION_PARAMETERS) delete payload[key];
  Object.assign(payload,storyMotionParameters(motion),{motionResolved:true});
  if(next.portraitFade !== undefined) payload.portraitFade=`${next.portraitFade}ms`;
  const origin=(key:string)=>prior?.payload[key] ?? prior?.effectId ?? effect.effectId;
  payload.motionOrigin=origin("motionOrigin"); payload.motionIdleOrigin=origin("motionIdleOrigin");
  payload.motionReactionOrigin=next.handoff === "reaction" ? effect.effectId : origin("motionReactionOrigin");
  if(next.handoff === "reaction") payload.motionReactionStartDelay=next.composition?.reactionDelay ?? 0;
  else if(prior?.payload.motionReactionStartDelay !== undefined) payload.motionReactionStartDelay=prior.payload.motionReactionStartDelay;
  if(prior?.payload.motionEnterStartDelay !== undefined)payload.motionEnterStartDelay=prior.payload.motionEnterStartDelay;
  if(prior?.payload.motionIdleStartDelay !== undefined)payload.motionIdleStartDelay=prior.payload.motionIdleStartDelay;
  if(motion.composition?.exit){
    const newExit=!!next.composition?.exit;
    payload.motionExitOrigin=newExit?effect.effectId:origin("motionExitOrigin");
    payload.motionExitStartDelay=newExit?storyMotionTimings(motion,typeof payload.motionReactionStartDelay === "number"?payload.motionReactionStartDelay:undefined).exit ?? 0:prior?.payload.motionExitStartDelay ?? (old?storyMotionTimings(old,typeof prior?.payload.motionReactionStartDelay === "number"?prior.payload.motionReactionStartDelay:undefined).exit:undefined) ?? 0;
    if(!newExit)for(const key of ["motionExitSyncPhase","motionExitSyncOrigin"])if(prior?.payload[key] !== undefined)payload[key]=prior.payload[key]!;
  }
  return {...effect,payload};
}

function mergeCharacterPhases(prior:RuntimeEffectIntentV1|undefined,old:StoryMotion|undefined,effect:RuntimeEffectIntentV1,next:StoryMotion):RuntimeEffectIntentV1 {
  const modes=next.phaseModes!,motion=resolveStoryMotionHandoff(old,next),draft=characterMotionComposition(next),before=old?characterMotionComposition(old):undefined;
  const payload:Record<string,RuntimeScalar>={...effect.payload};
  for(const key of STORY_MOTION_PARAMETERS)delete payload[key];
  Object.assign(payload,storyMotionParameters(motion),{motionResolved:true});
  if(next.portraitFade !== undefined)payload.portraitFade=`${next.portraitFade}ms`;
  const origin=(key:string)=>prior?.payload[key] ?? prior?.effectId ?? effect.effectId;
  const number=(key:string,fallback:number)=>typeof prior?.payload[key] === "number"?prior.payload[key] as number:fallback;
  const oldTime=before?storyMotionTimings(before,typeof prior?.payload.motionReactionStartDelay === "number"?prior.payload.motionReactionStartDelay:undefined):{entrance:0,idle:0,reaction:0};
  const offset=modes.entrance === "replace" && draft.composition?.sequence === "after-entry"?(draft.composition.entranceDelay ?? 0)+(draft.composition.entrance?.duration ?? 0):0;
  payload.motionOrigin=modes.entrance === "keep"?origin("motionOrigin"):effect.effectId;
  const enterStart=modes.entrance === "keep"?number("motionEnterStartDelay",oldTime.entrance):draft.composition?.entranceDelay ?? 0;
  if(enterStart || prior?.payload.motionEnterStartDelay !== undefined)payload.motionEnterStartDelay=enterStart;
  payload.motionIdleOrigin=modes.idle === "keep"?origin("motionIdleOrigin"):effect.effectId;
  payload.motionReactionOrigin=modes.reaction === "keep"?origin("motionReactionOrigin"):effect.effectId;
  payload.motionIdleStartDelay=modes.idle === "keep"?number("motionIdleStartDelay",oldTime.idle):offset+(draft.composition?.idleDelay ?? 0);
  payload.motionReactionStartDelay=modes.reaction === "keep"?number("motionReactionStartDelay",oldTime.reaction):offset+(draft.composition?.reactionDelay ?? 0);
  if(motion.composition?.exit){
    payload.motionExitOrigin=modes.exit === "keep"?origin("motionExitOrigin"):effect.effectId;
    if(modes.exit === "keep") {
      payload.motionExitStartDelay=number("motionExitStartDelay",oldTime.exit ?? 0);
      for(const key of ["motionExitSyncPhase","motionExitSyncOrigin"])if(prior?.payload[key] !== undefined)payload[key]=prior.payload[key]!;
    } else {
      const after=draft.composition?.exitAfter ?? "at-time",phase=after === "after-entry"?"entrance":after === "after-idle"?"idle":after === "after-reaction"?"reaction":undefined;
      const source=phase && modes[phase] === "keep"?before:draft;
      const duration=phase === "entrance"?source?.composition?.entrance?.duration:phase === "reaction" && source?.composition?.reaction?storyMotionReactionDuration(source):phase === "idle" && source && source.kind !== "none" && !source.loop?source.duration*source.repeat:undefined;
      const start=phase === "reaction"?Number(payload.motionReactionStartDelay):phase === "idle"?Number(payload.motionIdleStartDelay):phase === "entrance"?enterStart:0;
      payload.motionExitStartDelay=(duration === undefined?0:start+duration)+(draft.composition?.exitDelay ?? 0);
      if(phase && duration !== undefined && modes[phase] === "keep") {
        payload.motionExitSyncPhase=phase;
        payload.motionExitSyncOrigin=phase === "entrance"?payload.motionOrigin!:phase === "idle"?payload.motionIdleOrigin!:payload.motionReactionOrigin!;
      }
    }
  }
  return {...effect,payload};
}
