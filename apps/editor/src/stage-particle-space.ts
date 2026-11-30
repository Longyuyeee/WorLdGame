import {validStageParticleSlot,type StageParticleTarget} from "@world-studio/story-core";
import type {StageEffectForm} from "./stage-effect-form";
export const PARTICLE_SPACE_STARTERS=[
 {name:"站位微光",icon:"✦",x:0,y:0,width:14,height:8},
 {name:"上方飘光",icon:"✧",x:0,y:-24,width:20,height:10},
 {name:"左侧火花",icon:"↗",x:-10,y:-14,width:8,height:16},
 {name:"两侧微尘",icon:"⋆",x:0,y:-12,width:36,height:36}
] as const;
export const PARTICLE_TRAIL_STARTERS=[
 {name:"随行光团",icon:"✦",space:"local",x:0,y:-15,width:16,height:24,rate:10,life:3600,direction:180,distance:8},
 {name:"脚边留光",icon:"⋆",space:"world",x:0,y:0,width:12,height:4,rate:16,life:2400,direction:180,distance:3},
 {name:"移动飘带",icon:"〰",space:"world",x:0,y:-18,width:8,height:10,rate:24,life:3200,direction:180,distance:20}
] as const;
export function particleSpaceError(form:StageEffectForm){
 const validOffset=(k:"particleTargetOffsetX"|"particleTargetOffsetY")=>{const raw=form[k],n=raw.trim()?Number(raw):NaN;return Number.isFinite(n)&&n>=-100&&n<=100;};
 return !["local","world"].includes(form.particleSimulationSpace??"")||!["stage","actor"].includes(form.particleSpace??"")||!validOffset("particleTargetOffsetX")||!validOffset("particleTargetOffsetY")||!!form.particleTargetSlot&&!validStageParticleSlot(form.particleTargetSlot)||form.particleSpace==="actor"&&!validStageParticleSlot(form.particleTargetSlot);
}
export function particleTrailStarter(form:StageEffectForm,name:string,targets:readonly StageParticleTarget[]){
 const p=PARTICLE_TRAIL_STARTERS.find(s=>s.name===name),slot=form.particleTargetSlot||targets[0]?.slot;
 if(!p||!validStageParticleSlot(slot))return form;
 return {...form,particleMotion:"custom" as const,particleSpace:"actor" as const,particleSimulationSpace:p.space,particleTargetSlot:slot,particleTargetOffsetX:String(p.x),particleTargetOffsetY:String(p.y),emitterWidth:String(p.width),emitterHeight:String(p.height),particleEmission:"continuous" as const,particleRate:String(p.rate),particleMaxAlive:"90",particlePrewarm:false,particleEnd:"drain" as const,particleTravelDuration:String(p.life),particleDirection:String(p.direction),particleDistance:String(p.distance),particleSpeedMin:"100",particleSpeedMax:"100",particleSwayEnabled:false,particleWindEnabled:false};
}
export function particleSpaceStarter(form:StageEffectForm,name:string,targets:readonly StageParticleTarget[]){
 const p=PARTICLE_SPACE_STARTERS.find(s=>s.name===name),slot=form.particleTargetSlot||targets[0]?.slot;
 if(!p||!validStageParticleSlot(slot))return form;
 return {...form,particleSpace:"actor" as const,particleTargetSlot:slot,particleTargetOffsetX:String(p.x),particleTargetOffsetY:String(p.y),emitterWidth:String(p.width),emitterHeight:String(p.height)};
}
