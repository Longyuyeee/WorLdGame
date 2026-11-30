import { characterClipPathStyle,characterReactionPathStyle } from "./character-clip-path";
import type { CSSProperties } from "react";
import { storyMotionReactionDuration, storyMotionShape, storyMotionTimings, type StoryMotion, type StoryMotionClip, type StoryMotionExit } from "@world-studio/story-core";
import { characterReactionSequenceName,characterReactionHasTracks } from "./character-reaction-sequence";
import { characterMotionLength, characterPivotStyle } from "./character-motion-space";
import { characterExitSpaceStyle } from "./character-exit-path";
import {characterPhaseTimedAnimations} from './character-phase-axis-timing';
function shapeStyle(clip:StoryMotionClip,prefix:string) {
  const shape=storyMotionShape(clip);
  return {[`--${prefix}-offset-x`]:characterMotionLength(shape.x,shape.unit,"x"),[`--${prefix}-offset-y`]:characterMotionLength(shape.y,shape.unit,"y"),[`--${prefix}-angle`]:`${shape.rotation}deg`,[`--${prefix}-peak-scale`]:shape.scale,...characterPivotStyle(shape,prefix),...characterClipPathStyle(shape,prefix)};
}
export function storyMotionStyle(motion: StoryMotion | undefined, reactionStartDelay?:number, exitStartDelay?:number, idleStartDelay?:number, entranceStartDelay?:number): CSSProperties {
  if (motion?.composition) {
    const composition = motion.composition, timing = storyMotionTimings(motion,reactionStartDelay);
    const tracks: { role: string; clip: StoryMotionClip | StoryMotionExit; delay: number; loop: boolean; name?:string; duration?:number }[] = [];
    if (composition.entrance) tracks.push({ role: "enter", clip: composition.entrance, delay: entranceStartDelay ?? timing.entrance, loop: false });
    if (motion.kind !== "none") tracks.push({ role: "idle", clip: motion, delay: idleStartDelay ?? timing.idle, loop: !!motion.loop });
    const sequenceName=characterReactionSequenceName(motion);
    if (composition.reaction) tracks.push({ role: "react", clip: composition.reaction, delay: reactionStartDelay ?? timing.reaction, loop: false,...(sequenceName?{name:sequenceName,duration:storyMotionReactionDuration(motion)}:{}) });
    if(composition.reaction && sequenceName && characterReactionHasTracks(motion))for(const axis of ['x','y','rotation','scale'])tracks.push({role:'react',clip:composition.reaction,delay:reactionStartDelay ?? timing.reaction,loop:false,name:`${sequenceName}-${axis}`,duration:storyMotionReactionDuration(motion)});
    if(composition.exit)tracks.push({role:"exit",clip:composition.exit,delay:exitStartDelay ?? timing.exit ?? 0,loop:false,...(composition.exit.path?{name:"story-combo-exit-path"}:{})});
    for(const track of [...tracks])if(track.role==='enter'||track.role==='idle'||track.role==='exit')for(const animation of characterPhaseTimedAnimations(track.role,track.clip))tracks.push({...track,name:animation.name});
    return {
      animationName: tracks.map(track => track.name ?? `story-combo-${track.role}-${"shape" in track.clip && track.clip.shape?.path?"path-":""}${track.clip.kind}`).join(", "),
      animationDuration: tracks.map(track => `${track.duration ?? track.clip.duration}ms`).join(", "),
      animationTimingFunction: tracks.map(track => track.name?.includes('-timed-')||track.duration !== undefined && track.role === "react"?"linear":track.clip.easing).join(", "),
      animationIterationCount: tracks.map(track => track.duration !== undefined?"1":track.loop ? "infinite" : String(track.clip.repeat)).join(", "),
      animationDelay: tracks.map(track => `${track.delay}ms`).join(", "), animationFillMode: "both",
      ...Object.fromEntries(tracks.map(track => [`--story-${track.role}-strength`, track.clip.strength])),
      ...Object.assign({},...tracks.filter(track=>track.role !== "exit").map(track=>shapeStyle(track.clip as StoryMotionClip,`story-${track.role}`))),
      ...characterReactionPathStyle(motion),
      ...(composition.exit?characterExitSpaceStyle(composition.exit):{})
    } as CSSProperties;
  }
  return !motion || motion.kind === "none" ? {} : {
    animationName: `story-${motion.kind}`, animationDuration: `${motion.duration}ms`, animationTimingFunction: motion.easing,
    animationIterationCount: motion.loop ? "infinite" : motion.repeat, animationFillMode: "both", ...(idleStartDelay === undefined?{}:{animationDelay:`${idleStartDelay}ms`}), "--story-motion-strength": motion.strength, ...shapeStyle(motion,"story-motion")
  } as CSSProperties;
}
