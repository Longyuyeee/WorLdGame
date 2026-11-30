import {readStageParticleBursts,stageParticleBurstsText,stageParticleBurstGeometry,stageParticleSettings,stageParticleBurstLife,type StageEffectSettings} from "@world-studio/story-core";
/** Temporary authoring inspection, never part of a work or a named scheme. */
export interface StageParticleBurstPreview {readonly stage:number;readonly isolate:boolean;readonly playing:boolean;readonly speed:.5|1|2|4}
export function validStageParticleBurstPreview(value:unknown,settings?:StageEffectSettings):value is StageParticleBurstPreview{
 if(!value||typeof value!=="object"||Array.isArray(value))return false;
 const p=value as StageParticleBurstPreview;
 return Object.keys(p).sort().join()==="isolate,playing,speed,stage"&&Number.isInteger(p.stage)&&p.stage>=0&&p.stage<=7&&typeof p.isolate==="boolean"&&typeof p.playing==="boolean"&&(!p.playing||p.isolate)&&[.5,1,2,4].includes(p.speed)&&(!settings||settings.particleEmission==="sequence"&&settings.particleMotion==="custom"&&!!readStageParticleBursts(settings.particleBursts)?.[p.stage]);
}
export function particleBurstPreviewSettings(p:StageEffectSettings,preview:StageParticleBurstPreview|undefined){
 const rows=preview?.isolate?readStageParticleBursts(p.particleBursts):null;
 return rows?{...p,particleBursts:stageParticleBurstsText(rows.map((r,i)=>({...r,enabled:r.enabled&&i===preview!.stage})))}:p;
}
export function particleBurstPreviewGuide(p:StageEffectSettings,preview:StageParticleBurstPreview|undefined){
 const row=preview?readStageParticleBursts(p.particleBursts)?.[preview.stage]:undefined;if(!row)return p;
 const q=stageParticleSettings(p),g=stageParticleBurstGeometry(q,row.look);
 return {...p,particleDirection:g.direction,emitterX:q.emitterX+g.offsetX,emitterY:q.emitterY+g.offsetY,emitterWidth:g.width,emitterHeight:g.height,particleTargetOffsetX:q.particleTargetOffsetX+g.offsetX,particleTargetOffsetY:q.particleTargetOffsetY+g.offsetY};
}
export function particleBurstPreviewRange(p:StageEffectSettings,preview:StageParticleBurstPreview|undefined){
 const row=preview?readStageParticleBursts(p.particleBursts)?.[preview.stage]:undefined;if(!row)return undefined;
 const q=stageParticleSettings(p),life=stageParticleBurstLife(q,row.style);return {start:(p.delay??0)+row.at,duration:life.longest,shortest:life.shortest,enabled:row.enabled};
}
