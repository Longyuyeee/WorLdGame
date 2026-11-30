import {isWebReadingDevices,mergeWebReadingDevices,type WebReadingDevices} from './web-reading-devices';
import {applyWebReadingLooks,type WebReadingLooks} from './web-reading-looks';
import type {JsonObject} from "./types";
import type {WebPlayerSkin} from "./web-player-skin";
import {isWebReadingEnsemblePresets,resolveWebReadingEnsembleMotion,type WebReadingEnsembleText,type WebReadingEnsembleTrack} from "./web-reading-ensembles";
export interface WebReadingLineScope extends JsonObject {readonly sceneId:string;readonly textId:string;}
export interface WebReadingLineValue extends JsonObject {readonly text?:WebReadingEnsembleText;readonly tracks?:readonly WebReadingEnsembleTrack[];readonly looks?:WebReadingLooks;readonly devices?:WebReadingDevices;}
export interface WebReadingLinePerformance extends WebReadingLineScope {readonly value:WebReadingLineValue;}
export const WEB_READING_LINE_LIMIT=512;
export const webReadingLineKey=(scope:WebReadingLineScope)=>JSON.stringify([scope.sceneId,scope.textId]);
const record=(value:unknown):value is Record<string,unknown>=>!!value && typeof value==="object" && !Array.isArray(value);
export function isWebReadingLineScope(value:unknown):value is WebReadingLineScope{return record(value) && Object.keys(value).length===2 && [value.sceneId,value.textId].every(id=>typeof id==="string" && !!id.trim() && id.length<=256 && !/[\u0000-\u001f]/u.test(id));}
export function isWebReadingLineValue(value:unknown):value is WebReadingLineValue{
 if(!record(value) || !Object.keys(value).length || Object.keys(value).some(key=>!["text","tracks","looks","devices"].includes(key)))return false;
 if(Object.hasOwn(value,"tracks") && (!Array.isArray(value.tracks) || !value.tracks.length))return false;
 if(Object.hasOwn(value,"devices")&&!isWebReadingDevices(value.devices))return false;
 return isWebReadingEnsemblePresets([{id:"readingensemble_line_validation",name:"本句",tracks:value.tracks ?? [],...(Object.hasOwn(value,"devices")?{devices:value.devices}:{}),...(Object.hasOwn(value,"text")?{text:value.text}:{}),...(Object.hasOwn(value,"looks")?{looks:value.looks}:{})}]) && (!Array.isArray(value.tracks) || value.tracks.every(track=>!Object.hasOwn(track,"timingFields")));
}
export function isWebReadingLinePerformances(value:unknown):value is readonly WebReadingLinePerformance[]{return Array.isArray(value) && value.length<=WEB_READING_LINE_LIMIT && new Set(value.map(row=>record(row)?JSON.stringify([row.sceneId,row.textId]):"")).size===value.length && value.every(row=>record(row) && Object.keys(row).length===3 && isWebReadingLineScope({sceneId:row.sceneId,textId:row.textId}) && isWebReadingLineValue(row.value));}
export function webReadingLinePerformance(skin:WebPlayerSkin|undefined,scope:WebReadingLineScope|undefined){return scope?skin?.readingLinePerformances?.find(row=>webReadingLineKey(row)===webReadingLineKey(scope)):undefined;}
/** Resolve only reading objects; source configuration and reusable libraries stay immutable. */
export function resolveWebReadingLineSkin(skin:WebPlayerSkin,scope:WebReadingLineScope|undefined):WebPlayerSkin {
 const local=webReadingLinePerformance(skin,scope);if(!local)return skin;
 return resolveWebReadingValue(skin,local.value);
}
export function resolveWebReadingValue(skin:WebPlayerSkin,value:WebReadingLineValue):WebPlayerSkin {
 const effective=value.looks?applyWebReadingLooks(skin,value.looks):skin,objects={...effective.readingObjects};if(value.text){const text={...objects.text};for(const [key,item] of Object.entries(value.text)){if(item===null)delete text[key];else text[key]=item;}objects.text=text;}
 for(const track of value.tracks ?? []){const object={...objects[track.target]},motion={...resolveWebReadingEnsembleMotion({...skin,readingObjects:objects},track.target)};for(const phase of ["entrance","emphasis","exit"] as const)if(Object.hasOwn(track.phases,phase)){if(track.phases[phase])motion[phase]=track.phases[phase]!;else delete motion[phase];object.motion=motion;}if(Object.hasOwn(track,"timing")){if(track.timing)object.motionTiming=track.timing;else delete object.motionTiming;}objects[track.target]=object;}
 const {libraryOnly:_libraryOnly,...active}=skin;const devices=mergeWebReadingDevices(skin.readingDevices,value.devices);return {...active,readingObjects:objects,...(devices?{readingDevices:devices}:{})};
}
