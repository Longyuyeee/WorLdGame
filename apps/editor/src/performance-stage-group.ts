import type {CanonicalProject} from '@world-studio/project-domain';
import type {StoryStatement} from '@world-studio/story-core';
import {arrangementEqual,arrangementPositions,type ArrangementPositions} from './character-arrangement';
import {validCharacterPlacement} from './character-placement';
import {editPerformanceStageGeometry,performanceStageFrame} from './performance-stage-edit';
import {validatePerformance,type PerformanceArrangement} from './performance-arrangement';

export interface PerformanceStageGroupWork {
 readonly draft:PerformanceArrangement;
 readonly cueId:string;
 readonly values:ArrangementPositions;
 readonly bindings:Readonly<Record<string,string>>;
}
/** Freeze the exact visible composition and the last authored action for each visible position. */
export function performanceStageGroupStart(project:CanonicalProject,rows:readonly StoryStatement[],lineId:string,draft:PerformanceArrangement,cueId:string):PerformanceStageGroupWork {
 const frame=performanceStageFrame(project,rows,lineId,draft,cueId),ordered=[...draft.cues].sort((a,b)=>a.at-b.at),index=ordered.findIndex(c=>c.id===cueId),bindings:Record<string,string>={};
 for(const c of ordered.slice(0,index+1))if(c.command==='show'&&frame.actors.some(a=>a.slot===(c.parameters.slot??'primary')))bindings[c.parameters.slot??'primary']=c.id;
 return {draft:structuredClone(draft),cueId,values:arrangementPositions(frame.actors),bindings};
}
/** One gesture writes only selected, unlocked positions and only their explicitly bound actions. */
export function editPerformanceStageGroup(work:PerformanceStageGroupWork,candidate:ArrangementPositions,selected:readonly string[],locked:readonly string[]):PerformanceStageGroupWork {
 const slots=[...new Set(selected)].filter(s=>!locked.includes(s));
 for(const slot of slots){if(!work.values[slot]||!candidate[slot]||!validCharacterPlacement(candidate[slot]))throw Error('人物或站位参数无效，本次整组修改未采用。');if(!work.bindings[slot])throw Error(`位置 ${slot} 仅作参考，请先明确建立本时刻动作。`);}
 const values={...work.values};let draft=work.draft;
 for(const slot of slots){const cue=draft.cues.find(c=>c.id===work.bindings[slot]);if(!cue||cue.command!=='show'||(cue.parameters.slot??'primary')!==slot)throw Error('人物对应动作已改变，请返回并重新进入。');const next=editPerformanceStageGeometry(cue,work.values[slot]!,candidate[slot]!);if(next!==cue)draft={...draft,cues:draft.cues.map(c=>c.id===cue.id?next:c)};values[slot]={...candidate[slot]!};}
 return arrangementEqual(values,work.values)&&draft===work.draft?work:{...work,draft,values};
}
/** Reference actors never gain actions implicitly through selection or dragging. */
export function addPerformanceStageGroupActions(work:PerformanceStageGroupWork,actors:ReturnType<typeof performanceStageFrame>['actors'],slots:readonly string[],locked:readonly string[]):PerformanceStageGroupWork {
 const pending=[...new Set(slots)].filter(s=>!locked.includes(s)&&!work.bindings[s]);if(!pending.length)return work;
 if(work.draft.cues.length+pending.length>24)throw Error('本段最多24项动作，请减少选择或先整理已有动作。');
 const at=work.draft.cues.find(c=>c.id===work.cueId)?.at;if(at===undefined)throw Error('参考动作已不存在，请重新进入。');
 const cues=[...work.draft.cues],bindings={...work.bindings};let cueId=work.cueId;
 for(const slot of pending){const actor=actors.find(a=>a.slot===slot),value=work.values[slot];if(!actor||!value)throw Error('参考人物已不在当前画面，请重新进入。');let n=1;while(cues.some(c=>c.id===`stage_group_${n}`))n++;const insert=cues.findIndex(c=>c.id===cueId)+1;cueId=`stage_group_${n}`;cues.splice(insert,0,{id:cueId,command:'show',at,parameters:{action:'show',asset:actor.assetId,slot,z:String(actor.z),...Object.fromEntries(Object.entries(value).map(([k,v])=>[k,String(v)])),...(actor.expression?{expression:actor.expression}:{}),motion:'none',motionHandoff:'keep'}});bindings[slot]=cueId;}
 return {...work,draft:{...work.draft,cues},bindings,cueId};
}

/** A nested effect draft may only change the explicitly allowed actions, preserving this reference clock. */
export function adoptPerformanceStageGroupEffects(work:PerformanceStageGroupWork,next:PerformanceArrangement,allowed:readonly string[],project:CanonicalProject,rows:readonly StoryStatement[],lineId:string):PerformanceStageGroupWork{
 validatePerformance(next);
 if(allowed.some(id=>!Object.values(work.bindings).includes(id))||next.cues.length!==work.draft.cues.length||next.hold!==work.draft.hold||next.waitForEnd!==work.draft.waitForEnd||next.restoreText!==work.draft.restoreText||next.cues.some((c,i)=>{const before=work.draft.cues[i];return !before||c.id!==before.id||c.command!==before.command||c.at!==before.at||!allowed.includes(c.id)&&JSON.stringify(c)!==JSON.stringify(before)||c.command==='show'&&(c.parameters.slot??'primary')!==(before.parameters.slot??'primary');}))throw Error('效果草稿改变了本批之外的动作、时间或人物位置，请返回重选。');
 const frame=performanceStageFrame(project,rows,lineId,next,work.cueId);return {...work,draft:next,values:arrangementPositions(frame.actors)};
}
