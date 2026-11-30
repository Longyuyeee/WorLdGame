import type {StageParticleTarget} from "@world-studio/story-core";
/** Temporary emitter travel for authoring; never a story setting. */
export interface StageParticleTargetPreview {readonly x:number;readonly y:number;readonly duration:number}
export function validStageParticleTargetPreview(value:unknown):value is StageParticleTargetPreview{
 if(!value||typeof value!=="object"||Array.isArray(value))return false;
 const p=value as StageParticleTargetPreview;
 return Object.keys(p).sort().join() === "duration,x,y"&&[p.x,p.y].every(n=>typeof n==="number"&&Number.isFinite(n)&&n>=-100&&n<=100)&&typeof p.duration==="number"&&Number.isFinite(p.duration)&&p.duration>=100&&p.duration<=30000;
}
export function sampleParticleTargetPreview(target:StageParticleTarget|undefined,preview:StageParticleTargetPreview|undefined,time:number,delay:number){
 if(!target||!preview)return target;
 const phase=Math.max(0,Math.min(1,(time-delay)/preview.duration));
 return {...target,x:target.x+preview.x*phase,y:target.y+preview.y*phase};
}
