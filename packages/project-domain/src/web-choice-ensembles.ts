import type { JsonObject } from "./types";
import { isWebLayoutComponentMotion,webLayoutMotionCycleDuration,type WebLayoutMotionCue } from "./web-layout-component-motion";

export type WebChoiceEnsemblePhase="entrance"|"exit";
export type WebChoiceEnsembleTarget="choicePrompt"|"choice"|"choiceNumber";
export interface WebChoiceEnsembleTrack extends JsonObject {
  readonly target:WebChoiceEnsembleTarget;
  /** Source-position role, mapped explicitly to a current option when reused. No story identity. */
  readonly slot?:number;
  readonly phases:{readonly entrance?:WebLayoutMotionCue|null;readonly exit?:WebLayoutMotionCue|null};
}
export interface WebChoiceEnsemblePreset extends JsonObject {readonly id:string;readonly name:string;readonly tracks:readonly WebChoiceEnsembleTrack[];}
export interface WebChoiceBranchMotion extends JsonObject {readonly sceneId:string;readonly choiceId:string;readonly phases:WebChoiceEnsembleTrack["phases"];}
const record=(value:unknown):value is Record<string,unknown>=>!!value && typeof value==="object" && !Array.isArray(value);
const exact=(value:unknown,keys:readonly string[]):value is Record<string,unknown>=>record(value) && Object.keys(value).length===keys.length && keys.every(key=>Object.hasOwn(value,key));
export function isWebChoiceEnsemblePhases(value:unknown):value is WebChoiceEnsembleTrack["phases"] {
  return record(value) && Object.keys(value).length>0 && Object.entries(value).every(([phase,cue])=>["entrance","exit"].includes(phase) && (cue===null || isWebLayoutComponentMotion({[phase]:cue},false) && !["trigger","stopOn","retrigger","condition"].some(key=>Object.hasOwn(cue as object,key)) && webLayoutMotionCycleDuration(cue as WebLayoutMotionCue,phase as WebChoiceEnsemblePhase)<=5000));
}
export function isWebChoiceBranchMotions(value:unknown):value is readonly WebChoiceBranchMotion[] {
  return Array.isArray(value) && value.length<=256 && new Set(value.map(row=>record(row)?JSON.stringify([row.sceneId,row.choiceId]):"")).size===value.length && value.every(row=>exact(row,["sceneId","choiceId","phases"]) && [row.sceneId,row.choiceId].every(id=>typeof id==="string" && !!id.trim() && id.length<=256 && !/[\u0000-\u001f]/u.test(id)) && isWebChoiceEnsemblePhases(row.phases));
}
export function isWebChoiceEnsemblePresets(value:unknown):value is readonly WebChoiceEnsemblePreset[] {
  return Array.isArray(value) && value.length<=32 && new Set(value.map(row=>row?.id)).size===value.length && value.every(row=>exact(row,["id","name","tracks"]) && typeof row.id==="string" && /^choiceensemble_[A-Za-z0-9_-]{1,80}$/.test(row.id) && typeof row.name==="string" && !!row.name.trim() && row.name.length<=48 && Array.isArray(row.tracks) && row.tracks.length>=1 && row.tracks.length<=64 && new Set(row.tracks.map(track=>record(track)?JSON.stringify([track.target,track.slot]):"")).size===row.tracks.length && row.tracks.every(track=>exact(track,["target","phases",...(record(track) && Object.hasOwn(track,"slot")?["slot"]:[])]) && ["choicePrompt","choice","choiceNumber"].includes(String(track.target)) && (track.target==="choicePrompt"?!Object.hasOwn(track,"slot"):Number.isInteger(track.slot) && Number(track.slot)>=1 && Number(track.slot)<=256) && isWebChoiceEnsemblePhases(track.phases)));
}
