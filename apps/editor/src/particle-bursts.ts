import {DEFAULT_STAGE_PARTICLE_BURST_LOOK,DEFAULT_STAGE_PARTICLE_BURST_STYLE,DEFAULT_STAGE_PARTICLE_BURST_EXTRAS,type StageParticleBurstExtras,type StageParticleBurstLife,type StageParticleBurstSway,stageParticleBurstLifeGroup,type StageParticleBurst,type StageParticleBurstLook,type StageParticleBurstStyle} from "@world-studio/story-core";
export type ParticleBurstBorrow="count"|"enabled"|"both"|"direction"|"offset"|"range"|"color"|"size"|"opacity"|"speed"|"life"|"appearance"|"texture"|"rotation"|"wind"|"sway"|"sizeCurve"|"opacityCurve"|"colorCurve"|"speedCurve"|"spinCurve"|"lifeCurves"|"all";
export function addParticleBurst(rows:readonly StageParticleBurst[],index:number){
 const current=rows[index],next=rows[index+1];if(!current||rows.length>=8)return rows;
 const at=next?Math.floor((current.at+next.at)/2):Math.min(30000,current.at+600);
 if(at<=current.at||next&&at>=next.at)return rows;
 return [...rows.slice(0,index+1),{...current,at},...rows.slice(index+1)];
}
export function borrowParticleBurst(rows:readonly StageParticleBurst[],source:StageParticleBurst,index:number,scope:ParticleBurstBorrow,looks?:{source:StageParticleBurstLook;target:StageParticleBurstLook;sourceStyle?:StageParticleBurstStyle;targetStyle?:StageParticleBurstStyle;sourceExtras?:StageParticleBurstExtras;targetExtras?:StageParticleBurstExtras;sourceLife?:StageParticleBurstLife;sourceSway?:StageParticleBurstSway}){
 return rows.map((r,i)=>{if(i!==index)return r;
  const from=looks?.source??source.look??DEFAULT_STAGE_PARTICLE_BURST_LOOK,to=looks?.target??r.look??DEFAULT_STAGE_PARTICLE_BURST_LOOK;
  const look=scope==="direction"?{...to,directionEnabled:from.directionEnabled,direction:from.direction}:scope==="offset"?{...to,offsetEnabled:from.offsetEnabled,offsetX:from.offsetX,offsetY:from.offsetY}:scope==="range"?{...to,rangeEnabled:from.rangeEnabled,width:from.width,height:from.height}:scope==="all"?{...from}:undefined;
  const styleFrom=looks?.sourceStyle??source.style??DEFAULT_STAGE_PARTICLE_BURST_STYLE,styleTo=looks?.targetStyle??r.style??DEFAULT_STAGE_PARTICLE_BURST_STYLE;
  const keys=scope==="color"?["colorEnabled","color","colorMode"]:scope==="size"?["sizeEnabled","size"]:scope==="opacity"?["opacityEnabled","opacity"]:scope==="speed"?["speedEnabled","speed"]:scope==="life"?["lifeEnabled","lifetime"]:scope==="appearance"?["colorEnabled","color","colorMode","sizeEnabled","size","opacityEnabled","opacity"]:[];
  const style=scope==="all"?looks?.sourceStyle??source.style:keys.length?{...styleTo,...Object.fromEntries(keys.map(k=>[k,styleFrom[k as keyof StageParticleBurstStyle]]))}:undefined;
  const extrasFrom=looks?.sourceExtras??source.extras??DEFAULT_STAGE_PARTICLE_BURST_EXTRAS,extrasTo=looks?.targetExtras??r.extras??DEFAULT_STAGE_PARTICLE_BURST_EXTRAS;
  const extraKeys=scope==="texture"?["textureMode","textureAssetId"]:scope==="rotation"?["rotationOverride","rotationEnabled","alignDirection","rotation","rotationMin","rotationMax","spinMin","spinMax"]:scope==="wind"?["windOverride","windEnabled","windX","windY","gust","gustPeriod"]:[];
  const extras=scope==="all"?looks?.sourceExtras??source.extras:extraKeys.length?{...extrasTo,...Object.fromEntries(extraKeys.map(k=>[k,extrasFrom[k as keyof StageParticleBurstExtras]]))}:undefined;
  const part=({sizeCurve:"size",opacityCurve:"opacity",colorCurve:"color",speedCurve:"speed",spinCurve:"spin"} as const)[scope as "sizeCurve"],life=part?{...r.life,[part]:looks?.sourceLife?.[part]??source.life?.[part]??stageParticleBurstLifeGroup({},{color:"#ffffff"},part)}:scope==="all"||scope==="lifeCurves"?looks?.sourceLife??source.life:undefined,sway=scope==="sway"||scope==="all"?looks?.sourceSway??source.sway:undefined;
  const {life:_life,sway:_sway,...withoutNewGroups}=r,base=scope==="all"?withoutNewGroups:r;
  return {...base,...(life?{life}:scope==="lifeCurves"?{life:{}}:{}),...(sway?{sway}:{}),...(extras?{extras}:{}),...(["count","both","all"].includes(scope)?{count:source.count}:{}),...(["enabled","both","all"].includes(scope)?{enabled:source.enabled}:{}),...(look?{look}:{}),...(style?{style}:{})};
 });
}
