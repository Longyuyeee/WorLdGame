export const STAGE_PARTICLE_LIFE_EASINGS=["linear","ease-in","ease-out","ease-in-out"] as const;
export type StageParticleLifeEasing=typeof STAGE_PARTICLE_LIFE_EASINGS[number];
export const STAGE_PARTICLE_LIFE_SEGMENT_EASINGS=[...STAGE_PARTICLE_LIFE_EASINGS,"hold"] as const;
export type StageParticleLifeSegmentEasing=typeof STAGE_PARTICLE_LIFE_SEGMENT_EASINGS[number];
export type StageParticleLifePart="size"|"opacity"|"color"|"speed"|"spin";
export interface StageParticleLifePoint {readonly at:number;readonly value:number|string;readonly easing:StageParticleLifeSegmentEasing}
export const STAGE_PARTICLE_LIFE_FIELDS={
 size:{mode:"particleSizeCurveMode",curve:"particleSizeCurve",enabled:"particleSizeLifeEnabled",start:"particleSizeStart",mid:"particleSizeMid",end:"particleSizeEnd",at:"particleSizeMidAt",easing:"particleSizeLifeEasing",min:0,max:300},
 opacity:{mode:"particleOpacityCurveMode",curve:"particleOpacityCurve",enabled:"particleOpacityLifeEnabled",start:"particleOpacityStart",mid:"particleOpacityMid",end:"particleOpacityEnd",at:"particleOpacityMidAt",easing:"particleOpacityLifeEasing",min:0,max:100},
 speed:{mode:"particleSpeedCurveMode",curve:"particleSpeedCurve",enabled:"particleSpeedLifeEnabled",start:"particleSpeedStart",mid:"particleSpeedMid",end:"particleSpeedEnd",at:"particleSpeedMidAt",easing:"particleSpeedLifeEasing",min:0,max:300},
 spin:{mode:"particleSpinCurveMode",curve:"particleSpinCurve",enabled:"particleSpinLifeEnabled",start:"particleSpinStart",mid:"particleSpinMid",end:"particleSpinEnd",at:"particleSpinMidAt",easing:"particleSpinLifeEasing",min:-720,max:720},
 color:{mode:"particleColorCurveMode",curve:"particleColorCurve",enabled:"particleColorLifeEnabled",start:"particleColorStart",mid:"particleColorMid",end:"particleColorEnd",at:"particleColorMidAt",easing:"particleColorLifeEasing",min:0,max:100}
} as const;
export interface StageParticleLifeSettings {
  readonly particleSpeedCurveMode?:"three"|"multi";
  readonly particleSpeedCurve?:string;
  readonly particleSpeedLifeEnabled?:boolean;
  readonly particleSpeedStart?:number;
  readonly particleSpeedMid?:number;
  readonly particleSpeedEnd?:number;
  readonly particleSpeedMidAt?:number;
  readonly particleSpeedLifeEasing?:StageParticleLifeEasing;
  readonly particleSpinCurveMode?:"three"|"multi";
  readonly particleSpinCurve?:string;
  readonly particleSpinLifeEnabled?:boolean;
  readonly particleSpinStart?:number;
  readonly particleSpinMid?:number;
  readonly particleSpinEnd?:number;
  readonly particleSpinMidAt?:number;
  readonly particleSpinLifeEasing?:StageParticleLifeEasing;
  readonly particleSizeCurveMode?:"three"|"multi";
  readonly particleSizeCurve?:string;
  readonly particleOpacityCurveMode?:"three"|"multi";
  readonly particleOpacityCurve?:string;
  readonly particleColorCurveMode?:"three"|"multi";
  readonly particleColorCurve?:string;
  readonly particleSizeLifeEnabled?:boolean;
  readonly particleSizeStart?:number;
  readonly particleSizeMid?:number;
  readonly particleSizeEnd?:number;
  readonly particleSizeMidAt?:number;
  readonly particleSizeLifeEasing?:StageParticleLifeEasing;
  readonly particleOpacityLifeEnabled?:boolean;
  readonly particleOpacityStart?:number;
  readonly particleOpacityMid?:number;
  readonly particleOpacityEnd?:number;
  readonly particleOpacityMidAt?:number;
  readonly particleOpacityLifeEasing?:StageParticleLifeEasing;
  readonly particleColorLifeEnabled?:boolean;
  readonly particleColorStart?:string;
  readonly particleColorMid?:string;
  readonly particleColorEnd?:string;
  readonly particleColorMidAt?:number;
  readonly particleColorLifeEasing?:StageParticleLifeEasing;
  readonly particleColorMode?:"tint"|"replace";
}
export const STAGE_PARTICLE_SIZE_LIFE_KEYS=["particleSizeLifeEnabled","particleSizeStart","particleSizeMid","particleSizeEnd","particleSizeMidAt","particleSizeLifeEasing","particleSizeCurveMode","particleSizeCurve"] as const;
export const STAGE_PARTICLE_OPACITY_LIFE_KEYS=["particleOpacityLifeEnabled","particleOpacityStart","particleOpacityMid","particleOpacityEnd","particleOpacityMidAt","particleOpacityLifeEasing","particleOpacityCurveMode","particleOpacityCurve"] as const;
export const STAGE_PARTICLE_COLOR_LIFE_KEYS=["particleColorLifeEnabled","particleColorStart","particleColorMid","particleColorEnd","particleColorMidAt","particleColorLifeEasing","particleColorMode","particleColorCurveMode","particleColorCurve"] as const;
export const STAGE_PARTICLE_SPEED_LIFE_KEYS=["particleSpeedLifeEnabled","particleSpeedStart","particleSpeedMid","particleSpeedEnd","particleSpeedMidAt","particleSpeedLifeEasing","particleSpeedCurveMode","particleSpeedCurve"] as const;
export const STAGE_PARTICLE_SPIN_LIFE_KEYS=["particleSpinLifeEnabled","particleSpinStart","particleSpinMid","particleSpinEnd","particleSpinMidAt","particleSpinLifeEasing","particleSpinCurveMode","particleSpinCurve"] as const;
export const STAGE_PARTICLE_LIFE_KEYS=[...STAGE_PARTICLE_SIZE_LIFE_KEYS,...STAGE_PARTICLE_OPACITY_LIFE_KEYS,...STAGE_PARTICLE_COLOR_LIFE_KEYS,...STAGE_PARTICLE_SPEED_LIFE_KEYS,...STAGE_PARTICLE_SPIN_LIFE_KEYS] as const;
export const STAGE_PARTICLE_LIFE_BOOLEAN_KEYS=["particleSizeLifeEnabled","particleOpacityLifeEnabled","particleColorLifeEnabled","particleSpeedLifeEnabled","particleSpinLifeEnabled"] as const;
export const STAGE_PARTICLE_LIFE_COLOR_KEYS=["particleColorStart","particleColorMid","particleColorEnd"] as const;
export const STAGE_PARTICLE_LIFE_EASING_KEYS=["particleSizeLifeEasing","particleOpacityLifeEasing","particleColorLifeEasing","particleSpeedLifeEasing","particleSpinLifeEasing"] as const;
export const STAGE_PARTICLE_LIFE_BOUNDS={particleSpeedStart:[0,300],particleSpeedMid:[0,300],particleSpeedEnd:[0,300],particleSpeedMidAt:[1,99],particleSpinStart:[-720,720],particleSpinMid:[-720,720],particleSpinEnd:[-720,720],particleSpinMidAt:[1,99],particleSizeStart:[0,300],particleSizeMid:[0,300],particleSizeEnd:[0,300],particleSizeMidAt:[1,99],particleOpacityStart:[0,100],particleOpacityMid:[0,100],particleOpacityEnd:[0,100],particleOpacityMidAt:[1,99],particleColorMidAt:[1,99]} as const;
export function stageParticleLifeSettings(p:StageParticleLifeSettings&{readonly color:string}):Required<StageParticleLifeSettings>{return {
  particleSpeedCurveMode:p.particleSpeedCurveMode??"three",particleSpeedCurve:p.particleSpeedCurve??"",particleSpeedLifeEnabled:p.particleSpeedLifeEnabled??false,particleSpeedStart:p.particleSpeedStart??100,particleSpeedMid:p.particleSpeedMid??100,particleSpeedEnd:p.particleSpeedEnd??100,particleSpeedMidAt:p.particleSpeedMidAt??50,particleSpeedLifeEasing:p.particleSpeedLifeEasing??"linear",
  particleSpinCurveMode:p.particleSpinCurveMode??"three",particleSpinCurve:p.particleSpinCurve??"",particleSpinLifeEnabled:p.particleSpinLifeEnabled??false,particleSpinStart:p.particleSpinStart??0,particleSpinMid:p.particleSpinMid??0,particleSpinEnd:p.particleSpinEnd??0,particleSpinMidAt:p.particleSpinMidAt??50,particleSpinLifeEasing:p.particleSpinLifeEasing??"linear",
  particleSizeCurveMode:p.particleSizeCurveMode??"three",particleSizeCurve:p.particleSizeCurve??"",particleOpacityCurveMode:p.particleOpacityCurveMode??"three",particleOpacityCurve:p.particleOpacityCurve??"",particleColorCurveMode:p.particleColorCurveMode??"three",particleColorCurve:p.particleColorCurve??"",
  particleSizeLifeEnabled:p.particleSizeLifeEnabled??false,particleSizeStart:p.particleSizeStart??100,particleSizeMid:p.particleSizeMid??100,particleSizeEnd:p.particleSizeEnd??100,particleSizeMidAt:p.particleSizeMidAt??50,particleSizeLifeEasing:p.particleSizeLifeEasing??"linear",
  particleOpacityLifeEnabled:p.particleOpacityLifeEnabled??false,particleOpacityStart:p.particleOpacityStart??0,particleOpacityMid:p.particleOpacityMid??100,particleOpacityEnd:p.particleOpacityEnd??0,particleOpacityMidAt:p.particleOpacityMidAt??50,particleOpacityLifeEasing:p.particleOpacityLifeEasing??"linear",
  particleColorLifeEnabled:p.particleColorLifeEnabled??false,particleColorStart:p.particleColorStart??p.color,particleColorMid:p.particleColorMid??p.color,particleColorEnd:p.particleColorEnd??p.color,particleColorMidAt:p.particleColorMidAt??50,particleColorLifeEasing:p.particleColorLifeEasing??"linear",particleColorMode:p.particleColorMode??"tint"
};}
/** Stable DSL token: at,value,outgoing-easing / ... ; no whitespace or implicit coercion. */
export const stageParticleLifeCurveText=(points:readonly StageParticleLifePoint[])=>points.map(p=>`${p.at},${p.value},${p.easing}`).join("/");
export function readStageParticleLifeCurve(text:unknown,part:StageParticleLifePart):readonly StageParticleLifePoint[]|null{
  if(typeof text!=="string"||text.length>512)return null;
  const rows=text.split("/");if(rows.length<2||rows.length>8)return null;
  const points:StageParticleLifePoint[]=[];
  for(const row of rows){const pieces=row.split(",");if(pieces.length!==3)return null;const [atText,valueText,easing]=pieces;
    if(!/^\d+(?:\.\d+)?$/u.test(atText!)||!(STAGE_PARTICLE_LIFE_SEGMENT_EASINGS as readonly unknown[]).includes(easing))return null;
    const at=Number(atText),value=part==="color"?valueText!:Number(valueText);
    if(at<0||at>100||points.length&&at-points.at(-1)!.at<1-1e-8)return null;
    if(part==="color"?!/^#[0-9a-f]{6}$/iu.test(valueText!):!(part==="spin"?/^-?\d+(?:\.\d+)?$/u:/^\d+(?:\.\d+)?$/u).test(valueText!)||!Number.isFinite(value)||Number(value)<STAGE_PARTICLE_LIFE_FIELDS[part].min||Number(value)>STAGE_PARTICLE_LIFE_FIELDS[part].max)return null;
    points.push({at,value,easing:easing as StageParticleLifeSegmentEasing});
  }
  return points[0]!.at===0&&points.at(-1)!.at===100?points:null;
}
export function validStageParticleLifeCurves(p:StageParticleLifeSettings){return (Object.keys(STAGE_PARTICLE_LIFE_FIELDS) as StageParticleLifePart[]).every(part=>{
  const f=STAGE_PARTICLE_LIFE_FIELDS[part],mode=p[f.mode],text=p[f.curve];
  return (mode===undefined||mode==="three"||mode==="multi")&&(text===undefined||text===""||!!readStageParticleLifeCurve(text,part))&&(mode!=="multi"||!!readStageParticleLifeCurve(text,part));
});}
export function stageParticleLifePoints(p:StageParticleLifeSettings&{readonly color:string},part:StageParticleLifePart):readonly StageParticleLifePoint[]{
  const q=stageParticleLifeSettings(p),f=STAGE_PARTICLE_LIFE_FIELDS[part];
  return q[f.mode]==="multi"?readStageParticleLifeCurve(q[f.curve],part)??[]:[{at:0,value:q[f.start],easing:q[f.easing]},{at:q[f.at],value:q[f.mid],easing:q[f.easing]},{at:100,value:q[f.end],easing:q[f.easing]}];
}
export const stageParticleLifeEase=(u:number,easing:StageParticleLifeSegmentEasing)=>easing==="hold"?(u>=1?1:0):easing==="ease-in"?u*u:easing==="ease-out"?1-(1-u)*(1-u):easing==="ease-in-out"?u*u*(3-2*u):u;
/** Middle points belong to the next interval, including a hold-to-jump boundary. */
export function stageParticleLifeInterval(points:readonly StageParticleLifePoint[],phase:number){
  const t=Math.max(0,Math.min(1,phase))*100;let index=0;while(index<points.length-2&&t>=points[index+1]!.at)index++;
  const a=points[index]!,b=points[index+1]!;return {index,factor:stageParticleLifeEase((t-a.at)/(b.at-a.at),a.easing)};
}
export function sampleStageParticleLifePoints(points:readonly StageParticleLifePoint[],phase:number){const {index,factor}=stageParticleLifeInterval(points,phase),a=points[index]!.value,b=points[index+1]!.value;
  if(typeof a==="number"&&typeof b==="number")return a+(b-a)*factor;
  return `#${[1,3,5].map(i=>Math.round(parseInt(String(a).slice(i,i+2),16)+(parseInt(String(b).slice(i,i+2),16)-parseInt(String(a).slice(i,i+2),16))*factor).toString(16).padStart(2,"0")).join("")}`;
}
/** Easing applies independently to each side of the authored middle point. */
export function stageParticleLifeCurve(phase:number,start:number,mid:number,end:number,midAt:number,easing:StageParticleLifeEasing){
  const t=Math.max(0,Math.min(1,phase)),at=midAt/100,first=t<=at,u=first?t/at:(t-at)/(1-at),v=stageParticleLifeEase(u,easing);
  return first?start+(mid-start)*v:mid+(end-mid)*v;
}
/** Prepared RGB endpoints; no parsing or project mutation in frame sampling. */
export function createStageParticleLifeSampler(p:StageParticleLifeSettings&{readonly color:string},burstColor?:{readonly color:string;readonly mode:"multiply"|"replace";readonly texture:boolean}){
  const q=stageParticleLifeSettings(p),rgb=(s:string)=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)),colors=q.particleColorLifeEnabled?[rgb(q.particleColorStart),rgb(q.particleColorMid),rgb(q.particleColorEnd)]:undefined;
  const sizePoints=q.particleSizeCurveMode==="multi"?stageParticleLifePoints(p,"size"):null,opacityPoints=q.particleOpacityCurveMode==="multi"?stageParticleLifePoints(p,"opacity"):null,colorPoints=q.particleColorCurveMode==="multi"?stageParticleLifePoints(p,"color"):null;
  const multiColors=colorPoints?.map(point=>rgb(String(point.value))),tint=burstColor?rgb(burstColor.color):undefined,baseTint=burstColor?rgb(burstColor.texture?"#ffffff":p.color):undefined;
  return (phase:number)=>{
    const scale=q.particleSizeLifeEnabled?(sizePoints?Number(sampleStageParticleLifePoints(sizePoints,phase)):stageParticleLifeCurve(phase,q.particleSizeStart,q.particleSizeMid,q.particleSizeEnd,q.particleSizeMidAt,q.particleSizeLifeEasing))/100:1;
    const opacity=q.particleOpacityLifeEnabled?(opacityPoints?Number(sampleStageParticleLifePoints(opacityPoints,phase)):stageParticleLifeCurve(phase,q.particleOpacityStart,q.particleOpacityMid,q.particleOpacityEnd,q.particleOpacityMidAt,q.particleOpacityLifeEasing))/100:Math.max(0,Math.min(1,phase/.08,(1-phase)/.08));
    const interval=colorPoints?stageParticleLifeInterval(colorPoints,phase):null;
    let color=colors?.[0]?.map((_,i)=>Math.round(interval&&multiColors?multiColors[interval.index]![i]!+(multiColors[interval.index+1]![i]!-multiColors[interval.index]![i]!)*interval.factor:stageParticleLifeCurve(phase,colors[0]![i]!,colors[1]![i]!,colors[2]![i]!,q.particleColorMidAt,q.particleColorLifeEasing)));
    if(tint)color=burstColor!.mode==="replace"?tint:(color??baseTint!).map((v,i)=>Math.round(v*tint[i]!/255));
    const mode=burstColor?.mode==="replace"||burstColor&&!burstColor.texture?"replace":q.particleColorMode;
    const channels=color?.map(v=>String(Number((v/255).toFixed(6))));
    const colorMatrix=channels?mode==="replace"?`0 0 0 0 ${channels[0]} 0 0 0 0 ${channels[1]} 0 0 0 0 ${channels[2]} 0 0 0 1 0`:`${channels[0]} 0 0 0 0 0 ${channels[1]} 0 0 0 0 0 ${channels[2]} 0 0 0 0 0 1 0`:undefined;
    return {scale,opacity,color:color?`#${color.map(v=>v.toString(16).padStart(2,"0")).join("")}`:undefined,colorMatrix};
  };
}

/** Exact primitive of each outgoing easing. A hold contributes its left value up to the next node. */
function lifeEaseArea(u:number,easing:StageParticleLifeSegmentEasing){
 return easing==="hold"?0:easing==="ease-in"?u*u*u/3:easing==="ease-out"?u*u-u*u*u/3:easing==="ease-in-out"?u*u*u-u*u*u*u/2:u*u/2;
}
/** Prepare once; frame sampling is stateless and independent of seek order or frame rate. */
export function createStageParticleLifeIntegral(points:readonly StageParticleLifePoint[]){
 const areas=[0];
 const area=(index:number,u:number)=>{const a=points[index]!,b=points[index+1]!;return (b.at-a.at)/100*(Number(a.value)*u+(Number(b.value)-Number(a.value))*lifeEaseArea(u,a.easing));};
 for(let i=0;i<points.length-1;i++)areas.push(areas[i]!+area(i,1));
 return (phase:number)=>{const t=Math.max(0,Math.min(1,phase))*100;let i=0;while(i<points.length-2&&t>=points[i+1]!.at)i++;return areas[i]!+area(i,(t-points[i]!.at)/(points[i+1]!.at-points[i]!.at));};
}
export function createStageParticleMotionLifeSampler(p:StageParticleLifeSettings&{readonly color:string}){
 const q=stageParticleLifeSettings(p),speed=q.particleSpeedLifeEnabled?stageParticleLifePoints(p,"speed"):null,spin=q.particleSpinLifeEnabled?stageParticleLifePoints(p,"spin"):null;
 const distance=speed?createStageParticleLifeIntegral(speed):null,rotation=spin?createStageParticleLifeIntegral(spin):null;
 return (phase:number)=>({distance:distance?distance(phase)/100:phase,speed:speed?Number(sampleStageParticleLifePoints(speed,phase))/100:1,rotation:rotation?.(phase)});
}
