import {stageParticleBurstLifeText,readStageParticleBurstLife,validStageParticleBurstSway,type StageParticleBurstLife,type StageParticleBurstSway} from "./stage-particle-burst-life";
import {DEFAULT_STAGE_PARTICLE_BURST_EXTRAS,stageParticleBurstExtrasFields,readStageParticleBurstExtras,type StageParticleBurstExtras} from "./stage-particle-burst-extras";
export interface StageParticleBurstLook {readonly directionEnabled:boolean;readonly direction:number;readonly offsetEnabled:boolean;readonly offsetX:number;readonly offsetY:number;readonly rangeEnabled:boolean;readonly width:number;readonly height:number}
export interface StageParticleBurstStyle {readonly colorEnabled:boolean;readonly color:string;readonly colorMode:"multiply"|"replace";readonly sizeEnabled:boolean;readonly size:number;readonly opacityEnabled:boolean;readonly opacity:number;readonly speedEnabled:boolean;readonly speed:number;readonly lifeEnabled:boolean;readonly lifetime:number}
export const DEFAULT_STAGE_PARTICLE_BURST_STYLE:StageParticleBurstStyle={colorEnabled:false,color:"#ffffff",colorMode:"multiply",sizeEnabled:false,size:100,opacityEnabled:false,opacity:100,speedEnabled:false,speed:100,lifeEnabled:false,lifetime:8500};
export function validStageParticleBurstStyle(p:StageParticleBurstStyle){return [p.colorEnabled,p.sizeEnabled,p.opacityEnabled,p.speedEnabled,p.lifeEnabled].every(v=>typeof v==="boolean")&&typeof p.color==="string"&&/^#[0-9a-f]{6}$/iu.test(p.color)&&["multiply","replace"].includes(p.colorMode)&&[[p.size,10,300],[p.opacity,0,100],[p.speed,0,300],[p.lifetime,100,60000]].every(([n,min,max])=>typeof n==="number"&&Number.isFinite(n)&&n>=min!&&n<=max!);}
export function stageParticleBurstStyle(row:StageParticleBurst,base:{color:string;particleTravelDuration?:number}):StageParticleBurstStyle{return row.style??{...DEFAULT_STAGE_PARTICLE_BURST_STYLE,color:base.color,lifetime:base.particleTravelDuration??8500};}
export function stageParticleBurstLife(base:{particleTravelDuration:number;particleSpeedMin:number;particleSpeedMax:number},style?:StageParticleBurstStyle){return {longest:style?.lifeEnabled?style.lifetime:base.particleTravelDuration/(base.particleSpeedMin/100),shortest:style?.lifeEnabled?style.lifetime:base.particleTravelDuration/(base.particleSpeedMax/100)};}
export function stageParticleBurstEnd(value:unknown,base:{particleTravelDuration:number;particleSpeedMin:number;particleSpeedMax:number}){const rows=(readStageParticleBursts(value)??[]).filter(r=>r.enabled);return rows.length?Math.max(...rows.map(r=>r.at+stageParticleBurstLife(base,r.style).longest)):stageParticleBurstLife(base).longest;}
export interface StageParticleBurst {readonly at:number;readonly count:number;readonly enabled:boolean;readonly look?:StageParticleBurstLook;readonly style?:StageParticleBurstStyle;readonly extras?:StageParticleBurstExtras;readonly sway?:StageParticleBurstSway;readonly life?:StageParticleBurstLife}
export const DEFAULT_STAGE_PARTICLE_BURST_LOOK:StageParticleBurstLook={directionEnabled:false,direction:0,offsetEnabled:false,offsetX:0,offsetY:0,rangeEnabled:false,width:20,height:10};
export function validStageParticleBurstLook(p:StageParticleBurstLook){return [p.directionEnabled,p.offsetEnabled,p.rangeEnabled].every(v=>typeof v==="boolean")&&[[p.direction,-180,180],[p.offsetX,-100,100],[p.offsetY,-100,100],[p.width,1,200],[p.height,1,200]].every(([n,min,max])=>typeof n==="number"&&Number.isFinite(n)&&n>=min!&&n<=max!);}
export function stageParticleBurstLook(row:StageParticleBurst,base:{particleDirection?:number;emitterWidth?:number;emitterHeight?:number}):StageParticleBurstLook{return row.look??{...DEFAULT_STAGE_PARTICLE_BURST_LOOK,direction:base.particleDirection??0,width:base.emitterWidth??20,height:base.emitterHeight??10};}
export function stageParticleBurstGeometry(base:{particleDirection:number;emitterWidth:number;emitterHeight:number},look?:StageParticleBurstLook){return {direction:look?.directionEnabled?look.direction:base.particleDirection,offsetX:look?.offsetEnabled?look.offsetX:0,offsetY:look?.offsetEnabled?look.offsetY:0,width:look?.rangeEnabled?look.width:base.emitterWidth,height:look?.rangeEnabled?look.height:base.emitterHeight};}
export const STAGE_PARTICLE_BURST_KEYS=["particleBursts"] as const;
export const DEFAULT_STAGE_PARTICLE_BURSTS="0,24,1/600,24,1/1200,36,1";
/** A compact, portable timeline: time in ms, count, enabled (0/1). */
export function readStageParticleBursts(value:unknown):readonly StageParticleBurst[]|null{
 if(typeof value!=="string"||!value||value.length>32768)return null;
 const rows=value.split('/');if(rows.length>8)return null;
 const result:StageParticleBurst[]=[];
 for(const row of rows){
  const parts=row.split(',');if(![3,11,22,38,43].includes(parts.length)||!/^\d+$/u.test(parts[0]!)||!/^\d+$/u.test(parts[1]!)||!(/^[01]$/u.test(parts[2]!)))return null;
  const at=Number(parts[0]),count=Number(parts[1]);
  if(!Number.isInteger(at)||at<0||at>30000||!Number.isInteger(count)||count<1||count>120||result.length&&at<=result[result.length-1]!.at)return null;
  let look:StageParticleBurstLook|undefined;
  if(parts.length>=11){if(![3,5,8].every(i=>parts[i]==="0"||parts[i]==="1")||![4,6,7,9,10].every(i=>/^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/iu.test(parts[i]!)))return null;look={directionEnabled:parts[3]==="1",direction:Number(parts[4]),offsetEnabled:parts[5]==="1",offsetX:Number(parts[6]),offsetY:Number(parts[7]),rangeEnabled:parts[8]==="1",width:Number(parts[9]),height:Number(parts[10])};if(!validStageParticleBurstLook(look))return null;}
  let style:StageParticleBurstStyle|undefined;
  if(parts.length>=22){if(![11,14,16,18,20].every(i=>parts[i]==="0"||parts[i]==="1")||![15,17,19,21].every(i=>/^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/iu.test(parts[i]!)))return null;style={colorEnabled:parts[11]==="1",color:parts[12]!,colorMode:parts[13] as StageParticleBurstStyle["colorMode"],sizeEnabled:parts[14]==="1",size:Number(parts[15]),opacityEnabled:parts[16]==="1",opacity:Number(parts[17]),speedEnabled:parts[18]==="1",speed:Number(parts[19]),lifeEnabled:parts[20]==="1",lifetime:Number(parts[21])};if(!validStageParticleBurstStyle(style))return null;}
  const extras=parts.length>=38?readStageParticleBurstExtras(parts.slice(22,38)):undefined;if(extras===null)return null;
  let sway:StageParticleBurstSway|undefined,life:StageParticleBurstLife|undefined;
  if(parts.length===43){if(parts.slice(38,42).some(v=>v!=="-")){if(!parts.slice(38,40).every(v=>/^[01]$/u.test(v))||!parts.slice(40,42).every(v=>/^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/iu.test(v)))return null;sway={override:parts[38]==="1",enabled:parts[39]==="1",amplitude:Number(parts[40]),period:Number(parts[41])};if(!validStageParticleBurstSway(sway))return null;}if(parts[42]!=="-"){const parsed=readStageParticleBurstLife(parts[42]!);if(!parsed)return null;life=parsed;}}
  result.push({at,count,enabled:parts[2]==="1",...(look?{look}:{}),...(style?{style}:{}),...(extras?{extras}:{}),...(sway?{sway}:{}),...(life?{life}:{})});
 }
 return result;
}
export const stageParticleBurstsText=(rows:readonly StageParticleBurst[])=>rows.map(r=>{const extended=!!(r.sway||r.life),extras=r.extras??(extended?DEFAULT_STAGE_PARTICLE_BURST_EXTRAS:undefined),look=r.look??(r.style||extras?DEFAULT_STAGE_PARTICLE_BURST_LOOK:undefined),style=r.style??(extras?DEFAULT_STAGE_PARTICLE_BURST_STYLE:undefined);return [r.at,r.count,r.enabled?1:0,...(look?[look.directionEnabled?1:0,look.direction,look.offsetEnabled?1:0,look.offsetX,look.offsetY,look.rangeEnabled?1:0,look.width,look.height]:[]),...(style?[style.colorEnabled?1:0,style.color,style.colorMode,style.sizeEnabled?1:0,style.size,style.opacityEnabled?1:0,style.opacity,style.speedEnabled?1:0,style.speed,style.lifeEnabled?1:0,style.lifetime]:[]),...(extras?stageParticleBurstExtrasFields(extras):[]),...(extended?[...(r.sway?[r.sway.override?1:0,r.sway.enabled?1:0,r.sway.amplitude,r.sway.period]:["-","-","-","-"]),stageParticleBurstLifeText(r.life)]:[])].join(",");}).join("/");
export const validStageParticleBursts=(value:unknown)=>value===undefined||value===""||!!readStageParticleBursts(value);
export function stageParticleBurstTotal(value:unknown){return (readStageParticleBursts(value)??[]).reduce((n,r)=>n+(r.enabled?r.count:0),0);}
export function stageParticleBurstLast(value:unknown){return (readStageParticleBursts(value)??[]).filter(r=>r.enabled).at(-1)?.at??0;}
/** Prepared once per cue. Later births replace the oldest slot when at capacity. */
export function createStageParticleBurstSchedule(value:unknown,capacity:number){
 const rows=readStageParticleBursts(value)??[],count=Math.min(capacity,rows.reduce((n,r)=>n+(r.enabled?r.count:0),0));
 const slots=Array.from({length:Math.max(0,count)},()=>[] as {birth:number;event:number;stage:number}[]);let ordinal=0;
 rows.forEach((r,stage)=>{if(r.enabled)for(let i=0;i<r.count;i++){const slot=slots[ordinal++%count];slot?.push({birth:r.at,event:stage*120+i,stage});}});
 return (index:number,time:number)=>{const entries=slots[index];if(!entries?.length)return {birth:0,event:index,stage:-1};let result=entries[0]!;for(const next of entries){if(next.birth>time)break;result=next;}return result;};
}

export const stageParticleBurstTextureIds=(value:unknown)=>[...new Set((readStageParticleBursts(value)??[]).map(r=>r.extras?.textureAssetId).filter((v):v is string=>!!v))];
