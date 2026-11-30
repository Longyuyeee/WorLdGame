import {stageParticleBurstExtras,type StageParticleBurst,type StageParticleBurstExtras} from "@world-studio/story-core";
import type {StageEffectForm} from "./stage-effect-form";
export const BURST_EXTRA_NUMBERS=["rotation","rotationMin","rotationMax","spinMin","spinMax","windX","windY","gust","gustPeriod"] as const;
export type ParticleBurstExtrasForm=Omit<StageParticleBurstExtras,typeof BURST_EXTRA_NUMBERS[number]>&Record<typeof BURST_EXTRA_NUMBERS[number],string>;
export function particleBurstExtrasForm(row:StageParticleBurst,form:StageEffectForm):ParticleBurstExtrasForm{
 const p=stageParticleBurstExtras(row,{...form,...Object.fromEntries(["particleRotation","particleRotationMin","particleRotationMax","particleSpinMin","particleSpinMax","particleWindX","particleWindY","particleGust","particleGustPeriod"].map(k=>[k,Number(form[k as "particleRotation"])]))} as unknown as Parameters<typeof stageParticleBurstExtras>[1]);return {...p,...(Object.fromEntries(BURST_EXTRA_NUMBERS.map(k=>[k,String(p[k])])) as Record<typeof BURST_EXTRA_NUMBERS[number],string>)} as ParticleBurstExtrasForm;
}
export function parseParticleBurstExtras(p:ParticleBurstExtrasForm):StageParticleBurstExtras{return {...p,...(Object.fromEntries(BURST_EXTRA_NUMBERS.map(k=>[k,p[k].trim()?Number(p[k]):NaN])) as Record<typeof BURST_EXTRA_NUMBERS[number],number>)} as StageParticleBurstExtras;}
export const PARTICLE_BURST_EXTRA_STARTERS=[
 {name:"轻旋花瓣",rotationOverride:true,rotationEnabled:true,alignDirection:false,rotation:"0",rotationMin:"-45",rotationMax:"45",spinMin:"-24",spinMax:"36",windOverride:true,windEnabled:true,windX:"1.2",windY:"0.2",gust:"40",gustPeriod:"4000"},
 {name:"逆风星屑",rotationOverride:true,rotationEnabled:true,alignDirection:false,rotation:"0",rotationMin:"-180",rotationMax:"180",spinMin:"60",spinMax:"160",windOverride:true,windEnabled:true,windX:"-4",windY:"-2",gust:"70",gustPeriod:"2500"},
 {name:"定向雨滴",rotationOverride:true,rotationEnabled:true,alignDirection:true,rotation:"0",rotationMin:"-4",rotationMax:"4",spinMin:"0",spinMax:"0",windOverride:true,windEnabled:false},
] as const;
