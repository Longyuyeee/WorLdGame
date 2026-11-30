import {stageParticleBurstStyle,type StageParticleBurst,type StageParticleBurstStyle} from "@world-studio/story-core";
import type {StageEffectForm} from "./stage-effect-form";
export type ParticleBurstStyleForm=Omit<StageParticleBurstStyle,"size"|"opacity"|"speed"|"lifetime">&{size:string;opacity:string;speed:string;lifetime:string};
export function particleBurstStyleForm(row:StageParticleBurst,form:StageEffectForm):ParticleBurstStyleForm{
 const p=stageParticleBurstStyle(row,{color:form.color,particleTravelDuration:Number(form.particleTravelDuration)});return {...p,size:String(p.size),opacity:String(p.opacity),speed:String(p.speed),lifetime:String(p.lifetime)};
}
export function parseParticleBurstStyle(p:ParticleBurstStyleForm):StageParticleBurstStyle{const n=(v:string)=>v.trim()?Number(v):NaN;return {...p,size:n(p.size),opacity:n(p.opacity),speed:n(p.speed),lifetime:n(p.lifetime)};}
export const PARTICLE_BURST_STYLE_STARTERS=[
 {name:"暖色轻光",color:"#ffd58a",size:"80",opacity:"70",speed:"65",lifetime:"3600"},
 {name:"冷色闪星",color:"#8adfff",size:"60",opacity:"100",speed:"160",lifetime:"1800"},
 {name:"缓慢余辉",color:"#e4afff",size:"140",opacity:"55",speed:"35",lifetime:"7000"},
] as const;
