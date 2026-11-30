import {STORY_POSE_AXES,STORY_TRACK_LIMIT,type StoryMotionClip,type StoryMotionTrackPoint,type StoryPoseAxis} from '@world-studio/story-language';
import type {CanonicalProject,JsonValue} from '@world-studio/project-domain';
import {characterPoseTracks,withCharacterPoseTracks,POSE_TRACK_NAMES} from './character-pose-tracks';
import {characterTrackPoseAt,poseRound,type CharacterTrackPose} from './character-track-pose';
import {validateCharacterTrackFragment,type CharacterTrackFragment} from './character-track-fragments';
import type {CharacterTrackSelection} from './character-track-selection';

type Easing=StoryMotionTrackPoint['easing'];
export interface PoseSequenceAxisTiming {readonly offset:number;readonly hold:number;readonly easing:Easing;}
export interface PoseSequenceAxisReturn {readonly offset:number;readonly easing:Easing;}
export interface CharacterPoseSequenceStep {readonly name:string;readonly pose:CharacterTrackPose;readonly transition:number;readonly hold:number;readonly easing:Easing;readonly axes?:readonly StoryPoseAxis[];readonly axisTiming?:Partial<Record<StoryPoseAxis,PoseSequenceAxisTiming>>;}
export interface CharacterPoseSequence {readonly name:string;readonly unit:'px'|'stage'|'character';readonly sourceDuration:number;readonly axes:readonly StoryPoseAxis[];readonly start:number;readonly leave:number;readonly leaveEasing:Easing;readonly steps:readonly CharacterPoseSequenceStep[];readonly axisReturns?:Partial<Record<StoryPoseAxis,PoseSequenceAxisReturn>>;}
export const CHARACTER_POSE_SEQUENCE_BYTES=65536,CHARACTER_POSE_SEQUENCE_LIMIT=24;
export const sequenceRound=(n:number)=>Number(n.toFixed(2));
const object=(v:unknown):v is Record<string,unknown>=>!!v && typeof v==='object' && !Array.isArray(v);
const keys=(v:Record<string,unknown>,fields:readonly string[])=>Object.keys(v).sort().join(',')===[...fields].sort().join(',');
const label=(v:unknown):v is string=>typeof v==='string' && v.trim()===v && v.length>0 && v.length<=60;
const time=(v:unknown,lo:number)=>typeof v==='number' && Number.isFinite(v) && v>=lo && v<=99.98 && sequenceRound(v)===v;
const ease=(v:unknown)=>['linear','ease-in','ease-out','ease-in-out'].includes(String(v));
/** Omitted participation inherits the recipe; an empty list only reserves time. */
export function poseSequenceStepAxes(value:CharacterPoseSequence,step:CharacterPoseSequenceStep,allowed:readonly StoryPoseAxis[]=value.axes):StoryPoseAxis[]{return STORY_POSE_AXES.filter(a=>value.axes.includes(a)&&allowed.includes(a)&&(step.axes===undefined||step.axes.includes(a)));}
export function withPoseSequenceStepAxes(step:CharacterPoseSequenceStep,axes:readonly StoryPoseAxis[]|null):CharacterPoseSequenceStep {const next={...step};if(axes===null)delete next.axes;else next.axes=STORY_POSE_AXES.filter(a=>axes.includes(a));return next;}
export function characterPoseSequenceTimes(value:CharacterPoseSequence){let time=value.start;const steps=value.steps.map(step=>{const from=time,at=sequenceRound(time+step.transition),end=sequenceRound(at+step.hold);time=end;return {from,at,end};});return {steps,to:sequenceRound(time+value.leave)};}
/** Overrides follow the shared arrival/return clock; each hold has its own duration. */
export function characterPoseSequenceAxisTimes(value:CharacterPoseSequence,axis:StoryPoseAxis){
 const shared=characterPoseSequenceTimes(value);let from=value.start;
 const steps=value.steps.flatMap((step,index)=>{if(!poseSequenceStepAxes(value,step).includes(axis))return [];const own=step.axisTiming?.[axis],at=sequenceRound(shared.steps[index]!.at+(own?.offset??0)),end=sequenceRound(at+(own?.hold??step.hold)),result={index,from,at,end,easing:own?.easing??step.easing};from=end;return [result];});
 return {steps,to:sequenceRound(shared.to+(value.axisReturns?.[axis]?.offset??0)),easing:value.axisReturns?.[axis]?.easing??value.leaveEasing};
}
const offset=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=99.98&&sequenceRound(v)===v;
const axisMap=(v:unknown,fields:readonly string[],hold=false)=>object(v)&&Object.keys(v).every(a=>STORY_POSE_AXES.includes(a as StoryPoseAxis)&&object(v[a])&&keys(v[a],fields)&&offset(v[a].offset)&&ease(v[a].easing)&&(!hold||time(v[a].hold,0)));
export function validateCharacterPoseSequenceParameters(v:unknown):v is CharacterPoseSequence {
 if(!object(v) || !keys(v,['name','unit','sourceDuration','axes','start','leave','leaveEasing','steps',...('axisReturns' in v?['axisReturns']:[])]) || ('axisReturns' in v&&!axisMap(v.axisReturns,['offset','easing'])) || !label(v.name) || !['px','stage','character'].includes(String(v.unit)) || typeof v.sourceDuration!=='number' || !Number.isInteger(v.sourceDuration) || v.sourceDuration<100 || v.sourceDuration>5000 || !Array.isArray(v.axes) || !v.axes.length || new Set(v.axes).size!==v.axes.length || !v.axes.every(a=>STORY_POSE_AXES.includes(a)) || !time(v.start,.01) || !time(v.leave,.01) || !ease(v.leaveEasing) || !Array.isArray(v.steps) || !v.steps.length || v.steps.length>4)return false;
 const limit=v.unit==='px'?240:100;
 if(!v.steps.every(s=>object(s) && keys(s,['name','pose','transition','hold','easing',...('axes' in s?['axes']:[]),...('axisTiming' in s?['axisTiming']:[])]) && (!('axisTiming' in s)||axisMap(s.axisTiming,['offset','hold','easing'],true)) && (!('axes' in s)||Array.isArray(s.axes)&&new Set(s.axes).size===s.axes.length&&s.axes.every(a=>STORY_POSE_AXES.includes(a))) && label(s.name) && time(s.transition,.01) && time(s.hold,0) && ease(s.easing) && object(s.pose) && keys(s.pose,STORY_POSE_AXES) && STORY_POSE_AXES.every(axis=>{const n=(s.pose as Record<string,unknown>)[axis];return typeof n==='number' && Number.isFinite(n) && n>=(axis==='scale'?.5:axis==='rotation'?-45:-limit) && n<=(axis==='scale'?1.5:axis==='rotation'?45:limit) && poseRound(n,axis)===n;})))return false;
 return characterPoseSequenceTimes(v as unknown as CharacterPoseSequence).to<100;
}
export function validateCharacterPoseSequence(v:unknown):v is CharacterPoseSequence {
 if(!validateCharacterPoseSequenceParameters(v))return false;const value=v;
 return value.axes.every(axis=>{const t=characterPoseSequenceAxisTimes(value,axis);return !t.steps.length||t.to<100&&t.steps.every(s=>s.at>s.from&&s.end>=s.at)&&t.to>t.steps.at(-1)!.end;});
}
export function newCharacterPoseSequence(clip:StoryMotionClip,at:number,axes:readonly StoryPoseAxis[]=STORY_POSE_AXES):CharacterPoseSequence {
 const anchor=at>0 && at<100?at:30,start=sequenceRound(Math.max(.01,Math.min(10,anchor-10))),first=sequenceRound(Math.max(start+5,Math.min(anchor,40)));
 return {name:'我的姿态接力',unit:clip.shape?.unit ?? 'px',sourceDuration:clip.duration,axes:[...axes],start,leave:15,leaveEasing:'ease-in-out',steps:[{name:'姿态1',pose:characterTrackPoseAt(clip,first),transition:sequenceRound(first-start),hold:8,easing:'ease-in-out'}]};
}
/** Bake the entire sequence atomically; saved recipes retain the editable steps separately. */
export function composeCharacterPoseSequence(clip:StoryMotionClip,value:CharacterPoseSequence,locked:readonly StoryPoseAxis[]=[]):{clip:StoryMotionClip;selection:CharacterTrackSelection;fragment:CharacterTrackFragment;replaced:number} {
 if(!validateCharacterPoseSequence(value))throw Error('请检查1–4个姿态、名称、数值和时长；接回位置必须小于100%。');
 const allowed=value.axes.filter(a=>!locked.includes(a));if(!allowed.length)throw Error('请选择未锁定的轨道。');
 const axes=allowed.filter(a=>value.steps.some(s=>poseSequenceStepAxes(value,s,allowed).includes(a)));if(!axes.length)throw Error('至少让一个姿态参与未锁定的维度；未参与的姿态只安排时间。');
 if(value.unit!==(clip.shape?.unit ?? 'px') && axes.some(a=>a==='x' || a==='y'))throw Error('位移单位不同，请先载入并明确按目标单位使用数值。');
 const from=value.start,to=Math.max(...axes.map(a=>characterPoseSequenceAxisTimes(value,a).to)),tracks=characterPoseTracks(clip),next={...tracks},begin=characterTrackPoseAt(clip,from),parts:Partial<Record<StoryPoseAxis,readonly StoryMotionTrackPoint[]>>={},selection:Partial<Record<StoryPoseAxis,number[]>>={};let replaced=0;
 for(const axis of axes){const times=characterPoseSequenceAxisTimes(value,axis),to=times.to,end=characterTrackPoseAt(clip,to),points:StoryMotionTrackPoint[]=[{at:from,value:begin[axis],easing:times.steps[0]!.easing}];
  times.steps.forEach((t,i)=>{const step=value.steps[t.index]!,outgoing=times.steps[i+1]?.easing ?? times.easing;points.push({at:t.at,value:step.pose[axis],easing:t.end>t.at?'linear':outgoing});if(t.end>t.at)points.push({at:t.end,value:step.pose[axis],easing:outgoing});});
  points.push({at:to,value:end[axis],easing:tracks[axis].filter(p=>p.at<=to).at(-1)!.easing});
  const kept=tracks[axis].filter(p=>p.at<from || p.at>to);if(kept.length+points.length>STORY_TRACK_LIMIT)throw Error(`${POSE_TRACK_NAMES[axis]}生成后超过12节点，请扩大覆盖区间、缩减姿态或减少原节点。`);
  replaced+=tracks[axis].length-kept.length;next[axis]=[...kept,...points].sort((a,b)=>a.at-b.at);selection[axis]=points.map(p=>next[axis].indexOf(p));parts[axis]=points.map(p=>({...p,at:sequenceRound(p.at-from)}));
 }
 const fragment:CharacterTrackFragment={name:value.name,unit:clip.shape?.unit ?? 'px',sourceDuration:clip.duration,span:sequenceRound(to-from),tracks:parts};if(!validateCharacterTrackFragment(fragment))throw Error('接力片段超出可保存范围。');
 const result=withCharacterPoseTracks(clip,next);return {clip:JSON.stringify(result)===JSON.stringify(clip)?clip:result,selection,fragment,replaced};
}
export function adaptCharacterPoseSequence(clip:StoryMotionClip,source:CharacterPoseSequence,axes:readonly StoryPoseAxis[],reinterpret=false):CharacterPoseSequence {
 if(!validateCharacterPoseSequence(source))throw Error('来源接力配方无效。');const chosen=STORY_POSE_AXES.filter(a=>axes.includes(a) && source.axes.includes(a));if(!chosen.length)throw Error('来源中没有当前选择的轨道。');
 const unit=clip.shape?.unit ?? 'px';if(unit!==source.unit && chosen.some(a=>a==='x' || a==='y') && !reinterpret)throw Error('位移单位不同：只借旋转／缩放，或明确按目标单位使用数值。');
 const times=characterPoseSequenceTimes(source),result:CharacterPoseSequence={...structuredClone(source),unit,sourceDuration:clip.duration,axes:chosen,steps:source.steps.map((s,i)=>({...s,pose:{...characterTrackPoseAt(clip,times.steps[i]!.at),...Object.fromEntries(chosen.map(axis=>[axis,s.pose[axis]]))}}))};
 if(!validateCharacterPoseSequence(result))throw Error('来源数值超出目标单位范围，请减少取用维度或先调整来源。');return result;
}
export function exportCharacterPoseSequence(recipe:CharacterPoseSequence){if(!validateCharacterPoseSequence(recipe))throw Error('请先修正接力配方。');return JSON.stringify({format:'world-character-pose-sequence',schemaVersion:recipe.axisReturns!==undefined||recipe.steps.some(s=>s.axisTiming!==undefined)?3:recipe.steps.some(s=>s.axes!==undefined)?2:1,recipe},null,2);}
export function importCharacterPoseSequence(text:string):CharacterPoseSequence {if(new TextEncoder().encode(text).length>CHARACTER_POSE_SEQUENCE_BYTES)throw Error('接力配方文件最大64KB。');let v:unknown;try{v=JSON.parse(text);}catch{throw Error('无法读取接力配方JSON。');}if(!object(v) || !keys(v,['format','schemaVersion','recipe']) || v.format!=='world-character-pose-sequence' || ![1,2,3].includes(Number(v.schemaVersion)) || typeof v.schemaVersion!=='number' || !validateCharacterPoseSequence(v.recipe) || v.schemaVersion===1&&v.recipe.steps.some(s=>s.axes!==undefined) || v.schemaVersion<3&&(v.recipe.axisReturns!==undefined||v.recipe.steps.some(s=>s.axisTiming!==undefined)))throw Error('接力配方格式或参数无效。');return structuredClone(v.recipe);}
export function readCharacterPoseSequences(project:CanonicalProject):readonly CharacterPoseSequence[] {const v=project.ui.preservedFields?.characterPoseSequences ?? [];if(!Array.isArray(v) || v.length>CHARACTER_POSE_SEQUENCE_LIMIT || !v.every(validateCharacterPoseSequence) || new Set(v.map(s=>s.name)).size!==v.length)throw Error('工程姿态接力库无效，请保留数据并修正。');return structuredClone(v);}
export function writeCharacterPoseSequences(project:CanonicalProject,items:readonly CharacterPoseSequence[]):CanonicalProject {if(items.length>CHARACTER_POSE_SEQUENCE_LIMIT || !items.every(validateCharacterPoseSequence) || new Set(items.map(s=>s.name)).size!==items.length)throw Error('最多保存24个名称不同的有效接力配方。');return {...project,ui:{...project.ui,preservedFields:{...project.ui.preservedFields,characterPoseSequences:structuredClone(items) as unknown as JsonValue}}};}
