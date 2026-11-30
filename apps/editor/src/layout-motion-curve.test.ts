import { expect,it } from "vitest";
import { defaultWebLayoutMotionCue,isWebLayoutMotionCustom,isWebLayoutMotionTemplates,WEB_LAYOUT_MOTION_EASINGS,webLayoutMotionCurvePoint,webLayoutMotionPoseAt,type WebLayoutMotionCustom } from "@world-studio/project-domain";
import { layoutMotionFrames } from "../../player-shell/src/layout-motion-frames";
import { layoutMotionEasedProgress,sampleLayoutMotion } from "./layout-motion-sampling";
import { dragLayoutMotionCurve,layoutMotionCurveProjection,setLayoutMotionCurve,setLayoutMotionCurveHandle } from "./layout-motion-curve";
import { layoutMotionStageEndpoints } from "./layout-motion-stage";
import { applyLayoutMotionSelection,layoutMotionSelectionChanges } from "./layout-motion-selection";
import { BUILTIN_MOTION_PRESETS,saveMotionPreset,visualMotionCue } from "./layout-motion-presets";
const custom:WebLayoutMotionCustom={path:"once",origin:{x:25,y:0},curve:{outgoing:{x:0,y:-40},incoming:{x:0,y:-40}},tracks:{x:{from:0,to:20},y:{from:0,to:0},rotate:{from:0,to:30},scale:{from:100,to:110},opacity:{from:100,to:80}}},cue={...defaultWebLayoutMotionCue("emphasis","custom"),custom,duration:1200,delay:180,trigger:"click" as const,retrigger:"toggle" as const,stopOn:"none" as const,loop:true};
it("validates optional endpoint-relative curves strictly and retains old straight effects",()=>{
 expect(isWebLayoutMotionCustom(custom)).toBe(true);expect(isWebLayoutMotionCustom(setLayoutMotionCurve(custom,undefined))).toBe(true);
 for(const curve of [undefined,null,{},[],{outgoing:{x:0,y:0}},{outgoing:{x:0,y:0,z:0},incoming:{x:0,y:0}},{outgoing:{x:0,y:-201},incoming:{x:0,y:0}},{outgoing:{x:0,y:Infinity},incoming:{x:0,y:0}},{outgoing:{x:0,y:NaN},incoming:{x:0,y:0}},{...custom.curve,extra:1}])expect(isWebLayoutMotionCustom({...custom,curve})).toBe(false);
 expect(isWebLayoutMotionCustom({...custom,tracks:{x:custom.tracks.x}})).toBe(false);expect(isWebLayoutMotionCustom({...custom,extra:1})).toBe(false);
});
it("follows a genuine arc and agrees with formal keyframe interpolation for every easing, reverse traversal and overshoot",()=>{
 expect(webLayoutMotionCurvePoint(custom,0)).toEqual({x:0,y:0});expect(webLayoutMotionCurvePoint(custom,1)).toEqual({x:20,y:0});expect(webLayoutMotionCurvePoint(custom,.5)).toEqual({x:10,y:-30});
 for(const path of ["once","roundtrip"] as const){const c={...custom,path},frames=layoutMotionFrames({...cue,custom:c}),steps=frames.length-1;
  expect(frames.every(f=>f.transformOrigin === "25% 0%")).toBe(true);expect(frames[0]!.offset).toBe(0);expect(frames[steps]!.offset).toBe(1);
  for(const easing of Object.keys(WEB_LAYOUT_MOTION_EASINGS) as (keyof typeof WEB_LAYOUT_MOTION_EASINGS)[])for(const progress of [.13,.25,.51,.72,.91]){const e=layoutMotionEasedProgress(progress,easing),i=Math.max(0,Math.min(steps-1,Math.floor(e*steps))),part=e*steps-i,a=String(frames[i]!.translate).split(" ").map(parseFloat),b=String(frames[i+1]!.translate).split(" ").map(parseFloat),p=sampleLayoutMotion(c,progress,easing);expect(p.x).toBeCloseTo(a[0]!+(b[0]!-a[0]!)*part,9);expect(p.y).toBeCloseTo(a[1]!+(b[1]!-a[1]!)*part,9);expect(p.opacity/100).toBeCloseTo(Number(frames[i]!.opacity)+(Number(frames[i+1]!.opacity)-Number(frames[i]!.opacity))*part,9);}
 }
 expect(webLayoutMotionPoseAt({...custom,path:"roundtrip"},.25)).toEqual(webLayoutMotionPoseAt({...custom,path:"roundtrip"},.75));
});
it("edits tangent offsets in component coordinates, projects rotated off-center geometry and reverses a path with its endpoints",()=>{
 const g={center:{x:150,y:90},width:200,height:40},p=webLayoutMotionPoseAt(custom,1),route=layoutMotionCurveProjection(custom,g,p);expect(route.to.x).toBeCloseTo(g.center.x);expect(route.to.y).toBeCloseTo(g.center.y);expect(route.outgoing.x-route.from.x).toBe(0);expect(route.outgoing.y-route.from.y).toBe(-16);
 const dragged=dragLayoutMotionCurve(custom,"outgoing",g,{x:0,y:0},{x:20,y:8});expect(dragged.curve!.outgoing).toEqual({x:10,y:-20});expect(dragged.tracks).toEqual(custom.tracks);expect(dragged.origin).toEqual(custom.origin);
 expect(dragLayoutMotionCurve(custom,"outgoing",g,{x:0,y:0},{x:20,y:8},{shift:true}).curve!.outgoing).toEqual({x:10,y:-40});expect(setLayoutMotionCurveHandle(custom,"incoming",{x:999,y:-999}).curve!.incoming).toEqual({x:200,y:-200});
 const reversed=layoutMotionStageEndpoints(dragged,"to","swap");for(const t of [0,.25,.5,.75,1])expect(webLayoutMotionCurvePoint(reversed,t)).toEqual(webLayoutMotionCurvePoint(dragged,1-t));expect(reversed.origin).toEqual(custom.origin);
});
it("reuses curve shape independently, clears it explicitly from a straight source and preserves target endpoints, policy and library independence",()=>{
 const source={id:"motion_1",name:"我的弧线",phase:"emphasis" as const,cue:{...visualMotionCue(cue),custom:{...custom,curve:{outgoing:{x:10,y:-80},incoming:{x:-5,y:30}}}}},next=applyLayoutMotionSelection(cue,"emphasis",source,{fields:["curve"]});expect(next.custom!.curve).toEqual(source.cue.custom.curve);expect(next.custom!.tracks).toEqual(custom.tracks);expect(next.custom!.origin).toEqual(custom.origin);expect(next.trigger).toBe("click");expect(next.duration).toBe(1200);expect(layoutMotionSelectionChanges(cue,next,"emphasis").map(r=>r.label)).toEqual(["第1项 · 路径形状"]);
 expect(applyLayoutMotionSelection(next,"emphasis",{...source,cue:{...source.cue,custom:setLayoutMotionCurve(custom,undefined)}},{fields:["curve"]}).custom).toEqual(setLayoutMotionCurve(custom,undefined));
 const rotateOnly={...cue,custom:{path:"once" as const,tracks:{rotate:{from:0,to:15}}}};expect(applyLayoutMotionSelection(rotateOnly,"emphasis",source,{fields:["curve"]}).custom!.tracks).toEqual({...rotateOnly.custom.tracks,x:{from:0,to:0},y:{from:0,to:0}});expect(applyLayoutMotionSelection(next,"emphasis",source,{fields:["duration"]}).custom!.curve).toEqual(next.custom!.curve);
 const saved=saveMotionPreset([],"emphasis",next,"弧线","copy");expect(saved.preset.cue.custom!.curve).toEqual(next.custom!.curve);expect(saved.preset.cue.custom!.curve).not.toBe(next.custom!.curve);expect(saved.preset.cue).not.toHaveProperty("trigger");expect(isWebLayoutMotionTemplates(BUILTIN_MOTION_PRESETS)).toBe(true);for(const name of ["弧线飘入","S形轻游","绕行收起"])expect(BUILTIN_MOTION_PRESETS.find(r=>r.name === name)!.cue.custom!.curve).toBeDefined();
});
