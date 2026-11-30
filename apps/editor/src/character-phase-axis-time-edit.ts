import type {StoryMotion,StoryMotionTimedAxis,StoryMotionAxisWindow} from '@world-studio/story-language';
import type {EditableCharacterPhase} from './character-phase-starts';
import {characterPhaseAxisTiming,writeCharacterPhaseAxisTiming} from './character-phase-axis-timing';

export type PhaseAxisEdge='start'|'end'|'move';
const ticks=(value:number)=>Math.round(value*100);
export function phaseAxisTimeData(motion:StoryMotion,phase:EditableCharacterPhase){
 const {spec,timing,axes}=characterPhaseAxisTiming(motion,phase);
 return {spec,timing,budget:spec.clip.duration*spec.fraction,axes:axes.filter(a=>phase!=='exit'||a!=='scale'||spec.clip.kind==='shrink-out'),window:(axis:StoryMotionTimedAxis):StoryMotionAxisWindow=>timing?.[axis]??{start:0,end:100,easing:spec.clip.easing}};
}
function selectedAxes(m:StoryMotion,p:EditableCharacterPhase,selected:readonly StoryMotionTimedAxis[]){const data=phaseAxisTimeData(m,p),axes=[...new Set(selected)];if(!axes.length||axes.some(a=>!data.axes.includes(a)))throw Error('请选择当前阶段可编辑的表现维度。');return {...data,selected:axes};}
export function phaseAxisEditLimits(m:StoryMotion,p:EditableCharacterPhase,selected:readonly StoryMotionTimedAxis[],edge:PhaseAxisEdge){
 const d=selectedAxes(m,p,selected),ranges=d.selected.map(a=>{const w=d.window(a),s=ticks(w.start),e=ticks(w.end);return edge==='start'?[-s,e-s-1]:edge==='end'?[s+1-e,10000-e]:[-s,10000-e];});
 return {min:Math.max(...ranges.map(r=>r[0]!))/10000*d.budget,max:Math.min(...ranges.map(r=>r[1]!))/10000*d.budget};
}
/** One delta, measured from the immutable gesture source, preserves every selected span and easing. */
export function editPhaseAxisWindows(m:StoryMotion,p:EditableCharacterPhase,selected:readonly StoryMotionTimedAxis[],edge:PhaseAxisEdge,deltaMs:number):StoryMotion{
 const d=selectedAxes(m,p,selected);if(!Number.isFinite(deltaMs))throw Error('时间变化需为有限数值。');const delta=Math.round(deltaMs/d.budget*10000);if(delta===0)return m;
 const timing={...d.timing};for(const a of d.selected){const w=d.window(a),start=ticks(w.start)+(edge==='end'?0:delta),end=ticks(w.end)+(edge==='start'?0:delta);if(start<0||end>10000||start>=end)throw Error('不能越过开始、完成或首程边界；整组未应用。');timing[a]={...w,start:start/100,end:end/100};}
 return writeCharacterPhaseAxisTiming(m,p,timing);
}
export function alignPhaseAxisWindows(m:StoryMotion,p:EditableCharacterPhase,selected:readonly StoryMotionTimedAxis[],reference:StoryMotionTimedAxis,kind:'start'|'end'|'copy'){
 const d=selectedAxes(m,p,selected);if(!d.selected.includes(reference))throw Error('先将当前维度加入选区。');const source=d.window(reference),next={...d.timing};
 for(const a of d.selected){if(a===reference)continue;if(kind==='copy'){if(d.timing?.[reference])next[a]={...source,...(source.points?{points:source.points.map(({pose:_pose,...point})=>point)}:{})};else delete next[a];}else{const w={...d.window(a),[kind]:source[kind]};if(w.start>=w.end)throw Error('对齐会使开始越过完成；整组未应用。');next[a]=w;}}
 return writeCharacterPhaseAxisTiming(m,p,Object.keys(next).length?next:undefined);
}
export interface PhaseAxisViewport {mode:'first'|'cycle';zoom:number;start:number;}
export function phaseAxisViewport(view:PhaseAxisViewport,budget:number,duration:number){const domain=view.mode==='first'?budget:duration,zoom=[1,2,4,8].includes(view.zoom)?view.zoom:1,span=domain/zoom,start=Math.max(0,Math.min(domain-span,Number.isFinite(view.start)?view.start:0));return {domain,span,start,end:start+span,zoom};}
