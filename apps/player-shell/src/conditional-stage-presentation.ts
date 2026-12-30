import {readingEventCueReferences,type ReadingEventState,type WebReadingEvent,type WebReadingEventStageCue} from '@world-studio/project-domain';
import {deriveRuntimeVisualDirectionV1,type RuntimeStateV1,type RuntimeEffectIntentV1} from '@world-studio/runtime';
import {mergeCharacterPresentationEffectV1} from '@world-studio/runtime-host';
import type {PlayerCoreEffectSnapshotV1} from '@world-studio/player-core';
import type {ConditionalStageClock} from './use-conditional-stage-clock';
import type {PlayerMediaAssetSourceV1} from './player-presentation-adapter';
const intent=(effect:PlayerCoreEffectSnapshotV1):RuntimeEffectIntentV1=>({...effect,executionId:'conditional',originatingRevision:0,logicalSequence:0,cancellationScope:'conditional',replayKey:effect.effectId,compensation:null});
export function overlayVisualCue(channels:Map<string,PlayerCoreEffectSnapshotV1>,runtime:RuntimeStateV1,cue:WebReadingEventStageCue,identity:string){
 const derived=deriveRuntimeVisualDirectionV1(runtime,cue.command,cue.parameters,identity);
 if(!derived)return undefined;
 const previous=channels.get(derived.effect.channel);
 const effect=mergeCharacterPresentationEffectV1(previous&&intent(previous),derived.effect);
 channels.delete(effect.channel);
 channels.set(effect.channel,effect);
 return derived.state;
}
export function conditionalStagePresentation(base:readonly PlayerCoreEffectSnapshotV1[],runtime:RuntimeStateV1|null,rules:readonly WebReadingEvent[],state:ReadingEventState,clocks:Readonly<Record<string,ConditionalStageClock>>,media:readonly PlayerMediaAssetSourceV1[]){
 let channels=new Map(base.map(e=>[e.channel,e])),scratch=runtime;const appliedIds:string[]=[],conflicts:{id:string;message:string;cueId:string}[]=[],due:Record<string,number>={};
 if(runtime)for(const rule of rules){const stage=rule.stage,clock=clocks[rule.id];if(!stage||!state.rows[rule.id]?.active||!clock?.started)continue;
  let cueId='';
  try{for(const cue of stage.cues)for(const id of readingEventCueReferences(cue))if(!media.some(a=>a.assetId===id&&a.mimeType.startsWith('image/'))){cueId=cue.id;throw Error(`舞台图片“${id}”不可用`);}
   let next= new Map(channels),nextState=scratch!,count=0;
   for(const [index,cue] of stage.cues.map((c,i)=>[i,c] as const).sort((a,b)=>a[1].at-b[1].at)){if(cue.at>clock.elapsed)continue;cueId=cue.id;const identity=`conditional_${rule.id}_${state.rows[rule.id]?.activation??0}_${index}`,nextCueState=overlayVisualCue(next,nextState,cue,identity);if(!nextCueState)throw Error(`动作“${cue.id}”的目标或参数无效`);nextState=nextCueState;count++;}
   channels=next;scratch=nextState;appliedIds.push(rule.id);due[rule.id]=count;
  }catch(e){conflicts.push({id:rule.id,cueId,message:e instanceof Error?e.message:'条件舞台未采用'});}
 }
 const rows={...state.rows};for(const rule of rules)if(rule.stage&&(!clocks[rule.id]?.started||clocks[rule.id]!.elapsed<rule.stage.readingAt||conflicts.some(c=>c.id===rule.id))&&rows[rule.id])rows[rule.id]={...rows[rule.id]!,active:false};
 return {effects:[...channels.values()] as readonly PlayerCoreEffectSnapshotV1[],readingState:{...state,rows},appliedIds,conflicts,due};
}
