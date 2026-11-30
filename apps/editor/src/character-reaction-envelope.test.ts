import {expect,it} from "vitest";
import {createProjectTemplate,loadProject,saveProject} from "@world-studio/project-domain";
import {storyMotionParameters,storyMotionReactionSteps,type StoryMotion} from "@world-studio/story-language";
import {compileProject} from "@world-studio/project-compiler";
import {applyCharacterFragmentSelection} from "./character-fragment-selection";
import {applyCharacterMotionFragment,extractCharacterMotionFragment} from "./character-motion-fragments";
import {characterFragmentChanges} from "./character-motion-fragment-editing";
import {BUILTIN_MOTION_PRESETS,exportMotionPreset,importMotionPreset,validateMotionPreset,writeMotionPresets,readMotionPresets,motionPreviewProject} from "./motion-presets";
import {composeCharacterMix,newCharacterMix} from "./character-motion-mixer";
import {exportCharacterMixRecipe,importCharacterMixRecipe} from "./character-mix-recipes";
import {characterReactionLandmarks} from "./character-pose-editing";
const envelope=[{at:0,value:0,easing:"ease-in-out"},{at:20,value:-.3,easing:"linear"},{at:40,value:-.3,easing:"ease-out"},{at:60,value:1,easing:"ease-in-out"},{at:100,value:0,easing:"linear"}] as const;
const source:StoryMotion={kind:"nod",duration:1200,repeat:2,strength:1,easing:"linear",shape:{x:12,y:3,rotation:6,scale:1.04,envelope}};
const target:StoryMotion={kind:"pulse",duration:600,repeat:1,strength:1,easing:"ease-out",shape:{x:0,y:-2,rotation:-3,scale:1.08}};
it("borrows only keyframe timing and shows the change while preserving all target geometry and durations",()=>{
  const fragment=extractCharacterMotionFragment(source,"reaction","先蓄力"),before=JSON.stringify([source,target]);
  const result=applyCharacterFragmentSelection(target,fragment,{parts:["envelope"]});
  expect(storyMotionReactionSteps(result)[0]!.clip).toEqual({...target,shape:{...target.shape!,envelope}});expect(characterFragmentChanges(extractCharacterMotionFragment(target,"reaction","先蓄力"),extractCharacterMotionFragment(result,"reaction","先蓄力"))).toMatchObject([{label:"第1段动作节奏关键帧"}]);
  expect(storyMotionReactionSteps(applyCharacterFragmentSelection(result,extractCharacterMotionFragment(target,"reaction","默认"),{parts:["envelope"]}))[0]!.clip).toEqual(target);
  expect(JSON.stringify([source,target])).toBe(before);
});
it("shape-only reuse keeps the local curve; rhythm reuse replaces or clears it; speed/amount never bake the normalized curve",()=>{
  const fragment=extractCharacterMotionFragment(target,"reaction","幅度"),shape=applyCharacterMotionFragment(source,fragment,"shape");expect(storyMotionReactionSteps(shape)[0]!.clip.shape).toEqual({...target.shape!,envelope});expect(storyMotionReactionSteps(shape)[0]!.clip.duration).toBe(1200);
  expect(storyMotionReactionSteps(applyCharacterMotionFragment(source,fragment,"rhythm"))[0]!.clip.shape?.envelope).toBeUndefined();
  const rhythm=applyCharacterMotionFragment(target,extractCharacterMotionFragment(source,"reaction","节奏"),"rhythm");expect(storyMotionReactionSteps(rhythm)[0]!.clip.shape).toEqual({...target.shape!,envelope});expect(storyMotionReactionSteps(rhythm)[0]!.clip.duration).toBe(1200);
  const settings=newCharacterMix();const result=composeCharacterMix(source,undefined,{...settings,phases:{...settings.phases,reaction:{...settings.phases.reaction,speed:150,amount:50,mirrorX:true}}});
  expect(result.composition?.reaction).toMatchObject({duration:800,shape:{x:-6,rotation:-3,envelope}});expect(characterReactionLandmarks(source).map(p=>p.time)).toEqual([0,240,480,720,1440,1680,1920,2400]);
});
it("persists strict preset and recipe snapshots through project save/reopen and compiles the serialized native cue",()=>{
  for(const p of BUILTIN_MOTION_PRESETS.filter(p=>p.motion.shape?.envelope))expect(validateMotionPreset(p)).toBe(true);
  const preset={name:"自定蓄力",target:"character" as const,motion:source};expect(importMotionPreset(exportMotionPreset(preset))).toEqual(preset);
  const project=writeMotionPresets(createProjectTemplate("节奏作品","018f08d8-71a1-7bc2-a627-2f4a843ee150"),[preset]);expect(readMotionPresets(loadProject(saveProject(project)))).toEqual([preset]);
  const recipe={name:"轻盈蓄力",base:preset,settings:newCharacterMix()};expect(importCharacterMixRecipe(exportCharacterMixRecipe(recipe))).toEqual(recipe);
  const id=project.manifest.entrySceneId,full={...project,assets:{...project.assets,assets:[{assetId:"actor",kind:"character" as const,displayName:"演员"}]},scripts:{[id]:{schemaVersion:1 as const,sceneId:id,statements:[{id:"show",kind:"direction" as const,command:"show" as const,summary:"action=show asset=actor "+Object.entries(storyMotionParameters(source)).map(([k,v])=>`${k}=${v}`).join(" ")},{id:"end",kind:"end" as const,endingName:"结束"}]}}};
  const result=compileProject(full);expect(result.diagnostics.filter(d=>d.severity === "error")).toEqual([]);
  expect(validateMotionPreset({...preset,motion:{...source,shape:{...source.shape!,envelope:envelope.map((p,i)=>i===1?{...p,script:"bad"}:p)}}})).toBe(false);
});

it("keeps the other portraits at their authored geometry while isolating the selected reaction clock",()=>{
  const base=createProjectTemplate("静音单段","018f08d8-71a1-7bc2-a627-2f4a843ee150"),id=base.manifest.entrySceneId;
  const project={...base,assets:{...base.assets,assets:[{assetId:"actor",kind:"character" as const,displayName:"演员"}]}},statements=[{id:"other",kind:"direction" as const,command:"show" as const,summary:"action=show asset=actor slot=other x=72 y=88 scale=0.6 rotation=12 anchorX=0.3 anchorY=0.8 z=4 motion=nod motionDuration=4000ms"},{id:"line",kind:"narration" as const,textId:"words",text:"当前句"}];
  const operation={kind:"insert" as const,afterId:"other",node:{kind:"directive" as const,id:"cue",command:"show" as const,argumentsRaw:"action=show asset=actor slot=selected motion=nod motionDuration=587ms"}};
  const preview=motionPreviewProject(project,statements,"line",[operation],"character","selected",false,true)!;
  const rows=preview.scripts[preview.manifest.entrySceneId]!.statements,still=rows.find(r=>r.id === "motion_preview_still_0")!;
  expect(still.summary).toContain("x=72 y=88 scale=0.6 rotation=12 anchorX=0.3 anchorY=0.8");expect(still.summary).toContain("slot=other z=4");expect(still.summary).toContain("motion=none motionHandoff=replace");expect(compileProject(preview).diagnostics.filter(d=>d.severity === "error")).toEqual([]);
  expect(motionPreviewProject(project,statements,"line",[operation],"character","selected")!.scripts[id]!.statements.some(r=>r.id === still.id)).toBe(false);expect(statements[0]!.summary).toContain("motionDuration=4000ms");
});
