import { expect, it } from "vitest";
import { readStoryMotion, resolveStoryMotionHandoff, storyMotionError, storyMotionParameters, storyMotionShape, type StoryMotion } from "./story-motion";

const shape={x:-72.5,y:12,rotation:-4.125,scale:.965};
const fields={motion:"rise-in",motionOffsetX:"-72.5",motionOffsetY:"12",motionRotation:"-4.125",motionScale:"0.965"};
it("round-trips independent entry, idle and reaction shapes alongside existing timing and exit",()=>{
  const motion=readStoryMotion("show","show",{...fields,motion:"breathe",motionLoop:"true",motionEnter:"rise-in",motionEnterOffsetX:"-90",motionEnterOffsetY:"0",motionEnterRotation:"-2",motionEnterScale:"0.9",motionReaction:"nod",motionReactionOffsetX:"6",motionReactionOffsetY:"2",motionReactionRotation:"-5",motionReactionScale:"1",motionExit:"fade-out",motionExitAfter:"after-reaction"})!;
  expect(motion.shape).toEqual(shape);
  expect(motion.composition?.entrance?.shape).toEqual({x:-90,y:0,rotation:-2,scale:.9});
  expect(motion.composition?.reaction?.shape).toEqual({x:6,y:2,rotation:-5,scale:1});
  expect(readStoryMotion("show","show",storyMotionParameters(motion))).toEqual(motion);
});
it("keeps legacy amplitudes and promotes every allowed strength to exactly the same custom values",()=>{
  for(const kind of ["fade-in","rise-in","breathe","sway","float","pulse","shake","nod"] as const)for(const strength of [.25,.5,.75,1,1.25,1.5,1.75,2]) {
    const clip:StoryMotion={kind,duration:700,strength,easing:"ease-in-out",repeat:1};
    const custom={...clip,strength:1,shape:storyMotionShape(clip)};
    expect(storyMotionError("show","show",storyMotionParameters(custom))).toBeUndefined();
    expect(storyMotionShape(custom)).toEqual(storyMotionShape(clip));
  }
  expect(storyMotionShape({kind:"pulse",duration:700,strength:.25,easing:"linear",repeat:1}).scale).toBe(1.00875);
  expect(storyMotionShape({kind:"shake",duration:700,strength:1,easing:"linear",repeat:1}).x).toBe(-3);
  expect(storyMotionShape({kind:"sway",duration:700,strength:1,easing:"linear",repeat:1}).rotation).toBe(-1.5);
  expect(storyMotionShape({...readStoryMotion("show","show",fields)!,strength:2})).toEqual(shape);
});
it.each([{motionOffsetX:"241"},{motionOffsetY:"-240.01"},{motionOffsetX:"0.001"},{motionRotation:"45.001"},{motionRotation:"0.0001"},{motionScale:"0.49999"},{motionScale:"1.50001"},{motionScale:"1.000001"},{motionOffsetX:"NaN"},{motionScale:"1e0"}])("rejects an invalid custom amplitude %#",patch=>{
  expect(storyMotionError("show","show",{...fields,...patch})).toBeTruthy();
});
it("rejects incomplete, stopped, text, exit and orphan phase shapes",()=>{
  const {motionScale:_scale,...partial}=fields;
  expect(readStoryMotion("show","show",partial)).toBeUndefined();
  expect(readStoryMotion("show","show",{...fields,motion:"none"})).toBeUndefined();
  expect(readStoryMotion("textbox","motion",{...fields,motion:"text-rise"})).toBeUndefined();
  expect(readStoryMotion("show","hide",{...fields,motion:"fade-out",asset:"actor"})).toBeUndefined();
  expect(storyMotionError("show","show",{motion:"breathe",motionReactionOffsetX:"1"})).toBeTruthy();
});
it("retains the old entry and idle shapes while a new response replaces only its own shape",()=>{
  const previous=readStoryMotion("show","show",{...fields,motion:"float",motionLoop:"true",motionEnter:"rise-in",motionEnterOffsetX:"-100",motionEnterOffsetY:"0",motionEnterRotation:"3",motionEnterScale:"0.9"})!;
  const reaction=readStoryMotion("show","show",{...fields,motion:"nod",motionHandoff:"reaction"})!;
  const merged=resolveStoryMotionHandoff(previous,reaction);
  expect(merged.shape).toEqual(previous.shape);
  expect(merged.composition?.entrance?.shape).toEqual(previous.composition?.entrance?.shape);
  expect(merged.composition?.reaction?.shape).toEqual(shape);
  expect(resolveStoryMotionHandoff(merged,{kind:"none",duration:700,strength:1,easing:"linear",repeat:1,handoff:"keep"})).toEqual(merged);
});
