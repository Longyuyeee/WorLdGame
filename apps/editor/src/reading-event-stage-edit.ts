import {isWebReadingEventStage,type WebReadingEvent,type WebReadingEventStage,type WebReadingEventStageCue} from '@world-studio/project-domain';
import {newReadingEvent} from './reading-event-edit';
import {performanceEnd,type PerformanceCue} from './performance-arrangement';
import type {JointPerformancePreset} from './joint-performance';
export function conditionStageCue(c:PerformanceCue):WebReadingEventStageCue|undefined{
 const cue={id:c.id,command:c.command,at:c.at,parameters:{...c.parameters}};
 return isWebReadingEventStage({name:'动作',cues:[cue],takeReading:true,readingAt:0})?cue as WebReadingEventStageCue:undefined;
}
export function readingEventFromJoint(rule:WebReadingEvent,preset:JointPerformancePreset):WebReadingEvent{
 const cues=preset.stage.cues.flatMap(c=>{const next=conditionStageCue(c);return next?[next]:[];});if(!cues.length)throw Error('这份组合还没有可调用的视觉动作。声音、视频和外部副作用不在本轮条件舞台范围。');
 const source={id:'readingensemble_conditional_joint',name:preset.name,tracks:structuredClone(preset.reading.tracks??[]),...(preset.reading.text?{text:structuredClone(preset.reading.text)}:{}),...(preset.reading.looks?{looks:structuredClone(preset.reading.looks)}:{})},seed=newReadingEvent([],source);
 return {...rule,source:seed.source,parts:seed.parts,stage:{name:preset.name,cues,readingAt:0,takeReading:true}};
}
export function stageReadingAfter(stage:WebReadingEventStage){return performanceEnd({cues:stage.cues,waitForEnd:true,hold:0,restoreText:false});}
