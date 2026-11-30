import {type StoryMotion} from '@world-studio/story-language';
import type {EditableCharacterPhase} from './character-phase-starts';
import {validateActionStudioMotion} from './character-action-studio';
import {characterPathMilliseconds} from './character-path-timing';
import {characterPhaseTempo,phaseTempoEaseInput,writeCharacterPhaseTraversalTimes} from './character-phase-tempo';

export interface PhaseTimeBoundary {index:number;kind:'move'|'hold';}
export interface PhaseBoundaryChunk extends PhaseTimeBoundary {start:number;end:number;}
export type PhaseBoundaryMode='fixed'|'ripple';
export interface PhaseBoundarySnap {enabled:boolean;grid:number;}
const same=(a:PhaseTimeBoundary,b:PhaseTimeBoundary)=>a.index===b.index&&a.kind===b.kind;
export function phaseBoundaryChunks(m:StoryMotion,phase:EditableCharacterPhase):PhaseBoundaryChunk[]{
 const s=characterPhaseTempo(m,phase);if(!s.path)return [];
 const times=characterPathMilliseconds(s.path,s.clip.duration,s.fraction),budget=s.clip.duration*s.fraction,indices=times.map((_,i)=>i);if(s.reverse)indices.reverse();let cursor=0;
 return indices.flatMap(index=>(s.reverse?['hold','move'] as const:['move','hold'] as const).map(kind=>{const start=cursor;cursor+=times[index]![kind];return {index,kind,start:phaseTempoEaseInput(start/budget,s.clip.easing)*budget,end:phaseTempoEaseInput(cursor/budget,s.clip.easing)*budget};}));
}
/** Round actual wall-clock allocation, keeping positive movement and an exact first-pass budget. */
export function phaseBoundaryIntegerChunks(chunks:readonly PhaseBoundaryChunk[],budget:number){
 const values=chunks.map(c=>Math.max(c.kind==='move'?1:0,Math.floor(c.end-c.start))),remainder=chunks.map((c,i)=>({i,fraction:c.end-c.start-Math.floor(c.end-c.start)})).sort((a,b)=>b.fraction-a.fraction||a.i-b.i);let delta=budget-values.reduce((a,b)=>a+b,0);
 for(const r of remainder){if(delta<=0)break;values[r.i]!++;delta--;}
 while(delta<0){const i=values.reduce((best,v,i)=>v-(chunks[i]!.kind==='move'?1:0)>values[best]!-(chunks[best]!.kind==='move'?1:0)?i:best,0);if(values[i]!<=(chunks[i]!.kind==='move'?1:0))throw Error('首程预算不足，请先增加阶段时长。');values[i]!--;delta++;}
 return values;
}
export function phaseBoundaryTime(m:StoryMotion,phase:EditableCharacterPhase,h:PhaseTimeBoundary){const c=phaseBoundaryChunks(m,phase).find(c=>same(c,h));if(!c)throw Error('请选择有效路径边界。');return c.end;}
export function phaseBoundaryLimits(m:StoryMotion,phase:EditableCharacterPhase,h:PhaseTimeBoundary,mode:PhaseBoundaryMode){
 const s=characterPhaseTempo(m,phase),chunks=phaseBoundaryChunks(m,phase),at=chunks.findIndex(c=>same(c,h));if(at<0||!['fixed','ripple'].includes(mode))throw Error('请选择有效边界与后续处理方式。');
 const budget=Math.round(s.clip.duration*s.fraction),values=phaseBoundaryIntegerChunks(chunks,budget),end=values.slice(0,at+1).reduce((a,b)=>a+b,0),minimum=chunks[at]!.kind==='move'?1:0;
 if(mode==='fixed'){if(at===chunks.length-1)return {min:end,max:end,locked:true};return {min:end-values[at]!+minimum,max:end+values[at+1]!-(chunks[at+1]!.kind==='move'?1:0),locked:false};}
 return {min:Math.max(end-values[at]!+minimum,Math.ceil(end+100*s.fraction-budget)),max:Math.floor(end+5000*s.fraction-budget),locked:false};
}
export function editPhaseTimeBoundary(m:StoryMotion,phase:EditableCharacterPhase,h:PhaseTimeBoundary,value:number,mode:PhaseBoundaryMode){
 validateActionStudioMotion(m);if(!Number.isFinite(value))throw Error('边界时间需为有限数值。');
 const s=characterPhaseTempo(m,phase),chunks=phaseBoundaryChunks(m,phase),at=chunks.findIndex(c=>same(c,h));if(at<0||!['fixed','ripple'].includes(mode))throw Error('请选择有效边界与后续处理方式。');
 const limit=phaseBoundaryLimits(m,phase,h,mode),target=Math.round(value);if(limit.locked&&Math.abs(value-chunks[at]!.end)<.5)return m;
 if(target<limit.min||target>limit.max||limit.locked)throw Error(limit.locked?'这是阶段结束边界；切换“后续顺延”可调整总长。':'不能越过相邻边界或阶段时长范围；移动至少1ms、停留至少0ms。');
 if(Math.abs(value-chunks[at]!.end)<.5)return m;
 const budget=Math.round(s.clip.duration*s.fraction),values=phaseBoundaryIntegerChunks(chunks,budget),old=values.slice(0,at+1).reduce((a,b)=>a+b,0),delta=target-old;values[at]!+=delta;if(mode==='fixed')values[at+1]!-=(delta);
 const total=values.reduce((a,b)=>a+b,0),duration=mode==='fixed'?s.clip.duration:Math.round(total/s.fraction),times=Array.from({length:chunks.length/2},()=>({move:0,hold:0}));chunks.forEach((c,i)=>{times[c.index]![c.kind]=values[i]!;});
 return writeCharacterPhaseTraversalTimes(m,phase,times,duration);
}
export function snapPhaseBoundaryTime(value:number,snap:PhaseBoundarySnap,marks:readonly number[],tolerance:number,alt=false){
 if(!Number.isFinite(value)||!Number.isInteger(snap.grid)||snap.grid<1||snap.grid>1000)throw Error('时间或吸附网格无效。');if(!snap.enabled||alt)return Math.round(value);
 let nearest=Math.round(value/snap.grid)*snap.grid,distance=Math.abs(nearest-value);for(const mark of marks){const rounded=Math.round(mark),d=Math.abs(rounded-value);if(Number.isFinite(mark)&&d<=Math.max(0,tolerance)&&d<distance){nearest=rounded;distance=d;}}return nearest;
}
export function nudgePhaseBoundaryTime(time:number,direction:1|-1,snap:PhaseBoundarySnap,shift=false,alt=false){const step=alt?1:(snap.enabled?snap.grid:1)*(shift?10:1);return snapPhaseBoundaryTime(time+direction*step,snap,[],0,alt);}
