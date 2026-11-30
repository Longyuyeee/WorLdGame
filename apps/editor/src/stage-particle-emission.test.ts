import {expect,it} from "vitest";
import {DEFAULT_STAGE_EFFECT as base,createStageParticleSampler,stageParticlePosition,stageParticleCount,stageEffectLength,stageEffectRepeats,stageEffectOpacity,stageEffectError,stageEffectParameters,readStageEffect,validStageEffect,type StageEffectSettings} from "@world-studio/story-core";
import {createProjectTemplate,loadProject,saveProject} from "@world-studio/project-domain";
import {compileProject} from "@world-studio/project-compiler";
import {createPlayerCore,createPlayerCoreSnapshotV1,dispatchPlayerCoreIntentV1} from "@world-studio/player-core";
import {derivePlayerStagePresentationV1} from "../../player-shell/src/player-presentation-adapter";
import {reuseStageEffect,readStageEffectPresets,writeStageEffectPresets} from "./stage-effect-authoring";
import {PARTICLE_EMISSION_STARTERS} from "./stage-particle-emission";
import {describeDirection} from "./direction-description";
import {createAssetIndex} from "@world-studio/project-persistence";
const settings=(extra:Partial<StageEffectSettings>={}):StageEffectSettings=>({...base,enabled:true,kind:"snow",fade:0,duration:2000,particleMotion:"custom",particleEmission:"continuous",particleRate:4,particleMaxAlive:12,particleTravelDuration:1000,particleSpeedMin:100,particleSpeedMax:100,particlePrewarm:false,...extra});
const alive=(p:StageEffectSettings,t:number)=>{const sample=createStageParticleSampler(p);return Array.from({length:stageParticleCount(p)},(_,i)=>sample(i,t)).filter(p=>p.opacity>0);};
it("validates strict schedule parameters, integer counts and opt-in legacy compatibility",()=>{
 const fx=settings();expect(readStageEffect(stageEffectParameters(fx))).toEqual(fx);expect(validStageEffect(fx)).toBe(true);
 const label=(p:StageEffectSettings)=>describeDirection({id:"fx",kind:"direction",command:"camera",summary:Object.entries(stageEffectParameters(p)).map(([k,v])=>`${k}=${v}`).join(" ")},createAssetIndex());
 expect(label({...fx,particleEmission:"burst",loop:true})).toContain("单次爆发 · 24个粒子");expect(label({...fx,particleEmission:"burst",loop:true})).not.toContain("循环");expect(label({...fx,loop:false,particleEnd:"drain"})).toContain("2000ms · 自然飘完");
 expect(validStageEffect({...fx,particleEmission:"burst",duration:100,loop:false,fadeIn:200,fadeOut:200})).toBe(true);expect(validStageEffect({...fx,particleEmission:"burst",loop:true,fadeIn:900,fadeOut:900})).toBe(false);expect(validStageEffect({...fx,loop:false,particleEnd:"drain",fadeIn:1400,fadeOut:1400})).toBe(true);
 for(const bad of [{particleRate:0},{particleRate:61},{particleBurstCount:1.5},{particleMaxAlive:121},{particlePrewarm:"oops"},{particleEmission:"repeat"},{particleEnd:"fade"}])expect(stageEffectError(stageEffectParameters({...fx,...bad} as StageEffectSettings))).toBeTruthy();
 for(const preset of PARTICLE_EMISSION_STARTERS)expect(validStageEffect({...fx,...preset.settings})).toBe(true);
 const old={...fx,particleEmission:"legacy" as const},latent={...old,particleRate:60,particleMaxAlive:120,particleBurstCount:99,particlePrewarm:true,particleEnd:"cut" as const};expect(stageParticlePosition(old,0,1100)).toEqual(stageParticlePosition(latent,0,1100));expect(stageParticleCount(old)).toBe(Math.ceil(old.amount*.6));
 expect(stageParticlePosition({...fx,particleMotion:"legacy"},0,1100)).toEqual(stageParticlePosition({...latent,particleMotion:"legacy"},0,1100));
});
it("starts empty, emits at the chosen rate, prewarms independently and keeps a bounded deterministic pool",()=>{
 const fx=settings({delay:200}),sample=createStageParticleSampler(fx);expect(alive(fx,199)).toHaveLength(0);expect(alive(fx,200)).toHaveLength(0);expect(alive(fx,325)).toHaveLength(1);expect(alive(fx,575)).toHaveLength(2);expect(alive(fx,1075)).toHaveLength(4);
 expect(alive({...fx,particlePrewarm:true},200)).toHaveLength(3);
 const capped={...fx,particleRate:60,particleMaxAlive:3,particleTravelDuration:10000};expect(stageParticleCount(capped)).toBe(3);expect(alive(capped,1305)).toHaveLength(3);
 const before=sample(0,925);sample(0,90000);expect(sample(0,925)).toEqual(before);expect(createStageParticleSampler(fx)(0,925)).toEqual(before);expect(createStageParticleSampler({...fx,amount:99})(0,925)).toEqual(before);
});
it("bursts only once even with looping enabled and follows actual age through wind, rotation and delay",()=>{
 const fx=settings({particleEmission:"burst",particleBurstCount:36,loop:true,delay:500,particleWindEnabled:true,particleWindX:2,particleRotationEnabled:true,particleSpinMin:10,particleSpinMax:10});expect(stageParticleCount(fx)).toBe(36);expect(stageEffectRepeats(fx)).toBe(false);expect(stageEffectLength(fx)).toBe(1500);expect(alive(fx,499)).toHaveLength(0);expect(alive(fx,1000)).toHaveLength(36);expect(alive(fx,1500)).toHaveLength(0);expect(alive(fx,5000)).toHaveLength(0);expect(stageEffectOpacity(fx,1500)).toBe(0);
 const p=stageParticlePosition(fx,0,1000),plain=stageParticlePosition({...fx,particleWindEnabled:false,particleRotationEnabled:false},0,1000);expect(p.phase).toBe(.5);expect(p.x-plain.x).toBeCloseTo(10);expect(p.rotation-plain.rotation).toBeCloseTo(5);
});
it("stops births at the finite duration, drains existing particles or cuts them, and reserves a safe slow-life tail",()=>{
 const fx=settings({loop:false,particleEnd:"drain"});expect(stageEffectLength(fx)).toBe(3000);expect(alive(fx,2125)).toHaveLength(3);expect(alive(fx,2625)).toHaveLength(1);expect(alive(fx,2875)).toHaveLength(0);expect(stageEffectOpacity(fx,2125)).toBe(base.opacity/100);
 const cut={...fx,particleEnd:"cut" as const};expect(stageEffectLength(cut)).toBe(2000);expect(alive(cut,2000)).toHaveLength(0);expect(stageEffectOpacity(cut,2000)).toBe(0);
 expect(stageEffectLength({...fx,particleSpeedMin:50})).toBe(4000);expect(stageEffectLength({...fx,loop:true})).toBe(2000);expect(stageEffectLength({...fx,kind:"tint"})).toBe(2000);
});
it("persists the schedule through script, project and runtime, while reusing only emission fields",()=>{
 const fx=settings({particleEmission:"burst",particleBurstCount:36}),p=createProjectTemplate("一阵花瓣","018f08d8-71a1-7bc2-a627-2f4a843ee150"),sceneId=p.manifest.entrySceneId,raw=Object.entries(stageEffectParameters(fx)).map(([k,v])=>`${k}=${v}`).join(" "),project={...p,scripts:{[sceneId]:{schemaVersion:1 as const,sceneId,statements:[{id:"fx",kind:"direction",command:"camera",summary:raw},{id:"line",kind:"narration",textId:"words",text:"花瓣飘过"},{id:"end",kind:"end",endingName:"完成"}]}}};
 const saved=loadProject(saveProject(writeStageEffectPresets(project,[{name:"一阵花瓣",settings:fx}])));expect(readStageEffectPresets(saved)[0]?.settings).toEqual(fx);expect(compileProject(saved).diagnostics.filter(d=>d.severity==="error")).toEqual([]);const core=dispatchPlayerCoreIntentV1(createPlayerCore(saved),saved,{kind:"primary"});expect(derivePlayerStagePresentationV1(createPlayerCoreSnapshotV1(core)).stageEffects[0]?.settings).toEqual(fx);
 const target=settings({layer:3,kind:"fog",duration:6500,delay:900,loop:false,textureAssetId:"own",particleWindX:-8,emitterX:12,particleMotion:"legacy"}),reused=reuseStageEffect(target,{name:"借用",settings:fx},"particleEmission");expect(reused).toMatchObject({particleEmission:"burst",particleBurstCount:36,particleMotion:"legacy",layer:3,kind:"fog",duration:6500,delay:900,loop:false,textureAssetId:"own",particleWindX:-8,emitterX:12});expect(reuseStageEffect(fx,{name:"旧方案",settings:base},"all")).toMatchObject({particleEmission:"legacy",particlePrewarm:false});
});
