import {isWebReadingDevices,type WebReadingDevices} from './web-reading-devices';
import {isWebReadingLooks,type WebReadingLooks} from './web-reading-looks';
import {isWebReadingTimingFields,type WebReadingTimingField} from "./web-reading-timing-reuse";
import type { JsonObject } from "./types";
import type { WebPlayerSkin } from "./web-player-skin";
import { defaultWebLayoutMotionCue,type WebLayoutComponentMotion,type WebLayoutMotionCue } from "./web-layout-component-motion";
import { isWebReadingObject,isWebReadingNativeMotion,isWebReadingMotionTiming,type WebReadingMotionTiming,type WebReadingObject } from "./web-player-reading-objects";
export const WEB_READING_ENSEMBLE_TARGETS=["dialogue","name","indicator"] as const;
export type WebReadingEnsembleTarget=typeof WEB_READING_ENSEMBLE_TARGETS[number];
export type WebReadingEnsemblePhase="entrance"|"emphasis"|"exit";
export interface WebReadingEnsembleTrack extends JsonObject {readonly target:WebReadingEnsembleTarget;readonly phases:{readonly entrance?:WebLayoutMotionCue|null;readonly emphasis?:WebLayoutMotionCue|null;readonly exit?:WebLayoutMotionCue|null};readonly timing?:WebReadingMotionTiming|null;readonly timingFields?:readonly WebReadingTimingField[];}
export const WEB_READING_ENSEMBLE_TEXT_FIELDS={reveal:"逐字出现与节奏",typography:"描边与阴影",emphasis:"重点词规则",textMotion:"连续文字动效",textEntrance:"正文整段入场"} as const;
export type WebReadingEnsembleTextField=keyof typeof WEB_READING_ENSEMBLE_TEXT_FIELDS;
export type WebReadingEnsembleText={readonly [K in WebReadingEnsembleTextField]?:WebReadingObject[K]|null};
export interface WebReadingEnsemblePreset extends JsonObject {readonly id:string;readonly name:string;readonly tracks:readonly WebReadingEnsembleTrack[];readonly text?:WebReadingEnsembleText;readonly looks?:WebReadingLooks;readonly devices?:WebReadingDevices;}
const record=(v:unknown):v is Record<string,unknown>=>!!v && typeof v==="object" && !Array.isArray(v);
const exact=(v:unknown,keys:readonly string[]):v is Record<string,unknown>=>record(v) && Object.keys(v).length===keys.length && keys.every(key=>Object.hasOwn(v,key));
export function isWebReadingEnsemblePresets(value:unknown):value is readonly WebReadingEnsemblePreset[] {
  return Array.isArray(value) && value.length<=32 && new Set(value.map(row=>row?.id)).size===value.length && value.every(row=>exact(row,["id","name","tracks",...(record(row) && Object.hasOwn(row,"devices")?["devices"]:[]),...(record(row) && Object.hasOwn(row,"text")?["text"]:[]),...(record(row) && Object.hasOwn(row,"looks")?["looks"]:[])]) && (!Object.hasOwn(row,"devices")||isWebReadingDevices(row.devices)) && typeof row.id==="string" && /^readingensemble_[A-Za-z0-9_-]{1,80}$/.test(row.id) && typeof row.name==="string" && !!row.name.trim() && row.name.length<=48 && (!Object.hasOwn(row,"text") || record(row.text) && Object.keys(row.text).length>0 && Object.entries(row.text).every(([key,part])=>Object.hasOwn(WEB_READING_ENSEMBLE_TEXT_FIELDS,key) && (part===null || isWebReadingObject({[key]:part},"text")))) && (!Object.hasOwn(row,"looks") || isWebReadingLooks(row.looks)) && Array.isArray(row.tracks) && (row.tracks.length>=1 || Object.hasOwn(row,"text") || Object.hasOwn(row,"looks") || Object.hasOwn(row,"devices")) && row.tracks.length<=3 && new Set(row.tracks.map(track=>track?.target)).size===row.tracks.length && row.tracks.every(track=>exact(track,["target","phases",...(record(track) && Object.hasOwn(track,"timing")?["timing"]:[]),...(record(track) && Object.hasOwn(track,"timingFields")?["timingFields"]:[])]) && WEB_READING_ENSEMBLE_TARGETS.includes(track.target as WebReadingEnsembleTarget) && record(track.phases) && (Object.keys(track.phases).length>0 || Object.hasOwn(track,"timing")) && Object.entries(track.phases).every(([phase,cue])=>["entrance","emphasis","exit"].includes(phase) && (cue===null || isWebReadingNativeMotion({[phase]:cue}))) && (!Object.hasOwn(track,"timingFields") || Object.hasOwn(track,"timing") && isWebReadingTimingFields(track.timingFields)) && (!Object.hasOwn(track,"timing") || (track.timing===null || isWebReadingMotionTiming(track.timing)))));
}
/** Effective native stages, including a legacy entrance only when that entrance actually exists. */
export function resolveWebReadingEnsembleMotion(skin:WebPlayerSkin,target:WebReadingEnsembleTarget):WebLayoutComponentMotion {
  const object=skin.readingObjects?.[target];if(object?.motion!==undefined)return object.motion;
  const entrance=object?.entrance ?? (target==="dialogue"?skin.motion.dialogue:"none");if(entrance==="none")return {};
  return {entrance:{...defaultWebLayoutMotionCue("entrance","custom"),duration:object?.duration ?? skin.motion.duration,custom:{path:"once",tracks:{opacity:{from:0,to:100},...(entrance==="rise"?{y:{from:object?.distance ?? 24,to:0}}:{}),...(entrance==="scale"?{scale:{from:94,to:100}}:{})}}}};
}
