import {readStageParticleBursts,stageParticleBurstsText,stageParticleBurstLifeGroup,STAGE_PARTICLE_BURST_LIFE_PARTS,validStageEffect,type StageParticleBurst,type StageEffectSettings} from '@world-studio/story-core';
import type {StageEffectPreset} from './stage-effect-authoring';
import {burstResolved} from './particle-burst-effective';
import {borrowParticleBurst,type ParticleBurstBorrow} from './particle-bursts';
import {buildBurstPattern,DEFAULT_BURST_PATTERN,type BurstPatternOptions} from './particle-burst-pattern';
export type BurstFragmentMode='append'|'insert'|'replace';
export type BurstFragmentScope='all'|'timing'|'counts'|'layout'|'appearance'|'motion'|'forces'|'lifeCurves';
export interface BurstFragmentArrangement {mode:BurstFragmentMode;scope:BurstFragmentScope;start:number;gap:number;spacing:'source'|'even';durationScale:number;interval:number;shiftAfter:boolean;repeat?:BurstPatternOptions}
export interface BurstFragmentEntry {row:StageParticleBurst;kind:'keep'|'shift'|'insert'|'replace';before?:number;source?:number;round?:number}
export function burstFragmentRows(preset:StageEffectPreset):readonly StageParticleBurst[]{return readStageParticleBursts(preset.settings.particleBursts)??(preset.settings.particleEmission==='burst'?[{at:0,count:preset.settings.particleBurstCount??24,enabled:true}]:[]);}
function validTargets(rows:readonly StageParticleBurst[],targets:readonly number[]){return targets.length>0&&targets.every(i=>Number.isInteger(i)&&!!rows[i])&&new Set(targets).size===targets.length;}
export function captureBurstFragment(rows:readonly StageParticleBurst[],base:StageEffectSettings,targets:readonly number[],name:string):StageEffectPreset{
 if(!validTargets(rows,targets))throw Error('请先选择要保存的爆发。');
 if(!name.trim()||name.trim().length>60)throw Error('片段名称须为1–60字。');
 const picked=targets.slice().sort((a,b)=>a-b).map(i=>rows[i]!),first=picked[0]!.at,particleBursts=stageParticleBurstsText(picked.map(r=>({...r,at:r.at-first}))),settings={...base,particleEmission:'sequence' as const,particleBursts,delay:0,fade:0,fadeIn:0,fadeOut:0,loop:false};
 if(!readStageParticleBursts(particleBursts)||!validStageEffect(settings))throw Error('所选片段包含无效参数，请修正后保存。');
 return {name:name.trim(),settings};
}
function reuseRow(target:StageParticleBurst,source:StageParticleBurst,base:StageEffectSettings,from:StageEffectSettings,scope:BurstFragmentScope,at:number):StageParticleBurst{
 if(scope==='all')return {...source,at};
 if(scope==='timing')return {...target,at};
 if(scope==='counts')return {...target,count:source.count,enabled:source.enabled};
 const s=burstResolved(source,from),groups:readonly ParticleBurstBorrow[]=scope==='layout'?['direction','offset','range']:scope==='appearance'?['appearance']:scope==='motion'?['speed','life']:scope==='forces'?['texture','rotation','wind','sway']:['lifeCurves'];
 return groups.reduce((r,group)=>{const t=burstResolved(r,base);return borrowParticleBurst([r],source,0,group,{source:s.look,target:t.look,sourceStyle:s.style,targetStyle:t.style,sourceExtras:s.extras,targetExtras:t.extras,sourceSway:s.sway,sourceLife:Object.fromEntries(STAGE_PARTICLE_BURST_LIFE_PARTS.map(part=>[part,stageParticleBurstLifeGroup(source,from,part)]))})[0]!;},target);
}
export function arrangeBurstFragment(rows:readonly StageParticleBurst[],base:StageEffectSettings,targets:readonly number[],preset:StageEffectPreset|undefined,sourceTargets:readonly number[],options:BurstFragmentArrangement):{rows:readonly StageParticleBurst[]|null;targets:readonly number[];entries:readonly BurstFragmentEntry[];error:string;note:string}{
 const fail=(error:string)=>({rows:null,targets:[],entries:[],error,note:''});
 if(!preset||!validStageEffect(preset.settings))return fail('请选择有效的爆发片段或方案。');
 const source=burstFragmentRows(preset);if(!validTargets(source,sourceTargets))return fail('请至少选择来源中的一次爆发。');
 if(options.mode==='replace'&&!validTargets(rows,targets))return fail('请先选择当前时间表中要替换的爆发。');
 if(options.scope!=='all'&&options.mode!=='replace')return fail('局部借用需要使用“替换所选”方式。');
 const onlyParameters=options.scope!=='all'&&options.scope!=='timing',timed=!onlyParameters;
 if(timed&&options.mode!=='replace'&&(!Number.isInteger(options.gap)||options.gap<1||options.gap>30000))return fail('接缝间隔须为1–30000ms整数。');
 if(timed&&options.mode!=='append'&&(!Number.isInteger(options.start)||options.start<0||options.start>30000))return fail('起始时间须为0–30000ms整数。');
 if(timed&&(options.spacing==='source'? !Number.isFinite(options.durationScale)||options.durationScale<.01||options.durationScale>10:!Number.isInteger(options.interval)||options.interval<1||options.interval>30000))return fail(options.spacing==='source'?'用时比例须为1–1000%。':'均匀间隔须为1–30000ms整数。');
 const ordered=targets.slice().sort((a,b)=>a-b),repeat=options.repeat??DEFAULT_BURST_PATTERN,pattern=buildBurstPattern(source,sourceTargets,base,repeat,{enabled:timed,spacing:options.spacing,scale:options.durationScale,interval:options.interval},{count:options.scope==='all'||options.scope==='counts',layout:options.scope==='all'||options.scope==='layout',appearance:options.scope==='all'||options.scope==='appearance',motion:options.scope==='all'||options.scope==='motion'});
 if(pattern.error)return fail(pattern.error);
 const picked=pattern.items,span=picked.at(-1)!.row.at,start=options.mode==='append'?rows.at(-1)!.at+options.gap:options.start;
 if((onlyParameters||options.scope==='timing')&&ordered.length!==picked.length)return fail(`局部借用需让当前选择与来源展开后数量一致（${sourceTargets.length}次 × ${repeat.rounds}轮 = ${picked.length}次），按时间顺序逐一对应。`);
 let entries:(BurstFragmentEntry&{target?:number})[]=[];
 if(options.mode==='replace'&&options.scope!=='all'){
  const mapped=new Map(ordered.map((i,n)=>[i,n]));entries=rows.map((row,i)=>{const n=mapped.get(i);if(n===undefined)return {row,kind:'keep'};const p=picked[n]!;return {row:reuseRow(row,p.row,base,preset.settings,options.scope,start+p.row.at),kind:'replace',before:row.at,source:p.source,round:p.round,target:i};});
 }else{
  const removed=new Set(options.mode==='replace'?ordered:[]),oldEnd=options.mode==='replace'?rows[ordered.at(-1)!]!.at:0;
  entries=rows.flatMap((row,i)=>{if(removed.has(i))return [];const delta=options.shiftAfter?(options.mode==='insert'&&row.at>=start?span+options.gap:options.mode==='replace'&&row.at>oldEnd?start+span-oldEnd:0):0;return [{row:delta?{...row,at:row.at+delta}:row,kind:delta?'shift' as const:'keep' as const,before:row.at}];});
  entries.push(...picked.map(p=>({row:{...p.row,at:start+p.row.at},kind:options.mode==='replace'?'replace' as const:'insert' as const,source:p.source,round:p.round,target:-1})));
 }
 if(entries.length>8)return fail(`安排后共${entries.length}次，超过8次上限；请减少来源选择或替换已有批次。`);
 entries.sort((a,b)=>a.row.at-b.row.at);const next=entries.map(e=>e.row);
 if(next.some(r=>!Number.isInteger(r.at)||r.at<0||r.at>30000))return fail('安排后的时刻超出0–30000ms，整份草稿尚未应用。');
 if(next.some((r,i)=>i>0&&r.at===next[i-1]!.at))return fail('安排后有发射时刻重合，请调整起始时间、间隔或开启后续顺延。');
 if(!readStageParticleBursts(stageParticleBurstsText(next))||!validStageEffect({...base,particleBursts:stageParticleBurstsText(next)}))return fail('安排后有无效参数或节奏冲突，整份草稿尚未应用。');
 const nextTargets=entries.flatMap((e,i)=>e.target===undefined?[]:[i]),shifted=entries.filter(e=>e.kind==='shift').length;
 return {rows:next,targets:nextTargets,entries,error:'',note:`${sourceTargets.length}次来源${repeat.rounds>1?` × ${repeat.rounds}轮 = ${picked.length}次`:''}${options.mode==='replace'?'替换所选':'加入当前时间表'}${shifted?`，另${shifted}次随时间顺延`:''}。${onlyParameters?'保留当前全部发射时刻。':'来源内部按所设节奏安排。'}`};
}
