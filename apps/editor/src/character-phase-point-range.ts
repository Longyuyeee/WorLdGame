import {validateStoryMotionAxisEase,type StoryMotion,type StoryMotionTimedAxis,type StoryMotionAxisPoint} from '@world-studio/story-language';
import type {EditableCharacterPhase} from './character-phase-starts';
import {phaseAxisPoints,writePhaseAxisPoints} from './character-phase-axis-points';
import {setCharacterPhaseAxisWindow} from './character-phase-axis-timing';
export type PhasePointRangeAnchor='start'|'end'|'center';
export function phasePointSelectionRange(m:StoryMotion,p:EditableCharacterPhase,a:StoryMotionTimedAxis,indices:readonly number[]){
 const d=phaseAxisPoints(m,p,a),ids=[...new Set(indices)].sort((a,b)=>a-b);if(ids.length<2||ids.some(i=>!Number.isInteger(i)||i<=0||i>=d.points.length-1))throw Error('至少选择两个内部变化点再拉伸时间。');
 const first=d.points[ids[0]!]!.at,last=d.points[ids.at(-1)!]!.at;return {...d,ids,first,last,start:d.time(first),end:d.time(last)};
}
/** Fit selected points only. Unselected interior neighbors remain real constraints. */
export function fitPhasePointRange(m:StoryMotion,p:EditableCharacterPhase,a:StoryMotionTimedAxis,indices:readonly number[],start:number,end:number){
 const d=phasePointSelectionRange(m,p,a,indices);if(![start,end].every(Number.isFinite)||end<=start)throw Error('选区开始与结束需为有效毫秒，结束晚于开始。');
 const windowStart=d.time(0),windowSpan=d.time(100)-windowStart,s=(start-windowStart)/windowSpan*100,e=(end-windowStart)/windowSpan*100;
 const points=d.points.slice(1,-1).map((point,i)=>d.ids.includes(i+1)?{...point,at:Number((s+(point.at-d.first)/(d.last-d.first)*(e-s)).toFixed(2))}:point),all=[d.points[0]!,...points,d.points.at(-1)!];
 if(points.some((point,i)=>point.at<=all[i]!.at||point.at>=all[i+2]!.at))throw Error('选区拉伸会越过未选点或固定端点；整组未应用。');
 if(points.every((point,i)=>point.at===d.points[i+1]!.at))return m;return writePhaseAxisPoints(m,p,a,points);
}
export function scalePhasePointRange(m:StoryMotion,p:EditableCharacterPhase,a:StoryMotionTimedAxis,indices:readonly number[],percent:number,anchor:PhasePointRangeAnchor){
 const d=phasePointSelectionRange(m,p,a,indices);if(!Number.isFinite(percent)||percent<=0||percent>10000||!['start','end','center'].includes(anchor))throw Error('时间倍率需大于0且不超过10000%，并选择固定点。');
 const center=anchor==='start'?d.start:anchor==='end'?d.end:(d.start+d.end)/2,k=percent/100;return fitPhasePointRange(m,p,a,indices,center+(d.start-center)*k,center+(d.end-center)*k);
}
export function setPhasePointEasing(m:StoryMotion,p:EditableCharacterPhase,a:StoryMotionTimedAxis,indices:readonly number[],easing:StoryMotionAxisPoint['easing']){
 const d=phaseAxisPoints(m,p,a),ids=[...new Set(indices)];if(!validateStoryMotionAxisEase(easing)||!ids.length||ids.some(i=>!Number.isInteger(i)||i<0||i>=d.points.length-1))throw Error('请选择有效段落和缓动曲线；完成点没有后续段。');
 if(ids.every(i=>d.points[i]!.easing===easing))return m;
 const window={...d.window,...(ids.includes(0)?{easing}:{}),...(d.window.points?{points:d.window.points.map((v,i)=>ids.includes(i+1)?{...v,easing}:v)}:{})};return setCharacterPhaseAxisWindow(m,p,a,window);
}
export function phasePointBoxSelection(points:readonly StoryMotionAxisPoint[],from:{at:number;value:number},to:{at:number;value:number},previous:readonly number[],mode:'replace'|'add'|'subtract'){
 const hits=points.flatMap((p,i)=>i>0&&i<points.length-1&&p.at>=Math.min(from.at,to.at)&&p.at<=Math.max(from.at,to.at)&&p.value>=Math.min(from.value,to.value)&&p.value<=Math.max(from.value,to.value)?[i]:[]);
 return (mode==='subtract'?previous.filter(i=>!hits.includes(i)):mode==='add'?[...new Set([...previous,...hits])]:hits).filter(i=>i>0&&i<points.length-1).sort((a,b)=>a-b);
}
