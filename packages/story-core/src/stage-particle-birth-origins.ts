export interface StageParticleOrigin {readonly x:number;readonly y:number;readonly visible:boolean}
/** Bounded by the renderer's visible slots. A birth captures its emitter once,
 * even while a life curve is transparent. Observed frame gaps interpolate;
 * a missing target suppresses that birth for its entire lifetime. */
export function createStageParticleBirthOrigins(){
 const origins=new Map<number,{birth:number;origin:StageParticleOrigin}>();
 let previous:{time:number;origin:StageParticleOrigin}|undefined;
 const reset=()=>{origins.clear();previous=undefined;};
 return {reset,frame(time:number,current:StageParticleOrigin){
  if(previous&&time<previous.time)reset();
  const from=previous;previous={time,origin:{...current}};
  return (slot:number,birth:number,alive:boolean):StageParticleOrigin=>{
   if(!alive){origins.delete(slot);return {x:0,y:0,visible:false};}
   const cached=origins.get(slot);if(cached?.birth===birth)return cached.origin;
   let origin={...current};
   if(from&&birth<time){
    if(birth<=from.time)origin={...from.origin};
    else if(from.origin.visible&&current.visible){const phase=(birth-from.time)/(time-from.time);origin={x:from.origin.x+(current.x-from.origin.x)*phase,y:from.origin.y+(current.y-from.origin.y)*phase,visible:true};}
    else origin={...from.origin};
   }
   origins.set(slot,{birth,origin});return origin;
  };
 }};
}
