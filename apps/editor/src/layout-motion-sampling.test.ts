import { expect,it } from "vitest";
import { WEB_LAYOUT_MOTION_EASINGS,isWebLayoutMotionCustom,type WebLayoutMotionCustom } from "@world-studio/project-domain";
import { applyLayoutMotionSample,layoutMotionEasedProgress,sampleLayoutMotion } from "./layout-motion-sampling";
const custom:WebLayoutMotionCustom={path:"once",tracks:{x:{from:0,to:100},rotate:{from:-2,to:8},scale:{from:100,to:120},opacity:{from:100,to:0}}};
it("samples one-way and roundtrip frames after easing while leaving missing tracks neutral and source values unchanged",()=>{
 expect(sampleLayoutMotion(custom,.25,"linear")).toEqual({x:25,y:0,rotate:.5,scale:105,opacity:75,brightness:100});
 const back={...custom,path:"roundtrip" as const};expect(sampleLayoutMotion(back,.25,"linear").x).toBe(50);expect(sampleLayoutMotion(back,.5,"linear").x).toBe(100);expect(sampleLayoutMotion(back,.75,"linear").x).toBe(50);expect(sampleLayoutMotion(back,1,"linear").x).toBe(0);
 expect(sampleLayoutMotion(back,.5,"ease-out").x).toBeCloseTo(63.0714,3);expect(custom.tracks.x).toEqual({from:0,to:100});
});
it("supports every offered timing function, step boundaries and spring overshoot without clamping the displayed sample",()=>{
 for(const easing of Object.keys(WEB_LAYOUT_MOTION_EASINGS) as (keyof typeof WEB_LAYOUT_MOTION_EASINGS)[]){expect(layoutMotionEasedProgress(0,easing)).toBe(0);expect(layoutMotionEasedProgress(1,easing)).toBe(1);expect(Number.isFinite(layoutMotionEasedProgress(.35,easing))).toBe(true);}
 expect(layoutMotionEasedProgress(.5,"ease-in-out")).toBeCloseTo(.5,8);expect(layoutMotionEasedProgress(.37,"ease-in")+layoutMotionEasedProgress(.63,"ease-out")).toBeCloseTo(1,8);
 expect(layoutMotionEasedProgress(.249,"steps(4,end)")).toBe(0);expect(layoutMotionEasedProgress(.25,"steps(4,end)")).toBe(.25);
 expect(sampleLayoutMotion(custom,.6,"cubic-bezier(0.34,1.56,0.64,1)").x).toBeGreaterThan(100);expect(()=>sampleLayoutMotion(custom,NaN,"linear")).toThrow();
});
it("borrows only selected sampled tracks into one endpoint and reports bounds without mutating the source or silently adding missing tracks",()=>{
 const pose=sampleLayoutMotion(custom,.25,"linear"),result=applyLayoutMotionSample(custom,"to",pose,["rotate","scale"]);
 expect(result.custom.tracks).toEqual({...custom.tracks,rotate:{from:-2,to:.5},scale:{from:100,to:105}});expect(result.clamped).toEqual([]);expect(custom.tracks.rotate!.to).toBe(8);
 const huge={...custom,tracks:{...custom.tracks,rotate:{from:0,to:720}}},spring=sampleLayoutMotion(huge,.6,"cubic-bezier(0.34,1.56,0.64,1)"),clamped=applyLayoutMotionSample(huge,"from",spring,["rotate"]);expect(clamped.clamped).toEqual(["rotate"]);expect(clamped.custom.tracks.rotate).toEqual({from:720,to:720});expect(isWebLayoutMotionCustom(clamped.custom)).toBe(true);
 for(const fields of [[],["rotate","rotate"],["y"]] as const)expect(()=>applyLayoutMotionSample(custom,"to",pose,fields)).toThrow();
});
