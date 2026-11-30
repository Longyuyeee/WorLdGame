import type {JsonObject} from "./types";
import type {WebPlayerSkin} from "./web-player-skin";
import {isWebReadingLineValue,resolveWebReadingLineSkin,resolveWebReadingValue,type WebReadingLineScope,type WebReadingLineValue} from "./web-reading-lines";
export interface WebReadingSpeakerPerformance extends JsonObject {readonly speakerId:string|null;readonly value:WebReadingLineValue;}
export const WEB_READING_SPEAKER_LIMIT=256;
export const isWebReadingSpeakerId=(value:unknown):value is string|null=>value===null || typeof value==="string" && !!value.trim() && value.length<=256 && !/[\u0000-\u001f]/u.test(value);
export function isWebReadingSpeakerPerformances(value:unknown):value is readonly WebReadingSpeakerPerformance[]{return Array.isArray(value) && value.length<=WEB_READING_SPEAKER_LIMIT && new Set(value.map(row=>row?.speakerId)).size===value.length && value.every(row=>row && typeof row==="object" && !Array.isArray(row) && Object.keys(row).length===2 && Object.hasOwn(row,"speakerId") && Object.hasOwn(row,"value") && isWebReadingSpeakerId(row.speakerId) && isWebReadingLineValue(row.value));}
export const webReadingSpeakerPerformance=(skin:WebPlayerSkin|undefined,speakerId:string|null)=>skin?.readingSpeakerPerformances?.find(row=>row.speakerId===speakerId);
export function resolveWebReadingSpeakerSkin(skin:WebPlayerSkin,speakerId:string|null):WebPlayerSkin {const profile=webReadingSpeakerPerformance(skin,speakerId);return profile?resolveWebReadingValue(skin,profile.value):skin;}
/** Unified appearance -> character/narration defaults -> exact paragraph overrides. */
export function resolveWebReadingPerformanceSkin(skin:WebPlayerSkin,scope:WebReadingLineScope,speakerId:string|null):WebPlayerSkin {return resolveWebReadingLineSkin(resolveWebReadingSpeakerSkin(skin,speakerId),scope);}
