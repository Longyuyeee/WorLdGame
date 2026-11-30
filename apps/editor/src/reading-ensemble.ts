import {selectReadingDevices} from './reading-device-edit';
import {mergeWebReadingDevices} from '@world-studio/project-domain';
import {applyWebReadingLooks,captureWebReadingLooks,type WebReadingLookTarget} from '@world-studio/project-domain';
import {ALL_WEB_READING_TIMING_FIELDS,isWebReadingTimingFields,webReadingTimingFields,mergeWebReadingTiming,type WebReadingTimingField} from "@world-studio/project-domain";
import {webReadingMotionUntilAllowed,webReadingMotionContextMatches,type WebReadingMotionContext} from "@world-studio/project-domain";
import { DEFAULT_WEB_READING_MOTION_TIMING,type WebReadingMotionTiming,WEB_READING_ENSEMBLE_TARGETS,WEB_READING_OBJECT_LABELS,defaultWebLayoutMotionCue,isWebPlayerSkin,isWebReadingEnsemblePresets,resolveWebReadingEnsembleMotion,webLayoutMotionCycleDuration,webLayoutMotionSchedule,type WebPlayerSkin,type WebReadingEnsemblePhase,type WebReadingEnsemblePreset,type WebReadingEnsembleTarget,type WebLayoutMotionCue } from "@world-studio/project-domain";
import { ensembleCueStart,moveEnsembleCue } from "./choice-ensemble";
import { ensembleShiftBounds,type EnsembleTimingAlignment } from "./choice-ensemble-timing";
import { isWebReadingObject,WEB_READING_ENSEMBLE_TEXT_FIELDS,type WebReadingEnsembleTextField,type WebReadingEnsembleText } from "@world-studio/project-domain";
export function applyReadingEnsembleText(skin:WebPlayerSkin,source:WebReadingEnsembleText,fields:readonly WebReadingEnsembleTextField[]):WebPlayerSkin {
  if(fields.some(key=>!Object.hasOwn(WEB_READING_ENSEMBLE_TEXT_FIELDS,key)))throw Error("正文取用范围无效。");
  const object={...skin.readingObjects?.text} as Record<string,unknown>;
  for(const key of fields)if(Object.hasOwn(source,key)){if(source[key]===null)delete object[key];else object[key]=structuredClone(source[key]);}
  if(!isWebReadingObject(object,"text"))throw Error("正文参数无效，调整未写入。");
  const objects={...skin.readingObjects};if(Object.keys(object).length)objects.text=object;else delete objects.text;
  if(JSON.stringify(objects)===JSON.stringify(skin.readingObjects ?? {}))return skin;
  const {libraryOnly:_library,...rest}=skin,{readingObjects:_objects,...withoutObjects}=rest,next=Object.keys(objects).length?{...rest,readingObjects:objects}:withoutObjects;if(!isWebPlayerSkin(next))throw Error("正文参数无效，调整未写入。");return next;
}
export function captureReadingEnsembleText(skin:WebPlayerSkin,fields:readonly WebReadingEnsembleTextField[]):WebReadingEnsembleText {
  if(fields.some(key=>!Object.hasOwn(WEB_READING_ENSEMBLE_TEXT_FIELDS,key)))throw Error("正文保存范围无效。");
  return Object.fromEntries(fields.map(key=>[key,structuredClone(skin.readingObjects?.text?.[key] ?? null)]));
}
export const readingEnsembleMembers=WEB_READING_ENSEMBLE_TARGETS.map(target=>({key:target,target,label:WEB_READING_OBJECT_LABELS[target]}));
export function readingEnsembleRows(skin:WebPlayerSkin,phase:WebReadingEnsemblePhase) {
  return readingEnsembleMembers.map(member=>{const cue=resolveWebReadingEnsembleMotion(skin,member.target)[phase],movable=!!cue && webLayoutMotionSchedule(cue,phase).some(row=>row.start!==null);return {member,cue,movable,loop:!!cue?.loop,start:movable?ensembleCueStart(cue!,phase):0,end:movable?webLayoutMotionCycleDuration(cue!,phase):0};});
}
const targets=(keys:readonly string[])=>{if(!keys.length || keys.length>3 || new Set(keys).size!==keys.length || keys.some(key=>!WEB_READING_ENSEMBLE_TARGETS.includes(key as WebReadingEnsembleTarget)))throw Error("请选择对白窗体、姓名框或继续提示。");return keys as readonly WebReadingEnsembleTarget[];};
export function applyReadingEnsembleStages(skin:WebPlayerSkin,changes:readonly {target:WebReadingEnsembleTarget;phase:WebReadingEnsemblePhase;cue:WebLayoutMotionCue|null}[]):WebPlayerSkin {
  const objects={...skin.readingObjects};for(const {target,phase,cue} of changes){targets([target]);const object=objects[target] ?? {},motion={...resolveWebReadingEnsembleMotion({...skin,readingObjects:objects},target)};if(cue)motion[phase]=structuredClone(cue);else delete motion[phase];objects[target]={...object,motion};}
  if(JSON.stringify(objects)===JSON.stringify(skin.readingObjects ?? {}))return skin;
  const {libraryOnly:_library,...rest}=skin,next={...rest,readingObjects:objects};if(!isWebPlayerSkin(next))throw Error("本轮动作超出5000ms或参数无效，全部调整未写入。");return next;
}
export function shiftReadingEnsemble(skin:WebPlayerSkin,phase:WebReadingEnsemblePhase,keys:readonly string[],milliseconds:number):WebPlayerSkin {
  targets(keys);if(!Number.isInteger(milliseconds))throw Error("移动时间须为整数毫秒。");const rows=readingEnsembleRows(skin,phase),bounds=ensembleShiftBounds(rows,keys),delta=Math.max(bounds.min,Math.min(bounds.max,milliseconds));if(!delta)return skin;
  return applyReadingEnsembleStages(skin,rows.filter(row=>keys.includes(row.member.key) && row.movable).map(row=>({target:row.member.target,phase,cue:moveEnsembleCue(row.cue!,phase,row.start+delta)})));
}
export function alignReadingEnsemble(skin:WebPlayerSkin,phase:WebReadingEnsemblePhase,keys:readonly string[],referenceKey:string,mode:EnsembleTimingAlignment,gap:number):WebPlayerSkin {
  targets(keys);if(!Number.isInteger(gap) || gap<0 || gap>2000)throw Error("跟随间隔须为0–2000ms的整数。");const rows=readingEnsembleRows(skin,phase),reference=rows.find(row=>row.member.key===referenceKey && row.movable);if(!reference)throw Error("请先选择有动作的参照对象。");
  const changes=rows.filter(row=>keys.includes(row.member.key) && row.movable && row!==reference).flatMap(row=>{const start=mode==="start"?reference.start:mode==="end"?reference.end-(row.end-row.start):reference.end+gap;if(start<0 || start+row.end-row.start>5000)throw Error("对齐后动作超出0–5000ms，全部调整未写入。");return start===row.start?[]:[{target:row.member.target,phase,cue:moveEnsembleCue(row.cue!,phase,start)}];});return applyReadingEnsembleStages(skin,changes);
}
export function arrangeReadingEnsemble(skin:WebPlayerSkin,phase:WebReadingEnsemblePhase,keys:readonly string[],mode:"parallel"|"sequence",start:number,gap:number):WebPlayerSkin {
  const chosen=targets(keys);if(!Number.isInteger(start) || start<0 || !Number.isInteger(gap) || gap<0 || gap>2000)throw Error("起点须为非负整数，间隔须为0–2000ms整数。");let cursor=start;const rows=readingEnsembleRows(skin,phase),changes=chosen.flatMap(target=>{const row=rows.find(row=>row.member.target===target)!;if(!row.movable)return [];const cue=moveEnsembleCue(row.cue!,phase,mode==="parallel"?start:cursor);cursor=webLayoutMotionCycleDuration(cue,phase)+gap;return [{target,phase,cue}];});return applyReadingEnsembleStages(skin,changes);
}
export function restoreReadingEnsemble(skin:WebPlayerSkin,base:WebPlayerSkin,keys:readonly string[],phase:WebReadingEnsemblePhase):WebPlayerSkin {
  const chosen=targets(keys),next=applyReadingEnsembleStages(skin,chosen.map(target=>({target,phase,cue:resolveWebReadingEnsembleMotion(base,target)[phase] ?? null}))),objects={...next.readingObjects};
  if(phase==="emphasis")for(const target of chosen){const {motionTiming:_timing,...object}=objects[target]!;objects[target]={...object,...(base.readingObjects?.[target]?.motionTiming?{motionTiming:structuredClone(base.readingObjects[target]!.motionTiming!)}:{})};}
  for(const target of chosen)if(base.readingObjects?.[target]?.motion===undefined && JSON.stringify(objects[target]?.motion)===JSON.stringify(resolveWebReadingEnsembleMotion(base,target))){const {motion:_motion,...rest}=objects[target]!;if(!Object.keys(rest).length && !Object.hasOwn(base.readingObjects ?? {},target))delete objects[target];else objects[target]=rest;}
  const {readingObjects:_objects,...rest}=next,candidate=Object.keys(objects).length || base.readingObjects!==undefined?{...rest,readingObjects:objects}:rest;return JSON.stringify(candidate)===JSON.stringify(skin)?skin:candidate;
}
export function captureReadingEnsemble(skin:WebPlayerSkin,keys:readonly string[],phases:readonly WebReadingEnsemblePhase[],id:string,name:string,includeTiming=false,includeFeedbackMotion=true,textFields:readonly WebReadingEnsembleTextField[]=[],timingFields:readonly WebReadingTimingField[]=ALL_WEB_READING_TIMING_FIELDS,lookTargets:readonly WebReadingLookTarget[]=[],includeDevices=false):WebReadingEnsemblePreset {
  if(timingFields.length && !isWebReadingTimingFields(timingFields))throw Error("反馈规则维度无效。");
  const effective=phases.filter(phase=>phase!=="emphasis" || includeFeedbackMotion),timing=includeTiming && timingFields.length>0 && phases.includes("emphasis");
  const devices=includeDevices?selectReadingDevices(skin.readingDevices,keys,effective,textFields,lookTargets,timing&&timingFields.length===ALL_WEB_READING_TIMING_FIELDS.length):undefined;
  const value={id,name:name.trim(),...(devices?{devices}:{}),tracks:(keys.length?targets(keys):[]).filter(()=>effective.length || timing).map(target=>({target,phases:Object.fromEntries(effective.map(phase=>[phase,structuredClone(resolveWebReadingEnsembleMotion(skin,target)[phase] ?? null)])),...(timing?{timing:timingFields.length<6?mergeWebReadingTiming(undefined,skin.readingObjects?.[target]?.motionTiming ?? null,timingFields):structuredClone(skin.readingObjects?.[target]?.motionTiming ?? null),...(timingFields.length<6?{timingFields:[...timingFields]}:{})}:{})})),...(textFields.length?{text:captureReadingEnsembleText(skin,textFields)}:{}),...(lookTargets.length?{looks:captureWebReadingLooks(skin,lookTargets)}:{})};if(!isWebReadingEnsemblePresets([value]))throw Error("请选择阶段或正文参数及1–48字搭配名称；每阶段最多5000ms。");return value;
}
export interface ReadingFeedbackReuse {readonly feedbackMotion?:boolean;readonly feedbackTiming?:boolean;readonly textFields?:readonly WebReadingEnsembleTextField[];readonly timingFields?:readonly WebReadingTimingField[];readonly lookTargets?:readonly WebReadingLookTarget[];readonly devices?:boolean;}
export function applyReadingEnsemblePreset(skin:WebPlayerSkin,preset:WebReadingEnsemblePreset,keys:readonly string[],phases:readonly WebReadingEnsemblePhase[],reuse:ReadingFeedbackReuse={}):WebPlayerSkin {
  if(keys.length)targets(keys);if(!isWebReadingEnsemblePresets([preset]))throw Error("阅读搭配无效。");
  const requested=reuse.timingFields ?? ALL_WEB_READING_TIMING_FIELDS;if(requested.length && !isWebReadingTimingFields(requested))throw Error("反馈规则维度无效。");
  const tracks=preset.tracks.filter(track=>keys.includes(track.target)),changes=tracks.flatMap(track=>phases.filter(phase=>Object.hasOwn(track.phases,phase) && (phase!=="emphasis" || reuse.feedbackMotion!==false)).map(phase=>({target:track.target,phase,cue:track.phases[phase] ?? null}))),timings=phases.includes("emphasis") && reuse.feedbackTiming!==false?tracks.filter(track=>webReadingTimingFields(track).some(field=>requested.includes(field))):[];
  const textFields=(reuse.textFields ?? []).filter(key=>Object.hasOwn(preset.text ?? {},key));
  const lookTargets=(reuse.lookTargets??[]).filter(target=>Object.hasOwn(preset.looks??{},target));
  const devices=reuse.devices?selectReadingDevices(preset.devices,keys,phases.filter(p=>p!=="emphasis"||reuse.feedbackMotion!==false),reuse.textFields??[],reuse.lookTargets??[],reuse.feedbackTiming!==false&&phases.includes("emphasis")&&requested.length===ALL_WEB_READING_TIMING_FIELDS.length):undefined;
  if(!changes.length && !timings.length && !textFields.length && !lookTargets.length && !devices)throw Error("搭配中没有所选对象与阶段或正文参数，请重新选择。");
  let next=applyReadingEnsembleStages(skin,changes);for(const track of timings)next=setReadingEnsembleTiming(next,[track.target],mergeWebReadingTiming(next.readingObjects?.[track.target]?.motionTiming,track.timing ?? null,webReadingTimingFields(track).filter(field=>requested.includes(field))));if(preset.text && textFields.length)next=applyReadingEnsembleText(next,preset.text,textFields);if(preset.looks && lookTargets.length)next=applyWebReadingLooks(next,Object.fromEntries(lookTargets.map(target=>[target,preset.looks![target]!])));if(devices)next={...next,readingDevices:mergeWebReadingDevices(next.readingDevices,devices)!};return next;
}
export function setReadingEnsembleTiming(skin:WebPlayerSkin,keys:readonly string[],timing:WebReadingMotionTiming|null):WebPlayerSkin {
  const objects={...skin.readingObjects};for(const target of targets(keys)){const {motionTiming:_timing,...object}=objects[target] ?? {};const next={...object,...(timing?{motionTiming:structuredClone(timing)}:{})};if(Object.keys(next).length || Object.hasOwn(objects,target))objects[target]=next;}
  if(JSON.stringify(objects)===JSON.stringify(skin.readingObjects ?? {}))return skin;const {libraryOnly:_library,...rest}=skin,next={...rest,readingObjects:objects};if(!isWebPlayerSkin(next))throw Error("阅读触发规则无效，全部调整未写入。");return next;
}
export function setReadingEnsembleWhen(skin:WebPlayerSkin,keys:readonly string[],when:WebReadingMotionTiming["when"]):WebPlayerSkin {
  return targets(keys).reduce((next,target)=>{const timing={...DEFAULT_WEB_READING_MOTION_TIMING,replay:when==="appear"?"once" as const:"line" as const,...next.readingObjects?.[target]?.motionTiming,when};if(!webReadingMotionUntilAllowed(when,timing.until))delete timing.until;return setReadingEnsembleTiming(next,[target],timing);},skin);
}
export function readingEnsembleFeedbackMatched(timing:WebReadingMotionTiming|undefined,test:{ready:boolean;unread:boolean;auto:boolean;line?:number;context?:WebReadingMotionContext}):boolean {return !timing || webReadingMotionContextMatches(timing.context,test.context ?? (test.line===undefined || test.line===1?"first":"continuation")) && !(timing.until==="text-ready" && test.ready || timing.until==="page-read" && test.ready && !test.unread) && (timing.when==="appear" || (timing.when==="text-ready"?test.ready:timing.when==="page-read"?test.ready && !test.unread:test.auto));}

export function readingEnsembleStart(phase:WebReadingEnsemblePhase,target:WebReadingEnsembleTarget,style:"soft"|"lively") {if(phase==="emphasis")return {...defaultWebLayoutMotionCue("emphasis",style==="soft"?"glow":target==="indicator"?"float":"pulse"),delay:0,duration:900,repeats:1,strength:20};return {...defaultWebLayoutMotionCue(phase,phase==="entrance"?style==="soft"?"fade":target==="name"?"pop":"rise":style==="soft"?"fade-out":target==="indicator"?"shrink":"sink"),delay:0,duration:phase==="entrance"?500:350};}
export const READING_ENSEMBLE_STARTS:readonly WebReadingEnsemblePreset[]=(["letter","float","soft"] as const).map((style,index)=>({id:`readingensemble_builtin_${style}`,name:["✉ 信笺展开与收起","✦ 轻盈逐层出现","◌ 同时柔和开合"][index]!,text:{reveal:{effect:style==="float"?"rise":style==="soft"?"fade":"typewriter",interval:style==="float"?45:40,duration:style==="float"?320:220,rhythm:{comma:style==="soft"?60:140,sentence:style==="soft"?140:320,newline:style==="soft"?180:420}},textMotion:style==="float"?{effect:"float",amplitude:2,period:2400,stagger:80}:null},tracks:readingEnsembleMembers.map(({target},i)=>({target,timing:{when:target==="indicator"?(style==="float"?"auto":"page-read"):"text-ready",replay:"line",stop:"unmatch",retrigger:"restart"},phases:{emphasis:{...readingEnsembleStart("emphasis",target,style==="soft"?"soft":"lively"),delay:i*120,...(target==="indicator"?{loop:true}:{})},entrance:{...readingEnsembleStart("entrance",target,style==="float"?"lively":"soft"),delay:style==="soft"?0:[0,300,650][i]!,duration:target==="dialogue"?500:350},exit:{...readingEnsembleStart("exit",target,style==="float"?"lively":"soft"),delay:style==="soft"?0:[450,150,0][i]!,duration:target==="dialogue"?400:250}}}))}));

/** Updating selected dimensions must preserve the saved snapshot and mask of all other dimensions. */
export function updateReadingEnsemblePreset(base:WebReadingEnsemblePreset,update:WebReadingEnsemblePreset):WebReadingEnsemblePreset{
 const tracks=[...base.tracks.map(track=>{
  const patch=update.tracks.find(row=>row.target===track.target);if(!patch)return track;
  const {timing:_timing,timingFields:_fields,...rest}=track;
  if(!Object.hasOwn(patch,"timing"))return {...track,phases:{...track.phases,...patch.phases}};
  if(!patch.timingFields)return {...rest,...patch,phases:{...track.phases,...patch.phases}};
  const fields=ALL_WEB_READING_TIMING_FIELDS.filter(field=>webReadingTimingFields(track).includes(field) || patch.timingFields!.includes(field)),timing=mergeWebReadingTiming(webReadingTimingFields(track).length?mergeWebReadingTiming(undefined,track.timing ?? null,webReadingTimingFields(track)):undefined,patch.timing ?? null,patch.timingFields);
  return {...rest,...patch,phases:{...track.phases,...patch.phases},timing,...(fields.length<6?{timingFields:fields}:{timingFields:undefined})};
 }),...update.tracks.filter(track=>!base.tracks.some(row=>row.target===track.target))].map(track=>{if(track.timingFields===undefined){const {timingFields:_fields,...rest}=track;return rest;}return track;});
 const devices=mergeWebReadingDevices(base.devices,update.devices);const next={...update,...(devices?{devices}:{}),...(base.looks||update.looks?{looks:{...base.looks,...update.looks}}:{}),...(base.text || update.text?{text:{...base.text,...update.text}}:{}),tracks};if(!isWebReadingEnsemblePresets([next]))throw Error("更新规则后参数无效，原搭配保持。");return next;
}
