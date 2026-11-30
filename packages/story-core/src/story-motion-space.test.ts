import { expect,it } from "vitest";
import { readStoryMotion,resolveStoryMotionHandoff,storyMotionError,storyMotionParameters } from "./story-motion";
const shape={motionOffsetX:"8",motionOffsetY:"-3",motionRotation:"-6",motionScale:"1.02"};
it("round-trips units and pivots independently through all phases and every reaction position",()=>{
 const values:Record<string,string>={motion:"float",motionLoop:"true",...shape,motionUnit:"stage",motionPivotX:"50",motionPivotY:"100",motionEnter:"rise-in",motionEnterOffsetX:"-20",motionEnterOffsetY:"2",motionEnterRotation:"-3",motionEnterScale:"0.96",motionEnterUnit:"character",motionEnterPivotX:"50",motionEnterPivotY:"0",motionReaction:"nod",motionReactionOffsetX:"3",motionReactionOffsetY:"0",motionReactionRotation:"-6",motionReactionScale:"1",motionReactionUnit:"character",motionReactionPivotX:"25.5",motionReactionPivotY:"72.25"};
 for(let index=2;index<=6;index++)for(const [suffix,value] of Object.entries({"":"shake",OffsetX:"2",OffsetY:"0",Rotation:"1",Scale:"1",Unit:index%2?"stage":"character",PivotX:"50",PivotY:String(index*10)}))values[`motionReaction${index}${suffix}`]=value;
 const m=readStoryMotion("show","show",values)!;expect(m.shape).toMatchObject({unit:"stage",pivotX:50,pivotY:100});expect(m.composition?.entrance?.shape).toMatchObject({unit:"character",pivotY:0});expect(m.composition?.reactionTail).toHaveLength(5);
 expect(readStoryMotion("show","show",storyMotionParameters(m))).toEqual(m);
 const kept=resolveStoryMotionHandoff(m,{...m,handoff:"phases",phaseModes:{entrance:"keep",idle:"keep",reaction:"replace",exit:"cancel"}});expect(kept.shape).toEqual(m.shape);expect(kept.composition?.entrance?.shape).toEqual(m.composition!.entrance!.shape);
});
it.each([{motionUnit:"viewport"},{motionUnit:"stage",motionOffsetX:"100.01"},{motionUnit:"character",motionOffsetY:"-101"},{motionPivotX:"50"},{motionPivotX:"0",motionPivotY:"100.01"},{motionPivotX:"0.001",motionPivotY:"50"},{motionUnit:"stage",motionOffsetX:"1e1"},{motionPivotX:"50",motionPivotY:"NaN"}])("rejects invalid units, ranges and incomplete pivot pairs %#",patch=>{
 expect(storyMotionError("show","show",{motion:"nod",...shape,...patch})).toBeTruthy();
});
it("rejects orphan spatial parameters and retains the original pixel contract without adding defaults",()=>{
 expect(readStoryMotion("show","show",{motion:"float",motionReactionUnit:"stage"})).toBeUndefined();expect(readStoryMotion("show","show",{motion:"float",motionReaction3PivotX:"50",motionReaction3PivotY:"100"})).toBeUndefined();
 expect(readStoryMotion("show","show",{motion:"none",motionUnit:"stage"})).toBeUndefined();expect(readStoryMotion("textbox","motion",{motion:"text-rise",...shape,motionUnit:"stage"})).toBeUndefined();
 const old=readStoryMotion("show","show",{motion:"nod",...shape})!;expect(old.shape).toEqual({x:8,y:-3,rotation:-6,scale:1.02});expect(storyMotionParameters(old)).not.toHaveProperty("motionUnit");expect(storyMotionParameters(old)).not.toHaveProperty("motionPivotX");
});
