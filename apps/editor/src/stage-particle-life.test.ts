import {expect,it} from "vitest";
import {DEFAULT_STAGE_EFFECT as base,stageEffectParameters,readStageEffect,stageEffectError,validStageEffect,createStageParticleLifeSampler,stageParticleLifeCurve,createStageParticleSampler,stageParticlePosition,type StageEffectSettings} from "@world-studio/story-core";
import {createProjectTemplate,saveProject,loadProject} from "@world-studio/project-domain";
import {compileProject} from "@world-studio/project-compiler";
import {createPlayerCore,createPlayerCoreSnapshotV1,dispatchPlayerCoreIntentV1} from "@world-studio/player-core";
import {derivePlayerStagePresentationV1} from "../../player-shell/src/player-presentation-adapter";
import {PARTICLE_LIFE_STARTERS} from "./stage-particle-life";
import {readStageEffectPresets,reuseStageEffect,writeStageEffectPresets} from "./stage-effect-authoring";
const settings=(extra:Partial<StageEffectSettings>={}):StageEffectSettings=>({...base,enabled:true,kind:"snow",fade:0,particleMotion:"custom",particleEmission:"burst",particleBurstCount:24,particleTravelDuration:1000,particleSpeedMin:100,particleSpeedMax:100,...extra});
const combined=settings({...PARTICLE_LIFE_STARTERS.size[0]!.settings,...PARTICLE_LIFE_STARTERS.opacity[0]!.settings,...PARTICLE_LIFE_STARTERS.color[0]!.settings});
it("validates life numbers, colors, easing and strict flags while accepting all editable starters",()=>{
 expect(readStageEffect(stageEffectParameters(combined))).toEqual(combined);expect(stageEffectError(stageEffectParameters(combined))).toBeUndefined();
 for(const starters of Object.values(PARTICLE_LIFE_STARTERS))for(const preset of starters)expect(validStageEffect({...settings(),...preset.settings})).toBe(true);
 for(const bad of [{particleSizeStart:-1},{particleSizeEnd:301},{particleSizeMidAt:0},{particleOpacityMid:101},{particleColorMidAt:100},{particleColorStart:"red"},{particleColorEnd:"#fff"},{particleColorLifeEasing:"bounce"},{particleColorMode:"screen"},{particleOpacityLifeEnabled:"false"}])expect(validStageEffect({...combined,...bad})).toBe(false);
 expect(stageEffectError({...stageEffectParameters(combined),effectParticleSizeLifeEnabled:"no"})).toMatch(/true/u);
});
it("interpolates authored middle points and per-segment easing with exact independent scale, opacity and RGB results",()=>{
 const sample=createStageParticleLifeSampler({...settings(),particleSizeLifeEnabled:true,particleSizeStart:0,particleSizeMid:200,particleSizeEnd:100,particleSizeMidAt:50,particleSizeLifeEasing:"ease-in",particleOpacityLifeEnabled:true,particleOpacityStart:0,particleOpacityMid:80,particleOpacityEnd:20,particleOpacityMidAt:25,particleColorLifeEnabled:true,particleColorStart:"#000000",particleColorMid:"#ff8040",particleColorEnd:"#ffffff",particleColorMidAt:50,particleColorMode:"replace"});
 expect(sample(0)).toMatchObject({scale:0,opacity:0,color:"#000000"});expect(sample(.25)).toMatchObject({scale:.5,opacity:.8,color:"#804020"});expect(sample(.5)).toMatchObject({scale:2,color:"#ff8040"});expect(sample(1)).toMatchObject({scale:1,opacity:.2,color:"#ffffff"});expect(sample(-10)).toEqual(sample(0));expect(sample(2)).toEqual(sample(1));
 expect(sample(.25).colorMatrix).toBe("0 0 0 0 0.501961 0 0 0 0 0.25098 0 0 0 0 0.12549 0 0 0 1 0");const tint=createStageParticleLifeSampler({...settings(),particleColorLifeEnabled:true,particleColorStart:"#804020",particleColorMid:"#804020",particleColorEnd:"#804020"})(.5);expect(tint.colorMatrix).toBe("0.501961 0 0 0 0 0 0.25098 0 0 0 0 0 0.12549 0 0 0 0 0 1 0");
 expect(stageParticleLifeCurve(.25,0,100,0,50,"ease-out")).toBe(75);expect(stageParticleLifeCurve(.25,0,100,0,50,"ease-in-out")).toBe(50);
});
it("uses each particle's real age without changing motion, preserves latent values and restores exact original fades",()=>{
 const plain=settings({particleSpeedMin:50,particleSpeedMax:140,particleWindEnabled:true,particleWindX:3}),fx={...plain,...PARTICLE_LIFE_STARTERS.size[0]!.settings,...PARTICLE_LIFE_STARTERS.opacity[0]!.settings,...PARTICLE_LIFE_STARTERS.color[1]!.settings},sample=createStageParticleSampler(fx),life=createStageParticleLifeSampler(fx);
 for(const i of [0,7,23]){const old=stageParticlePosition(plain,i,400),now=sample(i,400),l=life(now.phase);expect(now).toMatchObject({x:old.x,y:old.y,rotation:old.rotation,phase:old.phase,color:l.color,opacity:l.opacity});expect(now.size).toBeCloseTo(old.size*l.scale);}
 const latent={...fx,particleSizeLifeEnabled:false,particleOpacityLifeEnabled:false,particleColorLifeEnabled:false};expect(stageParticlePosition(latent,0,400)).toEqual(stageParticlePosition(plain,0,400));expect(stageParticlePosition({...fx,particleMotion:"legacy"},0,400)).toEqual(stageParticlePosition({...plain,particleMotion:"legacy"},0,400));
 expect(createStageParticleLifeSampler({color:"#ffffff"})(.04).opacity).toBe(.5);const before=sample(0,400);sample(0,99000);expect(sample(0,400)).toEqual(before);
});
it("persists editable curves into script, project and runtime and independently borrows each life dimension",()=>{
 const p=createProjectTemplate("光尘变化","018f08d8-71a1-7bc2-a627-2f4a843ee150"),sceneId=p.manifest.entrySceneId,raw=Object.entries(stageEffectParameters(combined)).map(([k,v])=>`${k}=${v}`).join(" "),project={...p,scripts:{[sceneId]:{schemaVersion:1 as const,sceneId,statements:[{id:"fx",kind:"direction",command:"camera",summary:raw},{id:"line",kind:"narration",textId:"words",text:"光点渐渐消散"},{id:"end",kind:"end",endingName:"完成"}]}}};
 const saved=loadProject(saveProject(writeStageEffectPresets(project,[{name:"光尘变化",settings:combined}])));expect(readStageEffectPresets(saved)[0]?.settings).toEqual(combined);expect(compileProject(saved).diagnostics.filter(d=>d.severity==="error")).toEqual([]);const core=dispatchPlayerCoreIntentV1(createPlayerCore(saved),saved,{kind:"primary"});expect(derivePlayerStagePresentationV1(createPlayerCoreSnapshotV1(core)).stageEffects[0]?.settings).toEqual(combined);
 const target=settings({layer:3,kind:"fog",textureAssetId:"own",particleWindX:-6,particleSizeStart:42,particleOpacityMid:33,particleColorStart:"#123456"}),preset={name:"光尘变化",settings:combined};
 expect(reuseStageEffect(target,preset,"particleSizeLife")).toMatchObject({particleSizeStart:0,particleSizeMid:130,particleOpacityMid:33,particleColorStart:"#123456",layer:3,textureAssetId:"own",particleWindX:-6});
 expect(reuseStageEffect(target,preset,"particleOpacityLife")).toMatchObject({particleOpacityLifeEnabled:true,particleOpacityMid:100,particleSizeStart:42,particleColorStart:"#123456"});
 expect(reuseStageEffect(target,preset,"particleColorLife")).toMatchObject({particleColorLifeEnabled:true,particleColorStart:"#fff6ba",particleSizeStart:42,particleOpacityMid:33});
 expect(reuseStageEffect(target,preset,"particleLife")).toMatchObject({particleSizeLifeEnabled:true,particleOpacityLifeEnabled:true,particleColorLifeEnabled:true,textureAssetId:"own",particleWindX:-6});expect(reuseStageEffect(combined,{name:"旧方案",settings:base},"all")).toMatchObject({particleSizeLifeEnabled:false,particleOpacityLifeEnabled:false,particleColorLifeEnabled:false});
});
