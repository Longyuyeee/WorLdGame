import {STAGE_PARTICLE_LIFE_FIELDS,STAGE_PARTICLE_LIFE_EASINGS,stageParticleLifeSettings,readStageParticleLifeCurve,type StageParticleLifePart,type StageParticleLifeSettings,type StageParticleLifeEasing} from './stage-particle-life';
export interface StageParticleBurstLifeGroup {
 readonly override:boolean;readonly enabled:boolean;readonly mode:'three'|'multi';readonly start:number|string;readonly mid:number|string;readonly end:number|string;readonly at:number;readonly easing:StageParticleLifeEasing;readonly colorMode:'tint'|'replace';readonly curve:string;
}
export type StageParticleBurstLife=Partial<Readonly<Record<StageParticleLifePart,StageParticleBurstLifeGroup>>>;
export const STAGE_PARTICLE_BURST_LIFE_PARTS=['size','opacity','color','speed','spin'] as const;
export interface StageParticleBurstSway {readonly override:boolean;readonly enabled:boolean;readonly amplitude:number;readonly period:number}
export const DEFAULT_STAGE_PARTICLE_BURST_SWAY:StageParticleBurstSway={override:false,enabled:false,amplitude:3,period:4000};
export function validStageParticleBurstSway(p:StageParticleBurstSway){return typeof p.override==='boolean'&&typeof p.enabled==='boolean'&&typeof p.amplitude==='number'&&Number.isFinite(p.amplitude)&&p.amplitude>=0&&p.amplitude<=50&&typeof p.period==='number'&&Number.isFinite(p.period)&&p.period>=200&&p.period<=30000;}
export function stageParticleBurstSway(row:{sway?:StageParticleBurstSway},base:{particleSwayEnabled?:boolean;particleSwayAmplitude?:number;particleSwayPeriod?:number}):StageParticleBurstSway{return row.sway??{override:false,enabled:base.particleSwayEnabled??false,amplitude:base.particleSwayAmplitude??3,period:base.particleSwayPeriod??4000};}
export function stageParticleBurstLifeGroup(row:{life?:StageParticleBurstLife},base:StageParticleLifeSettings&{color:string},part:StageParticleLifePart):StageParticleBurstLifeGroup{
 const f=STAGE_PARTICLE_LIFE_FIELDS[part],p=stageParticleLifeSettings(base);return row.life?.[part]??{override:false,enabled:p[f.enabled],mode:p[f.mode],start:p[f.start],mid:p[f.mid],end:p[f.end],at:p[f.at],easing:p[f.easing],colorMode:p.particleColorMode,curve:p[f.curve]};
}
export function validStageParticleBurstLifeGroup(p:StageParticleBurstLifeGroup,part:StageParticleLifePart){
 const f=STAGE_PARTICLE_LIFE_FIELDS[part];return typeof p.override==='boolean'&&typeof p.enabled==='boolean'&&['three','multi'].includes(p.mode)&&[p.start,p.mid,p.end].every(v=>part==='color'?typeof v==='string'&&/^#[0-9a-f]{6}$/iu.test(v):typeof v==='number'&&Number.isFinite(v)&&v>=f.min&&v<=f.max)&&typeof p.at==='number'&&Number.isFinite(p.at)&&p.at>=1&&p.at<=99&&(STAGE_PARTICLE_LIFE_EASINGS as readonly unknown[]).includes(p.easing)&&['tint','replace'].includes(p.colorMode)&&typeof p.curve==='string'&&(!p.curve||!!readStageParticleLifeCurve(p.curve,part))&&(p.mode!=='multi'||!!readStageParticleLifeCurve(p.curve,part));
}
export function validStageParticleBurstLife(p:StageParticleBurstLife){return !!p&&typeof p==='object'&&!Array.isArray(p)&&Object.entries(p).every(([part,group])=>STAGE_PARTICLE_BURST_LIFE_PARTS.includes(part as StageParticleLifePart)&&!!group&&validStageParticleBurstLifeGroup(group,part as StageParticleLifePart));}
/** Resolve inherited groups once per cue; inactive retained groups never mask the layer. */
export function stageParticleBurstLifeSettings(base:StageParticleLifeSettings&{color:string},life?:StageParticleBurstLife):StageParticleLifeSettings&{color:string}{
 const p={...base};for(const part of STAGE_PARTICLE_BURST_LIFE_PARTS){const g=life?.[part];if(!g?.override)continue;const f=STAGE_PARTICLE_LIFE_FIELDS[part];Object.assign(p,{[f.enabled]:g.enabled,[f.mode]:g.mode,[f.start]:g.start,[f.mid]:g.mid,[f.end]:g.end,[f.at]:g.at,[f.easing]:g.easing,[f.curve]:g.curve,...(part==='color'?{particleColorMode:g.colorMode}:{})});}return p;
}
/** One bounded DSL token. Nested curve separators cannot collide with burst rows or columns. */
export const stageParticleBurstLifeText=(life?:StageParticleBurstLife)=>life?STAGE_PARTICLE_BURST_LIFE_PARTS.map(part=>{const g=life[part];return g?[g.override?1:0,g.enabled?1:0,g.mode,g.start,g.mid,g.end,g.at,g.easing,g.colorMode,g.curve.replaceAll(',','^').replaceAll('/','|')||'-'].join(':'):'-';}).join('~'):'-';
export function readStageParticleBurstLife(text:string):StageParticleBurstLife|null{
 const groups=text.split('~');if(groups.length!==5)return null;const life:Partial<Record<StageParticleLifePart,StageParticleBurstLifeGroup>>={};
 for(let i=0;i<5;i++){const raw=groups[i]!,part=STAGE_PARTICLE_BURST_LIFE_PARTS[i]!;if(raw==='-')continue;const a=raw.split(':');if(a.length!==10||!a.slice(0,2).every(v=>/^[01]$/u.test(v))||![a[6],...(part==='color'?[]:a.slice(3,6))].every(v=>/^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/iu.test(v!)))return null;
  const g:StageParticleBurstLifeGroup={override:a[0]==='1',enabled:a[1]==='1',mode:a[2] as StageParticleBurstLifeGroup['mode'],start:part==='color'?a[3]!:Number(a[3]),mid:part==='color'?a[4]!:Number(a[4]),end:part==='color'?a[5]!:Number(a[5]),at:Number(a[6]),easing:a[7] as StageParticleLifeEasing,colorMode:a[8] as StageParticleBurstLifeGroup['colorMode'],curve:a[9]==='-'?'':a[9]!.replaceAll('^',',').replaceAll('|','/')};if(!validStageParticleBurstLifeGroup(g,part))return null;life[part]=g;
 }return life;
}
