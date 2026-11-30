import type {StoryMotion} from '@world-studio/story-language';
import type {EditableCharacterPhase} from './character-phase-starts';
import {validateActionStudioMotion} from './character-action-studio';
import {characterPhaseTempo,writeCharacterPhaseTraversalTimes} from './character-phase-tempo';
import {phaseBoundaryChunks,phaseBoundaryIntegerChunks,type PhaseBoundaryMode,type PhaseTimeBoundary} from './character-phase-boundaries';

export const phaseBoundaryKey=(h:PhaseTimeBoundary)=>`${h.index}:${h.kind}`;
export type PhaseBoundaryTransform={kind:'shift';delta:number}|{kind:'scale';percent:number;anchor:'start'|'end'|'zero'};
function selectionData(m:StoryMotion,phase:EditableCharacterPhase,selection:readonly PhaseTimeBoundary[],mode:PhaseBoundaryMode){
 validateActionStudioMotion(m);
 if(!['fixed','ripple'].includes(mode))throw Error('请选择有效的后续处理方式。');
 const spec=characterPhaseTempo(m,phase),chunks=phaseBoundaryChunks(m,phase),keys=new Set(selection.map(phaseBoundaryKey)),selected=chunks.map((c,i)=>keys.has(phaseBoundaryKey(c))?i:-1).filter(i=>i>=0);
 if(!selected.length||selected.length!==keys.size)throw Error('请先选择有效的时间边界。');
 if(mode==='fixed'&&selected.includes(chunks.length-1))throw Error('固定模式不能移动阶段结束点；请取消该点或切到后续顺延。');
 const values=phaseBoundaryIntegerChunks(chunks,Math.round(spec.clip.duration*spec.fraction));let cursor=0;const ends=values.map(v=>cursor+=v),first=selected[0]!,last=selected.at(-1)!,flags=chunks.map((_,i)=>selected.includes(i));
 return {spec,chunks,values,ends,first,last,flags};
}
/** All selected clocks change simultaneously; ripple translates the suffix once, after the last selected clock. */
export function phaseBoundaryGroupLimits(m:StoryMotion,phase:EditableCharacterPhase,selection:readonly PhaseTimeBoundary[],mode:PhaseBoundaryMode){
 const d=selectionData(m,phase,selection,mode),coeff=d.flags.map((selected,i)=>selected||mode==='ripple'&&i>d.last?1:0);let min=-Infinity,max=Infinity;
 d.values.forEach((v,i)=>{const slope=coeff[i]!-(i?coeff[i-1]!:0),slack=v-(d.chunks[i]!.kind==='move'?1:0);if(slope===1)min=Math.max(min,-slack);if(slope===-1)max=Math.min(max,slack);});
 if(mode==='ripple'){min=Math.max(min,Math.ceil(100*d.spec.fraction-d.ends.at(-1)!));max=Math.min(max,Math.floor(5000*d.spec.fraction-d.ends.at(-1)!));}
 return {min:Math.ceil(min),max:Math.floor(max)};
}
export function transformPhaseTimeBoundaries(m:StoryMotion,phase:EditableCharacterPhase,selection:readonly PhaseTimeBoundary[],transform:PhaseBoundaryTransform,mode:PhaseBoundaryMode){
 const d=selectionData(m,phase,selection,mode);
 if(transform.kind==='shift'){if(!Number.isFinite(transform.delta))throw Error('整组平移需为有限毫秒数。');}
 else if(transform.kind==='scale'){if(!Number.isFinite(transform.percent)||transform.percent<1||transform.percent>1000||!['start','end','zero'].includes(transform.anchor))throw Error('选区长度比例需为1–1000%，并选择有效固定点。');}
 else throw Error('请选择有效的时间变换。');
 const anchor=transform.kind==='scale'?(transform.anchor==='zero'?0:d.ends[transform.anchor==='start'?d.first:d.last]!):0;
 const ends=d.ends.map((t,i)=>d.flags[i]?Math.round(transform.kind==='shift'?t+transform.delta:anchor+(t-anchor)*transform.percent/100):t),tailDelta=ends[d.last]!-d.ends[d.last]!;
 if(mode==='ripple')for(let i=d.last+1;i<ends.length;i++)ends[i]!+=tailDelta;
 const total=ends.at(-1)!,duration=mode==='fixed'?d.spec.clip.duration:Math.round(total/d.spec.fraction);
 if(duration<100||duration>5000)throw Error('调整后的阶段总长需在100–5000ms之间。');
 const times=Array.from({length:d.chunks.length/2},()=>({move:0,hold:0}));
 d.chunks.forEach((c,i)=>{const value=ends[i]!-(i?ends[i-1]!:0);if(value<(c.kind==='move'?1:0))throw Error('选中边界不能越过其他边界；移动至少1ms，停留至少0ms。可扩大选区或切换后续顺延。');times[c.index]![c.kind]=value;});
 if(ends.every((v,i)=>v===d.ends[i]))return m;
 return writeCharacterPhaseTraversalTimes(m,phase,times,duration);
}
