import {changedReadingDevices} from './reading-device-edit';
import {isWebPlayerSkin,isWebReadingLineValue,isWebReadingSpeakerId,resolveWebReadingSpeakerSkin,webReadingSpeakerPerformance,WEB_READING_SPEAKER_LIMIT,type WebPlayerSkin,type WebReadingLineValue} from "@world-studio/project-domain";
import {READING_LINE_PARTS,readingPartValueOwned,readingLinePartValue,sameReadingPart,writeReadingPart,type ReadingLinePart} from "./reading-line-performance";
export function readingSpeakerPartOwned(skin:WebPlayerSkin,speakerId:string|null,part:ReadingLinePart){return readingPartValueOwned(webReadingSpeakerPerformance(skin,speakerId)?.value,part);}

export function setReadingSpeakerValue(skin:WebPlayerSkin,speakerId:string|null,value:WebReadingLineValue|undefined):WebPlayerSkin {
 if(!isWebReadingSpeakerId(speakerId) || value && !isWebReadingLineValue(value))throw Error("角色默认演出参数无效，未写入。");
 const rows=[...(skin.readingSpeakerPerformances ?? [])],index=rows.findIndex(row=>row.speakerId===speakerId);if(value){const row={speakerId,value:structuredClone(value)};if(index<0)rows.push(row);else rows[index]=row;}else if(index>=0)rows.splice(index,1);
 if(rows.length>WEB_READING_SPEAKER_LIMIT)throw Error(`最多为${WEB_READING_SPEAKER_LIMIT}个角色或旁白保存默认演出。`);
 const next={...skin} as Record<string,unknown>;if(rows.length)next.readingSpeakerPerformances=rows;else delete next.readingSpeakerPerformances;if(!isWebPlayerSkin(next))throw Error("角色默认演出参数无效，未写入。");return next;
}
export function prepareReadingSpeakerDraft(next:WebPlayerSkin,current:WebPlayerSkin,speakerId:string|null):WebPlayerSkin {
 if(next.libraryOnly && next.readingObjects){const {libraryOnly:_libraryOnly,...active}=next;next=active;}
 if(!sameReadingPart(next.readingSpeakerPerformances,current.readingSpeakerPerformances))return next;
 let value=webReadingSpeakerPerformance(current,speakerId)?.value ?? {};for(const part of READING_LINE_PARTS)if(!sameReadingPart(readingLinePartValue(next,part),readingLinePartValue(current,part)))value=writeReadingPart(value,part,readingLinePartValue(next,part));const devices=changedReadingDevices(current.readingDevices,next.readingDevices,value.devices);if(devices)value={...value,devices};return Object.keys(value).length?setReadingSpeakerValue(next,speakerId,value):next;
}
export function setReadingSpeakerInheritance(draft:WebPlayerSkin,global:WebPlayerSkin,speakerId:string|null,part:ReadingLinePart|undefined,inherit:boolean):WebPlayerSkin {
 let value=webReadingSpeakerPerformance(draft,speakerId)?.value ?? {};if(part)value=writeReadingPart(value,part,readingLinePartValue(draft,part),inherit);else value={};const next=setReadingSpeakerValue(draft,speakerId,Object.keys(value).length?value:undefined);if(!inherit)return next;
 const {readingSpeakerPerformances:_old,...base}=global,layers=next.readingSpeakerPerformances,effective=resolveWebReadingSpeakerSkin({...base,...(layers?{readingSpeakerPerformances:layers}:{})},speakerId),candidate={...next} as Record<string,unknown>;
 if(effective.readingObjects)candidate.readingObjects=effective.readingObjects;else delete candidate.readingObjects;if(effective.readingDevices)candidate.readingDevices=effective.readingDevices;else delete candidate.readingDevices;if(effective.libraryOnly)candidate.libraryOnly=effective.libraryOnly;else delete candidate.libraryOnly;if(!isWebPlayerSkin(candidate))throw Error("恢复角色默认继承失败，原草稿保持。");return candidate;
}
export function applyReadingSpeakerDraft(global:WebPlayerSkin,draft:WebPlayerSkin,speakerId:string|null):WebPlayerSkin {
 const next={...setReadingSpeakerValue(global,speakerId,webReadingSpeakerPerformance(draft,speakerId)?.value)} as Record<string,unknown>;for(const key of ["readingEnsemblePresets","readingEffectPresets","motionPresets"] as const){if(draft[key])next[key]=structuredClone(draft[key]);else delete next[key];}if(!isWebPlayerSkin(next))throw Error("角色默认演出或方案库无效。");return next;
}
