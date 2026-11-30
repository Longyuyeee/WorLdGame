import {expect,it} from "vitest";
import {readStoryMotion,storyMotionParameters,storyMotionError,resolveStoryMotionHandoff,type StoryMotion} from "./story-motion";
import {readStoryMotionEnvelope,serializeStoryMotionEnvelope,storyMotionEnvelope,validateStoryMotionEnvelope} from "./story-motion-envelope";
const points=[{at:0,value:0,easing:"ease-in"},{at:20,value:-.25,easing:"linear"},{at:40,value:-.25,easing:"ease-out"},{at:65,value:1,easing:"ease-in-out"},{at:100,value:0,easing:"linear"}] as const;
const motion:StoryMotion={kind:"nod",duration:1000,strength:1,easing:"linear",repeat:2,shape:{x:6,y:2,rotation:8,scale:1.05,envelope:points}};
it("round-trips standalone and independent first/later reaction curves without changing native phase timing",()=>{
  const raw=storyMotionParameters(motion);expect(raw.motionEnvelope).toBe(serializeStoryMotionEnvelope(points));expect(storyMotionError("show","show",raw)).toBeUndefined();expect(readStoryMotion("show","show",raw)).toEqual(motion);
  const combined:StoryMotion={kind:"breathe",duration:2000,strength:1,easing:"ease-in-out",repeat:1,loop:true,composition:{reaction:motion,reactionTail:[{clip:{...motion,kind:"shake",duration:500,shape:{...motion.shape!,envelope:points.map(p=>({...p,value:-p.value || 0}))}},delay:220}],sequence:"after-entry",idleDelay:100,reactionDelay:350}};
  expect(readStoryMotion("show","show",storyMotionParameters(combined))).toEqual(combined);
  expect(resolveStoryMotionHandoff(combined,{...motion,handoff:"reaction"}).composition?.reaction?.shape?.envelope).toEqual(points);
});
it("strictly rejects unordered, incomplete, overlong, nonneutral and unknown imported points",()=>{
  for(const invalid of [[],points.slice(1),[...points.slice(0,-1),{...points.at(-1),value:.1}],points.map((p,i)=>i===2?{...p,at:20}:p),points.map((p,i)=>i===2?{...p,code:"x"}:p),points.map((p,i)=>i===2?{...p,value:1.01}:p),points.map((p,i)=>i===2?{...p,at:40.001}:p),points.map((p,i)=>i===2?{...p,easing:"bounce"}:p),Array.from({length:13},(_,i)=>({at:i===12?100:i,value:0,easing:"linear"}))])expect(validateStoryMotionEnvelope(invalid)).toBe(false);
  for(const invalid of ["0,0,linear/100,0,linear/","0,0,linear/100,0,linear,extra","0,0,linear/1e2,0,linear","0,0,linear/100,NaN,linear"," "+serializeStoryMotionEnvelope(points)])expect(readStoryMotionEnvelope(invalid)).toBeUndefined();
});
it("limits custom curves to reaction clips and never silently accepts orphan phase fields",()=>{
  const raw=storyMotionParameters(motion);for(const kind of ["rise-in","float","none","text-ink"])expect(storyMotionError("show","show",{...raw,motion:kind})).toBeTruthy();
  expect(readStoryMotion("show","show",{motion:"none",motionReaction2Envelope:raw.motionEnvelope})).toBeUndefined();
  expect(storyMotionEnvelope({kind:"nod",easing:motion.easing}).map(p=>[p.at,p.value])).toEqual([[0,0],[45,1],[100,0]]);
  expect(storyMotionEnvelope({kind:"shake",easing:motion.easing}).map(p=>p.value)).toEqual([0,1,-1,1,-1,0]);
});

it("round-trips independent absolute poses on both a single reaction and a later sequence step",()=>{
 const free={...motion,shape:{...motion.shape!,envelope:points.map((p,i)=>({...p,pose:i===0 || i===points.length-1?{x:0,y:0,rotation:0,scale:1}:{x:i*2,y:-i,rotation:i*3,scale:1.02}}))}};
 expect(readStoryMotion("show","show",storyMotionParameters(free))).toEqual(free);
 const combined={kind:"none" as const,duration:700,strength:1,easing:"ease-in-out" as const,repeat:1,composition:{reaction:motion,reactionTail:[{clip:free,delay:200}],sequence:"together" as const,idleDelay:0,reactionDelay:0}};
 expect(readStoryMotion("show","show",storyMotionParameters(combined))).toEqual(combined);
});
it("rejects partial, nonneutral, out-of-range, excessive precision and unknown pose properties",()=>{
 for(const pose of [{x:0,y:0,scale:1},{x:0,y:0,rotation:46,scale:1},{x:0,y:0,rotation:1,scale:1.50001},{x:.001,y:0,rotation:0,scale:1},{x:0,y:0,rotation:0,scale:1,code:"x"}])expect(validateStoryMotionEnvelope(points.map((p,i)=>i===1?{...p,pose}:p))).toBe(false);
 expect(validateStoryMotionEnvelope(points.map((p,i)=>i===0?{...p,pose:{x:1,y:0,rotation:0,scale:1}}:p))).toBe(false);
 const raw=storyMotionParameters(motion);expect(readStoryMotion("show","show",{...raw,motionUnit:"stage",motionEnvelope:"0,0,linear/50,1,linear,101,0,0,1/100,0,linear"})).toBeUndefined();
});
