import { STAGE_PARTICLE_BEHAVIOR_BOUNDS,type StageParticleSettings } from "@world-studio/story-core";
import type { StageEffectForm } from "./stage-effect-form";
export const PARTICLE_ROTATION_STARTERS:readonly {name:string;icon:string;settings:Partial<StageParticleSettings>}[]=[
 {name:"固定朝向",icon:"◇",settings:{particleRotationEnabled:true,particleAlignDirection:false,particleRotation:0,particleRotationMin:0,particleRotationMax:0,particleSpinMin:0,particleSpinMax:0}},
 {name:"轻轻旋转",icon:"↻",settings:{particleRotationEnabled:true,particleAlignDirection:false,particleRotation:0,particleRotationMin:-30,particleRotationMax:30,particleSpinMin:6,particleSpinMax:18}},
 {name:"双向翻卷",icon:"✧",settings:{particleRotationEnabled:true,particleAlignDirection:false,particleRotation:10,particleRotationMin:-180,particleRotationMax:180,particleSpinMin:-90,particleSpinMax:90}},
 {name:"跟随朝向",icon:"➤",settings:{particleRotationEnabled:true,particleAlignDirection:true,particleRotation:0,particleRotationMin:0,particleRotationMax:0,particleSpinMin:0,particleSpinMax:0}}
];
export const PARTICLE_SWAY_STARTERS:readonly {name:string;icon:string;settings:Partial<StageParticleSettings>}[]=[
 {name:"轻柔摇摆",icon:"∿",settings:{particleSwayEnabled:true,particleSwayAmplitude:2,particleSwayPeriod:4800}},
 {name:"花瓣摇曳",icon:"❀",settings:{particleSwayEnabled:true,particleSwayAmplitude:5,particleSwayPeriod:3200}},
 {name:"烟雾涌动",icon:"☁",settings:{particleSwayEnabled:true,particleSwayAmplitude:10,particleSwayPeriod:7000}}
];
export const PARTICLE_WIND_STARTERS:readonly {name:string;icon:string;settings:Partial<StageParticleSettings>}[]=[
 {name:"轻风向右",icon:"→",settings:{particleWindEnabled:true,particleWindX:3,particleWindY:0,particleGust:0,particleGustPeriod:6000}},
 {name:"轻风向左",icon:"←",settings:{particleWindEnabled:true,particleWindX:-3,particleWindY:0,particleGust:0,particleGustPeriod:6000}},
 {name:"向上气流",icon:"↑",settings:{particleWindEnabled:true,particleWindX:0,particleWindY:-3,particleGust:0,particleGustPeriod:6000}},
 {name:"阵风推动",icon:"≋",settings:{particleWindEnabled:true,particleWindX:5,particleWindY:-1,particleGust:65,particleGustPeriod:5000}}
];
export function particleBehaviorForm(form:StageEffectForm,settings:Partial<StageParticleSettings>):StageEffectForm{return {...form,...Object.fromEntries(Object.entries(settings).map(([k,v])=>[k,typeof v==="number"?String(v):v]))};}
export function particleBehaviorErrors(form:StageEffectForm){
 const valid=(key:keyof typeof STAGE_PARTICLE_BEHAVIOR_BOUNDS)=>{const n=form[key].trim()?Number(form[key]):NaN,[min,max]=STAGE_PARTICLE_BEHAVIOR_BOUNDS[key];return Number.isFinite(n)&&n>=min&&n<=max;};
 return {rotation:!["particleRotation","particleRotationMin","particleRotationMax","particleSpinMin","particleSpinMax"].every(k=>valid(k as keyof typeof STAGE_PARTICLE_BEHAVIOR_BOUNDS))||Number(form.particleRotationMin)>Number(form.particleRotationMax)||Number(form.particleSpinMin)>Number(form.particleSpinMax),sway:!valid("particleSwayAmplitude")||!valid("particleSwayPeriod"),wind:!["particleWindX","particleWindY","particleGust","particleGustPeriod"].every(k=>valid(k as keyof typeof STAGE_PARTICLE_BEHAVIOR_BOUNDS))};
}
