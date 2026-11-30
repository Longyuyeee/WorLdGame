import { expect,it } from "vitest";
import { defaultWebLayoutMotionCue,isWebLayoutMotionCustom,webLayoutMotionCurvePoint,webLayoutMotionPoseAt,webLayoutMotionCurveOffsets,WEB_LAYOUT_MOTION_EASINGS,type WebLayoutMotionCustom } from "@world-studio/project-domain";
import { applyLayoutMotionSelection,layoutMotionSelectionChanges } from "./layout-motion-selection";
import { setLayoutMotionRouteEasing,setLayoutMotionRouteNode,insertLayoutMotionRouteNode,removeLayoutMotionRouteNode,editLayoutMotionRouteSegment } from "./layout-motion-route";
import { layoutMotionStageEndpoints } from "./layout-motion-stage";
import { layoutMotionCurveProjection } from "./layout-motion-curve";
import { layoutMotionFrames } from "../../player-shell/src/layout-motion-frames";
import { layoutMotionEasedProgress,sampleLayoutMotion } from "./layout-motion-sampling";
import { visualMotionCue } from "./layout-motion-presets";
import { mergeLayoutMotionCurve } from "./layout-motion-curve-edit";
const custom:WebLayoutMotionCustom={path:"once",origin:{x:45,y:0},curve:{outgoing:{x:2,y:-20},incoming:{x:4,y:-60},easings:["ease-out","ease-in-out","ease-in"],via:[{x:-5,y:-60,at:35,hold:8,incoming:{x:-1,y:12},outgoing:{x:1,y:-41}},{x:12,y:-35,at:75,hold:5,incoming:{x:5,y:.5},outgoing:{x:.7,y:-1}}]},tracks:{x:{from:0,to:3},y:{from:0,to:16},rotate:{from:0,to:8},scale:{from:100,to:103}}},cue={...defaultWebLayoutMotionCue("emphasis","custom"),custom,duration:1200,delay:180,loop:true,trigger:"click" as const,retrigger:"toggle" as const,stopOn:"none" as const};
it("validates optional timing, strict cardinality, finite bounded holds and movement gaps, retaining old formats",()=>{
 expect(isWebLayoutMotionCustom(custom)).toBe(true);const c=custom.curve!,n=c.via![0]!;
 for(const easings of [Array(3),[],["linear"],["linear","linear","steps(4,end)"],["linear","linear",undefined],undefined])expect(isWebLayoutMotionCustom({...custom,curve:{...c,easings}})).toBe(false);
 for(const patch of [{hold:-1},{hold:NaN},{hold:Infinity},{hold:40},{hold:undefined},{at:74.95},{hold:0,extra:true}])expect(isWebLayoutMotionCustom({...custom,curve:{...c,via:[{...n,...patch},c.via![1]!]}})).toBe(false);
 expect(isWebLayoutMotionCustom({...custom,curve:{...c,via:[{...n,hold:39.9},c.via![1]!]}})).toBe(true);
 expect(isWebLayoutMotionCustom({...custom,curve:{...c,via:[n,{...c.via![1]!,hold:24.95}]}})).toBe(false);
});
it("pauses position at an authored node, lets other tracks continue, and separates path geometry from timing",()=>{
 for(const p of [.35,.36,.4,.43]){const pose=webLayoutMotionPoseAt(custom,p);expect(pose.x).toBeCloseTo(-5,9);expect(pose.y).toBeCloseTo(-60,9);expect(pose.rotate).toBeCloseTo(p*8,9);}
 const {easings:_e,...curve}=custom.curve!,plain={...custom,curve:{...curve,via:curve.via!.map(({hold:_h,...n})=>n)}},g={center:{x:100,y:50},width:200,height:100},pose=webLayoutMotionPoseAt(custom,0);
 expect(layoutMotionCurveProjection(custom,g,pose)).toEqual(layoutMotionCurveProjection(plain,g,pose));
 expect(webLayoutMotionCurvePoint(custom,.2)).not.toEqual(webLayoutMotionCurvePoint(plain,.2));
});
it("keeps native frame interpolation and silent editor sampling aligned across every global easing, including roundtrips and exact holds",()=>{
 expect(webLayoutMotionCurveOffsets(custom)).toEqual(expect.arrayContaining([.35,.43,.75,.8]));
 for(const path of ["once","roundtrip"] as const){const c={...custom,path},frames=layoutMotionFrames({...cue,custom:c});expect(frames.every((f,i)=>i===0 || Number(f.offset)>Number(frames[i-1]!.offset))).toBe(true);
 for(const easing of Object.keys(WEB_LAYOUT_MOTION_EASINGS) as (keyof typeof WEB_LAYOUT_MOTION_EASINGS)[])for(const p of [.02,.19,.35,.37,.4,.43,.63,.76,.79,.93,.99]){
 const e=layoutMotionEasedProgress(p,easing),first=frames.findIndex(f=>Number(f.offset)>=e),index=e>1?frames.length-2:Math.max(0,first-1),a=frames[index]!,b=frames[index+1]!,r=(e-Number(a.offset))/(Number(b.offset)-Number(a.offset)),pa=String(a.translate).split(" ").map(parseFloat),pb=String(b.translate).split(" ").map(parseFloat),sample=sampleLayoutMotion(c,p,easing);expect(sample.x).toBeCloseTo(pa[0]!+(pb[0]!-pa[0]!)*r,7);expect(sample.y).toBeCloseTo(pa[1]!+(pb[1]!-pa[1]!)*r,7);
 }}
});
it("reverses pause intervals and acceleration as well as geometry and can be swapped back",()=>{
 const reverse=layoutMotionStageEndpoints(custom,"to","swap");expect(reverse.curve!.via!.map(n=>[n.at,n.hold])).toEqual([[20,5],[57,8]]);expect(reverse.curve!.easings).toEqual(["ease-out","ease-in-out","ease-in"]);
 for(let i=0;i<=100;i++){const a=webLayoutMotionCurvePoint(custom,1-i/100),b=webLayoutMotionCurvePoint(reverse,i/100);expect(b.x).toBeCloseTo(a.x,7);expect(b.y).toBeCloseTo(a.y,7);}
 expect(layoutMotionStageEndpoints(reverse,"to","swap")).toEqual(custom);
});
it("preserves unrelated timing during splitting, removal and shape-only editing, rejecting overlaps atomically",()=>{
 const before=JSON.stringify(custom),split=insertLayoutMotionRouteNode(custom,1);expect(split.curve!.via!.map(n=>[n.at,n.hold ?? 0])).toEqual([[35,8],[59,0],[75,5]]);expect(split.curve!.easings).toEqual(["ease-out","ease-in-out","ease-in-out","ease-in"]);
 const removed=removeLayoutMotionRouteNode(custom,0);expect(removed.curve!.via).toEqual([custom.curve!.via![1]]);expect(removed.curve!.easings).toEqual(["ease-out","ease-in"]);
 const shaped=editLayoutMotionRouteSegment(custom,1,part=>mergeLayoutMotionCurve(part,undefined));expect(shaped.curve!.easings).toEqual(custom.curve!.easings);expect(shaped.curve!.via!.map(n=>n.hold)).toEqual([8,5]);
 expect(()=>setLayoutMotionRouteNode(custom,0,{hold:40})).toThrow("停留");expect(()=>setLayoutMotionRouteNode(custom,1,{at:40})).toThrow("停留");expect(JSON.stringify(custom)).toBe(before);
 const single=removeLayoutMotionRouteNode(removed,0),straight=editLayoutMotionRouteSegment(single,0,part=>mergeLayoutMotionCurve(part,undefined));expect(straight.curve!.easings).toEqual(["ease-out"]);
});
it("borrows a leg's easing and arrival hold independently without changing geometry, global timing or policies",()=>{
 const source={id:"motion_1",name:"节奏",phase:"emphasis" as const,cue:visualMotionCue(cue)},target={...cue,custom:setLayoutMotionRouteNode(setLayoutMotionRouteEasing(custom,1,"linear"),1,{hold:0})},before=JSON.stringify(target),next=applyLayoutMotionSelection(target,"emphasis",source,{fields:["routeEasing","nodeHold"],curveSourceSegment:0,curveTargetSegment:1});
 expect(next.custom!.curve!.easings).toEqual(["ease-out","ease-out","ease-in"]);expect(next.custom!.curve!.via!.map(n=>n.hold)).toEqual([8,8]);expect(next.custom!.tracks).toEqual(target.custom.tracks);expect(next.custom!.curve!.outgoing).toEqual(custom.curve!.outgoing);
 expect(next.custom!.curve!.via!.map(({hold:_h,...n})=>n)).toEqual(custom.curve!.via!.map(({hold:_h,...n})=>n));for(const key of ["easing","duration","delay","loop","trigger","retrigger","stopOn"] as const)expect(next[key]).toEqual(target[key]);
 expect(layoutMotionSelectionChanges(target,next,"emphasis").map(d=>d.label)).toEqual(["第1项 · 第2段缓动","第1项 · 节点2停留"]);
 for(const selection of [{fields:["nodeHold"] as const,curveSourceSegment:2},{fields:["nodeHold"] as const,curveTargetSegment:2},{fields:["routeEasing"] as const,curveSourceSegment:99},{fields:["routeEasing"] as const,curveTargetSegment:-1}])expect(()=>applyLayoutMotionSelection(target,"emphasis",source,selection)).toThrow();expect(JSON.stringify(target)).toBe(before);
});
