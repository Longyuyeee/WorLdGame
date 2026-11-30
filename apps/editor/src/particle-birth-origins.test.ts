import {expect,it} from "vitest";
import {createStageParticleBirthOrigins,createStageParticleSampler,DEFAULT_STAGE_EFFECT,readStageEffect,stageEffectParameters,validStageEffect,stageParticleSettings,type StageEffectSettings} from "@world-studio/story-core";
import {PARTICLE_TRAIL_STARTERS,particleTrailStarter,particleSpaceError} from "./stage-particle-space";
import {stageEffectForm,parseStageEffectForm} from "./stage-effect-form";
import {reuseStageEffect} from "./stage-effect-authoring";
const origin=(x:number,visible=true)=>({x,y:40,visible});
it("captures each birth once, interpolates observed emitter travel, and keeps invisible births suppressed after re-entry",()=>{
 const t=createStageParticleBirthOrigins();let sample=t.frame(0,origin(0));expect(sample(0,0,true)).toEqual(origin(0));sample=t.frame(100,origin(100));expect(sample(0,0,true)).toEqual(origin(0));expect(sample(1,50,true)).toEqual(origin(50));
 sample=t.frame(200,origin(0,false));expect(sample(0,0,true)).toEqual(origin(0));expect(sample(2,150,true)).toEqual(origin(100));sample=t.frame(300,origin(0,false));expect(sample(3,250,true).visible).toBe(false);sample=t.frame(400,origin(200));expect(sample(3,250,true).visible).toBe(false);expect(sample(4,350,true).visible).toBe(false);expect(sample(5,400,true)).toEqual(origin(200));
});
it("recycles visible slots, drops ended particles, resets on rewind or replay, and anchors prewarm at the first observed placement",()=>{
 const t=createStageParticleBirthOrigins();let sample=t.frame(500,origin(10));expect(sample(0,-100,true)).toEqual(origin(10));sample=t.frame(600,origin(20));expect(sample(0,550,true)).toEqual(origin(15));expect(sample(0,550,false).visible).toBe(false);expect(sample(0,550,true)).toEqual(origin(15));sample=t.frame(200,origin(80));expect(sample(0,100,true)).toEqual(origin(80));t.reset();expect(t.frame(200,origin(90))(0,100,true)).toEqual(origin(90));
});
it("reports stable births independently of transparent life phases and handles continuous, prewarm, burst and legacy cycles",()=>{
 const p:StageEffectSettings={...DEFAULT_STAGE_EFFECT,enabled:true,kind:"snow",fade:0,particleMotion:"custom",particleEmission:"continuous",particleRate:4,particleMaxAlive:8,particleTravelDuration:2000,particleSpeedMin:100,particleSpeedMax:100,delay:100};
 const sample=createStageParticleSampler(p);expect(sample(0,100)).toMatchObject({alive:true,birth:100,opacity:0});expect(sample(1,300).alive).toBe(false);expect(sample(1,400)).toMatchObject({alive:true,birth:350});expect(sample(0,2200).birth).toBe(2100);expect(sample(7,200).alive).toBe(false);expect(createStageParticleSampler({...p,particlePrewarm:true})(7,200)).toMatchObject({alive:true,birth:-150});
 expect(createStageParticleSampler({...p,particleEmission:"burst"})(3,500)).toMatchObject({alive:true,birth:100});const legacy=createStageParticleSampler({...p,particleEmission:"legacy"});const first=legacy(0,200),later=legacy(0,2200);expect(later.birth-first.birth).toBeCloseTo(2000);expect(first.birth).toBeLessThanOrEqual(200);
});
it("validates and normalizes simulation space, preserves unrelated fields in trail starters and supports policy-only reuse",()=>{
 const base={...DEFAULT_STAGE_EFFECT,enabled:true,kind:"snow" as const,particleMotion:"custom" as const,particleSpace:"actor" as const,particleTargetSlot:"hero",particleSimulationSpace:"world" as const,textureAssetId:"petal",particleSpinLifeEnabled:true,particleSpinStart:-90,particleWindEnabled:true};
 expect(validStageEffect(base)).toBe(true);expect(readStageEffect(stageEffectParameters(base))).toEqual(base);expect(stageParticleSettings(DEFAULT_STAGE_EFFECT).particleSimulationSpace).toBe("local");expect(validStageEffect({...base,particleSpace:"stage",particleSimulationSpace:"screen"})).toBe(false);expect(particleSpaceError({...stageEffectForm(base),particleSimulationSpace:"bad" as "world"})).toBe(true);
 for(const starter of PARTICLE_TRAIL_STARTERS){const value=parseStageEffectForm(particleTrailStarter(stageEffectForm(base),starter.name,[{slot:"hero",x:20,y:80}]));expect(value).toMatchObject({particleSimulationSpace:starter.space,particleEmission:"continuous",textureAssetId:"petal",particleSpinLifeEnabled:true,particleSpinStart:-90,particleWindEnabled:false});expect(validStageEffect(value)).toBe(true);}
 const current={...base,particleSimulationSpace:"local" as const,particleTargetSlot:"partner",emitterWidth:77,particleTargetOffsetX:15};expect(reuseStageEffect(current,{name:"拖尾",settings:base},"particleSimulation")).toEqual({...current,particleSimulationSpace:"world"});expect(reuseStageEffect(base,{name:"旧方案",settings:DEFAULT_STAGE_EFFECT},"particleSimulation").particleSimulationSpace).toBe("local");
});
