import {STORY_MOTION_PARAMETERS,readStoryMotion,storyMotionError,storyMotionParameters,storyMotionReactionSteps,type StoryMotion,type StoryMotionPhase} from '@world-studio/story-core';
import {beginCharacterPhaseEditing,hasCharacterPhase} from './character-motion-phases';
export type PerformanceFieldMode='keep'|'replace'|'clear';
export const PERFORMANCE_PHASE_FIELD_LABELS={kind:'效果类型',duration:'用时',strength:'强度',easing:'缓动',repeat:'次数',loop:'持续循环',delay:'阶段／段间延迟',x:'横向幅度',y:'纵向幅度',rotation:'转角',scale:'缩放幅度',unit:'坐标单位',pivot:'支点',path:'完整路径',timing:'分维时间曲线',tracks:'逐轴关键帧',envelope:'姿态关键帧',direction:'退场方向',distance:'退场距离',after:'退场参考'} as const;
export type PerformancePhaseField=keyof typeof PERFORMANCE_PHASE_FIELD_LABELS;
const suffixes:Record<PerformancePhaseField,readonly string[]>={kind:[''],duration:['Duration'],strength:['Strength'],easing:['Easing'],repeat:['Repeat'],loop:['Loop'],delay:['Delay'],x:['OffsetX'],y:['OffsetY'],rotation:['Rotation'],scale:['Scale'],unit:['Unit'],pivot:['PivotX','PivotY'],path:['Path','EndX','EndY','Control1X','Control1Y','Control2X','Control2Y','PathTime','PathHold','PathNodes','PathEasing'],timing:['Timing'],tracks:['Tracks'],envelope:['Envelope'],direction:['Direction'],distance:['Distance'],after:['After']};
export function performancePhaseFieldKeys(phase:StoryMotionPhase,field:PerformancePhaseField):readonly string[]{
 const prefixes=phase==='idle'?['motion']:phase==='entrance'?['motionEnter']:phase==='exit'?['motionExit']:['motionReaction',...Array.from({length:5},(_,i)=>`motionReaction${i+2}`)];
 if(field==='delay'&&phase==='idle')return ['motionIdleDelay'];
 return prefixes.flatMap(p=>suffixes[field].map(s=>p+s)).filter(k=>(STORY_MOTION_PARAMETERS as readonly string[]).includes(k));
}
export function performancePhaseFields(phase:StoryMotionPhase):readonly PerformancePhaseField[]{return (Object.keys(PERFORMANCE_PHASE_FIELD_LABELS) as PerformancePhaseField[]).filter(f=>performancePhaseFieldKeys(phase,f).length>0&&!(phase==='idle'&&['after','direction','distance'].includes(f)));}
export function validatePerformancePhaseFields(phase:StoryMotionPhase,fields:unknown):asserts fields is Readonly<Partial<Record<PerformancePhaseField,PerformanceFieldMode>>>{
 if(!fields||typeof fields!=='object'||Array.isArray(fields)||Object.entries(fields).some(([key,mode])=>!performancePhaseFields(phase).includes(key as PerformancePhaseField)||!['keep','replace','clear'].includes(mode as string)||key==='kind'&&mode==='clear'))throw Error('阶段逐字段设置无效；效果类型不能清空，请用“取消此阶段”。');
}
/** Selective parameters require an explicitly defined target phase, never synthesize an inherited effect. */
export function applyPerformancePhaseFields(current:StoryMotion,source:StoryMotion,phase:StoryMotionPhase,fields:Readonly<Partial<Record<PerformancePhaseField,PerformanceFieldMode>>>):StoryMotion{
 validatePerformancePhaseFields(phase,fields);if(!Object.values(fields).some(v=>v!=='keep'))return current;
 const target=beginCharacterPhaseEditing(current),from=beginCharacterPhaseEditing(source);
 if(target.phaseModes?.[phase]!=='replace'||!hasCharacterPhase(target,phase))throw Error('目标尚未明确配置此阶段；请先采用完整阶段，再逐字段细调。');
 if(from.phaseModes?.[phase]!=='replace'||!hasCharacterPhase(from,phase))throw Error('来源没有定义此替换阶段。');
 if(phase==='reaction'&&storyMotionReactionSteps(target).length!==storyMotionReactionSteps(from).length)throw Error('逐字段取用需要来源与目标的反应段数相同；请先对应段数或采用完整阶段。');
 const result=storyMotionParameters(target),incoming=storyMotionParameters(from);
 for(const [field,mode] of Object.entries(fields) as [PerformancePhaseField,PerformanceFieldMode][]){if(mode==='keep')continue;for(const key of performancePhaseFieldKeys(phase,field)){const tail=phase==='reaction'?/^motionReaction([2-6])/.exec(key):null;if(tail&&Number(tail[1])>storyMotionReactionSteps(target).length)continue;delete result[key];if(mode==='replace'&&incoming[key]!==undefined)result[key]=incoming[key]!;else if(mode==='clear'){const fallback:Partial<Record<PerformancePhaseField,string>>={duration:'700ms',strength:'1',easing:'ease-in-out',repeat:'1',loop:'false',delay:'0ms'};if(fallback[field]!==undefined)result[key]=fallback[field]!;}}}
 const error=storyMotionError('show','show',result);if(error)throw Error(`逐字段组合无效：${error}；当前目标保持。`);const next=readStoryMotion('show','show',result);if(!next)throw Error('无法解析阶段字段，当前目标保持。');return next;
}
