import {backgroundEffectError,readStageParticleBursts,stageParticleBurstsText,stageParticleBurstTextureIds,stageEffectError,storyMotionError} from '@world-studio/story-core';
import type {JsonObject} from './types';
export type WebReadingEventStageCue={readonly id:string;readonly command:'background'|'show'|'camera'|'textbox';readonly at:number;readonly parameters:Readonly<Record<string,string>>};
export interface WebReadingEventStage extends JsonObject {readonly name:string;readonly cues:readonly WebReadingEventStageCue[];readonly readingAt:number;readonly takeReading:boolean;}
export interface ConditionalPerformanceStatus {readonly id:string;readonly name:string;readonly active:boolean;readonly paused:boolean;readonly elapsed:number;readonly applied:number;readonly total:number;readonly reading:'active'|'waiting'|'off';readonly error:string;}
export function isConditionalPerformanceStatuses(v:unknown):v is readonly ConditionalPerformanceStatus[]{return Array.isArray(v)&&v.length<=32&&v.every(r=>object(r)&&Object.keys(r).sort().join()==='active,applied,elapsed,error,id,name,paused,reading,total'&&typeof r.id==='string'&&/^reading_event_[A-Za-z0-9_-]{1,64}$/u.test(r.id)&&typeof r.name==='string'&&r.name.length<=60&&typeof r.active==='boolean'&&typeof r.paused==='boolean'&&Number.isSafeInteger(r.elapsed)&&Number(r.elapsed)>=0&&Number(r.elapsed)<=120000&&Number.isSafeInteger(r.applied)&&Number(r.applied)>=0&&Number(r.applied)<=24&&Number.isSafeInteger(r.total)&&Number(r.total)>=1&&Number(r.total)<=24&&typeof r.reading==='string'&&['active','waiting','off'].includes(r.reading)&&typeof r.error==='string'&&r.error.length<=300);}
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const forbidden=['channel','descriptorId','cancellationScope','replayKey','compensationKind','barrierReason'];
export function isWebReadingEventStage(v:unknown):v is WebReadingEventStage{
 if(!object(v)||Object.keys(v).sort().join()!=='cues,name,readingAt,takeReading'||typeof v.name!=='string'||!v.name.trim()||v.name.length>60||!Number.isSafeInteger(v.readingAt)||Number(v.readingAt)<0||Number(v.readingAt)>120000||typeof v.takeReading!=='boolean'||!Array.isArray(v.cues)||!v.cues.length||v.cues.length>24||new Set(v.cues.map(c=>c?.id)).size!==v.cues.length||JSON.stringify(v).length>512000)return false;
 return v.cues.every(c=>{
  if(!object(c)||Object.keys(c).sort().join()!=='at,command,id,parameters'||typeof c.id!=='string'||!c.id.trim()||c.id.length>128||typeof c.command!=='string'||!['background','show','camera','textbox'].includes(c.command)||!Number.isSafeInteger(c.at)||Number(c.at)<0||Number(c.at)>120000||!object(c.parameters)||Object.keys(c.parameters).length>256||Object.entries(c.parameters).some(([k,x])=>!/^\w+$/u.test(k)||typeof x!=='string'||x.length>8000)||forbidden.some(k=>Object.hasOwn(c.parameters as object,k)))return false;
  const p=c.parameters;if(p.awaitMode!==undefined&&p.awaitMode!=='detached'||p.effectPolicy!==undefined&&p.effectPolicy!=='pure')return false;
  const action=String(p.action??(c.command==='show'?'show':c.command==='camera'?'move':'set'));
  if(c.command==='background'&&backgroundEffectError(p)||c.command==='camera'&&action==='effect'&&stageEffectError(p)||storyMotionError(c.command,action,p))return false;
  return true;
 });
}
export function readingEventCueReferences(cue:WebReadingEventStageCue):readonly string[]{
 return [cue.parameters.asset,cue.parameters.transitionAsset,cue.parameters.effectTextureAssetId,...stageParticleBurstTextureIds(cue.parameters.effectParticleBursts)].filter((v):v is string=>!!v);
}
export function readingEventStageReferences(stage:WebReadingEventStage|undefined):readonly string[]{return [...new Set((stage?.cues??[]).flatMap(readingEventCueReferences))];}
export function remapStageCueAssets<T extends {readonly parameters:Readonly<Record<string,string>>}>(cue:T,map:(id:string)=>string):T{
 const p={...cue.parameters};for(const k of ['asset','transitionAsset','effectTextureAssetId'])if(p[k])p[k]=map(p[k]!);if(p.effectParticleBursts){const bursts=readStageParticleBursts(p.effectParticleBursts);if(bursts)p.effectParticleBursts=stageParticleBurstsText(bursts.map(r=>r.extras?.textureAssetId?{...r,extras:{...r.extras,textureAssetId:map(r.extras.textureAssetId)}}:r));}return {...cue,parameters:p};
}
export function remapReadingEventStage(stage:WebReadingEventStage,map:(id:string)=>string):WebReadingEventStage{
 const convert=(id:string)=>{const next=map(id);if(!next)throw Error(`条件舞台素材“${id}”尚未对应，请先选择替换素材。`);return next;};
 return {...stage,cues:stage.cues.map(c=>remapStageCueAssets(c,convert))};
}
