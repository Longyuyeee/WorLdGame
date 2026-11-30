import {expect,it} from "vitest";
import {createProjectTemplate,loadProject,saveProject} from "@world-studio/project-domain";
import {storyMotionEnvelope,storyMotionEnvelopePose,storyMotionShape,storyMotionReactionSteps,type StoryMotion} from "@world-studio/story-language";
import {exportMotionPreset,importMotionPreset,writeMotionPresets,readMotionPresets,validateMotionPreset} from "./motion-presets";
import {extractCharacterMotionFragment,applyCharacterMotionFragment,exportCharacterMotionFragment,importCharacterMotionFragment} from "./character-motion-fragments";
import {applyCharacterFragmentSelection} from "./character-fragment-selection";
import {composeCharacterMix,newCharacterMix} from "./character-motion-mixer";
import {exportCharacterMixRecipe,importCharacterMixRecipe} from "./character-mix-recipes";
import {characterReactionLandmarks} from "./character-pose-editing";
const base:StoryMotion={kind:"nod",duration:1000,repeat:2,strength:1,easing:"ease-in-out",shape:{x:8,y:3,rotation:6,scale:1.04}};
const source:StoryMotion={...base,shape:{...base.shape!,unit:"stage",envelope:[{at:0,value:0,easing:"linear",pose:{x:0,y:0,rotation:0,scale:1}},{at:30,value:1,easing:"ease-out",pose:{x:-8,y:4,rotation:-12,scale:.92}},{at:70,value:-.5,easing:"ease-in-out",pose:{x:12,y:-6,rotation:9,scale:1.1}},{at:100,value:0,easing:"linear",pose:{x:0,y:0,rotation:0,scale:1}}]}};
it("borrows full pose frames and units without replacing the target reaction type, length or other global settings",()=>{
  const target={...base,kind:"pulse" as const,duration:600},fragment=extractCharacterMotionFragment(source,"reaction","独立姿态"),before=JSON.stringify([source,target]);
  const result=storyMotionReactionSteps(applyCharacterFragmentSelection(target,fragment,{parts:["poses"]}))[0]!.clip;
  expect(result.kind).toBe("pulse");expect(result.duration).toBe(600);expect(result.shape?.unit).toBe("stage");expect(result.shape?.envelope).toEqual(source.shape!.envelope);expect(JSON.stringify([source,target])).toBe(before);
  expect(characterReactionLandmarks(result).map(p=>p.label)).toContain("第1次 · 姿态帧2");
});
it("copies timing while preserving target poses by index, strips source geometry for a scalar destination and rejects mismatched frame counts",()=>{
  const target={...source,shape:{...source.shape!,envelope:source.shape!.envelope!.map(p=>({...p,pose:{...p.pose!,x:-p.pose!.x || 0}}))}},fragment=extractCharacterMotionFragment(source,"reaction","节奏");
  const rhythm=storyMotionReactionSteps(applyCharacterMotionFragment(target,fragment,"rhythm"))[0]!.clip;
  expect(rhythm.shape?.envelope).toEqual(target.shape.envelope);
  const scalar=storyMotionReactionSteps(applyCharacterMotionFragment(base,fragment,"rhythm"))[0]!.clip;expect(scalar.shape?.envelope?.some(p=>p.pose)).toBe(false);
  expect(()=>applyCharacterMotionFragment(source,extractCharacterMotionFragment(base,"reaction","三帧"),"rhythm")).toThrow("帧数不同");
});
it("borrows only per-frame rotation or only geometry, preserves local times and keeps copy sources independent",()=>{
  const local={...source,shape:{...source.shape!,envelope:source.shape!.envelope!.map((p,i)=>({...p,at:i===1?20:p.at,pose:{...p.pose!,rotation:0}}))}},fragment=extractCharacterMotionFragment(source,"reaction","来源");
  const result=storyMotionReactionSteps(applyCharacterFragmentSelection(local,fragment,{parts:["rotation"]}))[0]!.clip;
  expect(result.shape?.envelope?.[1]).toEqual({...local.shape.envelope[1]!,pose:{...local.shape.envelope[1]!.pose!,rotation:-12}});expect(result.shape?.envelope?.[2]?.pose?.x).toBe(12);
  expect(storyMotionReactionSteps(applyCharacterMotionFragment(local,fragment,"shape"))[0]!.clip.shape?.envelope?.[1]?.at).toBe(20);
});
it("scales and mirrors every absolute pose once while speed leaves normalized frame times intact",()=>{
  const settings=newCharacterMix(),result=composeCharacterMix(source,undefined,{...settings,phases:{...settings.phases,reaction:{...settings.phases.reaction,speed:200,amount:50,mirrorX:true}}}),clip=result.composition!.reaction!;
  expect(clip.duration).toBe(500);expect(clip.shape?.envelope?.[1]).toMatchObject({at:30,pose:{x:4,y:2,rotation:6,scale:.96}});expect(clip.shape?.envelope?.[2]?.pose).toEqual({x:-6,y:-3,rotation:-4.5,scale:1.05});expect(source.shape!.envelope![1]!.pose!.x).toBe(-8);
});
it("round-trips pose presets, fragments, project libraries and editable recipe snapshots, rejecting malformed nested poses",()=>{
  const p={name:"独立姿态",target:"character" as const,motion:source},fragment=extractCharacterMotionFragment(source,"reaction","姿态片段");expect(importMotionPreset(exportMotionPreset(p))).toEqual(p);expect(importCharacterMotionFragment(exportCharacterMotionFragment(fragment))).toEqual(fragment);
  const project=writeMotionPresets(createProjectTemplate("姿态作品","018f08d8-71a1-7bc2-a627-2f4a843ee150"),[p]);expect(readMotionPresets(loadProject(saveProject(project)))).toEqual([p]);const recipe={name:"姿态调法",base:p,settings:newCharacterMix()};expect(importCharacterMixRecipe(exportCharacterMixRecipe(recipe))).toEqual(recipe);
  expect(validateMotionPreset({...p,motion:{...source,shape:{...source.shape!,envelope:source.shape!.envelope!.map((p,i)=>i===1?{...p,pose:{...p.pose!,x:101}}:p)}}})).toBe(false);
});
it("samples the actual signed curved path when converting legacy motion without mutating its old geometry",()=>{
  const clip={...base,shape:{...base.shape!,path:{control1X:0,control1Y:-12,control2X:8,control2Y:-12},envelope:[{at:0,value:0,easing:"linear" as const},{at:30,value:-.5,easing:"linear" as const},{at:100,value:0,easing:"linear" as const}]}},p=storyMotionEnvelopePose(storyMotionEnvelope(clip)[1]!,storyMotionShape(clip));expect(p).toEqual({x:-4,y:8.63,rotation:-3,scale:.98});
});

it("imports a bounded six-reaction pose-and-path configuration larger than the old 16KB limit",()=>{
 const points=Array.from({length:12},(_,i)=>({at:Number((i*100/11).toFixed(2)),value:i===0 || i===11?0:1,easing:"ease-in-out" as const,pose:i===0 || i===11?{x:0,y:0,rotation:0,scale:1}:{x:10,y:-6,rotation:8,scale:1.05}})),path={control1X:3,control1Y:-6,control2X:6,control2Y:-6,via:Array.from({length:5},(_,i)=>({x:i+1,y:-i || 0,control1X:i,control1Y:-3,control2X:i+1,control2Y:-3,time:1,hold:1,easing:"smooth" as const,tangent:"smooth" as const}))};
 const clip={...source,shape:{...source.shape!,path,envelope:points}},motion:StoryMotion={kind:"none",duration:700,strength:1,easing:"ease-in-out",repeat:1,composition:{reaction:clip,reactionTail:Array.from({length:5},()=>({clip,delay:100})),sequence:"together",idleDelay:0,reactionDelay:0}},preset={name:"六段完整姿态",target:"character" as const,motion},text=exportMotionPreset(preset);
 expect(new TextEncoder().encode(text).length).toBeGreaterThan(16384);expect(importMotionPreset(text)).toEqual(preset);const fragment=extractCharacterMotionFragment(motion,"reaction","完整姿态轨道");expect(importCharacterMotionFragment(exportCharacterMotionFragment(fragment))).toEqual(fragment);expect(()=>importMotionPreset("x".repeat(65537))).toThrow("64 KB");
});
