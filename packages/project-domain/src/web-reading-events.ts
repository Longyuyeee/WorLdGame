import {READING_EVENT_REPLAY_LABELS,type ReadingEventAttempt,type ReadingEventUsage} from './web-reading-event-attempt';
import {remapWebReadingDevices,selectWebReadingDevices,webReadingDeviceFontReferences} from './web-reading-devices';
import {isWebReadingEventSource,sameReadingEventSource,type WebReadingEventSource,type ReadingEventSignal} from './web-reading-event-source';
import {isWebReadingEventStage,remapReadingEventStage,type WebReadingEventStage} from './web-reading-event-stage';
import type {JsonObject} from './types';
import type {WebPlayerSkin} from './web-player-skin';
import {checkWebLayoutCondition,isWebLayoutConditionGroup,evaluateWebLayoutCondition,summarizeWebLayoutConditions,type WebLayoutConditionGroup,type WebLayoutVariableValues} from './web-layout-component-conditions';
import {isWebReadingEnsemblePresets,WEB_READING_ENSEMBLE_TARGETS,WEB_READING_ENSEMBLE_TEXT_FIELDS,type WebReadingEnsemblePreset,type WebReadingEnsembleTarget,type WebReadingEnsemblePhase,type WebReadingEnsembleTextField} from './web-reading-ensembles';
import {isWebReadingLineScope,resolveWebReadingValue,type WebReadingLineValue} from './web-reading-lines';
import {WEB_READING_LOOK_TARGETS,remapWebReadingLooks,webReadingLookFontReferences,type WebReadingLookTarget} from './web-reading-looks';
import {mergeWebReadingTiming} from './web-reading-timing-reuse';
import {remapWebReadingRevealFonts,webReadingRevealFontReferences} from './web-reading-part-fonts';
export type WebReadingEventScope={readonly kind:'all'}|{readonly kind:'speaker';readonly speakerId:string|null}|{readonly kind:'line';readonly sceneId:string;readonly textId:string};
export interface WebReadingEventParts extends JsonObject {
 readonly targets:readonly WebReadingEnsembleTarget[];readonly phases:readonly WebReadingEnsemblePhase[];
 readonly text:readonly WebReadingEnsembleTextField[];readonly looks:readonly WebReadingLookTarget[];readonly timing:boolean;
}
export interface WebReadingEvent extends JsonObject {
 readonly id:string;readonly name:string;readonly enabled:boolean;readonly scope:WebReadingEventScope;
 readonly when:WebLayoutConditionGroup|null;readonly trigger:'enter'|'live';readonly replay:keyof typeof READING_EVENT_REPLAY_LABELS;readonly release:'unmatch'|'line';
 readonly event?:WebReadingEventSource;readonly stage?:WebReadingEventStage;readonly source:WebReadingEnsemblePreset;readonly parts:WebReadingEventParts;
}
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const keys=(v:object,names:string)=>Object.keys(v).sort().join()===names;
const subset=(v:unknown,allowed:readonly string[])=>Array.isArray(v)&&new Set(v).size===v.length&&v.every(k=>typeof k==='string'&&allowed.includes(k));
export function readingEventValue(rule:WebReadingEvent,base?:WebPlayerSkin):WebReadingLineValue {
 const {source,parts}=rule,tracks=source.tracks.filter(t=>parts.targets.includes(t.target)).flatMap(t=>{
  const phases=Object.fromEntries(parts.phases.filter(p=>Object.hasOwn(t.phases,p)).map(p=>[p,t.phases[p]!])),timing=parts.timing&&parts.phases.includes('emphasis')&&Object.hasOwn(t,'timing');
  return Object.keys(phases).length||timing?[{target:t.target,phases,...(timing?{timing:t.timingFields?mergeWebReadingTiming(base?.readingObjects?.[t.target]?.motionTiming,t.timing??null,t.timingFields):t.timing??null}:{})}]:[];
 }),text=Object.fromEntries(parts.text.filter(k=>Object.hasOwn(source.text??{},k)).map(k=>[k,source.text![k]!])),looks=Object.fromEntries(parts.looks.filter(k=>Object.hasOwn(source.looks??{},k)).map(k=>[k,source.looks![k]!]));
 const devices=selectWebReadingDevices(source.devices,parts.targets,parts.phases,parts.text,parts.looks,parts.timing&&parts.phases.includes("emphasis"),false);
 const value={...(devices?{devices}:{}),...(tracks.length?{tracks}:{}),...(Object.keys(text).length?{text}:{}),...(Object.keys(looks).length?{looks}:{})};if(!Object.keys(value).length)throw Error('来源搭配没有所选内容，请选择外观、正文或已有阶段。');return structuredClone(value);
}
export function isWebReadingEvent(v:unknown):v is WebReadingEvent {
 if(!object(v)||!keys(v,['enabled','id','name','parts','release','replay','scope','source','trigger','when',...(Object.hasOwn(v,'stage')?['stage']:[]),...(Object.hasOwn(v,'event')?['event']:[])].sort().join())||Object.hasOwn(v,'event')&&!isWebReadingEventSource(v.event)||Object.hasOwn(v,'stage')&&!isWebReadingEventStage(v.stage)||typeof v.id!=='string'||!/^reading_event_[A-Za-z0-9_-]{1,64}$/u.test(v.id)||typeof v.name!=='string'||!v.name.trim()||v.name!==v.name.trim()||v.name.length>60||typeof v.enabled!=='boolean'||!object(v.scope)||!['enter','live'].includes(String(v.trigger))||typeof v.replay!=='string'||!Object.hasOwn(READING_EVENT_REPLAY_LABELS,v.replay)||!['unmatch','line'].includes(String(v.release))||v.when!==null&&!isWebLayoutConditionGroup(v.when)||!isWebReadingEnsemblePresets([v.source])||!object(v.parts)||!keys(v.parts,'looks,phases,targets,text,timing')||!subset(v.parts.targets,WEB_READING_ENSEMBLE_TARGETS)||!subset(v.parts.phases,['entrance','emphasis','exit'])||!subset(v.parts.text,Object.keys(WEB_READING_ENSEMBLE_TEXT_FIELDS))||!subset(v.parts.looks,WEB_READING_LOOK_TARGETS)||typeof v.parts.timing!=='boolean')return false;
 const s=v.scope;if(!(s.kind==='all'&&keys(s,'kind')||s.kind==='speaker'&&keys(s,'kind,speakerId')&&(s.speakerId===null||typeof s.speakerId==='string'&&!!s.speakerId.trim()&&s.speakerId.length<=256)||s.kind==='line'&&keys(s,'kind,sceneId,textId')&&isWebReadingLineScope({sceneId:s.sceneId,textId:s.textId})))return false;
 try{if((v as unknown as WebReadingEvent).stage?.takeReading!==false)readingEventValue(v as unknown as WebReadingEvent);return true;}catch{return false;}
}
export function isWebReadingEvents(v:unknown):v is readonly WebReadingEvent[]{return Array.isArray(v)&&v.length<=32&&new Set(v.map(r=>r?.id)).size===v.length&&v.every(isWebReadingEvent);}
export interface ReadingEventContext {readonly entryKey:string;readonly sceneId:string;readonly textId:string;readonly speakerId:string|null;readonly reading:boolean;}
export interface ReadingEventState {readonly key:string;readonly signalSequence?:number;readonly rows:Readonly<Record<string,{readonly signature:string;readonly active:boolean;readonly used:boolean;readonly activation?:number}>>;readonly serial:number;readonly usage?:ReadingEventUsage;}
export interface ReadingEventReport {
 readonly id:string;readonly active:boolean;readonly status:'active'|'disabled'|'outside'|'invalid'|'waiting'|'finished';
 readonly reason:string;readonly activation:number;
}
export function isReadingEventReports(value:unknown):value is readonly ReadingEventReport[]{
 return Array.isArray(value)&&value.length<=32&&new Set(value.map(row=>row?.id)).size===value.length&&value.every(row=>
  object(row)&&keys(row,'activation,active,id,reason,status')&&typeof row.id==='string'&&/^reading_event_[A-Za-z0-9_-]{1,64}$/.test(row.id)&&
  typeof row.active==='boolean'&&['active','disabled','outside','invalid','waiting','finished'].includes(String(row.status))&&
  typeof row.reason==='string'&&row.reason.length<=300&&typeof row.activation==='number'&&Number.isSafeInteger(row.activation)&&row.activation>=0);
}
const noUsage:ReadingEventUsage = {};
export const emptyReadingEventState=(usage?:ReadingEventUsage):ReadingEventState=>({key:'',rows:{},serial:0,...(usage?{usage}:{})});
export function readingEventInScope(rule:WebReadingEvent,ctx:ReadingEventContext){const s=rule.scope;return ctx.reading&&(s.kind==='all'||s.kind==='speaker'&&s.speakerId===ctx.speakerId||s.kind==='line'&&s.sceneId===ctx.sceneId&&s.textId===ctx.textId);}
export function advanceReadingEvents(previous:ReadingEventState,rules:readonly WebReadingEvent[],ctx:ReadingEventContext,values:WebLayoutVariableValues,signal?:ReadingEventSignal|null,traceBefore?:WebLayoutVariableValues){
 const changedEntry=previous.key!==ctx.entryKey;
 const rows:Record<string,{signature:string;active:boolean;used:boolean;activation?:number}>={};
 const reports:ReadingEventReport[]=[];
 const attempts:ReadingEventAttempt[]=[];
 const arrived=!!signal&&!changedEntry&&signal.entryKey===ctx.entryKey&&signal.sequence>(previous.signalSequence??0);
 const previousUsage=previous.usage??noUsage;
 let usage=previousUsage;
 let serial=previous.serial;
 for(const rule of rules){
  const signature=JSON.stringify(rule),old=previous.rows[rule.id],fresh=changedEntry||!old||old.signature!==signature;
  let active=fresh?false:old.active,used=fresh?false:old.used,activation=fresh?0:old.activation??0;
  const eligible=readingEventInScope(rule,ctx),sourceArrived=!!rule.event&&arrived&&sameReadingEventSource(rule.event,signal?.source);
  const recordAttempt=traceBefore!==undefined&&(sourceArrived||!rule.event&&eligible&&
    (fresh||rule.trigger==='live'&&!!rule.when?.rules.some(c=>values[c.variableId]!==traceBefore[c.variableId])));
  const before=sourceArrived&&signal?.before?signal.before:traceBefore;
  const checks=recordAttempt?rule.when?.rules.map(c=>({
   ...c,
   before:before&&Object.hasOwn(before,c.variableId)?before[c.variableId]??null:null,
   ...checkWebLayoutCondition(c,values),
  }))??[]:[];
  const match=recordAttempt&&rule.when?summarizeWebLayoutConditions(rule.when.match,checks.map(c=>c.result)):evaluateWebLayoutCondition(rule.when??undefined,values);
  const spent=usage[rule.id];
  const limited=rule.replay==='game'&&spent===true||rule.replay==='scene'&&Array.isArray(spent)&&spent.includes(ctx.sceneId)||rule.replay==='once'&&used;
  const limitReason=rule.replay==='game'?'本局已触发过':rule.replay==='scene'?'此场景已触发过':'本句已触发一次，等待重新进入台词';
  let status:ReadingEventReport['status']='waiting',reason='条件尚未满足';
  let outcome:ReadingEventAttempt['outcome']='blocked';
  if(!rule.enabled){
   active=false;status='disabled';reason='本规则已暂停';outcome='paused';
  }else if(!eligible){
   active=false;status='outside';reason='不在本规则的台词范围';outcome='outside';
  }else if(match===null){
   active=false;status='invalid';reason='条件变量缺失或类型不符，已恢复下层设置';outcome='invalid';
  }else{
   if(active&&!match&&rule.release==='unmatch')active=false;
   const restarted=match&&!limited&&(rule.event?sourceArrived:!active&&(fresh||rule.trigger==='live'));
   if(restarted){
    active=true;used=true;activation=++serial;outcome='triggered';
    if(rule.replay==='game')usage={...usage,[rule.id]:true};
    if(rule.replay==='scene')usage={...usage,[rule.id]:[...(Array.isArray(spent)?spent:[]),ctx.sceneId]};
   }else if(match){
    outcome=limited?'limited':'retained';
   }
   status=active?'active':used||limited?'finished':'waiting';
   if(sourceArrived)reason=!match?'来源操作成功，更新后的变量未通过条件':restarted?'来源操作成功，条件已通过':limitReason;
   else if(!active&&limited)reason=limitReason;
   else reason=active?(match?'正在采用本搭配':'条件已不满足，本句仍保留搭配'):used?'本句已触发，等待下一次进入台词':!rule.event&&rule.trigger==='enter'&&!fresh?'等待下一次进入台词检查条件':rule.event?'等待这次互动成功，条件按成功后的变量检查':'条件尚未满足';
  }
  rows[rule.id]={signature,active,used,activation};
  reports.push({id:rule.id,active,status,reason,activation});
  if(recordAttempt)attempts.push({id:rule.id,sceneId:ctx.sceneId,textId:ctx.textId,source:rule.event??null,replay:rule.replay,
    outcome,match:rule.when?.match??'all',result:match,checks,activation:outcome==='triggered'?activation:0});
 }
 return {state:{key:ctx.entryKey,rows,serial,usage,...(signal||previous.signalSequence!==undefined?{signalSequence:Math.max(previous.signalSequence??0,signal?.sequence??0)}:{})} satisfies ReadingEventState,reports,attempts,previousUsage};
}
export function resolveReadingEvents(base:WebPlayerSkin,rules:readonly WebReadingEvent[],state:ReadingEventState){
 let skin=base;const appliedIds:string[]=[],conflicts:{id:string;message:string}[]=[];
 for(const rule of rules)if(state.rows[rule.id]?.active&&rule.stage?.takeReading!==false){try{skin=resolveWebReadingValue(skin,readingEventValue(rule,skin));appliedIds.push(rule.id);}catch(error){conflicts.push({id:rule.id,message:error instanceof Error?error.message:'阅读搭配无法组合'});}}
 return {skin,appliedIds,conflicts};
}
export function applyReadingEvents(base:WebPlayerSkin,rules:readonly WebReadingEvent[],state:ReadingEventState){return resolveReadingEvents(base,rules,state).skin;}
export function readingEventFontReferences(rule:WebReadingEvent){if(rule.stage?.takeReading===false)return [];const value=readingEventValue(rule);return [...new Set([...webReadingDeviceFontReferences(value.devices),...webReadingLookFontReferences(value.looks),...webReadingRevealFontReferences(value.text?.reveal??undefined)])];}
export function remapReadingEvent(rule:WebReadingEvent,map:(id:string)=>string):WebReadingEvent{return {...rule,...(rule.stage?{stage:remapReadingEventStage(rule.stage,map)}:{}),source:{...rule.source,...(rule.source.devices?{devices:remapWebReadingDevices(rule.source.devices,map)}:{}),...(rule.source.looks?{looks:remapWebReadingLooks(rule.source.looks,map)}:{}),...(rule.source.text?.reveal?{text:{...rule.source.text,reveal:remapWebReadingRevealFonts(rule.source.text.reveal,map)}}:{})}};}
