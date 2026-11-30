import { expect, it } from "vitest";
import { readStoryMotion, storyMotionError, storyMotionTimings } from "./story-motion";
const values = { motion: "breathe", motionLoop: "true", motionEnter: "rise-in", motionEnterDuration: "600ms", motionReaction: "nod", motionReactionRepeat: "2", motionSequence: "after-entry", motionIdleDelay: "100ms", motionReactionDelay: "300ms" };
it("decodes independent tracks and computes relative starts without adding a story wait",()=>{
  const motion=readStoryMotion("show","show",values)!;
  expect(motion).toMatchObject({kind:"breathe",loop:true,composition:{entrance:{kind:"rise-in",duration:600},reaction:{kind:"nod",repeat:2},sequence:"after-entry",idleDelay:100,reactionDelay:300}});
  expect(storyMotionTimings(motion)).toEqual({entrance:0,idle:700,reaction:900});
  expect(storyMotionTimings({...motion,composition:{...motion.composition!,sequence:"together"}})).toEqual({entrance:0,idle:100,reaction:300});
});
it("supports an entrance and reaction while the idle portrait remains still",()=>{
  expect(readStoryMotion("show","show",{motion:"none",motionEnter:"fade-in",motionReaction:"shake"})).toMatchObject({kind:"none",composition:{entrance:{kind:"fade-in"},reaction:{kind:"shake"}}});
});
it.each([
  {motionEnter:"pulse"}, {motionReaction:"breathe"}, {motionEnterDuration:"0ms"}, {motionReactionRepeat:"infinite"},
  {motionIdleDelay:"-1ms"}, {motionReactionDelay:"5001ms"}, {motionSequence:"script"}, {motionEnterStrength:"9"},
  {motion:"pulse"}, {motionReactionEasing:["linear"]}
])("rejects an invalid composition %#",patch=>{
  expect(storyMotionError("show","show",{...values,...patch})).toBeTruthy();
  expect(readStoryMotion("show","show",{...values,...patch})).toBeUndefined();
});
it("rejects orphan timing, text tracks and compound exits",()=>{
  expect(storyMotionError("show","show",{motion:"breathe",motionReactionDuration:"400ms"})).toBeTruthy();
  expect(storyMotionError("textbox","motion",{motion:"text-rise",motionEnter:"fade-in"})).toBeTruthy();
  expect(storyMotionError("show","hide",{...values,motion:"fade-out",asset:"actor"})).toBeTruthy();
});
