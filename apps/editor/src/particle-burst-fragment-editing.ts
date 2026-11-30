import {readStageParticleBursts,stageParticleBurstsText,stageEffectEqual,validStageEffect,type StageEffectSettings} from '@world-studio/story-core';
import type {StageEffectPreset} from './stage-effect-authoring';
import {burstFragmentRows} from './particle-burst-fragments';
import {BURST_BATCH_GROUPS,burstGroupSummary} from './particle-burst-effective';

export interface BurstFragmentEditing {
 original:StageEffectPreset;
 past:string[];
 table:string;
 future:string[];
}
export function startBurstFragmentEditing(source:StageEffectPreset):BurstFragmentEditing {
 const table=stageParticleBurstsText(burstFragmentRows(source));
 if(!readStageParticleBursts(table))throw Error('这个方案没有可编辑的爆发表。');
 return {original:source,past:[],table,future:[]};
}
export function editBurstFragment(state:BurstFragmentEditing,table:string):BurstFragmentEditing {
 if(table===state.table)return state;
 if(!readStageParticleBursts(table))throw Error('片段时间表无效，请修正后更新。');
 return {...state,past:[...state.past,state.table].slice(-40),table,future:[]};
}
export function burstFragmentEditingPreset(state:BurstFragmentEditing,name=state.original.name):StageEffectPreset {
 const result={name:name.trim(),settings:{...state.original.settings,particleEmission:'sequence' as const,particleBursts:state.table}};
 if(!result.name||result.name.length>60||!validStageEffect(result.settings))throw Error('名称须为1–60字，片段参数须有效。');
 return result;
}
export function burstFragmentEditingDirty(state:BurstFragmentEditing){return stageParticleBurstsText(burstFragmentRows(state.original))!==state.table;}
/** Preview inherited groups against the destination, without inheriting its whole-layer fades. */
export function burstFragmentEditingPreview(base:StageEffectSettings,table:string):StageEffectSettings {
 return {...base,enabled:true,particleMotion:'custom',particleEmission:'sequence',particleBursts:table,delay:0,fade:0,fadeIn:0,fadeOut:0,loop:false};
}
export function burstFragmentEditingChanges(state:BurstFragmentEditing,base:StageEffectSettings){
 const before=burstFragmentRows(state.original),after=readStageParticleBursts(state.table)??[],changes:{label:string;before:string;after:string}[]=[];
 for(let i=0;i<Math.max(before.length,after.length);i++){
  const a=before[i],b=after[i],label=`第${i+1}次`;
  if(!a||!b){changes.push({label:label+(!a?' · 新增':' · 删除'),before:a?`${a.at}ms · ${a.count}片`:'—',after:b?`${b.at}ms · ${b.count}片`:'—'});continue;}
  if(a.at!==b.at)changes.push({label:label+' · 发射时刻',before:`${a.at}ms`,after:`${b.at}ms`});
  if(a.count!==b.count)changes.push({label:label+' · 数量',before:`${a.count}片`,after:`${b.count}片`});
  if(stageParticleBurstsText([a])===stageParticleBurstsText([b]))continue;
  let reported=false;
  for(const [group,title] of BURST_BATCH_GROUPS.filter(([g])=>g!=='lifeCurves')){
   const old=burstGroupSummary(a,base,group),next=burstGroupSummary(b,base,group);
   if(old!==next){reported=true;changes.push({label:label+' · '+title,before:old,after:next});}
  }
  // Retained disabled curves can change without changing the currently resolved value.
  if(!reported&&JSON.stringify({...a,at:0,count:1})!==JSON.stringify({...b,at:0,count:1}))changes.push({label:label+' · 保留参数',before:'原保留值',after:'已调整，启用自定组后生效'});
 }
 return changes;
}
export function sameBurstFragmentSource(a:StageEffectPreset,b:StageEffectPreset){return a.name===b.name&&stageEffectEqual(a.settings,b.settings);}
