import type {StoryPoseAxis} from '@world-studio/story-language';
import {characterPoseSequenceTimes,characterPoseSequenceAxisTimes,sequenceRound,validateCharacterPoseSequence,validateCharacterPoseSequenceParameters,type CharacterPoseSequence} from './character-pose-sequence';

export type PoseSequenceTimeHandle={readonly kind:'start'}|{readonly kind:'return';readonly axis?:StoryPoseAxis}|{readonly kind:'arrival';readonly index:number;readonly axis?:StoryPoseAxis}|{readonly kind:'hold';readonly index:number;readonly axis?:StoryPoseAxis};
export function poseSequenceHandleTime(value:CharacterPoseSequence,handle:PoseSequenceTimeHandle):number {
 if('axis' in handle&&handle.axis){const times=characterPoseSequenceAxisTimes(value,handle.axis);if(handle.kind==='return')return times.to;const step=times.steps.find(s=>s.index===handle.index);if(!step)throw Error('这个姿态未参与所选维度。');return handle.kind==='arrival'?step.at:step.end;}
 const times=characterPoseSequenceTimes(value);if(handle.kind==='start')return value.start;if(handle.kind==='return')return times.to;
 const step=times.steps[handle.index];if(!step)throw Error('所选姿态已变化，请重新选择。');return handle.kind==='arrival'?step.at:step.end;
}
/** Ripple keeps later durations; a fixed following clock borrows time from the adjacent interval. */
export function editPoseSequenceTime(value:CharacterPoseSequence,handle:PoseSequenceTimeHandle,at:number,follow=true):CharacterPoseSequence {
 if(!('axis' in handle&&handle.axis?validateCharacterPoseSequenceParameters(value):validateCharacterPoseSequence(value)) || !Number.isFinite(at) || sequenceRound(at)!==at)throw Error('请先修正接力参数，时间最多两位百分比小数。');
 const delta=sequenceRound(at-poseSequenceHandleTime(value,handle));if(!delta)return value;
 if('axis' in handle&&handle.axis){const axis=handle.axis;let result:CharacterPoseSequence;
  if(handle.kind==='return')result={...value,axisReturns:{...value.axisReturns,[axis]:{offset:sequenceRound(at-characterPoseSequenceTimes(value).to),easing:value.axisReturns?.[axis]?.easing??value.leaveEasing}}};
  else {const step=value.steps[handle.index]!,own=step.axisTiming?.[axis],timing={offset:own?.offset??0,hold:own?.hold??step.hold,easing:own?.easing??step.easing};
   if(handle.kind==='arrival')timing.offset=sequenceRound(timing.offset+delta);else timing.hold=sequenceRound(timing.hold+delta);
   result={...value,steps:value.steps.map((s,i)=>i===handle.index?{...s,axisTiming:{...s.axisTiming,[axis]:timing}}:s)};
  }
  if(!validateCharacterPoseSequence(result))throw Error('分维边界不能越过同一维度的相邻姿态、开始或接回；保持可为0。');return result;
 }
 const steps=value.steps.map(s=>({...s}));let start=value.start,leave=value.leave;
 if(handle.kind==='start'){start=at;if(!follow)steps[0]={...steps[0]!,transition:sequenceRound(steps[0]!.transition-delta)};}
 else if(handle.kind==='return')leave=sequenceRound(leave+delta);
 else {const step=steps[handle.index];if(!step)throw Error('请选择仍存在的姿态。');
  if(handle.kind==='arrival'){steps[handle.index]={...step,transition:sequenceRound(step.transition+delta),hold:follow?step.hold:sequenceRound(step.hold-delta)};}
  else {steps[handle.index]={...step,hold:sequenceRound(step.hold+delta)};if(!follow){const next=steps[handle.index+1];if(next)steps[handle.index+1]={...next,transition:sequenceRound(next.transition-delta)};else leave=sequenceRound(leave-delta);}}
 }
 const result={...value,start,leave,steps};if(!validateCharacterPoseSequence(result))throw Error('边界不能越过相邻区间或0%／100%；过渡和接回须大于0，保持可为0。');return result;
}
export function snapPoseSequenceTime(at:number,duration:number,unit:'ms'|'percent',enabled:boolean,bypass=false){
 if(!enabled || bypass)return sequenceRound(at);const grid=unit==='ms'?2500/duration:5;return sequenceRound(Math.round(at/grid)*grid);
}
export function nudgePoseSequenceTime(at:number,duration:number,unit:'ms'|'percent',direction:1|-1,large:boolean,precise:boolean,snap:boolean){
 if(snap && !precise){const grid=unit==='ms'?2500/duration:5,next=direction>0?Math.floor(at/grid+1e-8)+1:Math.ceil(at/grid-1e-8)-1;return sequenceRound((next+direction*(large?4:0))*grid);}
 const step=unit==='ms'?(precise?1:large?50:10)*100/duration:precise?.1:large?5:1;return sequenceRound(at+step*direction);
}
