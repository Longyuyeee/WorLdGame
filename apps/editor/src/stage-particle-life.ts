import {STAGE_PARTICLE_LIFE_FIELDS,readStageParticleLifeCurve,STAGE_PARTICLE_LIFE_BOUNDS,STAGE_PARTICLE_LIFE_COLOR_KEYS,STAGE_PARTICLE_LIFE_EASINGS,type StageParticleSettings} from "@world-studio/story-core";
import type {StageEffectForm} from "./stage-effect-form";
export const PARTICLE_LIFE_PARTS={size:{...STAGE_PARTICLE_LIFE_FIELDS.size,label:"大小",unit:"%"},opacity:{...STAGE_PARTICLE_LIFE_FIELDS.opacity,label:"透明度",unit:"%"},color:{...STAGE_PARTICLE_LIFE_FIELDS.color,label:"颜色",unit:""},speed:{...STAGE_PARTICLE_LIFE_FIELDS.speed,label:"速度",unit:"%"},spin:{...STAGE_PARTICLE_LIFE_FIELDS.spin,label:"自转",unit:"°/秒"}} as const;
export type ParticleLifePart=keyof typeof PARTICLE_LIFE_PARTS;
const THREE_POINT_STARTERS:Record<ParticleLifePart,readonly {name:string;icon:string;settings:Partial<StageParticleSettings>}[]>={
 speed:[
  {name:"渐速飘散",icon:"↗",settings:{particleSpeedLifeEnabled:true,particleSpeedStart:0,particleSpeedMid:100,particleSpeedEnd:220,particleSpeedMidAt:40,particleSpeedLifeEasing:"ease-in"}},
  {name:"减速悬停",icon:"◈",settings:{particleSpeedLifeEnabled:true,particleSpeedStart:180,particleSpeedMid:60,particleSpeedEnd:0,particleSpeedMidAt:60,particleSpeedLifeEasing:"ease-out"}}
 ],
 spin:[
  {name:"旋转收束",icon:"↻",settings:{particleRotationEnabled:true,particleSpinLifeEnabled:true,particleSpinStart:180,particleSpinMid:60,particleSpinEnd:0,particleSpinMidAt:60,particleSpinLifeEasing:"ease-out"}},
  {name:"渐起旋转",icon:"✧",settings:{particleRotationEnabled:true,particleSpinLifeEnabled:true,particleSpinStart:0,particleSpinMid:60,particleSpinEnd:180,particleSpinMidAt:50,particleSpinLifeEasing:"ease-in"}}
 ],
 size:[
  {name:"生长消散",icon:"✧",settings:{particleSizeLifeEnabled:true,particleSizeStart:0,particleSizeMid:130,particleSizeEnd:0,particleSizeMidAt:35,particleSizeLifeEasing:"ease-in-out"}},
  {name:"缓缓放大",icon:"↗",settings:{particleSizeLifeEnabled:true,particleSizeStart:30,particleSizeMid:80,particleSizeEnd:150,particleSizeMidAt:60,particleSizeLifeEasing:"linear"}},
  {name:"收束消失",icon:"↘",settings:{particleSizeLifeEnabled:true,particleSizeStart:140,particleSizeMid:100,particleSizeEnd:0,particleSizeMidAt:70,particleSizeLifeEasing:"ease-in"}}
 ],
 opacity:[
  {name:"柔和显隐",icon:"◒",settings:{particleOpacityLifeEnabled:true,particleOpacityStart:0,particleOpacityMid:100,particleOpacityEnd:0,particleOpacityMidAt:30,particleOpacityLifeEasing:"ease-in-out"}},
  {name:"后段淡出",icon:"◔",settings:{particleOpacityLifeEnabled:true,particleOpacityStart:100,particleOpacityMid:100,particleOpacityEnd:0,particleOpacityMidAt:70,particleOpacityLifeEasing:"ease-out"}},
  {name:"闪现余韵",icon:"✦",settings:{particleOpacityLifeEnabled:true,particleOpacityStart:0,particleOpacityMid:100,particleOpacityEnd:0,particleOpacityMidAt:12,particleOpacityLifeEasing:"ease-out"}},
  {name:"全程可见",icon:"●",settings:{particleOpacityLifeEnabled:true,particleOpacityStart:100,particleOpacityMid:100,particleOpacityEnd:100,particleOpacityMidAt:50,particleOpacityLifeEasing:"linear"}}
 ],
 color:[
  {name:"暖色余烬",icon:"✦",settings:{particleColorLifeEnabled:true,particleColorStart:"#fff6ba",particleColorMid:"#ffad4f",particleColorEnd:"#842744",particleColorMidAt:35,particleColorLifeEasing:"ease-out",particleColorMode:"replace"}},
  {name:"花瓣变色",icon:"❀",settings:{particleColorLifeEnabled:true,particleColorStart:"#ffd4e8",particleColorMid:"#c69afa",particleColorEnd:"#85c5f5",particleColorMidAt:55,particleColorLifeEasing:"ease-in-out",particleColorMode:"tint"}},
  {name:"冷光消逝",icon:"◇",settings:{particleColorLifeEnabled:true,particleColorStart:"#e5fdff",particleColorMid:"#69c5ed",particleColorEnd:"#5c5eb5",particleColorMidAt:50,particleColorLifeEasing:"linear",particleColorMode:"replace"}}
 ]
};
const MULTI_POINT_STARTERS:typeof THREE_POINT_STARTERS={
 speed:[
  {name:"停顿再出发",icon:"⇢",settings:{particleSpeedLifeEnabled:true,particleSpeedCurveMode:"multi",particleSpeedCurve:"0,120,linear/30,0,hold/60,0,ease-in/100,180,linear"}},
  {name:"后段冲刺",icon:"↗",settings:{particleSpeedLifeEnabled:true,particleSpeedCurveMode:"multi",particleSpeedCurve:"0,25,hold/60,25,ease-in/85,180,ease-out/100,260,linear"}}
 ],
 spin:[
  {name:"正反摇转",icon:"↔",settings:{particleRotationEnabled:true,particleSpinLifeEnabled:true,particleSpinCurveMode:"multi",particleSpinCurve:"0,-120,ease-in-out/50,120,ease-in-out/100,-120,linear"}},
  {name:"旋转停留",icon:"◉",settings:{particleRotationEnabled:true,particleSpinLifeEnabled:true,particleSpinCurveMode:"multi",particleSpinCurve:"0,180,ease-out/25,0,hold/70,0,ease-in/100,-120,linear"}}
 ],
 size:[
  {name:"双峰绽放",icon:"✧",settings:{particleSizeLifeEnabled:true,particleSizeCurveMode:"multi",particleSizeCurve:"0,0,ease-out/25,140,ease-in/50,35,ease-out/75,150,ease-in/100,0,linear"}},
  {name:"长大停留",icon:"◈",settings:{particleSizeLifeEnabled:true,particleSizeCurveMode:"multi",particleSizeCurve:"0,10,ease-out/25,120,hold/70,120,ease-in/100,0,linear"}}
 ],
 opacity:[
  {name:"两次微光",icon:"✦",settings:{particleOpacityLifeEnabled:true,particleOpacityCurveMode:"multi",particleOpacityCurve:"0,0,ease-out/20,100,ease-in/50,10,ease-out/75,90,ease-in/100,0,linear"}},
  {name:"忽隐忽现",icon:"◒",settings:{particleOpacityLifeEnabled:true,particleOpacityCurveMode:"multi",particleOpacityCurve:"0,100,hold/25,0,hold/50,100,hold/75,0,hold/100,0,linear"}}
 ],
 color:[
  {name:"虹彩流转",icon:"❀",settings:{particleColorLifeEnabled:true,particleColorMode:"replace",particleColorCurveMode:"multi",particleColorCurve:"0,#ffd4e8,ease-in-out/25,#ffcc78,ease-in-out/50,#a0ead6,ease-in-out/75,#85c5f5,ease-in-out/100,#c69afa,linear"}},
  {name:"暮色渐变",icon:"◇",settings:{particleColorLifeEnabled:true,particleColorMode:"tint",particleColorCurveMode:"multi",particleColorCurve:"0,#fff2bb,ease-out/30,#ffa678,hold/60,#d47dba,ease-in/100,#666bad,linear"}}
 ]
};
const lifeStarters=(part:ParticleLifePart)=>[...THREE_POINT_STARTERS[part].map(p=>({...p,settings:{...p.settings,[PARTICLE_LIFE_PARTS[part].mode]:"three" as const}})),...MULTI_POINT_STARTERS[part]];
export const PARTICLE_LIFE_STARTERS:typeof THREE_POINT_STARTERS={size:lifeStarters("size"),opacity:lifeStarters("opacity"),color:lifeStarters("color"),speed:lifeStarters("speed"),spin:lifeStarters("spin")};
export function particleLifeErrors(form:StageEffectForm){
 const valid=(key:keyof typeof STAGE_PARTICLE_LIFE_BOUNDS)=>{const raw=form[key],n=raw.trim()?Number(raw):NaN,[min,max]=STAGE_PARTICLE_LIFE_BOUNDS[key];return Number.isFinite(n)&&n>=min&&n<=max;};
 const common=(part:ParticleLifePart)=>{const p=PARTICLE_LIFE_PARTS[part];return (form[p.mode]!=="three"&&form[p.mode]!=="multi")||(!!form[p.curve]&&!readStageParticleLifeCurve(form[p.curve],part))||(form[p.mode]==="multi"&&!readStageParticleLifeCurve(form[p.curve],part))||!valid(p.at)||!(STAGE_PARTICLE_LIFE_EASINGS as readonly unknown[]).includes(form[p.easing]);};
 const numeric=(part:Exclude<ParticleLifePart,"color">)=>{const p=PARTICLE_LIFE_PARTS[part];return common(part)||[p.start,p.mid,p.end].some(k=>!valid(k));};
 return {size:numeric("size"),opacity:numeric("opacity"),speed:numeric("speed"),spin:numeric("spin"),color:common("color")||STAGE_PARTICLE_LIFE_COLOR_KEYS.some(key=>!/^#[0-9a-f]{6}$/iu.test(form[key]??""))||!["tint","replace"].includes(form.particleColorMode??"")};
}
export const PARTICLE_LIFE_EASING_LABELS={linear:"匀速","ease-in":"先慢后快","ease-out":"先快后慢","ease-in-out":"两端柔和"} as const;
