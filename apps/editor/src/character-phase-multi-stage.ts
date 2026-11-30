import {STORY_TIMED_AXES,validateStoryMotionAxisPose,type StoryMotion,type StoryMotionTimedAxis} from '@world-studio/story-language';
import type {EditableCharacterPhase} from './character-phase-starts';
import type {PhaseMultiSelection} from './character-phase-multi-points';
import {phaseMultiSelected} from './character-phase-multi-points';
import {phaseAxisPoseData} from './character-phase-axis-values';
import {phaseAxisPoints} from './character-phase-axis-points';
import {phasePointPose} from './character-phase-point-pose';
import {characterPhaseAxisTiming,writeCharacterPhaseAxisTiming,PHASE_AXIS_LABELS} from './character-phase-axis-timing';
const round=(v:number)=>Number(v.toFixed(6));
export interface PhaseMultiPoseAdjustment {rotation:number;scale:number;opacity:number;}
export const MULTI_POSE_IDENTITY:PhaseMultiPoseAdjustment={rotation:0,scale:100,opacity:0};
export function phaseMultiPoseGroups(m:StoryMotion,p:EditableCharacterPhase,selection:PhaseMultiSelection){
 const d=phaseMultiSelected(m,p,selection);if(Object.keys(selection).some(axis=>!STORY_TIMED_AXES.includes(axis as StoryMotionTimedAxis)||!d.rows.some(r=>r.axis===axis)&&(selection[axis as StoryMotionTimedAxis]?.length??0)>0))throw Error('选区包含当前阶段不支持的维度。');
 return STORY_TIMED_AXES.flatMap(axis=>{const rows=d.rows.filter(r=>r.axis===axis);if(!rows.length)return [];const data=phaseAxisPoseData(m,p,axis),pose=phasePointPose(m,p,axis,rows[0]!.index),points=rows.map(row=>({...row,value:round(data.value(row.point))}));return [{axis,points,limit:data.limit,pivotX:pose.pivotX,pivotY:pose.pivotY}];});
}
/** Selected internal points only. Validate every axis before a single authored write. */
export function adjustPhaseMultiPoses(m:StoryMotion,p:EditableCharacterPhase,selection:PhaseMultiSelection,a:PhaseMultiPoseAdjustment){
 const groups=phaseMultiPoseGroups(m,p,selection);if(!groups.length)throw Error('先选择至少一个内部点。');if(Object.keys(a).sort().join(',')!=='opacity,rotation,scale'||Object.values(a).some(v=>!Number.isFinite(v))||a.scale<=0)throw Error('请填写有效的角度、正数缩放倍率和可见度偏移。');
 const timing={...characterPhaseAxisTiming(m,p).timing};let changed=false;
 for(const axis of STORY_TIMED_AXES){const delta=a[axis],active=delta!==MULTI_POSE_IDENTITY[axis];if(!active)continue;const group=groups.find(g=>g.axis===axis);if(!group)throw Error(`先选择${PHASE_AXIS_LABELS[axis]}内部点，再调整该维。`);const data=phaseAxisPoints(m,p,axis),values=new Map(group.points.map(point=>[point.index,round(axis==='scale'?point.value*delta/100:point.value+delta)]));if([...values.values()].some(v=>!validateStoryMotionAxisPose(axis,v)))throw Error(`${PHASE_AXIS_LABELS[axis]}选区会超出${group.limit.min}–${group.limit.max}${group.limit.unit}，整组未应用。`);
  const points=data.points.slice(1,-1).map((point,i)=>{const pose=values.get(i+1);if(pose===undefined||pose===group.points.find(v=>v.index===i+1)?.value)return point;changed=true;return {...point,pose};});timing[axis]={...data.window,points};
 }
 return changed?writeCharacterPhaseAxisTiming(m,p,timing):m;
}
export function phaseMultiStageAnchor(m:StoryMotion,p:EditableCharacterPhase,selection:PhaseMultiSelection,axis:StoryMotionTimedAxis,index:number){
 const group=phaseMultiPoseGroups(m,p,selection).find(g=>g.axis===axis),anchor=group?.points.find(point=>point.index===index);if(!group||!anchor)throw Error('请选择当前维度中仍被选中的参考点。');const {limit}=group,min=axis==='scale'?anchor.value*Math.max(...group.points.map(point=>limit.min/point.value)):anchor.value+Math.max(...group.points.map(point=>limit.min-point.value)),max=axis==='scale'?anchor.value*Math.min(...group.points.map(point=>limit.max/point.value)):anchor.value+Math.min(...group.points.map(point=>limit.max-point.value));
 return {...group,anchor,min:round(Math.ceil((min-1e-9)*1e6)/1e6),max:round(Math.floor((max+1e-9)*1e6)/1e6)};
}
export function editPhaseMultiOnStage(m:StoryMotion,p:EditableCharacterPhase,selection:PhaseMultiSelection,axis:StoryMotionTimedAxis,index:number,value:number){
 const group=phaseMultiStageAnchor(m,p,selection,axis,index);if(!Number.isFinite(value)||value<group.min||value>group.max)throw Error('选区舞台调整超出共同范围，整组未应用。');return adjustPhaseMultiPoses(m,p,selection,{...MULTI_POSE_IDENTITY,[axis]:axis==='scale'?value/group.anchor.value*100:value-group.anchor.value});
}
