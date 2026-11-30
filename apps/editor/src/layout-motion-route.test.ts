import { expect,it } from "vitest";
import { defaultWebLayoutMotionCue,isWebLayoutMotionCustom,WEB_LAYOUT_MOTION_EASINGS,webLayoutMotionCurvePoint,webLayoutMotionCurveSegments,type WebLayoutMotionCustom } from "@world-studio/project-domain";
import { insertLayoutMotionRouteNode,setLayoutMotionRouteNode,removeLayoutMotionRouteNode,editLayoutMotionRouteSegment,layoutMotionRouteSegment,dragLayoutMotionRouteNode } from "./layout-motion-route";
import { mergeLayoutMotionCurve } from "./layout-motion-curve-edit";
import { applyLayoutMotionSelection } from "./layout-motion-selection";
import { visualMotionCue } from "./layout-motion-presets";
import { layoutMotionStageEndpoints } from "./layout-motion-stage";
import { layoutMotionFrames } from "../../player-shell/src/layout-motion-frames";
import { layoutMotionEasedProgress,sampleLayoutMotion } from "./layout-motion-sampling";
const custom:WebLayoutMotionCustom={path:"once",origin:{x:45,y:0},curve:{outgoing:{x:-8,y:-120},incoming:{x:8,y:-120}},tracks:{x:{from:0,to:12},y:{from:0,to:6},rotate:{from:.583,to:8},scale:{from:100.775,to:103},opacity:{from:100,to:90}}},cue={...defaultWebLayoutMotionCue("emphasis","custom"),custom,duration:1200,delay:180,loop:true,trigger:"click" as const,retrigger:"toggle" as const,stopOn:"none" as const};
it("subdivides an existing curve and straight motion without changing endpoint tracks, origin or the cubic geometry",()=>{
 const next=insertLayoutMotionRouteNode(custom,0);expect(next.curve!.via).toEqual([{x:6,y:-87,at:50,incoming:{x:-5,y:-1.5},outgoing:{x:5,y:1.5}}]);for(const p of [0,.125,.25,.5,.75,.875,1]){const a=webLayoutMotionCurvePoint(custom,p),b=webLayoutMotionCurvePoint(next,p);expect(b.x).toBeCloseTo(a.x,3);expect(b.y).toBeCloseTo(a.y,3);}expect(next.tracks).toEqual(custom.tracks);expect(next.origin).toEqual(custom.origin);expect(custom.curve!.via).toBeUndefined();
 const {curve:_curve,...straight}=custom,split=insertLayoutMotionRouteNode(straight,0);expect(split.curve!.via![0]).toMatchObject({x:6,y:3,at:50});expect(webLayoutMotionCurvePoint(split,.25).x).toBeCloseTo(3,3);
});
it("edits a single segment and borrows another segment while keeping node positions, timing, neighbours and policies",()=>{
 const route=insertLayoutMotionRouteNode(insertLayoutMotionRouteNode(custom,0),1),source={id:"motion_1",name:"来源路线",phase:"emphasis" as const,cue:visualMotionCue({...cue,custom:route})},target=setLayoutMotionRouteNode(route,0,{x:10,at:40}),next=applyLayoutMotionSelection({...cue,custom:target},"emphasis",source,{fields:["curve"],curveSourceSegment:2,curveTargetSegment:0,curveScope:{side:"outgoing",axis:"y"},curveMirrorY:true});
 expect(next.custom!.curve!.outgoing.x).toBe(target.curve!.outgoing.x);expect(next.custom!.curve!.outgoing.y).toBe(-layoutMotionRouteSegment(route,2).curve!.outgoing.y);expect(next.custom!.curve!.via).toEqual(target.curve!.via);expect(next.custom!.curve!.incoming).toEqual(target.curve!.incoming);expect(next.custom!.tracks).toEqual(custom.tracks);for(const key of ["loop","trigger","retrigger","stopOn","duration","delay"] as const)expect(next[key]).toBe(cue[key]);
 const straight=editLayoutMotionRouteSegment(target,1,part=>mergeLayoutMotionCurve(part,undefined));expect(straight.curve!.via![0]!.outgoing.x).toBeCloseTo((target.curve!.via![1]!.x-target.curve!.via![0]!.x)/3,3);expect(straight.curve!.outgoing).toEqual(target.curve!.outgoing);expect(straight.curve!.via!.map(n=>[n.x,n.y,n.at])).toEqual(target.curve!.via!.map(n=>[n.x,n.y,n.at]));
 for(const index of [-1,99,1.5])expect(()=>applyLayoutMotionSelection({...cue,custom:target},"emphasis",source,{fields:["curve"],curveSourceSegment:index})).toThrow();
});
it("moves a node with relative handles and protected imported precision intact, then removes it with outer handles retained",()=>{
 const route=setLayoutMotionRouteNode(insertLayoutMotionRouteNode(custom,0),0,{x:1.23456}),precise={...route,curve:{...route.curve!,via:[{...route.curve!.via![0]!,x:1.23456}]}},before=precise.curve!.via![0]!,moved=dragLayoutMotionRouteNode(precise,0,{center:{x:0,y:0},width:200,height:40},{x:0,y:0},{x:30,y:8},{axis:"y",snap:true,free:false,shift:false});expect(moved.curve!.via![0]).toEqual({...before,y:-67});expect(moved.curve!.via![0]!.x).toBe(1.23456);expect(moved.tracks).toEqual(custom.tracks);
 const removed=removeLayoutMotionRouteNode(moved,0);expect(removed.curve).not.toHaveProperty("via");expect(removed.curve!.outgoing).toEqual(route.curve!.outgoing);expect(removed.curve!.incoming).toEqual(route.curve!.incoming);expect(precise.curve!.via![0]).toEqual(before);
});
it("validates route limits, progress ordering, bounds and stale indices atomically",()=>{
 let route=custom;for(let i=0;i<6;i++)route=insertLayoutMotionRouteNode(route,0);expect(isWebLayoutMotionCustom(route)).toBe(true);expect(()=>insertLayoutMotionRouteNode(route,0)).toThrow("最多");const before=JSON.stringify(route);for(const patch of [{at:0},{at:100},{at:NaN},{x:201}])expect(()=>setLayoutMotionRouteNode(route,0,patch)).toThrow();expect(()=>setLayoutMotionRouteNode(route,99,{x:0})).toThrow();expect(()=>removeLayoutMotionRouteNode(route,99)).toThrow();expect(()=>layoutMotionRouteSegment(route,99)).toThrow();expect(JSON.stringify(route)).toBe(before);
 const outside={...custom,tracks:{...custom.tracks,x:{from:200,to:200}},curve:{outgoing:{x:200,y:0},incoming:{x:200,y:0}}};expect(()=>insertLayoutMotionRouteNode(outside,0)).toThrow("超出");expect(outside.curve).not.toHaveProperty("via");
});
it("reverses all intermediate nodes, progress and tangents when swapping the effect's endpoints",()=>{
 const route=setLayoutMotionRouteNode(insertLayoutMotionRouteNode(insertLayoutMotionRouteNode(custom,0),1),0,{at:35}),reverse=layoutMotionStageEndpoints(route,"to","swap");expect(reverse.curve!.via!.map(n=>n.at)).toEqual([25,65]);for(const t of [0,.125,.35,.5,.75,.9,1]){const a=webLayoutMotionCurvePoint(route,1-t),b=webLayoutMotionCurvePoint(reverse,t);expect(b.x).toBeCloseTo(a.x,6);expect(b.y).toBeCloseTo(a.y,6);}expect(reverse.origin).toEqual(route.origin);
});
it("uses exact nonuniform segment boundaries in native keyframes and matches sampled poses for all easings and roundtrips",()=>{
 const route=setLayoutMotionRouteNode(insertLayoutMotionRouteNode(custom,0),0,{at:30});expect(webLayoutMotionCurveSegments(route).map(s=>s.end)).toEqual([.3,1]);
 for(const path of ["once","roundtrip"] as const){const c={...route,path},frames=layoutMotionFrames({...cue,custom:c});expect(frames).toHaveLength(path === "once"?65:129);expect(frames[0]!.offset).toBe(0);expect(frames.at(-1)!.offset).toBe(1);expect(frames.some(f=>f.offset === (path === "once"?.3:.15))).toBe(true);expect(frames.every(f=>f.transformOrigin === "45% 0%")).toBe(true);
  for(const easing of Object.keys(WEB_LAYOUT_MOTION_EASINGS) as (keyof typeof WEB_LAYOUT_MOTION_EASINGS)[])for(const p of [.13,.3,.51,.72,.91]){const e=layoutMotionEasedProgress(p,easing),j=Math.max(0,frames.findIndex(f=>Number(f.offset)>=e)-1),i=e>1?frames.length-2:j,a=frames[i]!,b=frames[i+1]!,r=(e-Number(a.offset))/(Number(b.offset)-Number(a.offset)),pa=String(a.translate).split(" ").map(parseFloat),pb=String(b.translate).split(" ").map(parseFloat),sample=sampleLayoutMotion(c,p,easing);expect(sample.x).toBeCloseTo(pa[0]!+(pb[0]!-pa[0]!)*r,7);expect(sample.y).toBeCloseTo(pa[1]!+(pb[1]!-pa[1]!)*r,7);}
 }
});
