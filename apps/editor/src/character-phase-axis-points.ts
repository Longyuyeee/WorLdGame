import {validateStoryMotionAxisPose,sampleStoryMotionAxisFrames,storyMotionAxisFrames,type StoryMotion,type StoryMotionTimedAxis,type StoryMotionAxisPoint} from '@world-studio/story-language';
import {phaseAxisPoseData} from './character-phase-axis-values';
import type {EditableCharacterPhase} from './character-phase-starts';
import {setCharacterPhaseAxisWindow,characterPhaseAxisTiming,writeCharacterPhaseAxisTiming} from './character-phase-axis-timing';
import {phaseAxisTimeData} from './character-phase-axis-time-edit';
export const PHASE_AXIS_POINT_LIMIT=14;
export const PHASE_AXIS_POINT_STARTS={pause:'中途停一下',rebound:'回摆再到达',steps:'三段阶梯',early:'提前到达并保持',direct:'直接到达'} as const;
const round=(n:number)=>Number(n.toFixed(2));
export function phaseAxisPoints(m:StoryMotion,p:EditableCharacterPhase,axis:StoryMotionTimedAxis){const d=phaseAxisTimeData(m,p);if(!d.axes.includes(axis))throw Error('当前阶段不能编辑这个表现维度。');const window=d.window(axis),points:StoryMotionAxisPoint[]=[{at:0,value:0,easing:window.easing},...(window.points??[]),{at:100,value:100,easing:'linear'}];return {...d,window,points,time:(at:number)=>d.budget*(window.start+(window.end-window.start)*at/100)/100};}
export function writePhaseAxisPoints(m:StoryMotion,p:EditableCharacterPhase,axis:StoryMotionTimedAxis,points:readonly StoryMotionAxisPoint[]|undefined){const d=phaseAxisPoints(m,p,axis),{points:_old,...window}=d.window;if(!points?.length&&!d.window.points)return m;return setCharacterPhaseAxisWindow(m,p,axis,{...window,...(points?.length?{points:structuredClone(points)}:{})});}
export function phaseAxisPointPreset(m:StoryMotion,p:EditableCharacterPhase,axis:StoryMotionTimedAxis,kind:keyof typeof PHASE_AXIS_POINT_STARTS){const point=(at:number,value:number,easing:StoryMotionAxisPoint['easing']='ease-in-out')=>({at,value,easing});const starts:Record<keyof typeof PHASE_AXIS_POINT_STARTS,StoryMotionAxisPoint[]|undefined>={direct:undefined,pause:[point(30,45,'linear'),point(60,45,'ease-out')],rebound:[point(35,75),point(65,30,'ease-out')],steps:[point(20,35,'linear'),point(35,35,'ease-out'),point(55,70,'linear'),point(70,70,'ease-out'),point(85,100,'linear')],early:[point(65,100,'linear')]};if(!Object.hasOwn(starts,kind))throw Error('请选择有效变化起点。');return writePhaseAxisPoints(m,p,axis,starts[kind]);}
export function editPhaseAxisPoint(m:StoryMotion,p:EditableCharacterPhase,axis:StoryMotionTimedAxis,index:number,point:StoryMotionAxisPoint){
 const d=phaseAxisPoints(m,p,axis);if(!Number.isInteger(index)||index<0||index>=d.points.length)throw Error('请选择有效变化点。');
 if(index===0){if(point.at!==0||point.value!==0)throw Error('起始点位置与到达比例固定。');return setCharacterPhaseAxisWindow(m,p,axis,{...d.window,easing:point.easing});}
 if(index===d.points.length-1)throw Error('完成点固定；可在它之前添加变化点。');
 if(!Number.isFinite(point.at)||!Number.isFinite(point.value)||point.value<0||point.value>100||point.pose!==undefined&&!validateStoryMotionAxisPose(axis,point.pose)||point.at<=d.points[index-1]!.at||point.at>=d.points[index+1]!.at)throw Error('变化点需位于相邻点之间，到达比例为0–100%，独立数值需有效；候选保持。');
 const points=d.points.slice(1,-1).map((v,i)=>i===index-1?point:v);return writePhaseAxisPoints(m,p,axis,points);
}
export function addPhaseAxisPoint(m:StoryMotion,p:EditableCharacterPhase,axis:StoryMotionTimedAxis,index:number,kind:'middle'|'hold'|'head',head=0){
 const d=phaseAxisPoints(m,p,axis);if((d.window.points?.length??0)>=PHASE_AXIS_POINT_LIMIT)throw Error('每维最多14个内部变化点。');
 if(!Number.isInteger(index)||index<0||index>=d.points.length)throw Error('请选择有效变化点。');
 const a=d.points[index]!,b=d.points[index+1];let at:number,value:number,easing=a.easing;
 if(kind==='head'){if(!Number.isFinite(head))throw Error('播放头时间无效。');at=round((head/d.budget*100-d.window.start)/(d.window.end-d.window.start)*100);value=round(sampleStoryMotionAxisFrames(storyMotionAxisFrames('exit',d.spec.clip.kind,d.window),d.window.start+(d.window.end-d.window.start)*at/100)*100);const segment=[...d.points].reverse().find(point=>point.at<at);if(segment)easing=segment.easing;}
 else{if(!b)throw Error('完成点之后没有可编辑时间，请先选前面的点。');at=round((a.at+b.at)/2);value=kind==='hold'?a.value:round(sampleStoryMotionAxisFrames(storyMotionAxisFrames('exit',d.spec.clip.kind,d.window),d.window.start+(d.window.end-d.window.start)*at/100)*100);}
 if(at<=0||at>=100||d.points.some(point=>point.at===at))throw Error('新增点需在窗口内部，并与已有点留出时间。');
 const pose=d.window.points?.some(point=>point.pose!==undefined)?Number((kind==='hold'?phaseAxisPoseData(m,p,axis).value(a):phaseAxisPoseData(m,p,axis).sample(at)).toFixed(6)):undefined;
 const points=[...(d.window.points??[]),{at,value,easing,...(pose===undefined?{}:{pose})}].sort((a,b)=>a.at-b.at),next=writePhaseAxisPoints(m,p,axis,points);return {motion:next,index:points.findIndex(point=>point.at===at)+1};
}
export function removePhaseAxisPoint(m:StoryMotion,p:EditableCharacterPhase,axis:StoryMotionTimedAxis,index:number){const d=phaseAxisPoints(m,p,axis);if(!Number.isInteger(index)||index<=0||index>=d.points.length-1)throw Error('只能删除内部变化点。');return writePhaseAxisPoints(m,p,axis,d.points.slice(1,-1).filter((_,i)=>i!==index-1));}
/** Borrow interior progress points; target windows, first-segment easing and all unrelated channels stay local. */
export function copyCharacterPhaseAxisPoints(target:StoryMotion,source:StoryMotion,phase:EditableCharacterPhase){const t=characterPhaseAxisTiming(target,phase),s=characterPhaseAxisTiming(source,phase),next={...t.timing};for(const axis of t.axes){const points=s.timing?.[axis]?.points,current=t.timing?.[axis];if(!points&&!current?.points)continue;const {points:_old,...window}=current??{start:0,end:100,easing:t.spec.clip.easing};next[axis]={...window,...(points?{points:structuredClone(points)}:{})};}return writeCharacterPhaseAxisTiming(target,phase,Object.keys(next).length?next:undefined);}
