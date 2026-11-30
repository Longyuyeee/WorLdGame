import {expect,it} from "vitest";
import {DEFAULT_STAGE_EFFECT as base,stageEffectParameters,stageEffectError,readStageEffect,validStageEffect,stageParticleSettings,stageParticlePosition,stageEffectEqual,type StageEffectSettings} from "@world-studio/story-core";
import {createProjectTemplate,loadProject,saveProject} from "@world-studio/project-domain";
import {compileProject} from "@world-studio/project-compiler";
import {createPlayerCore,createPlayerCoreSnapshotV1,dispatchPlayerCoreIntentV1} from "@world-studio/player-core";
import {derivePlayerStagePresentationV1} from "../../player-shell/src/player-presentation-adapter";
import {stageEffectApplication,stageEffectContext,STAGE_PARTICLE_STARTERS,reuseStageEffect,writeStageEffectPresets,readStageEffectPresets} from "./stage-effect-authoring";
import {createStudioSessionFromCanonical,reduceStudioSession} from "./studio-session";
import {projectCanonicalWithStory} from "./canonical-project-adapter";
const custom:StageEffectSettings={...base,enabled:true,kind:"snow",particleMotion:"custom",...STAGE_PARTICLE_STARTERS[1]!.settings,particleTravelDuration:6000};
it("round-trips independent particles, validates every starter and rejects inverted or malformed ranges",()=>{
  expect(readStageEffect(stageEffectParameters(custom))).toEqual(custom);expect(stageEffectError({...stageEffectParameters(custom),effectParticleTravelDuration:"6s"})).toBeUndefined();expect(stageEffectEqual(base,{...base,...stageParticleSettings(base)})).toBe(true);
  for(const s of STAGE_PARTICLE_STARTERS)expect(validStageEffect({...custom,...s.settings})).toBe(true);
  for(const bad of [{particleMotion:"guessed"},{particleTravelDuration:0},{particleDirection:181},{particleDistance:301},{emitterX:101},{emitterHeight:0},{particleSizeMin:140,particleSizeMax:100},{particleSpeedMin:200,particleSpeedMax:100},{particleSpeedMax:301},{particleSizeMin:NaN}])expect(validStageEffect({...custom,...bad})).toBe(false);
  expect(stageEffectError({...stageEffectParameters(custom),effectParticleTravelDuration:"6000"})).toBeTruthy();expect(stageEffectError({...stageEffectParameters(custom),effectParticleSizeMin:"160",effectParticleSizeMax:"100"})).toContain("最小值");
});
it("separates particle travel from effect duration, uses full directions and repeats deterministic ranged particles",()=>{
  const p={...custom,particleDirection:0,particleSizeMin:50,particleSizeMax:150,particleSpeedMin:100,particleSpeedMax:100},a=stageParticlePosition(p,0,1000),b=stageParticlePosition({...p,duration:12000,fadeIn:1000,fadeOut:1000},0,1000);expect(a).toEqual(b);
  const before=stageParticlePosition(p,0,0),after=stageParticlePosition(p,0,10);expect(after.x).toBe(before.x);expect(after.y).toBeGreaterThan(before.y);
  const right=stageParticlePosition({...p,particleDirection:90},0,10),rightStart=stageParticlePosition({...p,particleDirection:90},0,0);expect(right.y).toBeCloseTo(rightStart.y);expect(right.x).toBeGreaterThan(rightStart.x);
  const up=stageParticlePosition({...p,particleDirection:180},0,10),upStart=stageParticlePosition({...p,particleDirection:180},0,0);expect(up.y).toBeLessThan(upStart.y);
  const still={...p,particleDistance:0};expect(stageParticlePosition(still,0,0).x).toBe(stageParticlePosition(still,0,2000).x);expect(stageParticlePosition(still,0,0).y).toBe(stageParticlePosition(still,0,2000).y);
  const particles=Array.from({length:60},(_,i)=>stageParticlePosition(p,i,500));expect(particles.every(a=>a.size>=.5&&a.size<=1.5&&a.speed===1&&a.opacity>=0&&a.opacity<=1)).toBe(true);expect(stageParticlePosition(p,3,500)).toEqual(stageParticlePosition(p,3,500));expect(stageParticlePosition({...p,seed:7},3,500)).not.toEqual(stageParticlePosition(p,3,500));
});
it("applies a single undoable change, compiles and reopens the exact motion through native playback and partial reuse",()=>{
  const p=createProjectTemplate("发射器","018f08d8-71a1-7bc2-a627-2f4a843ee150"),id=p.manifest.entrySceneId,project={...p,scripts:{[id]:{schemaVersion:1 as const,sceneId:id,statements:[{id:"line",kind:"narration",textId:"words",text:"花瓣横穿画面"},{id:"end",kind:"end",endingName:"结束"}]}}},session=createStudioSessionFromCanonical(project),scene=session.project.scenes[0]!;
  const changed=reduceStudioSession(session,{type:"p0-batch",commandId:"particles",operations:stageEffectApplication(scene.statements,"line",scene.id,custom,()=>"particle_fx")});expect(changed.notice.tone).not.toBe("error");expect(stageEffectContext(changed.project.scenes[0]!.statements,"line",1)?.settings).toEqual(custom);expect(reduceStudioSession(changed,{type:"undo"}).project).toEqual(session.project);
  const saved=loadProject(saveProject(writeStageEffectPresets(projectCanonicalWithStory(project,changed.project),[{name:"左侧花瓣",settings:custom}])));expect(compileProject(saved).diagnostics.filter(d=>d.severity==="error")).toEqual([]);expect(readStageEffectPresets(saved)[0]?.settings).toEqual(custom);
  const state=dispatchPlayerCoreIntentV1(createPlayerCore(saved),saved,{kind:"primary"});expect(derivePlayerStagePresentationV1(createPlayerCoreSnapshotV1(state)).stageEffects[0]?.settings).toEqual(custom);
  const target={...base,layer:3 as const,kind:"fog" as const,duration:10000,textureAssetId:"own_texture",particleTravelDuration:15000,emitterX:80,particleSizeMin:90,particleSizeMax:110},preset={name:"侧风",settings:custom};expect(reuseStageEffect(target,preset,"particleMotion")).toMatchObject({particleMotion:"custom",particleTravelDuration:6000,emitterX:80,textureAssetId:"own_texture",particleSizeMin:90,duration:10000,layer:3});expect(reuseStageEffect(target,preset,"particleRegion")).toMatchObject({emitterX:0,emitterWidth:4,particleTravelDuration:15000,kind:"fog"});expect(reuseStageEffect(target,preset,"particleVariation")).toMatchObject({particleSizeMin:60,particleSizeMax:140,emitterX:80,particleTravelDuration:15000});expect(reuseStageEffect({...target,particleMotion:"custom"}, {name:"旧方案",settings:base},"all").particleMotion).toBe("legacy");
});
