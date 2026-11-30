import { expect, it } from "vitest";
import { readStoryMotion, resolveStoryMotionHandoff, storyMotionError, storyMotionParameters, storyMotionTimings } from "./story-motion";
const parameters={motion:"breathe",motionDuration:"2400ms",motionLoop:"true",motionEnter:"rise-in",motionEnterDuration:"800ms",motionReaction:"nod",motionReactionDuration:"500ms",motionReactionRepeat:"2",motionIdleDelay:"100ms",motionReactionDelay:"150ms",motionExit:"slide-out",motionExitDuration:"700ms",motionExitDirection:"left",motionExitDistance:"80",motionExitScale:"0.6",motionExitAfter:"after-reaction",motionExitDelay:"200ms"};
it("times exit after all reaction repeats and round-trips the full finite plan",()=>{
 const motion=readStoryMotion("show","show",parameters)!;
 expect(motion.composition?.exit).toEqual({kind:"slide-out",duration:700,strength:1,easing:"ease-in-out",repeat:1,direction:"left",distance:80,scale:.6});
 expect(storyMotionTimings(motion)).toMatchObject({idle:900,reaction:950,exit:2150});
 expect(storyMotionTimings(motion,150).exit).toBe(1350);
 expect(readStoryMotion("show","show",storyMotionParameters(motion))).toEqual(motion);
});
it("supports exit-only, entry-relative and finite-idle timing without a story wait",()=>{
 const exit=readStoryMotion("show","show",{motion:"none",motionExit:"fade-out",motionExitAfter:"at-time",motionExitDelay:"1200ms"})!;
 expect(storyMotionTimings(exit).exit).toBe(1200);
 expect(storyMotionTimings(readStoryMotion("show","show",{...parameters,motionExitAfter:"after-entry"})!).exit).toBe(1000);
 const finite=readStoryMotion("show","show",{...parameters,motionLoop:"false",motionRepeat:"2",motionExitAfter:"after-idle"})!;
 expect(storyMotionTimings(finite).exit).toBe(5900);
});
it.each([
 {motionExit:"script"},{motionExitDuration:"99ms"},{motionExitDirection:"diagonal"},{motionExitDistance:"241"},{motionExitDistance:"0.5"},{motionExitScale:"0.09"},{motionExitScale:"0.333"},{motionExitAfter:"after-idle"},{motionExitDelay:"10001ms"},{motionExitAfter:"code"},{motionHandoff:"keep"},{motionHandoff:"reaction",motionExitAfter:"after-entry"}
])("rejects an invalid or contradictory exit plan %#",patch=>{
 expect(storyMotionError("show","show",{...parameters,...patch})).toBeTruthy();
});
it("rejects orphan and text exits, and missing timing anchors",()=>{
 expect(readStoryMotion("show","show",{motion:"none",motionExitDelay:"0ms"})).toBeUndefined();
 expect(storyMotionError("textbox","motion",{motion:"text-rise",motionExit:"fade-out"})).toBeTruthy();
 expect(storyMotionError("show","show",{motion:"none",motionExit:"fade-out",motionExitAfter:"after-reaction"})).toContain("添加人物反应");
 expect(storyMotionError("show","show",{motion:"none",motionExit:"fade-out",motionExitAfter:"after-entry"})).toContain("添加入场");
});
it("inherits an existing exit or replaces it with a newly requested response and exit",()=>{
 const previous=readStoryMotion("show","show",parameters)!,reaction=readStoryMotion("show","show",{motion:"shake",motionHandoff:"reaction",motionDuration:"300ms",motionRepeat:"3"})!;
 expect(resolveStoryMotionHandoff(previous,reaction).composition?.exit).toEqual(previous.composition?.exit);
 const requested=readStoryMotion("show","show",{motion:"none",motionHandoff:"reaction",motionReaction:"nod",motionExit:"shrink-out",motionExitAfter:"after-reaction",motionExitScale:"0.5"})!;
 expect(resolveStoryMotionHandoff(previous,requested).composition?.exit).toMatchObject({kind:"shrink-out",scale:.5});
});
