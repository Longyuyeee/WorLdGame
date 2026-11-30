import {expect,it} from "vitest";
import {DEFAULT_STAGE_EFFECT as base,readStageEffect,stageEffectParameters,stageEffectError,stageEffectOpacity,stageEffectParticle,validStageEffect,type StageEffectSettings,type StoryStatement} from "@world-studio/story-core";
import {createProjectTemplate,loadProject,saveProject} from "@world-studio/project-domain";
import {compileProject} from "@world-studio/project-compiler";
import {createPlayerCore,createPlayerCoreSnapshotV1,dispatchPlayerCoreIntentV1} from "@world-studio/player-core";
import {derivePlayerStagePresentationV1} from "../../player-shell/src/player-presentation-adapter";
import {stageEffectApplication,stageEffectContext,stageEffectPreviewProject,STAGE_EFFECT_STARTERS,reuseStageEffect,writeStageEffectPresets,readStageEffectPresets} from "./stage-effect-authoring";
import {createStudioSessionFromCanonical,reduceStudioSession} from "./studio-session";
import {projectCanonicalWithStory} from "./canonical-project-adapter";
import {cameraContext} from "./camera-authoring";
import {derivePreviewStagePlan} from "./preview-media-runtime";
const raw=(p:StageEffectSettings)=>Object.entries(stageEffectParameters(p)).map(([k,v])=>`${k}=${v}`).join(" ");
const cue=(id:string,settings:StageEffectSettings)=>({id,kind:"direction" as const,command:"camera" as const,summary:raw(settings)});
const rain={...STAGE_EFFECT_STARTERS[3]!.settings,layer:1 as const};
function fixture(){const p=createProjectTemplate("舞台氛围","018f08d8-71a1-7bc2-a627-2f4a843ee150"),id=p.manifest.entrySceneId;return {...p,scripts:{[id]:{schemaVersion:1 as const,sceneId:id,statements:[{id:"camera_cue_old",kind:"direction",command:"camera",summary:"action=move x=5 zoom=1.3 duration=800ms"},{id:"line",kind:"narration",textId:"words",text:"当前片段"},{id:"end",kind:"end",endingName:"完成"}]}}};}
it("validates independent stage data and portable scripts, rejects geometry, invalid times and unsafe shapes",()=>{
  for(const p of STAGE_EFFECT_STARTERS){expect(validStageEffect(p.settings)).toBe(true);expect(stageEffectError(stageEffectParameters(p.settings))).toBeUndefined();expect(readStageEffect(stageEffectParameters(p.settings))).toEqual(p.settings);}
  for(const p of [{...rain,layer:5},{...rain,seed:.5},{...rain,opacity:NaN},{...rain,fade:rain.duration},{...rain,color:"red"},{...rain,extra:1},{...rain,kind:"flash",duration:500,fade:100}])expect(validStageEffect(p)).toBe(false);
  expect(stageEffectError({...stageEffectParameters(rain),x:"15"})).toBeTruthy();expect(stageEffectError({action:"effect"})).toBeTruthy();expect(stageEffectError({...stageEffectParameters(rain),effectLoop:"yes"})).toBeTruthy();
});
it("computes finite fades and gentle flash envelopes, retains loops and uses seeded particles without game randomness",()=>{
  const p={...rain,loop:false,duration:2000,fade:400,opacity:80};expect(stageEffectOpacity(p,0)).toBe(0);expect(stageEffectOpacity(p,200)).toBeCloseTo(.4);expect(stageEffectOpacity(p,1000)).toBe(.8);expect(stageEffectOpacity(p,2000)).toBe(0);
  expect(stageEffectOpacity({...p,loop:true},10000)).toBe(.8);expect(stageEffectOpacity({...p,kind:"flash"},1000)).toBe(.8);expect(stageEffectOpacity({...p,kind:"flash"},1000,true)).toBe(0);expect(stageEffectOpacity(p,1000,true)).toBe(.8);
  expect(stageEffectParticle(5,3)).toEqual(stageEffectParticle(5,3));expect(stageEffectParticle(6,3)).not.toEqual(stageEffectParticle(5,3));
});
it("inserts and updates one undoable layer while keeping camera and other layers intact, then saves and reopens",()=>{
  const p=fixture(),session=createStudioSessionFromCanonical(p),scene=session.project.scenes[0]!;
  const changed=reduceStudioSession(session,{type:"p0-batch",commandId:"weather",operations:stageEffectApplication(scene.statements,"line",scene.id,rain,()=>"stage_effect_cue_1")});expect(changed.notice.tone).not.toBe("error");
  const rows=changed.project.scenes[0]!.statements;expect(stageEffectContext(rows,"line",1)?.settings).toEqual(rain);expect(cameraContext(rows,"line")?.settings.zoom).toBe(1.3);expect(stageEffectApplication(rows,"line",scene.id,{...rain,opacity:40},()=>"unused")).toMatchObject([{kind:"update",statementId:"stage_effect_cue_1"}]);
  expect(reduceStudioSession(changed,{type:"undo"}).project).toEqual(session.project);
  const saved=loadProject(saveProject(writeStageEffectPresets(projectCanonicalWithStory(p,changed.project),[{name:"窗外细雨",settings:rain}])));expect(readStageEffectPresets(saved)[0]?.settings).toEqual(rain);expect(compileProject(saved).diagnostics.filter(d=>d.severity==="error")).toEqual([]);
});
it("runs four independent layer channels, stops only the addressed layer, and leaves camera composition unchanged",()=>{
  const p=fixture(),id=p.manifest.entrySceneId,rows=p.scripts[id]!.statements;const project={...p,scripts:{[id]:{...p.scripts[id]!,statements:[rows[0]!,...([1,2,3,4] as const).map(layer=>cue(`fx_${layer}`,{...rain,layer})),rows[1]!,cue("stop_two",{...rain,layer:2,enabled:false}),{id:"next",kind:"narration",textId:"next_words",text:"第二句"},rows[2]!]}}};
  expect(compileProject(project).diagnostics.filter(d=>d.severity==="error")).toEqual([]);let core=dispatchPlayerCoreIntentV1(createPlayerCore(project),project,{kind:"primary"});let snapshot=createPlayerCoreSnapshotV1(core);const stage=derivePlayerStagePresentationV1(snapshot);expect(stage.stageEffects.map(c=>c.settings.layer)).toEqual([1,2,3,4]);expect(stage.cameraTransform).toContain("scale(1.3)");expect(new Set(snapshot.effects.active.filter(e=>e.kind==="camera.effect").map(e=>e.channel)).size).toBe(4);
  core=dispatchPlayerCoreIntentV1(core,project,{kind:"primary"});snapshot=createPlayerCoreSnapshotV1(core);expect(derivePlayerStagePresentationV1(snapshot).stageEffects.filter(c=>c.settings.enabled).map(c=>c.settings.layer)).toEqual([1,3,4]);expect(derivePlayerStagePresentationV1(snapshot).cameraTransform).toBe(stage.cameraTransform);
  const plan=derivePreviewStagePlan(project.scripts[id]!.statements as readonly StoryStatement[],7);expect(plan.stageEffects?.filter(c=>c.settings.enabled).map(c=>c.settings.layer)).toEqual([1,3,4]);expect(plan.camera?.zoom).toBe(1.3);
});
it("borrows only chosen dimensions, keeps the destination layer and builds a silent static scene reference",()=>{
  const preset={name:"雨幕",settings:rain},current={...base,enabled:true,layer:3 as const,kind:"snow" as const,color:"#ffffff",duration:8000,fade:1000};
  expect(reuseStageEffect(current,preset,"timing")).toMatchObject({layer:3,kind:"snow",color:"#ffffff",duration:2200,fade:400});expect(reuseStageEffect(current,preset,"all").layer).toBe(3);expect(reuseStageEffect(current,preset,"color")).toMatchObject({kind:"snow",duration:8000,color:rain.color});
  const p=fixture(),rows=createStudioSessionFromCanonical(p).project.scenes[0]!.statements,preview=stageEffectPreviewProject(p,[rows[0]!,cue("weather",rain),rows[1]!,rows[2]!],"line")!;expect(preview.scripts[p.manifest.entrySceneId]!.statements.some(r=>r.command==="audio")).toBe(false);expect(compileProject(preview).diagnostics.filter(d=>d.severity==="error")).toEqual([]);
});
