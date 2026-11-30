import { expect,it } from "vitest";
import { readStoryMotion, resolveStoryMotionHandoff, storyMotionError, storyMotionParameters, storyMotionReactionDuration, storyMotionReactionSchedule, storyMotionTimings } from "./story-motion";

const parameters={motion:"breathe",motionLoop:"true",motionEnter:"rise-in",motionEnterDuration:"800ms",motionReaction:"nod",motionReactionDuration:"500ms",motionReactionRepeat:"2",motionReactionDelay:"150ms",motionReaction2:"shake",motionReaction2Duration:"250ms",motionReaction2Repeat:"2",motionReaction2Delay:"200ms",motionReaction3:"pulse",motionReaction3Duration:"600ms",motionReaction3Delay:"350ms",motionExit:"slide-out",motionExitDuration:"900ms",motionExitAfter:"after-reaction",motionExitDelay:"300ms"};
it("schedules all repetitions and gaps before the exit, including a reaction-only handoff start",()=>{
 const motion=readStoryMotion("show","show",parameters)!;
 expect(storyMotionReactionDuration(motion)).toBe(2650);
 expect(storyMotionReactionSchedule(motion,150).map(({start,end})=>[start,end])).toEqual([[150,1150],[1350,1850],[2200,2800]]);
 expect(storyMotionTimings(motion,150).exit).toBe(3100);expect(storyMotionTimings(motion).exit).toBe(3900);
 expect(readStoryMotion("show","show",storyMotionParameters(motion))).toEqual(motion);
});
it("round-trips each reaction's independent shape and retains the legacy single clip format",()=>{
 const motion=readStoryMotion("show","show",{...parameters,motionReaction2OffsetX:"-24",motionReaction2OffsetY:"2",motionReaction2Rotation:"-4",motionReaction2Scale:"0.98"})!;
 expect(motion.composition?.reactionTail?.[0]?.clip.shape).toEqual({x:-24,y:2,rotation:-4,scale:.98});
 expect(readStoryMotion("show","show",storyMotionParameters(motion))).toEqual(motion);
 const single=readStoryMotion("show","show",{motion:"none",motionReaction:"nod"})!;
 expect(single.composition?.reactionTail).toBeUndefined();expect(storyMotionParameters(single)).not.toHaveProperty("motionReaction2");
});
it.each([
 {motionReaction2:"float"},{motionReaction2Duration:"99ms"},{motionReaction2Repeat:"9"},{motionReaction2Delay:"5001ms"},{motionReaction2Delay:"-1ms"},{motionReaction2Delay:200},{motionReaction2Scale:"0.9"},{motionReaction2:undefined},{motionReaction:undefined,motionReactionDuration:undefined,motionReactionRepeat:undefined}
])("rejects a malformed, orphan or nonsequential reaction %#",patch=>expect(storyMotionError("show","show",{...parameters,...patch})).toBeTruthy());
it("enforces the finite group budget and rejects sequences on text",()=>{
 const long={...parameters,motionReactionDuration:"5000ms",motionReactionRepeat:"8",motionReaction2Duration:"5000ms",motionReaction2Repeat:"8",motionReaction3Duration:"5000ms",motionReaction3Repeat:"8"};
 expect(storyMotionError("show","show",long)).toContain("120秒");expect(readStoryMotion("textbox","motion",{...parameters,motion:"text-rise"})).toBeUndefined();
});
it("keeps an entire sequence, replaces it with a new sequence, or clears its tail for a single response",()=>{
 const old=readStoryMotion("show","show",parameters)!;
 const keep=readStoryMotion("show","show",{motion:"none",motionHandoff:"keep"})!;
 expect(resolveStoryMotionHandoff(old,keep)).toEqual(old);
 const single=resolveStoryMotionHandoff(old,readStoryMotion("show","show",{motion:"nod",motionHandoff:"reaction"})!);
 expect(single.kind).toBe("breathe");expect(single.composition?.entrance).toEqual(old.composition?.entrance);expect(single.composition?.reactionTail).toBeUndefined();expect(single.composition?.exit).toEqual(old.composition?.exit);
 const replacement=readStoryMotion("show","show",{...parameters,motionHandoff:"reaction",motionReaction2:"pulse"})!;
 expect(resolveStoryMotionHandoff(old,replacement).composition?.reactionTail).toEqual(replacement.composition?.reactionTail);
});
