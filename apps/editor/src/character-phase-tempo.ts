import {characterMotionComposition,storyMotionShape,storyMotionPathSegments,type StoryMotion,type StoryMotionClip,type StoryMotionExitPath,type StoryMotionPathEasing} from '@world-studio/story-language';
import type {EditableCharacterPhase} from './character-phase-starts';
import {hasCharacterPhase} from './character-motion-phases';
import {validateActionStudioMotion} from './character-action-studio';
import {characterPathMilliseconds,characterPathPassFraction,setCharacterPathMilliseconds} from './character-path-timing';
import {editCharacterPathLeg,insertCharacterPathNode} from './character-path-route';
import {createCharacterExitPath,createCharacterPath} from './character-exit-path';

export type PhaseTempoMode='fixed'|'ripple';
export interface PhaseTempoBlock {index:number;start:number;end:number;hold:boolean;reverse:boolean;mirrored:boolean;}
export function characterPhaseTempo(motion:StoryMotion,phase:EditableCharacterPhase){
 const m=characterMotionComposition(motion);if(!hasCharacterPhase(m,phase))throw Error('当前阶段没有动作，请先添加动作。');
 const clip=phase==='exit'?m.composition!.exit!:phase==='entrance'?m.composition!.entrance!:m;
 const shape=phase==='exit'?undefined:storyMotionShape(clip as StoryMotionClip),path=phase==='exit'?m.composition!.exit!.path:shape?.path?{x:shape.x,y:shape.y,...shape.path}:undefined;
 return {motion:m,clip,path,fraction:phase==='exit'?1:characterPathPassFraction((clip as StoryMotionClip).kind),reverse:phase==='entrance'};
}
function write(motion:StoryMotion,phase:EditableCharacterPhase,patch:Partial<Pick<StoryMotionClip,'duration'|'easing'>>,path?:StoryMotionExitPath):StoryMotion {
 const {motion:m,clip}=characterPhaseTempo(motion,phase);
 if(phase==='exit')return validateActionStudioMotion({...m,composition:{...m.composition!,exit:{...m.composition!.exit!,...patch,...(path?{path}:{})}}});
 const {x,y,...curve}=path??{x:0,y:0},next:StoryMotionClip={...(clip as StoryMotionClip),...patch,...(path?{strength:1,shape:{...storyMotionShape(clip as StoryMotionClip),x,y,path:curve as NonNullable<NonNullable<StoryMotionClip['shape']>['path']>}}:{})};
 return validateActionStudioMotion(phase==='idle'?{...m,...next}:{...m,composition:{...m.composition!,entrance:next}});
}
export function setCharacterPhaseClock(m:StoryMotion,phase:EditableCharacterPhase,duration:number,easing:StoryMotionClip['easing']){
 if(!Number.isInteger(duration)||duration<100||duration>5000||!['linear','ease-in','ease-out','ease-in-out'].includes(easing))throw Error('阶段时长需为100–5000ms整数，并选择有效缓动。');
 return write(m,phase,{duration,easing});
}
export function enableCharacterPhasePath(m:StoryMotion,phase:EditableCharacterPhase){
 const spec=characterPhaseTempo(m,phase);if(spec.path)return m;
 const path=phase==='exit'?createCharacterExitPath(spec.motion.composition!.exit!,'line'):createCharacterPath(storyMotionShape(spec.clip as StoryMotionClip),storyMotionShape(spec.clip as StoryMotionClip).unit,'line');
 return write(m,phase,{},path);
}
/** All shares use ms/100; rounding is constrained to the existing one-pass budget. */
export function fixedCharacterPathMilliseconds(path:StoryMotionExitPath,duration:number,fraction:number,index:number,move:number,hold:number):StoryMotionExitPath {
 const times=characterPathMilliseconds(path,duration,fraction),budget=Math.round(duration*fraction);
 if(!Number.isInteger(duration)||duration<100||duration>5000||!Number.isFinite(fraction)||fraction<=0||fraction>1||times.some(t=>!Number.isFinite(t.move)||t.move<=0||!Number.isFinite(t.hold)||t.hold<0))throw Error('请先修正阶段时长与路径分配。');
 if(!Number.isInteger(index)||!times[index]||![move,hold].every(Number.isInteger)||move<1||hold<0)throw Error('移动至少1ms，停留至少0ms，请填写整数。');
 const others=times.flatMap((t,i)=>i===index?[]:[{i,key:'move' as const,base:1,weight:Math.max(0,t.move-1)},...(t.hold>0?[{i,key:'hold' as const,base:0,weight:t.hold}]:[])]),left=budget-move-hold,minimum=others.reduce((s,t)=>s+t.base,0);
 if(left<minimum||!others.length&&left!==0)throw Error(others.length?'当前用时超出首程预算，请为其他段至少保留1ms移动。':'只有一段路径；保持总时长时，移动与停留之和需等于首程用时。');
 const sum=others.reduce((s,t)=>s+t.weight,0),extra=left-minimum,alloc=others.map(t=>{const raw=extra*(sum?t.weight/sum:1/others.length);return {...t,value:t.base+Math.floor(raw),remainder:raw-Math.floor(raw)};});
 let remaining=left-alloc.reduce((s,t)=>s+t.value,0);const ordered=[...alloc].sort((a,b)=>b.remainder-a.remainder);for(const t of ordered){if(remaining--<=0)break;t.value++;}
 const result=times.map((_,i)=>({move:i===index?move:1,hold:i===index?hold:0}));for(const t of alloc)result[t.i]![t.key]=t.value;
 return result.reduce((p,t,i)=>editCharacterPathLeg(p,i,{time:t.move/100,hold:t.hold/100}),path);
}
export function editCharacterPhaseLeg(m:StoryMotion,phase:EditableCharacterPhase,index:number,move:number,hold:number,easing:StoryMotionPathEasing,mode:PhaseTempoMode){
 const s=characterPhaseTempo(m,phase);if(!s.path)throw Error('先开启路径，再编排分段移动和停留。');
 if(!['linear','accelerate','decelerate','smooth'].includes(easing)||!['fixed','ripple'].includes(mode))throw Error('请选择有效的路径缓动和调整方式。');
 const path=editCharacterPathLeg(s.path,index,{easing}),next=mode==='fixed'?{path:fixedCharacterPathMilliseconds(path,s.clip.duration,s.fraction,index,move,hold),duration:s.clip.duration}:setCharacterPathMilliseconds(path,s.clip.duration,s.fraction,index,move,hold);
 return write(m,phase,{duration:next.duration,easing:'linear'},next.path);
}
export function splitCharacterPhaseLeg(m:StoryMotion,phase:EditableCharacterPhase,index:number){const s=characterPhaseTempo(m,phase);if(!s.path)throw Error('先开启路径。');return write(m,phase,{},insertCharacterPathNode(s.path,index));}
/** Write a whole first traversal atomically, retaining every spatial and scheduling field. */
export function writeCharacterPhaseTraversalTimes(m:StoryMotion,phase:EditableCharacterPhase,times:readonly {move:number;hold:number}[],duration:number){
 const s=characterPhaseTempo(m,phase);if(!s.path||times.length!==storyMotionPathSegments(s.path).length)throw Error('路径段已变化，请重新选择时间边界。');
 if(!Number.isInteger(duration)||duration<100||duration>5000||times.some(t=>!Number.isInteger(t.move)||t.move<1||!Number.isInteger(t.hold)||t.hold<0)||Math.abs(times.reduce((n,t)=>n+t.move+t.hold,0)-duration*s.fraction)>.500001)throw Error('分段用时与阶段时长不匹配，当前候选保持。');
 const path=times.reduce((p,t,i)=>editCharacterPathLeg(p,i,{time:t.move/100,hold:t.hold/100}),s.path);
 return write(m,phase,{duration,easing:'linear'},path);
}
export function characterPhaseTempoPreset(m:StoryMotion,phase:EditableCharacterPhase,preset:'uniform'|'soft'|'pauses'){
 if(!['uniform','soft','pauses'].includes(preset))throw Error('请选择有效节奏起点。');
 const s=characterPhaseTempo(m,phase);if(!s.path)throw Error('先开启路径。');
 let path=s.path;for(let i=0;i<storyMotionPathSegments(path).length;i++)path=editCharacterPathLeg(path,i,{time:1,hold:preset==='pauses'?.35:0,easing:preset==='uniform'?'linear':preset==='soft'?'smooth':'decelerate'});
 return write(m,phase,{easing:'linear'},path);
}
// CSS easing is applied between the player's keyframes, including sway's +1 to -1 pass.
const controls={'ease-in':[.42,0,1,1],'ease-out':[0,0,.58,1],'ease-in-out':[.42,0,.58,1]} as const;
const cubic=(t:number,a:number,b:number)=>3*(1-t)*(1-t)*t*a+3*(1-t)*t*t*b+t*t*t;
export function phaseTempoEaseInput(progress:number,easing:StoryMotionClip['easing']){
 const q=Math.max(0,Math.min(1,progress));if(easing==='linear'||q===0||q===1)return q;const c=controls[easing];let lo=0,hi=1;for(let i=0;i<36;i++){const t=(lo+hi)/2;if(cubic(t,c[1],c[3])<q)lo=t;else hi=t;}return cubic((lo+hi)/2,c[0],c[2]);
}
/** Actual first-cycle wall-clock blocks, including reversed entrance and mirrored sway. */
export function characterPhaseTempoBlocks(m:StoryMotion,phase:EditableCharacterPhase):PhaseTempoBlock[]{
 const s=characterPhaseTempo(m,phase);if(!s.path)return [];
 const anchors=phase==='entrance'?[[0,1],[1,0]]:phase==='exit'?[[0,0],[1,1]]:s.clip.kind==='sway'?[[0,0],[.25,1],[.75,-1],[1,0]]:[[0,0],[.5,1],[1,0]],parts=storyMotionPathSegments(s.path),out:PhaseTempoBlock[]=[];
 for(let a=0;a<anchors.length-1;a++){
  const [t0,p0]=anchors[a]!,[t1,p1]=anchors[a+1]!,at=(p:number)=>(t0!+(t1!-t0!)*phaseTempoEaseInput((p-p0!)/(p1!-p0!),s.clip.easing))*s.clip.duration;
  for(const sign of [1,-1])for(let i=0;i<parts.length;i++){
   const p=parts[i]!;for(const held of [false,true]){
    const u=(held?p.end:p.start)*sign,v=(held?p.holdEnd:p.end)*sign,low=Math.max(Math.min(u,v),Math.min(p0!,p1!)),high=Math.min(Math.max(u,v),Math.max(p0!,p1!));if(high-low<1e-10)continue;
    const ta=at(low),tb=at(high);out.push({index:i,start:Math.min(ta,tb),end:Math.max(ta,tb),hold:held,reverse:(p1!-p0!)*sign<0,mirrored:sign<0});
   }
  }
 }
 const ordered=out.sort((a,b)=>a.start-b.start||a.end-b.end),merged:PhaseTempoBlock[]=[];
 for(const block of ordered){const last=merged.at(-1);if(block.hold&&last?.hold&&last.index===block.index&&last.mirrored===block.mirrored&&Math.abs(last.end-block.start)<1e-7)last.end=block.end;else merged.push({...block});}return merged;
}
