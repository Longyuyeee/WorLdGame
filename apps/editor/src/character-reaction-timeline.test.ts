import {expect,it} from "vitest";
import {readStoryMotion,storyMotionReactionSteps,storyMotionTimings} from "@world-studio/story-language";
import {editReactionTimeline,reactionTimelineSchedule,reuseReactionClips} from "./character-reaction-timeline";
import {setCharacterReactionSteps} from "./character-reaction-sequence";
const motion=readStoryMotion("show","show",{motion:"float",motionDuration:"2400ms",motionLoop:"true",motionEnter:"fade-in",motionEnterDuration:"400ms",motionEnterDelay:"100ms",motionSequence:"after-entry",motionReaction:"nod",motionReactionDuration:"400ms",motionReactionRepeat:"2",motionReactionRotation:"8",motionReactionOffsetX:"0",motionReactionOffsetY:"3",motionReactionScale:"1",motionReactionDelay:"150ms",motionReaction2:"pulse",motionReaction2Duration:"600ms",motionReaction2Delay:"300ms",motionReaction3:"shake",motionReaction3Duration:"300ms",motionReaction3Repeat:"3",motionReaction3Delay:"200ms",motionExit:"fade-out",motionExitDuration:"700ms",motionExitAfter:"after-reaction",motionExitDelay:"100ms"})!;
it("moves a sequential segment with optional later-start compensation and preserves other phase parameters",()=>{
 const a=reactionTimelineSchedule(motion);expect(a.map(s=>s.start)).toEqual([650,1750,2550]);
 const following=editReactionTimeline(motion,1,"start",1850,true).motion,pinned=editReactionTimeline(motion,1,"start",1850,false).motion;
 expect(reactionTimelineSchedule(following).map(s=>s.start)).toEqual([650,1850,2650]);expect(reactionTimelineSchedule(pinned).map(s=>s.start)).toEqual([650,1850,2550]);expect(storyMotionReactionSteps(pinned)[2]!.delay).toBe(100);
 expect(storyMotionTimings(following).exit).toBe(storyMotionTimings(motion).exit!+100);expect(storyMotionTimings(pinned).exit).toBe(storyMotionTimings(motion).exit);
 const first=editReactionTimeline(motion,0,"start",750).motion;expect(first.composition!.reactionDelay).toBe(250);expect(first.composition!.entrance).toEqual(motion.composition!.entrance);expect(first.kind).toBe(motion.kind);expect(first.composition!.exit).toEqual(motion.composition!.exit);
});
it("resizes the whole repeated segment to a nearest integer cycle, pins later starts and keeps no-op identity",()=>{
 const next=editReactionTimeline(motion,0,"duration",899,false);expect(next.actual).toBe(900);expect(next.motion.composition!.reaction!.duration).toBe(450);expect(next.motion.composition!.reaction!.repeat).toBe(2);expect(reactionTimelineSchedule(next.motion)[1]!.start).toBe(1750);expect(storyMotionReactionSteps(next.motion)[1]!.delay).toBe(200);
 expect(editReactionTimeline(motion,1,"duration",600).motion).toBe(motion);expect(editReactionTimeline(motion,1,"start",1750).motion).toBe(motion);
});
it("rejects overlap, exhausted gap compensation, unsupported durations and a sequence exceeding 120 seconds without mutation",()=>{
 const before=structuredClone(motion);for(const action of [()=>editReactionTimeline(motion,1,"start",1400),()=>editReactionTimeline(motion,1,"start",2200,false),()=>editReactionTimeline(motion,0,"duration",199),()=>editReactionTimeline(motion,0,"start",6000),()=>editReactionTimeline(motion,0,"start",NaN)])expect(action).toThrow();expect(motion).toEqual(before);
 const long=setCharacterReactionSteps(motion,Array.from({length:5},()=>({clip:{kind:"nod",duration:4000,strength:1,easing:"linear",repeat:6} as const,delay:0})));expect(()=>editReactionTimeline(long,0,"duration",30000)).toThrow("120秒");
});
it("reuses selected clip dimensions while protecting positions, gaps, unselected steps and whole-phase timing",()=>{
 const before=storyMotionReactionSteps(motion),rhythm=reuseReactionClips(motion,0,[1],"rhythm"),all=reuseReactionClips(motion,0,[1,2],"all"),rotation=reuseReactionClips(motion,0,[1],"parts",["rotation"]);
 expect(storyMotionReactionSteps(rhythm)[1]).toMatchObject({delay:300,clip:{kind:"pulse",duration:400,repeat:2}});expect(storyMotionReactionSteps(rhythm)[2]).toEqual(before[2]);expect(storyMotionReactionSteps(rotation)[1]!.clip).toMatchObject({kind:"pulse",duration:600,repeat:1,shape:{rotation:8}});
 expect(storyMotionReactionSteps(all).map(s=>s.delay)).toEqual([0,300,200]);expect(storyMotionReactionSteps(all)[1]!.clip).toEqual(before[0]!.clip);expect(storyMotionReactionSteps(all)[1]!.clip.shape).not.toBe(before[0]!.clip.shape);expect(all.composition!.reactionDelay).toBe(150);expect(all.composition!.exit).toEqual(motion.composition!.exit);expect(()=>reuseReactionClips(motion,0,[0],"all")).toThrow();
});
