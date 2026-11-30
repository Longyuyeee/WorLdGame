import {stageParticleBurstLook,type StageParticleBurst,type StageParticleBurstLook} from "@world-studio/story-core";
import type {StageEffectForm} from "./stage-effect-form";
export type ParticleBurstLookForm={directionEnabled:boolean;direction:string;offsetEnabled:boolean;offsetX:string;offsetY:string;rangeEnabled:boolean;width:string;height:string};
export function particleBurstLookForm(row:StageParticleBurst,form:StageEffectForm):ParticleBurstLookForm{
 const p=stageParticleBurstLook(row,{particleDirection:Number(form.particleDirection),emitterWidth:Number(form.emitterWidth),emitterHeight:Number(form.emitterHeight)});
 return {...p,direction:String(p.direction),offsetX:String(p.offsetX),offsetY:String(p.offsetY),width:String(p.width),height:String(p.height)};
}
export function parseParticleBurstLook(p:ParticleBurstLookForm):StageParticleBurstLook{
 const n=(v:string)=>v.trim()?Number(v):NaN;
 return {...p,direction:n(p.direction),offsetX:n(p.offsetX),offsetY:n(p.offsetY),width:n(p.width),height:n(p.height)};
}
export const PARTICLE_BURST_LOOK_STARTERS=[
 {name:"向左扬起",direction:"-125",offsetX:"-8",offsetY:"-12",width:"10",height:"6"},
 {name:"向右扬起",direction:"125",offsetX:"8",offsetY:"-12",width:"10",height:"6"},
 {name:"脚边升起",direction:"180",offsetX:"0",offsetY:"0",width:"14",height:"4"},
 {name:"头顶散落",direction:"0",offsetX:"0",offsetY:"-28",width:"24",height:"6"},
] as const;
