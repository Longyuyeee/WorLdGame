import {STORY_TIMED_AXES,validateStoryMotionAxisEase,validateStoryMotionAxisPose,type StoryMotion,type StoryMotionTimedAxis,type StoryMotionAxisPoint,type StoryMotionAxisEase} from '@world-studio/story-language';
import type {EditableCharacterPhase} from './character-phase-starts';
import {phaseAxisPoints} from './character-phase-axis-points';
import {phaseAxisPoseData} from './character-phase-axis-values';

export type PhaseMultiJoinSide='entry'|'exit';
export type PhaseMultiJoinEdge={mode:'none'}|{mode:'target'|'hold';duration:number;easing:StoryMotionAxisEase}|{mode:'pose';duration:number;easing:StoryMotionAxisEase;pose:number};
export interface PhaseMultiJoinPlan {schemaVersion:1;axes:Record<StoryMotionTimedAxis,Record<PhaseMultiJoinSide,PhaseMultiJoinEdge>>;}
export interface PhaseMultiJoinMarker {side:PhaseMultiJoinSide;mode:Exclude<PhaseMultiJoinEdge['mode'],'none'>;at:number;time:number;value:number;bodyAt:number;bodyTime:number;endpoint:boolean;}
export interface PhaseMultiJoinRange {start:number;end:number;windowStart:number;windowEnd:number;before:number;after:number;}
const labels={rotation:'旋转',scale:'缩放',opacity:'淡变'},round=(v:number)=>Number(v.toFixed(6)),object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v),keys=(v:object,names:string[])=>Object.keys(v).sort().join(',')===names.sort().join(','),number=(v:unknown,min:number,max:number):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max&&round(v)===v;
export function defaultPhaseMultiJoinPlan():PhaseMultiJoinPlan{return {schemaVersion:1,axes:{rotation:{entry:{mode:'none'},exit:{mode:'none'}},scale:{entry:{mode:'none'},exit:{mode:'none'}},opacity:{entry:{mode:'none'},exit:{mode:'none'}}}};}
export function hasPhaseMultiJoins(plan:PhaseMultiJoinPlan){return STORY_TIMED_AXES.some(a=>plan.axes[a].entry.mode!=='none'||plan.axes[a].exit.mode!=='none');}
export function validatePhaseMultiJoinPlan(v:unknown):v is PhaseMultiJoinPlan {
 if(!object(v)||!keys(v,['schemaVersion','axes'])||v.schemaVersion!==1||!object(v.axes)||!keys(v.axes,[...STORY_TIMED_AXES]))return false;
 const axes=v.axes;return STORY_TIMED_AXES.every(axis=>{const a=axes[axis];return object(a)&&keys(a,['entry','exit'])&&(['entry','exit'] as const).every(side=>{const edge=a[side];if(!object(edge))return false;if(edge.mode==='none')return keys(edge,['mode']);return ['target','pose','hold'].includes(String(edge.mode))&&keys(edge,edge.mode==='pose'?['mode','duration','easing','pose']:['mode','duration','easing'])&&number(edge.duration,.000001,5000)&&validateStoryMotionAxisEase(edge.easing)&&(edge.mode!=='pose'||validateStoryMotionAxisPose(axis,edge.pose));});});
}
export function phaseMultiJoinRange(m:StoryMotion,p:EditableCharacterPhase,axis:StoryMotionTimedAxis,ats:readonly number[]):PhaseMultiJoinRange {
 const d=phaseAxisPoints(m,p,axis),start=d.time(ats[0]!),end=d.time(ats.at(-1)!);if(!ats.length||![start,end].every(Number.isFinite)||ats[0]!<=0||ats.at(-1)!>=100)throw Error('先修正本维时间映射，再安排首尾接续。');return {start,end,windowStart:d.time(0),windowEnd:d.time(100),before:round(start-d.time(0)),after:round(d.time(100)-end)};
}
/** Add target-relative bridges after all source transforms; never bake them into source points. */
export function joinPhaseMultiAxis(m:StoryMotion,p:EditableCharacterPhase,axis:StoryMotionTimedAxis,body:readonly StoryMotionAxisPoint[],plan:PhaseMultiJoinPlan['axes'][StoryMotionTimedAxis]){
 const d=phaseAxisPoints(m,p,axis),data=phaseAxisPoseData(m,p,axis),points=body.map(point=>({...point})),markers:PhaseMultiJoinMarker[]=[];let entryEasing:StoryMotionAxisEase|undefined;
 for(const side of ['entry','exit'] as const){const edge=plan[side];if(edge.mode==='none')continue;const first=side==='entry',point=first?body[0]:body.at(-1);if(!point)throw Error('先选择已有来源，再安排首尾接续。');const time=d.time(point.at)+(first?-edge.duration:edge.duration),rawAt=(time-d.time(0))/(d.time(100)-d.time(0))*100,at=Number(rawAt.toFixed(2)),prefix=labels[axis]+(first?'进入':'结束');
  if(rawAt< -1e-8||rawAt>100+1e-8)throw Error(`${prefix}连接越过本维窗口；请缩短连接时长或给片段预留更多空间，所有维度都未应用。`);
  if(first?at>=point.at:at<=point.at)throw Error(`${prefix}连接太短，映射后会与源点撞点；所有维度都未应用。`);
  const value=round(edge.mode==='pose'?edge.pose:edge.mode==='hold'?data.value(point):data.sample(at)),endpoint=at===0||at===100;
  if(!validateStoryMotionAxisPose(axis,value))throw Error(`${prefix}姿态超出本维实际值范围，所有维度都未应用。`);
  if(endpoint&&Math.abs(value-(first?data.from:data.to))>1e-6)throw Error(`${prefix}落在固定阶段端点，姿态不能改写；请缩短连接时长或接回目标原动作。`);
  if(first){if(endpoint)entryEasing=edge.easing;else points.unshift({at,value:point.value,pose:value,easing:edge.easing});}
  else{points[points.length-1]={...points.at(-1)!,easing:edge.easing};if(!endpoint){const original=d.points.filter(pt=>pt.at<=at).at(-1)!;points.push({at,value:point.value,pose:value,easing:original.easing});}}
  markers.push({side,mode:edge.mode,at,time:d.time(at),value,bodyAt:point.at,bodyTime:d.time(point.at),endpoint});
 }
 return {points,markers,entryEasing};
}
