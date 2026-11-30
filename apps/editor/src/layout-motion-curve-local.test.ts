import { expect,it } from "vitest";
import { defaultWebLayoutMotionCue,isWebLayoutMotionCustom,type WebLayoutMotionCustom } from "@world-studio/project-domain";
import { DEFAULT_LAYOUT_MOTION_CURVE_SCOPE as all,layoutMotionStraightCurve,layoutMotionCurveVector,mergeLayoutMotionCurve,setLayoutMotionCurveVector,transformLayoutMotionCurve } from "./layout-motion-curve-edit";
import { dragLayoutMotionCurve } from "./layout-motion-curve";
import { applyLayoutMotionSelection,layoutMotionSelectionChanges } from "./layout-motion-selection";
import { visualMotionCue } from "./layout-motion-presets";
const custom:WebLayoutMotionCustom={path:"roundtrip",origin:{x:45,y:0},curve:{outgoing:{x:-8.125,y:-120.25},incoming:{x:8.25,y:-110.5}},tracks:{x:{from:-10,to:20},y:{from:4,to:10},rotate:{from:.583,to:8},scale:{from:100.775,to:103}}},cue={...defaultWebLayoutMotionCue("emphasis","custom"),custom,duration:1200,delay:180,loop:true,trigger:"click" as const,retrigger:"toggle" as const,stopOn:"none" as const};
it("borrows one side and one axis while a straight target retains linear control geometry on all unselected coordinates",()=>{
 const {curve:_curve,...straight}=custom,next=mergeLayoutMotionCurve(straight,custom.curve,{side:"outgoing",axis:"y"});expect(layoutMotionStraightCurve(straight)).toEqual({outgoing:{x:10,y:2},incoming:{x:-10,y:-2}});expect(next.curve).toEqual({outgoing:{x:10,y:-120.25},incoming:{x:-10,y:-2}});expect(next.tracks).toEqual(custom.tracks);expect(next.origin).toEqual(custom.origin);expect(isWebLayoutMotionCustom(next)).toBe(true);expect(straight).not.toHaveProperty("curve");
});
it("straightens selected coordinates against the destination endpoints, preserves the other side and removes a fully straight curve",()=>{
 const partial=mergeLayoutMotionCurve(custom,undefined,{side:"outgoing",axis:"x"});expect(partial.curve).toEqual({outgoing:{x:10,y:-120.25},incoming:custom.curve!.incoming});
 const one=mergeLayoutMotionCurve(custom,undefined,{side:"outgoing",axis:"both"});expect(one.curve!.outgoing).toEqual({x:10,y:2});expect(one.curve!.incoming).toEqual(custom.curve!.incoming);const done=mergeLayoutMotionCurve(one,undefined,{side:"incoming",axis:"both"});expect(done).not.toHaveProperty("curve");expect(done.tracks).toEqual(custom.tracks);expect(mergeLayoutMotionCurve(done,undefined,{side:"outgoing",axis:"x"})).toBe(done);
});
it("mirrors, copies and opposes a chosen side without changing protected axes or endpoints",()=>{
 const mirror=transformLayoutMotionCurve(custom,{side:"outgoing",axis:"x"},"mirrorX");expect(mirror.curve!.outgoing).toEqual({x:8.125,y:-120.25});expect(mirror.curve!.incoming).toEqual(custom.curve!.incoming);
 const copy=transformLayoutMotionCurve(custom,{side:"incoming",axis:"both"},"copyOther");expect(copy.curve!.incoming).toEqual(custom.curve!.outgoing);expect(copy.curve!.outgoing).toEqual(custom.curve!.outgoing);
 const opposite=transformLayoutMotionCurve(custom,{side:"incoming",axis:"y"},"oppositeOther");expect(opposite.curve!.incoming).toEqual({x:8.25,y:120.25});expect(opposite.tracks).toEqual(custom.tracks);expect(custom.curve!.incoming.y).toBe(-110.5);
});
it("edits angle and length with direction-preserving radial bounds, handles collapsed controls and rejects invalid input",()=>{
 const changed=setLayoutMotionCurveVector(custom,"outgoing",-30,240);expect(changed.limited).toBe(true);expect(changed.custom.curve!.outgoing.x).toBe(200);expect(layoutMotionCurveVector(changed.custom,"outgoing").angle).toBeCloseTo(-30,2);expect(changed.custom.curve!.incoming).toEqual(custom.curve!.incoming);
 const zero=setLayoutMotionCurveVector(custom,"outgoing",90,0);expect(zero.custom.curve!.outgoing).toEqual({x:0,y:0});expect(zero.limited).toBe(false);expect(setLayoutMotionCurveVector(zero.custom,"outgoing",90,20).custom.curve!.outgoing).toEqual({x:0,y:20});for(const [angle,length] of [[NaN,20],[90,Infinity],[90,-1]])expect(()=>setLayoutMotionCurveVector(custom,"outgoing",angle!,length!)).toThrow();
});
it("locks gesture axes before snapping so a protected decimal coordinate stays byte-for-byte unchanged",()=>{
 const g={center:{x:100,y:50},width:200,height:40},moved=dragLayoutMotionCurve(custom,"outgoing",g,{x:0,y:0},{x:21,y:8},{axis:"x",snap:true});expect(moved.curve!.outgoing).toEqual({x:2,y:-120.25});expect(moved.curve!.incoming).toEqual(custom.curve!.incoming);const free=dragLayoutMotionCurve(custom,"outgoing",g,{x:0,y:0},{x:21,y:8},{axis:"y",snap:true,free:true});expect(free.curve!.outgoing).toEqual({x:-8.125,y:-100.25});expect(dragLayoutMotionCurve(custom,"outgoing",g,{x:0,y:0},{x:0,y:8},{axis:"x",snap:true})).toEqual(custom);
});
it("reuses a mirrored coordinate through effect selection while keeping identity, timing and policies, and rejects invalid scope atomically",()=>{
 const source={id:"motion_1",name:"来源",phase:"emphasis" as const,cue:visualMotionCue({...cue,custom:{...custom,curve:{outgoing:{x:-30,y:-40},incoming:{x:20,y:60}}}})},before=JSON.stringify([cue,source]),next=applyLayoutMotionSelection(cue,"emphasis",source,{fields:["curve"],curveScope:{side:"incoming",axis:"y"},curveMirrorY:true});expect(next.custom!.curve).toEqual({outgoing:custom.curve!.outgoing,incoming:{x:8.25,y:-60}});expect(next.custom!.tracks).toEqual(custom.tracks);expect(next.custom!.origin).toEqual(custom.origin);for(const key of ["trigger","stopOn","retrigger","loop","duration","delay"] as const)expect(next[key]).toEqual(cue[key]);expect(layoutMotionSelectionChanges(cue,next,"emphasis")).toHaveLength(1);expect(JSON.stringify([cue,source])).toBe(before);
 for(const patch of [{curveScope:{side:"bad",axis:"both"}},{curveScope:{side:"outgoing",axis:"bad"}},{curveMirrorY:"yes"}])expect(()=>applyLayoutMotionSelection(cue,"emphasis",source,{fields:["curve"],...patch} as never)).toThrow();expect(mergeLayoutMotionCurve(custom,custom.curve,all)).toBe(custom);
});
