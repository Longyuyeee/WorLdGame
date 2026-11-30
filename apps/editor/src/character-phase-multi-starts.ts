import {STORY_TIMED_AXES,type StoryMotionTimedAxis,type StoryMotionAxisEase} from '@world-studio/story-language';
import type {EditableCharacterPhase} from './character-phase-starts';
import {defaultPhaseMultiVariant,namePhaseMultiPoints,type PhaseMultiPointSource,type NamedPhaseMultiPoints} from './character-phase-multi-points';
import {defaultPhaseMultiTimePlan} from './character-phase-multi-time';

export interface PhaseMultiStart {id:string;name:string;description:string;icon:string;category:'emotion'|'appearance'|'settle';phases:readonly EditableCharacterPhase[];item:NamedPhaseMultiPoints;}
const track=(poses:readonly number[],times:readonly number[],from:number,to:number)=>({reference:{from,to},points:poses.map((pose,i)=>({at:times[i]!,value:Number((i/(poses.length-1)*100).toFixed(2)),pose,easing:(i===poses.length-1?'ease-out':i===0?'ease-in-out':'curve(0.2|0.7|0.199|1)') as StoryMotionAxisEase}))});
function start(id:string,name:string,description:string,icon:string,category:PhaseMultiStart['category'],phases:PhaseMultiStart['phases'],times:readonly number[],poses:Partial<Record<StoryMotionTimedAxis,readonly number[]>>,hold=0):PhaseMultiStart {
 const source:PhaseMultiPointSource={schemaVersion:1,duration:times.at(-1)!,tracks:Object.fromEntries(STORY_TIMED_AXES.flatMap(axis=>poses[axis]?[[axis,track(poses[axis]!,times,axis==='scale'?1:axis==='opacity'?0:8,axis==='scale'?1:axis==='opacity'?100:0)]]:[]))},variant=defaultPhaseMultiVariant();
 if(hold){variant.timing=defaultPhaseMultiTimePlan();for(const axis of STORY_TIMED_AXES)if(source.tracks[axis])variant.timing.axes[axis].rhythm={segments:[],holds:[{index:1,duration:hold}],continuation:'ripple'};}
 return {id,name,description,icon,category,phases,item:namePhaseMultiPoints(name,'动作组合起点 · '+name,source,variant)};
}
export const PHASE_MULTI_STARTS:readonly PhaseMultiStart[]=[
 start('curious','好奇探身','轻轻探近，偏转后回稳。','↗','emotion',['entrance','idle'],[0,140,280,420],{rotation:[0,-7,2,0],scale:[1,1.08,1.02,1]},25),
 start('charge','蓄力回弹','先收拢、蓄力停一下，再展开回弹。','✦','emotion',['entrance','idle'],[0,160,240,420],{rotation:[0,-5,7,0],scale:[1,.94,1.1,1],opacity:[100,85,100,100]},35),
 start('rebound','弹跳回稳','较明显的反向回摆，逐段减弱。','↝','emotion',['entrance','idle'],[0,100,240,420],{rotation:[-8,5,-2,0],scale:[.9,1.08,.98,1],opacity:[0,100,100,100]}),
 start('settle','轻轻收势','从强调姿态慢慢放松，带轻微回摆。','◡','settle',['idle','exit'],[0,150,300,500],{rotation:[7,-2,1,0],scale:[1.08,1.02,1.005,1]}),
 start('appear','柔和淡显','从稍小、透明的姿态舒展显现。','☀','appearance',['entrance'],[0,220,500],{scale:[.96,1.01,1],opacity:[0,70,100]}),
 start('disappear','退远淡去','逐渐缩小、降低可见度，适合告别。','☾','appearance',['exit'],[0,220,500],{scale:[1,.94,.85],opacity:[100,65,0]}),
 start('breath','平静呼吸','轻微侧倾与大小变化，首尾回到原姿态。','≈','settle',['idle'],[0,220,500],{rotation:[0,.7,0],scale:[1,1.02,1]})
];
/** Independent clone, trimmed to requested axes while retaining the common time relationship. */
export function phaseMultiStartSource(start:PhaseMultiStart,axes:readonly StoryMotionTimedAxis[]):NamedPhaseMultiPoints {
 const selected=[...new Set(axes)];if(!selected.length||selected.some(axis=>!start.item.source.tracks[axis]))throw Error('请选择起点中已有的至少一个维度。');
 const item=structuredClone(start.item),all=selected.flatMap(axis=>item.source.tracks[axis]!.points),first=Math.min(...all.map(p=>p.at)),last=Math.max(...all.map(p=>p.at));
 const source:PhaseMultiPointSource={schemaVersion:1,duration:Number((last-first).toFixed(6)),tracks:Object.fromEntries(selected.map(axis=>{const t=item.source.tracks[axis]!;return [axis,{...t,points:t.points.map(p=>({...p,at:Number((p.at-first).toFixed(6))}))}];}))};
 if(item.variant?.timing)for(const axis of STORY_TIMED_AXES)if(!selected.includes(axis))item.variant.timing.axes[axis]=defaultPhaseMultiTimePlan().axes[axis];
 return namePhaseMultiPoints(item.name,item.sourceLabel,source,item.variant);
}
