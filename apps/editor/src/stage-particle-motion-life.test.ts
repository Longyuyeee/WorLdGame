import {expect,it} from "vitest";
import {DEFAULT_STAGE_EFFECT as base,createStageParticleLifeIntegral,readStageParticleLifeCurve,stageParticleLifePoints,createStageParticleSampler,stageEffectLength,stageEffectParameters,readStageEffect,validStageEffect,type StageEffectSettings} from "@world-studio/story-core";
import {createProjectTemplate,saveProject,loadProject} from "@world-studio/project-domain";
import {compileProject} from "@world-studio/project-compiler";
import {createPlayerCore,createPlayerCoreSnapshotV1,dispatchPlayerCoreIntentV1} from "@world-studio/player-core";
import {derivePlayerStagePresentationV1} from "../../player-shell/src/player-presentation-adapter";
import {reuseStageEffect,readStageEffectPresets,writeStageEffectPresets} from "./stage-effect-authoring";
import {stageEffectForm,parseStageEffectForm} from "./stage-effect-form";
import {borrowParticleLifeStage,addParticleLifePoint} from "./particle-life-multi";
const fx:StageEffectSettings={...base,enabled:true,kind:"snow",fade:0,particleMotion:"custom",particleEmission:"burst",particleTravelDuration:1000,particleSpeedMin:100,particleSpeedMax:100,particleDirection:90,particleDistance:100,particleRotationEnabled:true,particleAlignDirection:false,particleSpinMin:18,particleSpinMax:18,particleSpeedLifeEnabled:true,particleSpeedCurveMode:"multi",particleSpeedCurve:"0,0,linear/100,200,linear",particleSpinLifeEnabled:true,particleSpinCurveMode:"multi",particleSpinCurve:"0,-120,linear/100,120,linear"};
it("integrates every easing exactly, including signed reversals, holds and nonuniform segment lengths",()=>{
 const expected={linear:.5,"ease-in":1/3,"ease-out":2/3,"ease-in-out":.5,hold:0};
 for(const [easing,area] of Object.entries(expected)){const integral=createStageParticleLifeIntegral(readStageParticleLifeCurve(`0,0,${easing}/100,1,linear`,"speed")!);expect(integral(1)).toBeCloseTo(area,12);expect(integral(-1)).toBe(0);expect(integral(2)).toBeCloseTo(area,12);}
 const hold=createStageParticleLifeIntegral(readStageParticleLifeCurve("0,100,hold/25,0,hold/75,200,linear/100,200,linear","speed")!);expect(hold(.25)).toBe(25);expect(hold(.74)).toBe(25);expect(hold(.75)).toBe(25);expect(hold(1)).toBe(75);
 const signed=createStageParticleLifeIntegral(stageParticleLifePoints(fx,"spin"));expect(signed(.25)).toBeCloseTo(-22.5);expect(signed(.5)).toBe(-30);expect(signed(.75)).toBe(-22.5);expect(signed(1)).toBe(0);
 const three=createStageParticleLifeIntegral(stageParticleLifePoints({...fx,particleSpeedCurveMode:"three",particleSpeedStart:0,particleSpeedMid:100,particleSpeedEnd:200,particleSpeedMidAt:20},"speed"));expect(three(.2)).toBe(10);expect(three(1)).toBe(130);
});
it("accumulates movement and angular velocity continuously without changing life duration or depending on frame/seek order",()=>{
 const sample=createStageParticleSampler(fx),origin=sample(0,0),a=sample(0,250),b=sample(0,500);expect(a.x-origin.x).toBeCloseTo(562.5*.0625);expect(b.x-origin.x).toBeCloseTo(562.5*.25);expect(a.rotation).toBe(-22.5);expect(b.rotation).toBe(-30);expect(a.phase).toBe(.25);expect(a.speed).toBe(.5);expect(stageEffectLength(fx)).toBe(stageEffectLength({...fx,particleSpeedLifeEnabled:false}));
 sample(0,90000);expect(sample(0,250)).toEqual(a);expect(sample(0,99999,.25)).toEqual(a);
 const stop=createStageParticleSampler({...fx,particleSpeedCurve:"0,100,hold/25,0,hold/75,200,linear/100,200,linear"});expect(stop(0,300).x).toBe(stop(0,700).x);expect(Math.abs(stop(0,750.001).x-stop(0,749.999).x)).toBeLessThan(.01);
 const random={...fx,particleSpeedMin:50,particleSpeedMax:140};for(const i of [0,7,23]){const plain=createStageParticleSampler({...random,particleSpeedLifeEnabled:false,particleSpinLifeEnabled:false})(i,0,.5),now=createStageParticleSampler(random)(i,0,.5),zero=createStageParticleSampler(random)(i,0,0),lifeSeconds=1/plain.speed;expect(now.x-zero.x).toBeCloseTo((plain.x-zero.x)/2);expect(now.rotation).toBeCloseTo(-30*lifeSeconds);}
});
it("retains disabled values, restores exact old movement and spin, and rejects malformed latent or signed curves",()=>{
 const plain={...fx,particleSpeedLifeEnabled:false,particleSpinLifeEnabled:false},old={...plain,particleSpeedCurveMode:"three" as const,particleSpeedCurve:"",particleSpeedStart:100,particleSpinCurveMode:"three" as const,particleSpinCurve:"",particleSpinStart:0};expect(createStageParticleSampler(plain)(2,400)).toEqual(createStageParticleSampler(old)(2,400));expect(createStageParticleSampler({...fx,particleMotion:"legacy"})(2,400)).toEqual(createStageParticleSampler({...old,particleMotion:"legacy"})(2,400));
 expect(readStageEffect(stageEffectParameters(fx))).toEqual(fx);expect(parseStageEffectForm(stageEffectForm(fx))).toMatchObject(fx);
 for(const patch of [{particleSpeedStart:-1},{particleSpeedEnd:301},{particleSpinStart:-721},{particleSpinEnd:721},{particleSpinLifeEnabled:"yes"},{particleSpeedCurve:"0,-1,linear/100,100,linear"},{particleSpinCurve:"0,+1,linear/100,0,linear"},{particleSpinCurveMode:"three",particleSpinCurve:"0,-721,linear/100,0,linear"}])expect(validStageEffect({...fx,...patch})).toBe(false);
 expect(readStageParticleLifeCurve("0,-720,hold/100,720,linear","spin")).toHaveLength(2);
});
it("borrows signed stages and each life dimension independently while preserving master rotation, timing and other curves",()=>{
 const target={...fx,layer:3 as const,particleRotationEnabled:false,particleWindX:7,particleSpeedStart:42,particleSpeedCurveMode:"three" as const,particleSpinCurveMode:"three" as const},preset={name:"运动曲线",settings:fx};
 expect(reuseStageEffect(target,preset,"particleSpeedLife")).toMatchObject({layer:3,particleRotationEnabled:false,particleWindX:7,particleSpeedCurve:fx.particleSpeedCurve,particleSpinCurveMode:"three"});expect(reuseStageEffect(target,preset,"particleSpinLife")).toMatchObject({particleRotationEnabled:false,particleSpeedCurveMode:"three",particleSpeedStart:42,particleSpinCurve:fx.particleSpinCurve});expect(reuseStageEffect(fx,{name:"旧方案",settings:base},"particleLife")).toMatchObject({particleSpeedLifeEnabled:false,particleSpinLifeEnabled:false,particleSpeedCurve:"",particleSpinCurve:""});
 const points=stageParticleLifePoints(fx,"spin"),added=addParticleLifePoint(points,0,"spin");expect(added[1]).toMatchObject({at:50,value:0});const source=readStageParticleLifeCurve("0,360,hold/100,-360,linear","spin")!,borrow=borrowParticleLifeStage(points,source,0,0,"spin","segment");expect(borrow).toEqual([{at:0,value:360,easing:"hold"},{at:100,value:-360,easing:"linear"}]);expect(points[0]?.value).toBe(-120);
});
it("persists both curves through canonical source, project storage, compilation and runtime",()=>{
 const p=createProjectTemplate("速度与旋向","018f08d8-71a1-7bc2-a627-2f4a843ee150"),sceneId=p.manifest.entrySceneId,raw=Object.entries(stageEffectParameters(fx)).map(([k,v])=>`${k}=${v}`).join(" "),project={...p,scripts:{[sceneId]:{schemaVersion:1 as const,sceneId,statements:[{id:"fx",kind:"direction",command:"camera",summary:raw},{id:"line",kind:"narration",textId:"words",text:"花瓣停住，又反向旋转起来。"},{id:"end",kind:"end",endingName:"完成"}]}}};
 const saved=loadProject(saveProject(writeStageEffectPresets(project,[{name:"停顿与反转",settings:fx}])));expect(readStageEffectPresets(saved)[0]?.settings).toEqual(fx);expect(compileProject(saved).diagnostics.filter(d=>d.severity==="error")).toEqual([]);const core=dispatchPlayerCoreIntentV1(createPlayerCore(saved),saved,{kind:"primary"});expect(derivePlayerStagePresentationV1(createPlayerCoreSnapshotV1(core)).stageEffects[0]?.settings).toEqual(fx);
});
