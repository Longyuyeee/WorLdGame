import { expect,it } from "vitest";
import { characterMotionComposition, readStoryMotion, resolveStoryMotionHandoff, storyMotionError, storyMotionParameters, storyMotionReactionSchedule } from "./story-motion";

const modes={motionHandoff:"phases",motionEnterMode:"keep",motionIdleMode:"keep",motionReactionMode:"keep",motionExitMode:"keep"};
const prior=readStoryMotion("show","show",{motion:"float",motionLoop:"true",motionEnter:"rise-in",motionEnterDuration:"800ms",motionReaction:"nod",motionReaction2:"shake",motionReaction2Delay:"200ms",motionExit:"slide-out",motionExitAfter:"after-reaction"})!;
it("round-trips independent phase choices without modifying the preceding performance",()=>{
  const next=readStoryMotion("show","show",{motion:"sway",motionLoop:"true",...modes,motionEnterMode:"cancel",motionIdleMode:"replace"})!;
  expect(readStoryMotion("show","show",storyMotionParameters(next))).toEqual(next);
  const saved=JSON.stringify([prior,next]),result=resolveStoryMotionHandoff(prior,next);
  expect(result).toMatchObject({kind:"sway",loop:true,composition:{reaction:prior.composition!.reaction,reactionTail:prior.composition!.reactionTail,exit:prior.composition!.exit}});
  expect(result.composition?.entrance).toBeUndefined();expect(result.phaseModes).toBeUndefined();expect(result.handoff).toBeUndefined();expect(JSON.stringify([prior,next])).toBe(saved);
});
it("keeps or cancels each standalone phase and clears the whole reaction group together",()=>{
  const next=readStoryMotion("show","show",{motion:"none",...modes,motionReactionMode:"cancel",motionExitMode:"cancel"})!;
  const result=resolveStoryMotionHandoff(prior,next);
  expect(result.composition?.entrance).toEqual(prior.composition!.entrance);expect(result.kind).toBe("float");expect(result.composition?.reaction).toBeUndefined();expect(result.composition?.reactionTail).toBeUndefined();expect(result.composition?.exit).toBeUndefined();
  const standalone=readStoryMotion("show","show",{motion:"nod",motionDuration:"600ms"})!;
  expect(resolveStoryMotionHandoff(standalone,readStoryMotion("show","show",{motion:"none",...modes})!).composition?.reaction?.kind).toBe("nod");
  expect(characterMotionComposition(readStoryMotion("show","show",{motion:"rise-in"})!).composition?.entrance?.kind).toBe("rise-in");
});
it("allows keeping an absent phase and cancels all phases into still art",()=>{
  const keep=readStoryMotion("show","show",{motion:"none",...modes})!;
  expect(resolveStoryMotionHandoff(undefined,keep)).toEqual({kind:"none",duration:700,strength:1,easing:"ease-in-out",repeat:1});
  const cancel=readStoryMotion("show","show",{motion:"none",...modes,motionEnterMode:"cancel",motionIdleMode:"cancel",motionReactionMode:"cancel",motionExitMode:"cancel"})!;
  expect(resolveStoryMotionHandoff(prior,cancel).composition).toBeUndefined();expect(resolveStoryMotionHandoff(prior,cancel).kind).toBe("none");
});
it.each([
 {motionEnterMode:undefined},{motionIdleMode:"surprise"},{motionExitMode:"replace"},{motionReactionMode:"replace"},{motionEnterMode:"replace"},{motionIdleMode:"replace"}
])("rejects missing, unknown or empty replacement policies %#",patch=>expect(storyMotionError("show","show",{motion:"none",...modes,...patch})).toBeTruthy());
it("rejects orphan phase controls, text usage and cancelled exit anchors",()=>{
 expect(storyMotionError("show","show",{motion:"none",motionEnterMode:"keep"})).toBeTruthy();
 expect(storyMotionError("textbox","motion",{motion:"none",...modes})).toBeTruthy();
 expect(storyMotionError("show","show",{motion:"none",...modes,motionExitMode:"replace",motionExit:"fade-out",motionExitAfter:"after-reaction"})).toBeUndefined();
 expect(storyMotionError("show","show",{motion:"none",...modes,motionReactionMode:"cancel",motionExitMode:"replace",motionExit:"fade-out",motionExitAfter:"after-reaction"})).toBeTruthy();
});
it("shows replacement reactions relative to this operation when entry is retained or cancelled",()=>{
 const parameters={...storyMotionParameters(prior),...modes,motionReactionMode:"replace",motionReactionDelay:"150ms",motionSequence:"after-entry"};
 for(const mode of ["keep","cancel"]){const m=readStoryMotion("show","show",{...parameters,motionEnterMode:mode})!;expect(storyMotionReactionSchedule(m)[0]!.start).toBe(150);}
 const replacement=readStoryMotion("show","show",{...parameters,motionEnterMode:"replace"})!;expect(storyMotionReactionSchedule(replacement)[0]!.start).toBe(950);
});
