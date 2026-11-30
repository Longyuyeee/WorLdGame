import {STAGE_PARTICLE_EMISSION_BOUNDS,readStageParticleBursts,validStageParticleBursts,stageParticleEmits,stageParticleSettings,type StageParticleSettings,type StageEffectSettings} from "@world-studio/story-core";
import type {StageEffectForm} from "./stage-effect-form";
export const PARTICLE_EMISSION_STARTERS:readonly {name:string;icon:string;settings:Partial<StageParticleSettings>}[]=[
  {name:"渐起飘落",icon:"❀",settings:{particleEmission:"continuous",particleRate:6,particleMaxAlive:60,particlePrewarm:false,particleEnd:"drain"}},
  {name:"满场雨雪",icon:"❄",settings:{particleEmission:"continuous",particleRate:16,particleMaxAlive:96,particlePrewarm:true,particleEnd:"drain"}},
  {name:"一阵花瓣",icon:"✿",settings:{particleEmission:"burst",particleBurstCount:36}},
  {name:"密集爆发",icon:"✦",settings:{particleEmission:"burst",particleBurstCount:72}},
  {name:"三连轻落",icon:"✧",settings:{particleEmission:"sequence",particleBursts:"0,12,1/500,12,1/1000,24,1",particleMaxAlive:96}},
  {name:"渐强爆发",icon:"✹",settings:{particleEmission:"sequence",particleBursts:"0,12,1/650,24,1/1400,48,1",particleMaxAlive:96}},
  {name:"间歇星雨",icon:"⋆",settings:{particleEmission:"sequence",particleBursts:"0,20,1/1200,20,1/2400,20,1/3600,30,1",particleMaxAlive:96}}
];
export function particleEmissionError(form:StageEffectForm){
  return !validStageParticleBursts(form.particleBursts)||form.particleEmission==="sequence"&&!readStageParticleBursts(form.particleBursts)||Object.entries(STAGE_PARTICLE_EMISSION_BOUNDS).some(([key,[min,max]])=>{const raw=form[key as keyof typeof STAGE_PARTICLE_EMISSION_BOUNDS],n=raw.trim()?Number(raw):NaN;return !Number.isFinite(n)||n<min||n>max||key!=="particleRate"&&!Number.isInteger(n);});
}

export function particleEmissionLabel(p:StageEffectSettings){
  if(!stageParticleEmits(p))return `${p.duration}ms${p.loop?" · 循环":""}`;
  const q=stageParticleSettings(p);
  if(q.particleEmission==="sequence"){const rows=(readStageParticleBursts(q.particleBursts)??[]).filter(r=>r.enabled);return `多次爆发 · ${rows.length}次 · ${rows.reduce((n,r)=>n+r.count,0)}个粒子`;}
  return q.particleEmission==="burst"?`单次爆发 · ${q.particleBurstCount}个粒子`:`持续发射 · ${q.particleRate}个/秒 · ${p.loop?"循环":`${p.duration}ms · ${q.particleEnd==="drain"?"自然飘完":"整层结束"}`}`;
}
