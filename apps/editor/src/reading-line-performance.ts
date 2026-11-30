import {changedReadingDevices} from './reading-device-edit';
import {isWebPlayerSkin,isWebReadingLineScope,isWebReadingLineValue,resolveWebReadingLineSkin,resolveWebReadingEnsembleMotion,webReadingLineKey,webReadingLinePerformance,WEB_READING_LINE_LIMIT,type CanonicalProject,type WebPlayerSkin,type WebReadingLineScope,type WebReadingLineValue,type WebReadingEnsembleTextField,type WebReadingEnsembleTarget} from "@world-studio/project-domain";
export interface ReadingLinePart {readonly id:string;readonly target:"text"|WebReadingEnsembleTarget;readonly field:WebReadingEnsembleTextField|"effect"|"timing"|"appearance"|"entrance"|"exit";readonly label:string;}
export const READING_LINE_PARTS:readonly ReadingLinePart[]=[...([["reveal","逐字出现与节奏"],["textEntrance","正文整段入场"],["typography","描边与阴影"],["emphasis","重点词规则"],["textMotion","连续文字动效"]] as const).map(([field,label])=>({id:`text:${field}`,target:"text" as const,field,label})),...([["dialogue","对白窗体"],["name","姓名框"],["indicator","继续提示"]] as const).flatMap(([target,label])=>[{id:`${target}:effect`,target,field:"effect" as const,label:`${label}反馈动作`},{id:`${target}:timing`,target,field:"timing" as const,label:`${label}触发规则`}]),...([["text","正文字体与外观"],["dialogue","对白窗体外观"],["name","姓名字体与外观"],["indicator","继续提示外观"]] as const).map(([target,label])=>({id:`${target}:appearance`,target,field:"appearance" as const,label})),...([["dialogue","对白窗体"],["name","姓名框"],["indicator","继续提示"]] as const).flatMap(([target,label])=>[{id:`${target}:entrance`,target,field:"entrance" as const,label:`${label}入场动作`},{id:`${target}:exit`,target,field:"exit" as const,label:`${label}退出动作`}])];
const ordered=(value:unknown):unknown=>Array.isArray(value)?value.map(ordered):value && typeof value==="object"?Object.fromEntries(Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([key,item])=>[key,ordered(item)])):value;
export const sameReadingPart=(a:unknown,b:unknown)=>JSON.stringify(ordered(a ?? null))===JSON.stringify(ordered(b ?? null));
export function readingLineStatements(project:CanonicalProject){return project.scenes.flatMap(scene=>(project.scripts[scene.id]?.statements ?? []).flatMap(row=>(row.kind==="dialogue" || row.kind==="narration") && typeof row.textId==="string"?[{scope:{sceneId:scene.id,textId:row.textId},statementId:String(row.id),text:String(row.text),speakerId:row.kind==="dialogue"?String(row.speakerId):null,sceneTitle:scene.title}]:[]));}
export function readingLinePartValue(skin:WebPlayerSkin,part:ReadingLinePart){if(part.field==="appearance")return skin.readingObjects?.[part.target]?.appearance;if(part.target==="text")return skin.readingObjects?.text?.[part.field as WebReadingEnsembleTextField];const target=part.target as WebReadingEnsembleTarget;return part.field!=="timing"?resolveWebReadingEnsembleMotion(skin,target)[part.field==="effect"?"emphasis":part.field as "entrance"|"exit"]:skin.readingObjects?.[target]?.motionTiming;}
export function readingPartValueOwned(value:WebReadingLineValue|undefined,part:ReadingLinePart){return part.field==="appearance"?Object.hasOwn(value?.looks??{},part.target):part.target==="text"?Object.hasOwn(value?.text??{},part.field):part.field!=="timing"?Object.hasOwn(value?.tracks?.find(row=>row.target===part.target)?.phases??{},part.field==="effect"?"emphasis":part.field):Object.hasOwn(value?.tracks?.find(row=>row.target===part.target)??{},"timing");}
export function readingLinePartOwned(skin:WebPlayerSkin,scope:WebReadingLineScope,part:ReadingLinePart){return readingPartValueOwned(webReadingLinePerformance(skin,scope)?.value,part);}

export function writeReadingPart(value:WebReadingLineValue,part:ReadingLinePart,next:unknown,inherit=false):WebReadingLineValue{
 const copy=structuredClone(value) as Record<string,any>;
 if(part.field==="appearance"){const looks={...copy.looks};if(inherit)delete looks[part.target];else looks[part.target]=structuredClone(next??null);if(Object.keys(looks).length)copy.looks=looks;else delete copy.looks;}
 else if(part.target==="text"){const text={...copy.text};if(inherit)delete text[part.field];else text[part.field]=structuredClone(next ?? null);if(Object.keys(text).length)copy.text=text;else delete copy.text;}
 else{const tracks=[...(copy.tracks ?? [])],index=tracks.findIndex(row=>row.target===part.target),track=index>=0?tracks[index]:{target:part.target,phases:{}};if(part.field!=="timing"){const phase=part.field==="effect"?"emphasis":part.field;if(inherit)delete track.phases[phase];else track.phases[phase]=structuredClone(next ?? null);}else if(inherit)delete track.timing;else track.timing=structuredClone(next ?? null);if(!Object.keys(track.phases).length && !Object.hasOwn(track,"timing")){if(index>=0)tracks.splice(index,1);}else if(index<0)tracks.push(track);if(tracks.length)copy.tracks=tracks;else delete copy.tracks;}
 return copy;
}
export function setReadingLineValue(skin:WebPlayerSkin,scope:WebReadingLineScope,value:WebReadingLineValue|undefined):WebPlayerSkin{
 if(!isWebReadingLineScope(scope) || value && !isWebReadingLineValue(value))throw Error("本句演出参数无效，未写入。");
 const rows=[...(skin.readingLinePerformances ?? [])],index=rows.findIndex(row=>webReadingLineKey(row)===webReadingLineKey(scope));if(value){const row={...scope,value:structuredClone(value)};if(index<0)rows.push(row);else rows[index]=row;}else if(index>=0)rows.splice(index,1);if(rows.length>WEB_READING_LINE_LIMIT)throw Error(`最多为${WEB_READING_LINE_LIMIT}段文字保存本句演出。`);
 const next={...skin} as Record<string,unknown>;if(rows.length)next.readingLinePerformances=rows;else delete next.readingLinePerformances;if(!isWebPlayerSkin(next))throw Error("本句演出参数无效，未写入。");return next;
}
/** Capture only categories changed by an author edit. Explicit ownership actions already carry their metadata. */
export function prepareReadingLineDraft(next:WebPlayerSkin,current:WebPlayerSkin,scope:WebReadingLineScope):WebPlayerSkin{
 if(next.libraryOnly && next.readingObjects){const {libraryOnly:_libraryOnly,...active}=next;next=active;}
 if(!sameReadingPart(next.readingLinePerformances,current.readingLinePerformances))return next;
 let value=webReadingLinePerformance(current,scope)?.value ?? {};
 for(const part of READING_LINE_PARTS)if(!sameReadingPart(readingLinePartValue(next,part),readingLinePartValue(current,part)))value=writeReadingPart(value,part,readingLinePartValue(next,part));
 const devices=changedReadingDevices(current.readingDevices,next.readingDevices,value.devices);if(devices)value={...value,devices};return Object.keys(value).length?setReadingLineValue(next,scope,value):next;
}
export function setReadingLineInheritance(draft:WebPlayerSkin,global:WebPlayerSkin,scope:WebReadingLineScope,part:ReadingLinePart|undefined,inherit:boolean):WebPlayerSkin{
 let value=webReadingLinePerformance(draft,scope)?.value ?? {};if(part)value=writeReadingPart(value,part,readingLinePartValue(draft,part),inherit);else value={};const next=setReadingLineValue(draft,scope,Object.keys(value).length?value:undefined);
 if(!inherit)return next;
 const layers=next.readingLinePerformances,{readingLinePerformances:_old,...base}=global,effective=resolveWebReadingLineSkin({...base,...(layers?{readingLinePerformances:layers}:{})},scope),candidate={...next} as Record<string,unknown>;
 if(effective.readingObjects)candidate.readingObjects=effective.readingObjects;else delete candidate.readingObjects;if(effective.readingDevices)candidate.readingDevices=effective.readingDevices;else delete candidate.readingDevices;if(effective.libraryOnly)candidate.libraryOnly=effective.libraryOnly;else delete candidate.libraryOnly;if(!isWebPlayerSkin(candidate))throw Error("恢复继承失败，原草稿保持。");return candidate;
}
export function applyReadingLineDraft(global:WebPlayerSkin,draft:WebPlayerSkin,scope:WebReadingLineScope):WebPlayerSkin{
 let next=setReadingLineValue(global,scope,webReadingLinePerformance(draft,scope)?.value);const copy={...next} as Record<string,unknown>;
 for(const key of ["readingEnsemblePresets","readingEffectPresets","motionPresets"] as const){if(draft[key])copy[key]=structuredClone(draft[key]);else delete copy[key];}
 if(!isWebPlayerSkin(copy))throw Error("本句演出或方案库无效。");return copy;
}
