import type { CanonicalProject,JsonObject } from "@world-studio/project-domain";
import { DEFAULT_STAGE_EFFECT,STAGE_PARTICLE_BURST_KEYS,readStageParticleBursts,stageParticleBurstsText,STAGE_PARTICLE_SPACE_KEYS,STAGE_PARTICLE_SIMULATION_KEYS,validStageParticleSlot,type StageParticleTarget,STAGE_EFFECT_PARAMETERS,STAGE_PARTICLE_KEYS,STAGE_PARTICLE_REGION_KEYS,STAGE_PARTICLE_VARIATION_KEYS,STAGE_PARTICLE_ROTATION_KEYS,STAGE_PARTICLE_SWAY_KEYS,STAGE_PARTICLE_WIND_KEYS,STAGE_PARTICLE_EMISSION_KEYS,STAGE_PARTICLE_LIFE_KEYS,STAGE_PARTICLE_SIZE_LIFE_KEYS,STAGE_PARTICLE_OPACITY_LIFE_KEYS,STAGE_PARTICLE_COLOR_LIFE_KEYS,STAGE_PARTICLE_SPEED_LIFE_KEYS,STAGE_PARTICLE_SPIN_LIFE_KEYS,stageParticleSettings,stageEffectTiming,backgroundAppearanceParameters,readStageEffect,stageEffectParameters,stageEffectEqual,validStageEffect,type StageEffectSettings,type StoryStatement } from "@world-studio/story-core";
import { inspectDirectiveArguments,type P0BatchOperation } from "@world-studio/story-language";
import { derivePreviewStagePlan,resolvePreviewCharacterGeometry } from "./preview-media-runtime";
export const STAGE_EFFECT_LABELS={tint:"颜色覆盖",flash:"柔和闪光",vignette:"画面暗角",rain:"雨幕",snow:"飘落（雪／花瓣）",fog:"薄雾"} as const;
export const STAGE_EFFECT_STARTERS:readonly {name:string;icon:string;settings:StageEffectSettings}[]=[
  {name:"冷色夜幕",icon:"◈",settings:{...DEFAULT_STAGE_EFFECT,enabled:true,kind:"tint",color:"#354e91",opacity:30,blend:"multiply"}},
  {name:"柔和白闪",icon:"✦",settings:{...DEFAULT_STAGE_EFFECT,enabled:true,kind:"flash",color:"#ffffff",opacity:65,duration:1200,fade:400,loop:false,blend:"screen"}},
  {name:"聚焦暗角",icon:"◉",settings:{...DEFAULT_STAGE_EFFECT,enabled:true,kind:"vignette",color:"#121426",opacity:75,size:65,blend:"multiply"}},
  {name:"窗外细雨",icon:"☂",settings:{...DEFAULT_STAGE_EFFECT,enabled:true,kind:"rain",color:"#bcdcf5",opacity:60,amount:55,size:30,duration:2200,fade:400,blend:"screen"}},
  {name:"缓缓飘雪",icon:"❄",settings:{...DEFAULT_STAGE_EFFECT,enabled:true,kind:"snow",color:"#ffffff",opacity:80,amount:35,size:35,duration:8500,fade:1000,angle:8}},
  {name:"清晨薄雾",icon:"☁",settings:{...DEFAULT_STAGE_EFFECT,enabled:true,kind:"fog",color:"#d7e2ef",opacity:40,amount:45,size:65,duration:12000,fade:1200,blend:"screen"}}
];
const isEffect=(s:StoryStatement)=>s.kind==="direction"&&s.command==="camera"&&inspectDirectiveArguments(s.summary).parameters.action==="effect";
export function stageEffectContext(statements:readonly StoryStatement[],selectedId:string,layer:StageEffectSettings["layer"]){
  const index=statements.findIndex(s=>s.id===selectedId),selected=statements[index];if(!selected||!(selected.kind==="dialogue"||selected.kind==="narration"||isEffect(selected)))return null;
  let cue:Extract<StoryStatement,{kind:"direction"}>|null=null,previous={...DEFAULT_STAGE_EFFECT,layer};
  for(const s of statements.slice(0,index+1))if(isEffect(s)&&s.kind==="direction"){const p=readStageEffect(inspectDirectiveArguments(s.summary).parameters);if(p.layer===layer)previous=p;}
  for(let i=selected.kind==="direction"?index:index-1;i>=0;i--){const s=statements[i]!;if(s.kind!=="direction")break;if(isEffect(s)&&readStageEffect(inspectDirectiveArguments(s.summary).parameters).layer===layer){cue=s;break;}}
  return {index,cue,settings:previous};
}
export function stageEffectApplication(statements:readonly StoryStatement[],selectedId:string,sceneId:string,value:StageEffectSettings,createId:(prefix:string)=>string):readonly P0BatchOperation[]{
  const context=stageEffectContext(statements,selectedId,value.layer);if(!context||!validStageEffect(value))throw Error("请选择文字或舞台效果步骤，并修正效果参数。");
  if(stageEffectEqual(context.settings,value))return [];
  const argumentsRaw=Object.entries(stageEffectParameters(value)).map(([k,v])=>`${k}=${v}`).join(" ");
  return context.cue?[{kind:"update",statementId:context.cue.id,patch:{argumentsRaw}}]:[{kind:"insert",afterId:statements[context.index-1]?.id??sceneId,node:{kind:"directive",id:createId("stage_effect_cue"),command:"camera",argumentsRaw}}];
}
/** Static scene reference; all draft changes are delivered to the native renderer without rebuilding it. */
export function stageEffectPreviewProject(project:CanonicalProject,statements:readonly StoryStatement[],selectedId:string):CanonicalProject|null{
  const index=statements.findIndex(s=>s.id===selectedId),scene=project.scenes[0],chapter=project.chapters[0];if(index<0||!scene||!chapter)return null;
  const stage=derivePreviewStagePlan(statements.slice(0,index+1),index),rows:JsonObject[]=[],raw=(p:Record<string,string|number>)=>Object.entries(p).map(([k,v])=>`${k}=${v}`).join(" ");
  if(stage.background)rows.push({id:"fx_background",kind:"direction",command:"background",summary:raw({action:"set",asset:stage.background.assetId,...(stage.background.backgroundEffect?.appearance?backgroundAppearanceParameters(stage.background.backgroundEffect.appearance):{})})});
  if(stage.camera)rows.push({id:"fx_camera",kind:"direction",command:"camera",summary:raw({action:"move",x:stage.camera.x,y:stage.camera.y,zoom:stage.camera.zoom,rotation:stage.camera.rotation,duration:"0ms"})});
  for(const [i,a] of stage.characters.filter(a=>!a.exiting).entries())rows.push({id:`fx_actor_${i}`,kind:"direction",command:"show",summary:raw({action:"show",asset:a.assetId,slot:a.slot??"primary",z:a.z??0,...resolvePreviewCharacterGeometry(a),motion:"none"})});
  for(const c of stage.stageEffects??[])rows.push({id:`fx_layer_${c.settings.layer}`,kind:"direction",command:"camera",summary:raw(stageEffectParameters(c.settings))});
  rows.push({id:"fx_line",kind:"narration",textId:"fx_words",text:"舞台效果 · 静音参考"},{id:"fx_end",kind:"end",endingName:"舞台预览"});
  return {...project,manifest:{...project.manifest,projectId:"stage_effect_authoring_preview",entrySceneId:scene.id},chapters:[{...chapter,scenePaths:[`scenes/${scene.id}.json`]}],scenes:[scene],scripts:{[scene.id]:{schemaVersion:1,sceneId:scene.id,statements:rows}},layouts:{[scene.id]:{schemaVersion:1,sceneId:scene.id,nodes:[]}},testRoutes:{schemaVersion:1,routes:[]}};
}
export interface StageEffectPreset {readonly name:string;readonly settings:StageEffectSettings}
export type StageEffectReuse="all"|"look"|"timing"|"color"|"particles"|"texture"|"handoff"|"particleMotion"|"particleRegion"|"particleVariation"|"particleRotation"|"particleSway"|"particleWind"|"particleEmission"|"particleLife"|"particleSizeLife"|"particleOpacityLife"|"particleColorLife"|"particleSpeedLife"|"particleSpinLife"|"particleSpace"|"particleSimulation"|"particleBursts";
export function reuseStageEffect(current:StageEffectSettings,preset:StageEffectPreset,scope:StageEffectReuse):StageEffectSettings{
  if(!validPreset(preset))throw Error("舞台效果方案无效。");
  if(scope==="particleBursts"&&!readStageParticleBursts(preset.settings.particleBursts)){if(preset.settings.particleEmission==="burst")return {...current,particleBursts:stageParticleBurstsText([{at:0,count:preset.settings.particleBurstCount??24,enabled:true}])};throw Error("这个方案没有爆发时间表，请选择多次或单次爆发方案。");}
  const fields:readonly (keyof StageEffectSettings)[]=scope==="all"?Object.keys(STAGE_EFFECT_PARAMETERS).filter(k=>k!=="layer") as (keyof StageEffectSettings)[]:scope==="look"?["kind","color","opacity","amount","size","angle","blend","placement","seed","textureAssetId"]:scope==="timing"?["duration","fade","loop","delay","fadeIn","fadeOut"]:scope==="color"?["color","opacity","blend"]:scope==="particles"?["amount","size","angle","seed",...STAGE_PARTICLE_KEYS]:scope==="texture"?["textureAssetId"]:scope==="particleMotion"?["particleMotion","particleTravelDuration","particleDirection","particleDistance","particleSpeedMin","particleSpeedMax"]:scope==="particleRotation"?STAGE_PARTICLE_ROTATION_KEYS:scope==="particleSway"?STAGE_PARTICLE_SWAY_KEYS:scope==="particleWind"?STAGE_PARTICLE_WIND_KEYS:scope==="particleBursts"?STAGE_PARTICLE_BURST_KEYS:scope==="particleEmission"?STAGE_PARTICLE_EMISSION_KEYS:scope==="particleLife"?STAGE_PARTICLE_LIFE_KEYS:scope==="particleSizeLife"?STAGE_PARTICLE_SIZE_LIFE_KEYS:scope==="particleOpacityLife"?STAGE_PARTICLE_OPACITY_LIFE_KEYS:scope==="particleColorLife"?STAGE_PARTICLE_COLOR_LIFE_KEYS:scope==="particleSpeedLife"?STAGE_PARTICLE_SPEED_LIFE_KEYS:scope==="particleSpinLife"?STAGE_PARTICLE_SPIN_LIFE_KEYS:scope==="particleSimulation"?STAGE_PARTICLE_SIMULATION_KEYS:scope==="particleSpace"?STAGE_PARTICLE_SPACE_KEYS:scope==="particleRegion"?STAGE_PARTICLE_REGION_KEYS:scope==="particleVariation"?[...STAGE_PARTICLE_VARIATION_KEYS,"seed"]:["handoff","handoffDuration"];
  const source={...preset.settings,...stageEffectTiming(preset.settings),...stageParticleSettings(preset.settings)},out={...current} as unknown as Record<string,unknown>;
  for(const key of fields){if(source[key]===undefined)delete out[key];else out[key]=source[key];}
  return out as unknown as StageEffectSettings;
}
function validPreset(v:unknown):v is StageEffectPreset{if(!v||typeof v!=="object"||Array.isArray(v))return false;const p=v as StageEffectPreset;return Object.keys(p).sort().join()==="name,settings"&&typeof p.name==="string"&&p.name.trim()===p.name&&p.name.length>0&&p.name.length<=60&&validStageEffect(p.settings);}
const validList=(v:unknown):v is readonly StageEffectPreset[]=>Array.isArray(v)&&v.length<=32&&v.every(validPreset)&&new Set(v.map(p=>p.name)).size===v.length;
export function readStageEffectPresets(project:CanonicalProject){const list=project.ui.preservedFields?.stageEffectPresets??[];if(!validList(list))throw Error("舞台效果方案库无效，请保留工程并修正配置。");return list;}
export function writeStageEffectPresets(project:CanonicalProject,list:readonly StageEffectPreset[]):CanonicalProject{if(!validList(list))throw Error("最多32个舞台效果方案，名称1–60字且不可重复。");return {...project,ui:{...project.ui,preservedFields:{...project.ui.preservedFields,stageEffectPresets:JSON.parse(JSON.stringify(list)) as JsonObject[]}}};}

export const STAGE_PARTICLE_STARTERS=[
 {name:"顶部飘落",icon:"↓",settings:{particleTravelDuration:8000,particleDirection:15,particleDistance:130,emitterX:50,emitterY:0,emitterWidth:110,emitterHeight:4,particleSizeMin:65,particleSizeMax:135,particleSpeedMin:70,particleSpeedMax:130}},
 {name:"左侧飘入",icon:"→",settings:{particleTravelDuration:7000,particleDirection:90,particleDistance:200,emitterX:0,emitterY:50,emitterWidth:4,emitterHeight:100,particleSizeMin:60,particleSizeMax:140,particleSpeedMin:80,particleSpeedMax:120}},
 {name:"右侧吹入",icon:"←",settings:{particleTravelDuration:7000,particleDirection:-90,particleDistance:200,emitterX:100,emitterY:50,emitterWidth:4,emitterHeight:100,particleSizeMin:60,particleSizeMax:140,particleSpeedMin:80,particleSpeedMax:120}},
 {name:"全屏浮游",icon:"✧",settings:{particleTravelDuration:14000,particleDirection:-25,particleDistance:20,emitterX:50,emitterY:50,emitterWidth:100,emitterHeight:100,particleSizeMin:45,particleSizeMax:160,particleSpeedMin:35,particleSpeedMax:100}},
 {name:"底部升起",icon:"↑",settings:{particleTravelDuration:5500,particleDirection:180,particleDistance:130,emitterX:50,emitterY:100,emitterWidth:100,emitterHeight:4,particleSizeMin:30,particleSizeMax:120,particleSpeedMin:70,particleSpeedMax:160}},
 {name:"静止散点",icon:"⋆",settings:{particleTravelDuration:6000,particleDirection:0,particleDistance:0,emitterX:50,emitterY:50,emitterWidth:100,emitterHeight:100,particleSizeMin:50,particleSizeMax:180,particleSpeedMin:50,particleSpeedMax:140}}
] as const;

/** Only characters present at this story step, identified by stable slots rather than asset names. */
export function stageEffectParticleTargets(project:CanonicalProject,statements:readonly StoryStatement[],selectedId:string):readonly StageParticleTarget[]{
 const index=statements.findIndex(s=>s.id===selectedId);if(index<0)return [];
 return derivePreviewStagePlan(statements.slice(0,index+1),index).characters.filter(a=>!a.exiting&&validStageParticleSlot(a.slot??"primary")).sort((a,b)=>(b.z??0)-(a.z??0)).map(a=>({slot:a.slot??"primary",...resolvePreviewCharacterGeometry(a),label:String(project.assets.assets.find(v=>(v.assetId??v.id)===a.assetId)?.displayName??a.assetId)}));
}
