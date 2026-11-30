import {characterMotionComposition,storyMotionShape,validateStoryMotionAxisTiming,readStoryMotionAxisBezier,type StoryMotion,type StoryMotionAxisTiming,type StoryMotionTimedAxis,type StoryMotionAxisWindow} from '@world-studio/story-language';
import type {EditableCharacterPhase} from './character-phase-starts';
import {characterPhaseTempo} from './character-phase-tempo';
import {validateActionStudioMotion} from './character-action-studio';

export const PHASE_AXIS_LABELS:Record<StoryMotionTimedAxis,string>={rotation:'旋转',scale:'缩放',opacity:'淡变'};
export const phaseAxisEasingLabel=(value:StoryMotionAxisWindow['easing'])=>({linear:'匀速','ease-in':'缓入','ease-out':'缓出','ease-in-out':'缓入缓出'} as Record<string,string>)[value]??`自定义曲线（${readStoryMotionAxisBezier(value)?.join(' / ')}）`;
export function characterPhaseAxisTiming(m:StoryMotion,phase:EditableCharacterPhase){const s=characterPhaseTempo(m,phase);return {spec:s,timing:phase==='exit'?s.motion.composition!.exit!.timing:(s.clip as typeof m).shape?.timing,axes:(phase==='exit'?['scale','opacity']:phase==='idle'?['rotation','scale']:['rotation','scale','opacity']) as StoryMotionTimedAxis[]};}
export function writeCharacterPhaseAxisTiming(m:StoryMotion,phase:EditableCharacterPhase,timing:StoryMotionAxisTiming|undefined):StoryMotion {
 const {axes,timing:current}=characterPhaseAxisTiming(m,phase);if(timing!==undefined&&!validateStoryMotionAxisTiming(timing,axes))throw Error('开始与完成为0–100%，完成需晚于开始，并选择有效缓动。');
 if(JSON.stringify(current)===JSON.stringify(timing))return m;
 const base=characterMotionComposition(m),clean=<T extends {timing?:StoryMotionAxisTiming}>(value:T)=>{const {timing:_timing,...rest}=value;return {...rest,...(timing?{timing:structuredClone(timing)}:{})};};
 if(phase==='exit')return validateActionStudioMotion({...base,composition:{...base.composition!,exit:clean(base.composition!.exit!)}});
 const clip=phase==='idle'?base:base.composition!.entrance!,next={...clip,shape:clean(storyMotionShape(clip))};
 return validateActionStudioMotion(phase==='idle'?{...base,...next}:{...base,composition:{...base.composition!,entrance:next}});
}
export function setCharacterPhaseAxisWindow(m:StoryMotion,phase:EditableCharacterPhase,axis:StoryMotionTimedAxis,window:StoryMotionAxisWindow|undefined){const {timing,axes}=characterPhaseAxisTiming(m,phase);if(!axes.includes(axis))throw Error('当前阶段不支持这个表现维度。');const next={...timing};if(window)next[axis]=window;else delete next[axis];return writeCharacterPhaseAxisTiming(m,phase,Object.keys(next).length?next:undefined);}
export function copyCharacterPhaseAxisTiming(target:StoryMotion,source:StoryMotion,phase:EditableCharacterPhase){return writeCharacterPhaseAxisTiming(target,phase,characterPhaseAxisTiming(source,phase).timing);}
export function characterPhaseAxisPreset(m:StoryMotion,phase:EditableCharacterPhase,kind:'together'|'stagger'|'settle'){
 const {spec,timing:current}=characterPhaseAxisTiming(m,phase),window=(start:number,end:number,easing:StoryMotionAxisWindow['easing']='ease-in-out')=>({start,end,easing});
 if(kind==='together')return writeCharacterPhaseAxisTiming(m,phase,undefined);
 const timing:StoryMotionAxisTiming=phase==='exit'?{...(spec.clip.kind==='shrink-out'?{scale:window(0,kind==='stagger'?65:45)}:{}),opacity:window(kind==='stagger'?70:85,100,'ease-in')}:phase==='idle'?{rotation:window(kind==='stagger'?25:0,kind==='stagger'?90:60),scale:window(0,kind==='stagger'?60:45)}:{rotation:window(kind==='stagger'?55:20,kind==='stagger'?100:75),scale:window(0,kind==='stagger'?65:50),opacity:window(0,kind==='stagger'?45:30,'ease-out')};
 const next={...timing};for(const axis of Object.keys(next) as StoryMotionTimedAxis[])if(current?.[axis]?.points)next[axis]={...next[axis]!,points:current[axis]!.points};if(phase==='exit'&&spec.clip.kind!=='shrink-out'&&current?.scale)next.scale=current.scale;
 return writeCharacterPhaseAxisTiming(m,phase,next);
}
