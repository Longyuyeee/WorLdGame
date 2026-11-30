import {stageParticleBurstStyle,stageParticleSettings,type StageEffectSettings,type StageParticleBurst,type StageParticleBurstStyle} from '@world-studio/story-core';

export interface BurstPatternStyleOptions {
 size?:number;opacity?:number;speed?:number;lifetime?:number;colorMode?:'keep'|'multiply'|'replace';color?:string;
}
export function burstPatternStyleError(options:BurstPatternStyleOptions,appearance:boolean,motion:boolean):string {
 for(const [key,label,min] of [['size','逐轮大小',.1],['opacity','逐轮透明度',0],['speed','逐轮速度',0],['lifetime','逐轮寿命',.1]] as const){
  if((key==='size'||key==='opacity')?!appearance:!motion)continue;
  const factor=options[key]??1;if(!Number.isFinite(factor)||factor<min||factor>3)return `${label}须为${min*100}–300%。`;
 }
 if(appearance&&options.colorMode!==undefined&&!['keep','multiply','replace'].includes(options.colorMode))return '请选择有效的逐轮颜色方式。';
 if(appearance&&options.colorMode&&options.colorMode!=='keep'&&!/^#[0-9a-f]{6}$/iu.test(options.color??''))return '末轮颜色须为#RRGGBB。';
 return '';
}
function blendColor(from:string,to:string,amount:number){return '#'+[1,3,5].map(i=>Math.round(parseInt(from.slice(i,i+2),16)*(1-amount)+parseInt(to.slice(i,i+2),16)*amount).toString(16).padStart(2,'0')).join('');}
export function varyBurstPatternStyle(row:StageParticleBurst,base:StageEffectSettings,options:BurstPatternStyleOptions,round:number,rounds:number,appearance:boolean,motion:boolean):{style:StageParticleBurstStyle|undefined;error:string}{
 if(!round)return {style:row.style,error:''};
 const original=stageParticleBurstStyle(row,base);let style=original;
 for(const [key,enabled,label,min,max] of [['size','sizeEnabled','大小',10,300],['opacity','opacityEnabled','透明度',0,100],['speed','speedEnabled','速度',0,300],['lifetime','lifeEnabled','寿命',100,60000]] as const){
  if((key==='size'||key==='opacity')?!appearance:!motion)continue;
  const factor=options[key]??1;if(factor===1)continue;
  const start=original[enabled]?original[key]:key==='lifetime'?stageParticleSettings(base).particleTravelDuration:100,raw=start*Math.pow(factor,round),value=key==='lifetime'?Math.round(raw):Math.round(raw*1e6)/1e6;
  if(!Number.isFinite(value)||value<min||value>max)return {style:undefined,error:`${label}为${value}${key==='lifetime'?'ms':'%'}，须为${min}–${max}${key==='lifetime'?'ms':'%'}；整份草稿尚未应用。`};
  style={...style,[enabled]:true,[key]:value};
 }
 if(appearance&&options.colorMode&&options.colorMode!=='keep')style={...style,colorEnabled:true,colorMode:options.colorMode,color:blendColor(original.colorEnabled?original.color:base.color,options.color!,round/(rounds-1))};
 return {style:style===original?row.style:style,error:''};
}
