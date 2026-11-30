import { expect,it } from "vitest";
import { readStoryMotion,resolveStoryMotionHandoff,storyMotionError,storyMotionParameters } from "./story-motion";
const shape={OffsetX:"12",OffsetY:"-4",Rotation:"2",Scale:"1.01",Unit:"stage",Path:"bezier",Control1X:"2",Control1Y:"-8",Control2X:"10",Control2Y:"6"};
const fields=(prefix:string)=>Object.fromEntries(Object.entries(shape).map(([k,v])=>[`${prefix}${k}`,v]));
it("round-trips separate curves for entrance, idle and all six reactions, then preserves phase geometry",()=>{
 const values:Record<string,string>={motion:"float",motionLoop:"true",...fields("motion"),motionEnter:"rise-in",...fields("motionEnter"),motionReaction:"nod",...fields("motionReaction")};
 for(let i=2;i<=6;i++)Object.assign(values,{[`motionReaction${i}`]:"shake",...fields(`motionReaction${i}`),[`motionReaction${i}Control1X`]:String(i)});
 const m=readStoryMotion("show","show",values)!;expect(m).toBeDefined();expect(m.shape?.path?.control1Y).toBe(-8);expect(m.composition?.entrance?.shape?.path?.control2Y).toBe(6);expect(m.composition?.reactionTail?.at(-1)?.clip.shape?.path?.control1X).toBe(6);
 expect(readStoryMotion("show","show",storyMotionParameters(m))).toEqual(m);
 const kept=resolveStoryMotionHandoff(m,{kind:"none",duration:700,strength:1,easing:"linear",repeat:1,handoff:"phases",phaseModes:{entrance:"keep",idle:"keep",reaction:"cancel",exit:"cancel"}});expect(kept.shape).toEqual(m.shape);expect(kept.composition?.entrance).toEqual(m.composition?.entrance);expect(kept.composition?.reaction).toBeUndefined();
});
it.each([{motionPath:"script"},{motionControl1X:undefined},{motionControl1Y:"NaN"},{motionControl2X:"100.01"},{motionControl2Y:"0.001"}])("rejects incomplete or invalid curves %#",patch=>{
 expect(storyMotionError("show","show",{motion:"nod",...fields("motion"),...patch})).toBeTruthy();
});
it("rejects orphan and text paths while leaving legacy shapes unchanged",()=>{
 expect(readStoryMotion("show","show",{motion:"float",motionEnterPath:"bezier"})).toBeUndefined();expect(readStoryMotion("textbox","motion",{motion:"text-rise",...fields("motion")})).toBeUndefined();
 const old=readStoryMotion("show","show",{motion:"nod",motionOffsetX:"2",motionOffsetY:"0",motionRotation:"3",motionScale:"1"})!;expect(old.shape).not.toHaveProperty("path");expect(storyMotionParameters(old)).not.toHaveProperty("motionPath");
});
