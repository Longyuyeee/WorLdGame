import {STORY_POSE_AXES,type StoryMotionClip,type StoryPoseAxis} from '@world-studio/story-language';
import {characterTrackPoseAt,poseRound} from './character-track-pose';
import {characterPoseSequenceAxisTimes,characterPoseSequenceTimes,composeCharacterPoseSequence,poseSequenceStepAxes,sequenceRound,validateCharacterPoseSequence,type CharacterPoseSequence,type CharacterPoseSequenceStep} from './character-pose-sequence';

export interface PoseSequenceSplice {
 mode:'replace'|'insert'|'append';from:number;to:number;target:number;count:number;
 axes:readonly StoryPoseAxis[];values:boolean;timing:boolean;easing:boolean;names:boolean;participation?:boolean;axisTiming?:boolean;axisReturns?:boolean;
 clock:'ratio'|'milliseconds';amount:number;mirror:boolean;reinterpretUnit:boolean;
}
function range(value:CharacterPoseSequence,from:number,to:number){
 if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<from||to>=value.steps.length)throw Error('请选择有效且连续的姿态范围。');
 return value.steps.slice(from,to+1);
}
/** A portable slice retains editable steps, their own durations and the original clock. */
export function capturePoseSequenceSlice(value:CharacterPoseSequence,from:number,to:number,name:string,axes:readonly StoryPoseAxis[]=value.axes):CharacterPoseSequence {
 if(!validateCharacterPoseSequence(value))throw Error('先修正当前接力，再保存局部片段。');
 const steps=range(value,from,to);let result:CharacterPoseSequence={...structuredClone(value),name:name.trim(),axes:STORY_POSE_AXES.filter(a=>value.axes.includes(a)&&axes.includes(a)),start:characterPoseSequenceTimes(value).steps[from]!.from,steps:structuredClone(steps)};
 // A leading axis may arrive before the shared slice boundary. Keep its real clock.
 const earliest=Math.min(...result.axes.flatMap(a=>characterPoseSequenceAxisTimes(result,a).steps.map(s=>s.at))),start=sequenceRound(Math.min(result.start,earliest-.01));
 if(start!==result.start)result={...result,start,steps:result.steps.map((s,i)=>i===0?{...s,transition:sequenceRound(s.transition+result.start-start)}:s)};
 if(value.axisReturns){const axisReturns={...result.axisReturns},sharedTo=characterPoseSequenceTimes(result).to;for(const axis of result.axes){const full=characterPoseSequenceAxisTimes(value,axis),slice=characterPoseSequenceAxisTimes(result,axis);if(full.steps.length&&slice.steps.length&&value.axisReturns[axis])axisReturns[axis]={offset:sequenceRound(slice.steps.at(-1)!.end+full.to-full.steps.at(-1)!.end-sharedTo),easing:full.easing};}result={...result,axisReturns};}
 // If a long independent hold outlasts the sliced shared clock, extend its return only.
 for(const axis of result.axes){const t=characterPoseSequenceAxisTimes(result,axis);if(t.steps.length&&t.to<=t.steps.at(-1)!.end)result={...result,axisReturns:{...result.axisReturns,[axis]:{offset:sequenceRound(t.steps.at(-1)!.end+.01-characterPoseSequenceTimes(result).to),easing:t.easing}}};}
 if(!validateCharacterPoseSequence(result))throw Error('请填写片段名称并至少选择一个取用维度。');return result;
}
/** Partial replacements map one-to-one; structural splices explicitly take complete source steps. */
export function splicePoseSequence(clip:StoryMotionClip,target:CharacterPoseSequence,source:CharacterPoseSequence,o:PoseSequenceSplice,locked:readonly StoryPoseAxis[]=[]){
 if(!validateCharacterPoseSequence(target)||!validateCharacterPoseSequence(source))throw Error('请先修正来源和当前接力参数。');
 const steps=range(source,o.from,o.to),at=o.mode==='append'?target.steps.length:o.target;
 if(!['replace','insert','append'].includes(o.mode)||!Number.isInteger(at)||at<0||at>target.steps.length||o.mode==='replace'&&(!Number.isInteger(o.count)||o.count<1||at+o.count>target.steps.length))throw Error('请选择有效的目标姿态范围。');
 if(!['ratio','milliseconds'].includes(o.clock)||!Number.isFinite(o.amount)||o.amount<0||o.amount>200||o.axes.some(a=>!STORY_POSE_AXES.includes(a))||new Set(o.axes).size!==o.axes.length)throw Error('请检查取用维度、时间方式和0%–200%的幅度。');
 const count=o.mode==='replace'?o.count:0,structural=count!==steps.length,participation=o.participation??structural,axisTiming=o.axisTiming??structural;
 if(structural&&(!o.values||!o.timing||!o.easing||!o.names||!participation||!axisTiming))throw Error('插入或改变姿态数量时须取用完整姿态、参与维度、共用与分维节奏、缓动和名称；局部替换请保持数量相同。');
 if(!o.values&&!o.timing&&!o.easing&&!o.names&&!participation&&!axisTiming&&!o.axisReturns)throw Error('至少选择一项要取用的内容。');
 const axes=STORY_POSE_AXES.filter(a=>o.axes.includes(a)&&source.axes.includes(a)&&target.axes.includes(a)&&!locked.includes(a));
 if((o.values||axisTiming||o.axisReturns)&&!axes.length)throw Error('请选择来源和目标共有且未锁定的姿态维度。');
 const stepAxes=steps.map((s,i)=>axes.filter(a=>poseSequenceStepAxes(source,s).includes(a)&&(structural||participation||poseSequenceStepAxes(target,target.steps[at+i]!).includes(a))));
 if(o.values&&!stepAxes.some(a=>a.length)&&!o.timing&&!o.easing&&!o.names&&!participation)throw Error('来源和目标姿态没有共同参与的维度，可一并取用参与维度，或只借节奏。');
 if(o.values&&stepAxes.some(list=>list.some(a=>a==='x'||a==='y'))&&source.unit!==target.unit&&!o.reinterpretUnit)throw Error('位移单位不同：只借旋转／缩放，或明确按目标单位使用数值。');
 const base=composeCharacterPoseSequence(clip,target,locked).clip,factor=o.clock==='milliseconds'?source.sourceDuration/clip.duration:1;
 const inserted=steps.map((s,i):CharacterPoseSequenceStep=>{
  const previous=!structural?target.steps[at+i]!:s;
  const pose={...previous.pose};if(o.values)for(const a of stepAxes[i]!){const neutral=a==='scale'?1:0;pose[a]=poseRound(neutral+(s.pose[a]-neutral)*o.amount/100*(o.mirror&&(a==='x'||a==='rotation')?-1:1),a);}
  const mask=structural?stepAxes[i]!:STORY_POSE_AXES.filter(a=>axes.includes(a)?poseSequenceStepAxes(source,s).includes(a):(previous.axes??target.axes).includes(a));
  const next={...structuredClone(previous),name:o.names?s.name:previous.name,pose,transition:o.timing?sequenceRound(s.transition*factor):previous.transition,hold:o.timing?sequenceRound(s.hold*factor):previous.hold,easing:o.easing?s.easing:previous.easing,...(participation?{axes:mask}:{})};
  if(axisTiming){const timing=structural?{}:{...next.axisTiming};for(const axis of axes){const own=s.axisTiming?.[axis];if(own)timing[axis]={offset:sequenceRound(own.offset*factor),hold:sequenceRound(own.hold*factor),easing:own.easing};else delete timing[axis];}if(Object.keys(timing).length)next.axisTiming=timing;else delete next.axisTiming;}
  return next;
 });
 const all=[...target.steps];all.splice(at,count,...inserted);let recipe:CharacterPoseSequence={...structuredClone(target),sourceDuration:clip.duration,steps:all};
 if(o.axisReturns){const returns={...recipe.axisReturns};for(const axis of axes){const own=source.axisReturns?.[axis];if(own)returns[axis]={offset:sequenceRound(own.offset*factor),easing:own.easing};else delete returns[axis];}if(Object.keys(returns).length)recipe={...recipe,axisReturns:returns};else delete (recipe as {axisReturns?:unknown}).axisReturns;}
 if(structural){const times=characterPoseSequenceTimes(recipe);recipe={...recipe,steps:recipe.steps.map((s,i)=>{if(i<at||i>=at+inserted.length)return s;const sampled=characterTrackPoseAt(base,times.steps[i]!.at);return {...s,pose:{...sampled,...Object.fromEntries(stepAxes[i-at]!.map(a=>[a,s.pose[a]]))}};})};}
 if(!validateCharacterPoseSequence(recipe))throw Error('拼接后超过4姿态、动作时长或数值范围，请缩短片段／时长或降低幅度。');
 const result=composeCharacterPoseSequence(clip,recipe,locked);
 return {recipe,clip:result.clip,index:at,axes,stepAxes,participation,axisTiming,structural,changed:JSON.stringify(recipe)!==JSON.stringify(target),removed:count,added:inserted.length};
}
