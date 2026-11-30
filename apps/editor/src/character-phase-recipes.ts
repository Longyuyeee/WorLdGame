import type {CanonicalProject,JsonObject} from '@world-studio/project-domain';
import {characterMotionComposition,storyMotionShape,validateStoryMotionCurve,type StoryMotion,type StoryMotionClip} from '@world-studio/story-language';
import {characterPhaseVariant,type CharacterPhaseVariant,type EditableCharacterPhase} from './character-phase-starts';
import {applyCharacterMotionFragment,extractCharacterMotionFragment,validateCharacterMotionFragment} from './character-motion-fragments';
import {beginCharacterPhaseEditing,copyCharacterPhase,hasCharacterPhase} from './character-motion-phases';
import {validateActionStudioMotion} from './character-action-studio';
import {copyCharacterPhaseAxisPoints} from './character-phase-axis-points';
import {copyCharacterPhaseAxisTiming} from './character-phase-axis-timing';

export interface CharacterPhaseRecipe {schemaVersion:1;name:string;phase:EditableCharacterPhase;sourceLabel:string;source:StoryMotion;variant:CharacterPhaseVariant;}
export interface CharacterPhaseRecipeParts {kind:boolean;x:boolean;y:boolean;rotation:boolean;scale:boolean;path:boolean;pivot:boolean;rhythm:boolean;look:boolean;}
export interface CharacterPhaseRecipeUse {mode:'all'|'custom'|'rhythm'|'path-timing'|'axis-timing'|'axis-points';parts:CharacterPhaseRecipeParts;}
export const DEFAULT_PHASE_RECIPE_USE:CharacterPhaseRecipeUse={mode:'all',parts:{kind:false,x:false,y:false,rotation:true,scale:false,path:false,pivot:false,rhythm:false,look:false}};
export const PHASE_RECIPE_BYTES=131072,PHASE_RECIPE_LIMIT=64;
const clone=<T,>(v:T):T=>structuredClone(v),object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const keys=(v:object,names:readonly string[])=>Object.keys(v).sort().join(',')===[...names].sort().join(','),label=(v:unknown)=>typeof v==='string'&&!!v.trim()&&v===v.trim()&&v.length<=60;
const numeric=['x','y','rotation','scale','speed'] as const,flags=['mirrorX','mirrorY','keepRhythm'] as const;
export function validateCharacterPhaseRecipe(v:unknown):v is CharacterPhaseRecipe {
 if(!object(v)||!keys(v,['schemaVersion','name','phase','sourceLabel','source','variant'])||v.schemaVersion!==1||!label(v.name)||!label(v.sourceLabel)||!['entrance','idle','exit'].includes(String(v.phase))||!object(v.variant)||!keys(v.variant,[...numeric,...flags]))return false;
 const r=v as unknown as CharacterPhaseRecipe;
 if(numeric.some(k=>typeof r.variant[k]!=='number'||!Number.isFinite(r.variant[k])||r.variant[k]<(k==='speed'?25:0)||r.variant[k]>(k==='speed'?400:200))||flags.some(k=>typeof r.variant[k]!=='boolean'))return false;
 if(!validateCharacterMotionFragment({name:'配方来源',phase:r.phase,motion:r.source,delay:0,...(r.phase==='exit'?{exitAfter:'at-time'}:{})}))return false;
 if(r.phase==='exit'){const e=r.source.composition!.exit!;if(Object.keys(e).some(k=>!['kind','duration','strength','easing','repeat','direction','distance','scale','unit','pivotX','pivotY','path','timing'].includes(k))||e.path&&!validateStoryMotionCurve(e.path,(e.unit??'px')==='px'?240:100,true))return false;}
 try{characterPhaseVariant(r.source,r.phase,r.source,r.variant);return true;}catch{return false;}
}
/** Capture the unmodified source and knobs, never bake the result back into its own source. */
export function captureCharacterPhaseRecipe(name:string,phase:EditableCharacterPhase,sourceLabel:string,source:StoryMotion,variant:CharacterPhaseVariant):CharacterPhaseRecipe {
 const canonical=extractCharacterMotionFragment(source,phase,'配方来源').motion;
 characterPhaseVariant(canonical,phase,canonical,variant);
 const clean={...variant};for(const k of numeric)if(!Number.isFinite(clean[k])||clean[k]<(k==='speed'?25:0)||clean[k]>(k==='speed'?400:200))clean[k]=100;
 const recipe={schemaVersion:1 as const,name:name.trim(),phase,sourceLabel:sourceLabel.trim(),source:canonical,variant:clean};
 if(!validateCharacterPhaseRecipe(recipe))throw Error('请填写1–60字的配方名称，并修正来源与调配参数。');return clone(recipe);
}
const bare=(m:StoryMotion):StoryMotionClip=>({kind:m.kind,duration:m.duration,strength:m.strength,easing:m.easing,repeat:m.repeat,...(m.shape?{shape:m.shape}:{})});
export function useCharacterPhaseRecipe(target:StoryMotion,recipe:CharacterPhaseRecipe,options:CharacterPhaseRecipeUse):StoryMotion {
 if(!validateCharacterPhaseRecipe(recipe))throw Error('调配配方无效，当前候选保持。');
 if(!object(options)||!keys(options,['mode','parts'])||!['all','custom','rhythm','path-timing','axis-timing','axis-points'].includes(options.mode)||!object(options.parts)||!keys(options.parts,Object.keys(DEFAULT_PHASE_RECIPE_USE.parts))||Object.values(options.parts).some(v=>typeof v!=='boolean'))throw Error('请选择有效的配方取用内容。');
 const phase=recipe.phase,m=characterMotionComposition(target),generated=characterPhaseVariant(target,phase,recipe.source,recipe.variant);
 if(options.mode==='all')return generated;
 if(!hasCharacterPhase(m,phase))throw Error('目标阶段没有动作，请先取用全部参数。');
 if(options.mode==='axis-points')return copyCharacterPhaseAxisPoints(m,generated,phase);
 if(options.mode==='axis-timing')return copyCharacterPhaseAxisTiming(m,generated,phase);
 if(options.mode==='path-timing'){
  const fragment=extractCharacterMotionFragment(generated,phase,'配方用时'),tuned=applyCharacterMotionFragment(beginCharacterPhaseEditing(m),fragment,'path-timing');
  return validateActionStudioMotion(copyCharacterPhase(m,tuned,phase));
 }
 const p=options.mode==='rhythm'?{...DEFAULT_PHASE_RECIPE_USE.parts,rotation:false,rhythm:true}:options.parts;
 const active=phase==='exit'?['kind','look','rhythm'] as const:['kind','x','y','rotation','scale','path','pivot','rhythm'] as const;
 if(!active.some(k=>p[k]))throw Error('请至少勾选一项本阶段可取用的内容。');
 if(phase==='exit'){
  const old=m.composition!.exit!,source=generated.composition!.exit!;
  let exit=p.look?{...source,kind:old.kind,duration:old.duration,easing:old.easing,repeat:old.repeat}:{...old};
  if(p.kind)exit={...exit,kind:source.kind};if(p.rhythm)exit={...exit,duration:source.duration,easing:source.easing};
  const result=validateActionStudioMotion({...m,composition:{...m.composition!,exit}});return p.rhythm?copyCharacterPhaseAxisTiming(result,generated,phase):copyCharacterPhaseAxisTiming(result,m,phase);
 }
 const old=phase==='idle'?bare(m):m.composition!.entrance!,source=phase==='idle'?bare(generated):generated.composition!.entrance!;
 let clip:StoryMotionClip={...old,...(p.kind?{kind:source.kind}:{}),...(p.rhythm?{duration:source.duration,easing:source.easing,repeat:source.repeat}:{})};
 if(p.x||p.y||p.rotation||p.scale||p.path||p.pivot){
  const s=storyMotionShape(source),shape={...storyMotionShape(old)},unitChanged=(s.unit??'px')!==(shape.unit??'px');
  if(p.path&&(!p.x||!p.y))throw Error('取用曲线需要同时取用横向与纵向位移。');
  if(unitChanged&&(p.x||p.y)&&(!p.x||!p.y))throw Error('位移单位不同；只借一轴需单位相同，或同时取用横纵位移和单位。');
  if(unitChanged&&p.x&&p.y&&shape.path&&!p.path)throw Error('更换位移单位时，请同时取用路径，避免改动未选曲线的含义。');
  if(p.x)shape.x=s.x;if(p.y)shape.y=s.y;if(p.rotation)shape.rotation=s.rotation;if(p.scale)shape.scale=s.scale;
  if(p.x&&p.y){if(s.unit===undefined)delete shape.unit;else shape.unit=s.unit;}
  if(p.path){if(s.path)shape.path=clone(s.path);else delete shape.path;}
  if(p.pivot){delete shape.pivotX;delete shape.pivotY;if(s.pivotX!==undefined){shape.pivotX=s.pivotX;shape.pivotY=s.pivotY!;}}
  clip={...clip,shape};
 }
 const result=phase==='entrance'?{...m,composition:{...m.composition!,entrance:clip}}:{...m,...clip,...(p.rhythm?{loop:!!generated.loop}:{})};
 return p.rhythm?copyCharacterPhaseAxisTiming(validateActionStudioMotion(result),generated,phase):validateActionStudioMotion(result);
}
export function exportCharacterPhaseRecipe(recipe:CharacterPhaseRecipe):string {
 if(!validateCharacterPhaseRecipe(recipe))throw Error('配方参数无效，请修正后再导出。');const text=JSON.stringify({format:'world-character-phase-recipe',schemaVersion:1,recipe},null,2);if(new TextEncoder().encode(text).length>PHASE_RECIPE_BYTES)throw Error('调配配方文件最大128KB。');return text;
}
export function importCharacterPhaseRecipe(text:string):CharacterPhaseRecipe {
 if(new TextEncoder().encode(text).length>PHASE_RECIPE_BYTES)throw Error('调配配方文件最大128KB。');let data:unknown;try{data=JSON.parse(text);}catch{throw Error('无法读取调配配方文件。');}
 if(!object(data)||!keys(data,['format','schemaVersion','recipe'])||data.format!=='world-character-phase-recipe'||data.schemaVersion!==1||!validateCharacterPhaseRecipe(data.recipe))throw Error('调配配方格式或参数无效，当前候选保持。');return clone(data.recipe);
}
export function readCharacterPhaseRecipes(project:CanonicalProject):readonly CharacterPhaseRecipe[] {
 const data=project.ui.preservedFields?.characterPhaseRecipes;if(data===undefined)return [];
 if(!Array.isArray(data)||data.length>PHASE_RECIPE_LIMIT||!data.every(validateCharacterPhaseRecipe)||new Set(data.map(r=>r.name)).size!==data.length)throw Error('工程调配配方库无效，请保留工程并修正。');return data;
}
export function writeCharacterPhaseRecipes(project:CanonicalProject,recipes:readonly CharacterPhaseRecipe[]):CanonicalProject {
 if(recipes.length>PHASE_RECIPE_LIMIT||!recipes.every(validateCharacterPhaseRecipe)||new Set(recipes.map(r=>r.name)).size!==recipes.length)throw Error('最多保存64个名称不同的有效调配配方。');
 return {...project,ui:{...project.ui,preservedFields:{...project.ui.preservedFields,characterPhaseRecipes:clone(recipes) as unknown as JsonObject[]}}};
}
