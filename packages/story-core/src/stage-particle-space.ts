export interface StageParticleSpaceSettings {
 readonly particleSpace?:"stage"|"actor";
 readonly particleSimulationSpace?:"local"|"world";
 readonly particleTargetSlot?:string;
 readonly particleTargetOffsetX?:number;
 readonly particleTargetOffsetY?:number;
}
/** Actor placement coordinates, before camera and portrait transforms. */
export interface StageParticleTarget {readonly slot:string;readonly x:number;readonly y:number;readonly label?:string}
export const STAGE_PARTICLE_SIMULATION_KEYS=["particleSimulationSpace"] as const;
export const STAGE_PARTICLE_SPACE_KEYS=["particleSpace","particleTargetSlot","particleTargetOffsetX","particleTargetOffsetY",...STAGE_PARTICLE_SIMULATION_KEYS] as const;
export const STAGE_PARTICLE_SPACE_BOUNDS={particleTargetOffsetX:[-100,100],particleTargetOffsetY:[-100,100]} as const;
export const validStageParticleSlot=(v:unknown):v is string=>typeof v==="string"&&/^[\p{L}_][\p{L}\p{N}_.-]{0,127}$/u.test(v);
export const stageParticleSpaceSettings=(p:StageParticleSpaceSettings)=>({particleSpace:p.particleSpace??"stage",particleSimulationSpace:p.particleSimulationSpace??"local",particleTargetSlot:p.particleTargetSlot??"",particleTargetOffsetX:p.particleTargetOffsetX??0,particleTargetOffsetY:p.particleTargetOffsetY??0});
export function validStageParticleSpace(p:StageParticleSpaceSettings){
 return (p.particleSimulationSpace===undefined||p.particleSimulationSpace==="local"||p.particleSimulationSpace==="world")&&(p.particleSpace===undefined||p.particleSpace==="stage"||p.particleSpace==="actor")&&(p.particleTargetSlot===undefined||p.particleTargetSlot===""||validStageParticleSlot(p.particleTargetSlot))&&(p.particleSpace!=="actor"||validStageParticleSlot(p.particleTargetSlot))&&Object.entries(STAGE_PARTICLE_SPACE_BOUNDS).every(([key,[min,max]])=>{const v=p[key as keyof typeof STAGE_PARTICLE_SPACE_BOUNDS];return v===undefined||typeof v==="number"&&Number.isFinite(v)&&v>=min&&v<=max;});
}
/** Cancel the stored stage center when using actor space; keep it intact for switching back. */
export function stageParticleSpaceOffset(p:StageParticleSpaceSettings&{readonly emitterX:number;readonly emitterY:number},target?:StageParticleTarget){
 const q=stageParticleSpaceSettings(p);
 if(q.particleSpace==="stage")return {x:0,y:0,visible:true};
 if(!target||target.slot!==q.particleTargetSlot||!Number.isFinite(target.x)||!Number.isFinite(target.y))return {x:0,y:0,visible:false};
 return {x:(target.x+q.particleTargetOffsetX-p.emitterX)*10,y:(target.y+q.particleTargetOffsetY-p.emitterY)*5.625,visible:true};
}
