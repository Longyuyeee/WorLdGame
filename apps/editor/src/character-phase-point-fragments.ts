import type {CanonicalProject,JsonObject} from '@world-studio/project-domain';
import {validateStoryMotionAxisPose,validateStoryMotionAxisEase,reverseStoryMotionAxisEase,type StoryMotionAxisPoint,type StoryMotionTimedAxis} from '@world-studio/story-language';
import type {PhasePointFragment} from './character-phase-point-selection';

export interface PhasePointVariant {gain:number;offset:number;mirror:boolean;reverse:boolean;}
export interface NamedPhasePointFragment {schemaVersion:1;name:string;sourceLabel:string;source:PhasePointFragment;variant:PhasePointVariant;}
export const DEFAULT_POINT_VARIANT:PhasePointVariant={gain:100,offset:0,mirror:false,reverse:false};
export const POINT_FRAGMENT_LIMIT=64,POINT_FRAGMENT_BYTES=32768;
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const keys=(v:object,names:readonly string[])=>Object.keys(v).sort().join(',')===[...names].sort().join(',');
const label=(v:unknown)=>typeof v==='string'&&v===v.trim()&&!!v&&v.length<=60;
const number=(v:unknown,min:number,max:number,precision=true):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max&&(!precision||Math.abs(v*100-Math.round(v*100))<1e-6);
const easing=validateStoryMotionAxisEase;
const rounded=(v:number)=>Number(v.toFixed(2));
export function validatePhasePointFragment(value:unknown):value is PhasePointFragment {
 if(!object(value)||!keys(value,['schemaVersion','axis','span','duration','points'])||value.schemaVersion!==1||typeof value.axis!=='string'||!['rotation','scale','opacity'].includes(value.axis)||!number(value.span,0,100)||!number(value.duration,0,5000,false)||!Array.isArray(value.points)||!value.points.length||value.points.length>14)return false;
 const points=value.points;
 return points.every((point,i)=>object(point)&&(keys(point,['at','value','easing'])||keys(point,['at','value','easing','pose']))&&number(point.at,0,value.span as number)&&number(point.value,0,100)&&easing(point.easing)&&(!Object.hasOwn(point,'pose')||validateStoryMotionAxisPose(value.axis as StoryMotionTimedAxis,point.pose))&&(i===0?point.at===0:point.at>(points[i-1] as StoryMotionAxisPoint).at))&&points.at(-1).at===value.span&&(points.length===1?value.span===0&&value.duration===0:(value.span as number)>0&&(value.duration as number)>0);
}
export function validatePhasePointVariant(v:unknown):v is PhasePointVariant {return object(v)&&keys(v,['gain','offset','mirror','reverse'])&&number(v.gain,0,200)&&number(v.offset,-100,100)&&typeof v.mirror==='boolean'&&typeof v.reverse==='boolean';}
/** Always derive from the captured source; knobs never compound into that source. */
export function mixPhasePointFragment(source:PhasePointFragment,variant:PhasePointVariant):PhasePointFragment {
 if(!validatePhasePointFragment(source)||!validatePhasePointVariant(variant))throw Error('请填写有效片段和调配参数：强度0–200%，偏移-100至100%，最多两位小数。');
 if(source.points.some(p=>p.pose!==undefined)&&(variant.gain!==100||variant.offset!==0||variant.mirror))throw Error('片段含独立姿态；比例强度、偏移与镜像不适用，请保持默认值或先取用再改实际数值。');
 const inverse=reverseStoryMotionAxisEase;
 const points=source.points.map((point,i)=>{
  const value=rounded(50+(point.value-50)*variant.gain/100+variant.offset),at=variant.reverse?rounded(source.span-point.at):point.at;
  if(value<0||value>100)throw Error('调配后比例超出0–100%，请降低强度或调整偏移；当前候选保持。');
  const nextEase=variant.reverse&&i>0?inverse(source.points[i-1]!.easing):point.easing;
  return {at,value:variant.mirror?rounded(100-value):value,easing:nextEase,...(point.pose===undefined?{}:{pose:point.pose})};
 });
 if(variant.reverse){points.reverse();points[points.length-1]!.easing=source.points.at(-1)!.easing;}
 return {...structuredClone(source),points};
}
export function captureNamedPhasePointFragment(name:string,sourceLabel:string,source:PhasePointFragment,variant:PhasePointVariant):NamedPhasePointFragment {
 const recipe={schemaVersion:1 as const,name:name.trim(),sourceLabel:sourceLabel.trim(),source:structuredClone(source),variant:{...variant}};
 if(!validateNamedPhasePointFragment(recipe))throw Error('请填写1–60字名称，并修正片段及调配参数。');return recipe;
}
export function validateNamedPhasePointFragment(value:unknown):value is NamedPhasePointFragment {
 if(!object(value)||!keys(value,['schemaVersion','name','sourceLabel','source','variant'])||value.schemaVersion!==1||!label(value.name)||!label(value.sourceLabel)||!validatePhasePointFragment(value.source)||!validatePhasePointVariant(value.variant))return false;
 try{mixPhasePointFragment(value.source,value.variant);return true;}catch{return false;}
}
export function exportPhasePointFragment(fragment:NamedPhasePointFragment){if(!validateNamedPhasePointFragment(fragment))throw Error('片段参数无效，无法导出。');const text=JSON.stringify({format:'world-phase-point-fragment',schemaVersion:1,fragment},null,2);if(new TextEncoder().encode(text).length>POINT_FRAGMENT_BYTES)throw Error('变化片段文件最大32KB。');return text;}
export function importPhasePointFragment(text:string):NamedPhasePointFragment {
 if(new TextEncoder().encode(text).length>POINT_FRAGMENT_BYTES)throw Error('变化片段文件最大32KB。');let data:unknown;try{data=JSON.parse(text);}catch{throw Error('无法读取变化片段文件。');}
 if(!object(data)||!keys(data,['format','schemaVersion','fragment'])||data.format!=='world-phase-point-fragment'||data.schemaVersion!==1||!validateNamedPhasePointFragment(data.fragment))throw Error('变化片段格式或参数无效，当前候选保持。');return structuredClone(data.fragment);
}
export function readPhasePointFragments(project:CanonicalProject):readonly NamedPhasePointFragment[] {const data=project.ui.preservedFields?.characterPhasePointFragments;if(data===undefined)return [];if(!Array.isArray(data)||data.length>POINT_FRAGMENT_LIMIT||!data.every(validateNamedPhasePointFragment)||new Set(data.map(v=>v.name)).size!==data.length)throw Error('工程变化片段库无效，请保留工程并修正。');return data;}
export function writePhasePointFragments(project:CanonicalProject,items:readonly NamedPhasePointFragment[]):CanonicalProject {if(items.length>POINT_FRAGMENT_LIMIT||!items.every(validateNamedPhasePointFragment)||new Set(items.map(v=>v.name)).size!==items.length)throw Error('最多保存64个名称不同的有效变化片段。');return {...project,ui:{...project.ui,preservedFields:{...project.ui.preservedFields,characterPhasePointFragments:structuredClone(items) as unknown as JsonObject[]}}};}
