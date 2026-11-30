import { expect,it } from "vitest";
import { readStoryMotion,resolveStoryMotionHandoff,storyMotionError,storyMotionExitPathPoint,storyMotionParameters } from "./story-motion";
const parameters={motion:"none",motionExit:"shrink-out",motionExitDuration:"1400ms",motionExitUnit:"stage",motionExitDistance:"18.5",motionExitPivotX:"25",motionExitPivotY:"75",motionExitPath:"bezier",motionExitEndX:"18",motionExitEndY:"-6",motionExitControl1X:"0",motionExitControl1Y:"-14",motionExitControl2X:"18",motionExitControl2Y:"8"};
it("round-trips exit units, centers and full curves, and retains them through phase handoff",()=>{
 const motion=readStoryMotion("show","show",parameters)!;expect(motion.composition?.exit).toMatchObject({unit:"stage",distance:18.5,pivotX:25,pivotY:75,path:{x:18,y:-6,control1X:0,control1Y:-14,control2X:18,control2Y:8}});
 expect(readStoryMotion("show","show",storyMotionParameters(motion))).toEqual(motion);
 const next=readStoryMotion("show","show",{motion:"none",motionHandoff:"phases",motionEnterMode:"cancel",motionIdleMode:"cancel",motionReactionMode:"cancel",motionExitMode:"keep"})!;
 expect(resolveStoryMotionHandoff(motion,next).composition?.exit).toEqual(motion.composition?.exit);
 expect(storyMotionParameters(readStoryMotion("show","show",{motion:"none",motionExit:"fade-out"})!)).not.toHaveProperty("motionExitUnit");
});
it.each([{motionExitUnit:"viewport"},{motionExitDistance:"100.01"},{motionExitPivotX:"100.01"},{motionExitPivotY:undefined},{motionExitPath:"script"},{motionExitEndX:undefined},{motionExitControl1Y:"NaN"},{motionExitControl2X:"0.001"},{motionExitEndY:"-100.01"}])("rejects malformed exit space and incomplete path parameters %#",patch=>{
 expect(storyMotionError("show","show",{...parameters,...patch})).toBeTruthy();
});
it("rejects orphan path fields and preserves the legacy integer pixel distance",()=>{
 expect(readStoryMotion("show","show",{motion:"none",motionExitControl1X:"2"})).toBeUndefined();expect(readStoryMotion("show","show",{motion:"none",motionExit:"slide-out",motionExitDistance:"2.5"})).toBeUndefined();
 const legacy=readStoryMotion("show","show",{motion:"none",motionExit:"slide-out",motionExitDistance:"96"})!;expect(legacy.composition?.exit).not.toHaveProperty("path");expect(legacy.composition?.exit?.distance).toBe(96);
});
it("evaluates the portable cubic trajectory from the current position to a diagonal endpoint",()=>{
 const p={x:100,y:0,control1X:0,control1Y:-40,control2X:100,control2Y:-40};
 expect(storyMotionExitPathPoint(p,0)).toEqual({x:0,y:0});expect(storyMotionExitPathPoint(p,.5)).toEqual({x:50,y:-30});expect(storyMotionExitPathPoint(p,1)).toEqual({x:100,y:0});expect(storyMotionExitPathPoint(p,2)).toEqual({x:100,y:0});
});
