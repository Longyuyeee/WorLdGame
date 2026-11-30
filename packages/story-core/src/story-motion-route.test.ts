import { expect,it } from "vitest";
import { readStoryMotion,resolveStoryMotionHandoff,storyMotionParameters,storyMotionExitPathPoint } from "./story-motion";
import { storyMotionPathSegments,validateStoryMotionCurve } from "./story-motion-route";
const path={x:18,y:-2,control1X:12,control1Y:-10,control2X:17,control2Y:-6,time:1,hold:0,via:[{x:8,y:-6,control1X:2,control1Y:-10,control2X:6,control2Y:-10,time:1,hold:2}]};
const bits={Path:"bezier",Control1X:"12",Control1Y:"-10",Control2X:"17",Control2Y:"-6",PathTime:"1",PathHold:"0",PathNodes:"8,-6,2,-10,6,-10,1,2"};
const fields=(prefix:string)=>Object.fromEntries(Object.entries({OffsetX:"18",OffsetY:"-2",Rotation:"0",Scale:"1",Unit:"stage",...bits}).map(([key,v])=>[prefix+key,v]));
it("round-trips per-segment easing across all phases and reactions, with optional independent tangent metadata",()=>{
 const values:Record<string,string>={motion:"float",...fields("motion"),motionEnter:"rise-in",...fields("motionEnter"),motionReaction:"nod",...fields("motionReaction"),motionExit:"slide-out",motionExitUnit:"stage",motionExitEndX:"18",motionExitEndY:"-2",...Object.fromEntries(Object.entries(bits).map(([k,v])=>["motionExit"+k,v]))};
 const prefixes=["motion","motionEnter","motionReaction","motionExit"];for(let i=2;i<=6;i++){Object.assign(values,{[`motionReaction${i}`]:"nod",...fields(`motionReaction${i}`)});prefixes.push(`motionReaction${i}`);}for(const prefix of prefixes){values[prefix+"PathEasing"]="smooth";values[prefix+"PathNodes"]=bits.PathNodes+",,accelerate";}
 const motion=readStoryMotion("show","show",values)!;expect(motion).toBeDefined();expect(motion.shape!.path).toMatchObject({easing:"smooth",via:[{easing:"accelerate"}]});expect(motion.shape!.path!.via![0]).not.toHaveProperty("tangent");expect(readStoryMotion("show","show",storyMotionParameters(motion))).toEqual(motion);
 for(const easing of ["unknown","",null,["smooth"]]){expect(validateStoryMotionCurve({...path,easing},100,true)).toBe(false);expect(validateStoryMotionCurve({...path,via:[{...path.via[0]!,easing}]},100,true)).toBe(false);}
 for(const patch of [{motionPathEasing:"unknown"},{motionPathNodes:bits.PathNodes+",smooth,unknown"},{motionPathNodes:bits.PathNodes+",smooth,"},{motionPathNodes:bits.PathNodes+",wrong,smooth"}])expect(readStoryMotion("show","show",{motion:"float",...fields("motion"),...patch})).toBeUndefined();
 expect(readStoryMotion("show","show",{motion:"nod",motionPathEasing:"smooth"})).toBeUndefined();
});
it("applies local polynomial easing inside each movement span, keeping dwell, endpoints and legacy linear samples",()=>{
 const line={x:100,y:0,control1X:0,control1Y:0,control2X:0,control2Y:0};expect(storyMotionExitPathPoint({...line,easing:"accelerate"},.5).x).toBe(1.5625);expect(storyMotionExitPathPoint({...line,easing:"decelerate"},.5).x).toBe(42.1875);expect(storyMotionExitPathPoint({...line,easing:"smooth"},.5).x).toBe(12.5);
 const eased={...path,easing:"smooth" as const,via:[{...path.via[0]!,easing:"decelerate" as const}]};for(const t of [.25,.5,.75])expect(storyMotionExitPathPoint(eased,t)).toEqual({x:8,y:-6});for(const t of [0,.12,.3,.99,1])expect(storyMotionExitPathPoint({...path,easing:"linear"},t)).toEqual(storyMotionExitPathPoint(path,t));expect(storyMotionExitPathPoint(eased,1)).toEqual({x:18,y:-2});
});
it("round-trips optional tangent modes through every phase while legacy nodes and playback samples stay unchanged",()=>{
 const values:Record<string,string>={motion:"float",...fields("motion"),motionEnter:"rise-in",...fields("motionEnter"),motionReaction:"nod",...fields("motionReaction"),motionExit:"slide-out",motionExitUnit:"stage",motionExitEndX:"18",motionExitEndY:"-2",...Object.fromEntries(Object.entries(bits).map(([k,v])=>["motionExit"+k,v]))};
 for(const prefix of ["motion","motionEnter","motionReaction","motionExit"]){values[prefix+"PathNodes"]=bits.PathNodes+",smooth";}
 for(let i=2;i<=6;i++)Object.assign(values,{[`motionReaction${i}`]:"nod",...fields(`motionReaction${i}`),[`motionReaction${i}PathNodes`]:bits.PathNodes+",symmetric"});
 const motion=readStoryMotion("show","show",values)!;expect(motion).toBeDefined();expect(motion.shape!.path!.via![0]!.tangent).toBe("smooth");expect(motion.composition!.exit!.path!.via![0]!.tangent).toBe("smooth");expect(motion.composition!.reactionTail!.at(-1)!.clip.shape!.path!.via![0]!.tangent).toBe("symmetric");expect(readStoryMotion("show","show",storyMotionParameters(motion))).toEqual(motion);
 const marked={...path,via:[{...path.via[0]!,tangent:"symmetric" as const}]};for(const t of [0,.1,.25,.5,.75,.9,1])expect(storyMotionExitPathPoint(marked,t)).toEqual(storyMotionExitPathPoint(path,t));
 for(const mode of ["unknown","",["smooth"],null])expect(validateStoryMotionCurve({...path,via:[{...path.via[0]!,tangent:mode}]},100,true)).toBe(false);
 expect(readStoryMotion("show","show",{motion:"nod",...fields("motion"),motionPathNodes:bits.PathNodes+",unknown"})).toBeUndefined();
});
it("round-trips weighted nodes for every phase and six reaction positions, including phase retention",()=>{
 const values:Record<string,string>={motion:"float",motionLoop:"true",...fields("motion"),motionEnter:"rise-in",...fields("motionEnter"),motionReaction:"nod",...fields("motionReaction"),motionExit:"slide-out",motionExitUnit:"stage",motionExitEndX:"18",motionExitEndY:"-2",...Object.fromEntries(Object.entries(bits).map(([k,v])=>['motionExit'+k,v]))};
 for(let i=2;i<=6;i++)Object.assign(values,{[`motionReaction${i}`]:"nod",...fields(`motionReaction${i}`)});
 const m=readStoryMotion("show","show",values)!;expect(m).toBeDefined();expect(m.shape?.path?.via).toEqual(path.via);expect(m.composition?.exit?.path).toEqual(path);expect(m.composition?.reactionTail?.at(-1)?.clip.shape?.path?.via).toEqual(path.via);expect(readStoryMotion("show","show",storyMotionParameters(m))).toEqual(m);
 const kept=resolveStoryMotionHandoff(m,{kind:"none",duration:700,strength:1,easing:"linear",repeat:1,handoff:"keep"});expect(kept.shape).toEqual(m.shape);expect(kept.composition?.exit?.path).toEqual(path);
});
it("evaluates a held waypoint and continuous joins, then reaches the unchanged final endpoint",()=>{
 const segments=storyMotionPathSegments(path);expect(segments.map(p=>[p.start,p.end,p.holdEnd])).toEqual([[0,.25,.75],[.75,1,1]]);
 for(const t of [.25,.5,.75])expect(storyMotionExitPathPoint(path,t)).toEqual({x:8,y:-6});expect(storyMotionExitPathPoint(path,0)).toEqual({x:0,y:0});expect(storyMotionExitPathPoint(path,1)).toEqual({x:18,y:-2});expect(storyMotionExitPathPoint(path,2)).toEqual({x:18,y:-2});
 expect(storyMotionExitPathPoint(path,.75000001).x).toBeCloseTo(8,5);
});
it.each([{PathTime:"0"},{PathHold:"-1"},{PathTime:"0.001"},{PathNodes:"1,2,3"},{PathNodes:"8,-6,2,-10,6,-10,1,NaN"},{PathNodes:"101,-6,2,-10,6,-10,1,2"},{PathNodes:Array(6).fill("8,-6,2,-10,6,-10,1,2").join("/")}])("rejects invalid script nodes and timing %#",patch=>{
 expect(readStoryMotion("show","show",{motion:"nod",...fields("motion"),...Object.fromEntries(Object.entries(patch).map(([k,v])=>['motion'+k,v]))})).toBeUndefined();
});
it("strictly rejects nested extras and orphan timing, while accepting legacy curves without defaults",()=>{
 expect(validateStoryMotionCurve(path,100,true)).toBe(true);for(const via of [[],Array(6).fill(path.via[0]),[{...path.via[0],code:"run"}],[{...path.via[0],time:Infinity}]])expect(validateStoryMotionCurve({...path,via},100,true)).toBe(false);
 expect(readStoryMotion("show","show",{motion:"nod",motionPathTime:"1"})).toBeUndefined();
 const old=readStoryMotion("show","show",{motion:"nod",motionOffsetX:"2",motionOffsetY:"0",motionRotation:"0",motionScale:"1",motionPath:"bezier",motionControl1X:"0",motionControl1Y:"-2",motionControl2X:"2",motionControl2Y:"-2"})!;expect(old.shape?.path).not.toHaveProperty("via");expect(storyMotionParameters(old)).not.toHaveProperty("motionPathTime");
});
