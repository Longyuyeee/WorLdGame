import { expect,it } from "vitest";
import { isWebLayoutMotionCustom,type WebLayoutMotionCustom } from "@world-studio/project-domain";
import { gestureLayoutMotionStage,layoutMotionStageEndpoints,layoutMotionStagePose,nudgeLayoutMotionStage,setLayoutMotionStageValue } from "./layout-motion-stage";
const custom:WebLayoutMotionCustom={path:"roundtrip",tracks:{x:{from:-7,to:3},rotate:{from:-2,to:4},scale:{from:100,to:106},opacity:{from:55,to:90}}};
it("uses the displayed unscaled component dimensions at either preview size and protects the untouched endpoint and axis",()=>{
 const g={center:{x:100,y:100},width:200,height:50},start={x:100,y:100};
 const a=gestureLayoutMotionStage(custom,"to","position",g,start,{x:120,y:110},{snap:false});
 const b=gestureLayoutMotionStage(custom,"to","position",{...g,width:100,height:25},start,{x:110,y:105},{snap:false});
 expect(a).toEqual(b);expect(a.tracks).toEqual({...custom.tracks,x:{from:-7,to:13},y:{from:0,to:20}});expect(custom.tracks).not.toHaveProperty("y");
 const locked=gestureLayoutMotionStage(custom,"from","position",g,start,{x:120,y:110},{shift:true,snap:true});expect(locked.tracks.x).toEqual({from:3,to:3});expect(locked.tracks).not.toHaveProperty("y");
 expect(gestureLayoutMotionStage(custom,"to","position",{...g,width:0},start,{x:120,y:110})).toBe(custom);
});
it("rotates around the visible center with optional snapping, handles the angle seam, and scales proportionally within valid bounds",()=>{
 const g={center:{x:100,y:100},width:200,height:50};
 const rotated=gestureLayoutMotionStage(custom,"to","rotate",g,{x:200,y:100},{x:200,y:130},{snap:true});expect(rotated.tracks.rotate).toEqual({from:-2,to:15});
 const free=gestureLayoutMotionStage(custom,"to","rotate",g,{x:200,y:100},{x:200,y:130},{snap:true,free:true});expect(free.tracks.rotate!.to).toBeCloseTo(20.699,3);
 const seam=gestureLayoutMotionStage(custom,"to","rotate",g,{x:0,y:101},{x:0,y:99});expect(seam.tracks.rotate!.to).toBeCloseTo(5.146,3);
 expect(gestureLayoutMotionStage(custom,"to","scale",g,{x:200,y:100},{x:300,y:100}).tracks.scale).toEqual({from:100,to:212});
 expect(gestureLayoutMotionStage(custom,"to","scale",g,{x:200,y:100},{x:500,y:100}).tracks.scale!.to).toBe(300);
 expect(gestureLayoutMotionStage(custom,"to","scale",g,g.center,{x:150,y:100})).toBe(custom);
 expect(rotated.tracks.opacity).toEqual(custom.tracks.opacity);
});
it("nudges only the selected endpoint, adds missing tracks neutrally, and never permits invalid numeric values",()=>{
 const moved=nudgeLayoutMotionStage(custom,"from","position","ArrowDown",true);expect(moved.tracks.y).toEqual({from:5,to:0});expect(moved.tracks.x).toEqual(custom.tracks.x);
 expect(nudgeLayoutMotionStage(custom,"to","rotate","ArrowRight",true).tracks.rotate).toEqual({from:-2,to:19});
 expect(nudgeLayoutMotionStage(custom,"to","scale","ArrowDown",true).tracks.scale!.to).toBe(96);
 expect(nudgeLayoutMotionStage(custom,"to","scale","Escape")).toBe(custom);expect(setLayoutMotionStageValue(custom,"to","scale",NaN)).toBe(custom);
 const bounded=setLayoutMotionStageValue(setLayoutMotionStageValue(custom,"from","opacity",-3),"to","x",999);expect(bounded.tracks.opacity).toEqual({from:0,to:90});expect(bounded.tracks.x!.to).toBe(200);expect(isWebLayoutMotionCustom(bounded)).toBe(true);
});
it("copies, neutralizes and swaps only enabled tracks without changing the motion path or source",()=>{
 expect(layoutMotionStagePose(custom,"from")).toEqual({x:-7,y:0,rotate:-2,scale:100,opacity:55,brightness:100});
 const copy=layoutMotionStageEndpoints(custom,"to","copy"),neutral=layoutMotionStageEndpoints(custom,"to","neutral"),swap=layoutMotionStageEndpoints(custom,"from","swap");
 expect(copy.tracks.rotate).toEqual({from:4,to:4});expect(neutral.tracks).toEqual({x:{from:-7,to:0},rotate:{from:-2,to:0},scale:{from:100,to:100},opacity:{from:55,to:100}});expect(swap.tracks.x).toEqual({from:3,to:-7});
 for(const v of [copy,neutral,swap]){expect(v.path).toBe("roundtrip");expect(v.tracks).not.toHaveProperty("brightness");expect(isWebLayoutMotionCustom(v)).toBe(true);}expect(custom.tracks.rotate).toEqual({from:-2,to:4});
});
