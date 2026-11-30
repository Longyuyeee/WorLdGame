import {STORY_POSE_AXES,STORY_REACTION_MOTIONS,sampleStoryMotionTrack,type StoryMotionClip,type StoryMotionTrackPoint,type StoryPoseAxis} from '@world-studio/story-language';
import type {CanonicalProject,JsonValue} from '@world-studio/project-domain';
import {characterPoseTracks,withCharacterPoseTracks} from './character-pose-tracks';
import {validateMotionPreset} from './motion-presets';

export interface CharacterTrackRecipeSettings {
  readonly mode:'tracks'|'values'|'timing';readonly axes:readonly StoryPoseAxis[];
  readonly amount:Readonly<Record<StoryPoseAxis,number>>;readonly mirrorX:boolean;readonly mirrorY:boolean;
  readonly duration:'keep'|'source';readonly speed:number;readonly repeat:boolean;
  readonly easing:'source'|'keep'|StoryMotionTrackPoint['easing'];readonly reinterpretUnit:boolean;
}
export interface CharacterTrackRecipe {readonly name:string;readonly sourceName:string;readonly source:StoryMotionClip;readonly settings:CharacterTrackRecipeSettings;}
export const newCharacterTrackRecipeSettings=():CharacterTrackRecipeSettings=>({mode:'tracks',axes:[...STORY_POSE_AXES],amount:{x:100,y:100,rotation:100,scale:100},mirrorX:false,mirrorY:false,duration:'keep',speed:100,repeat:false,easing:'source',reinterpretUnit:false});
const object=(v:unknown):v is Record<string,unknown>=>!!v && typeof v==='object' && !Array.isArray(v);
const keys=(v:Record<string,unknown>,required:string[])=>Object.keys(v).sort().join(',')===[...required].sort().join(',');
const label=(v:unknown):v is string=>typeof v==='string' && v.trim()===v && v.length>=1 && v.length<=60;
const round=(v:number,d=2)=>Number(v.toFixed(d));
export function validateCharacterTrackRecipeSettings(v:unknown):v is CharacterTrackRecipeSettings {
  return object(v) && keys(v,['mode','axes','amount','mirrorX','mirrorY','duration','speed','repeat','easing','reinterpretUnit']) && ['tracks','values','timing'].includes(String(v.mode)) && Array.isArray(v.axes) && v.axes.length>0 && v.axes.every(a=>STORY_POSE_AXES.includes(a)) && new Set(v.axes).size===v.axes.length && object(v.amount) && keys(v.amount,[...STORY_POSE_AXES]) && Object.values(v.amount).every(n=>typeof n==='number' && Number.isInteger(n) && n>=0 && n<=250) && ['mirrorX','mirrorY','repeat','reinterpretUnit'].every(k=>typeof v[k]==='boolean') && ['keep','source'].includes(String(v.duration)) && typeof v.speed==='number' && Number.isInteger(v.speed) && v.speed>=25 && v.speed<=400 && ['source','keep','linear','ease-in','ease-out','ease-in-out'].includes(String(v.easing));
}
export function validateCharacterTrackRecipe(v:unknown):v is CharacterTrackRecipe {
  return object(v) && keys(v,['name','sourceName','source','settings']) && label(v.name) && label(v.sourceName) && object(v.source) && keys(v.source,['kind','duration','strength','easing','repeat','shape']) && (STORY_REACTION_MOTIONS as readonly string[]).includes(String(v.source.kind)) && !!(v.source.shape as StoryMotionClip['shape'])?.tracks && validateMotionPreset({name:'动作配方来源',target:'character',motion:v.source}) && validateCharacterTrackRecipeSettings(v.settings);
}
export function captureCharacterTrackRecipeSource(clip:StoryMotionClip):StoryMotionClip {
  const {kind,duration,strength,easing,repeat,shape}=clip;
  return withCharacterPoseTracks({kind,duration,strength,easing,repeat,...(shape?{shape}:{})},characterPoseTracks(clip));
}
/** Rebuilt from a fixed source. Values never compound while a creator tries variants. */
export function composeCharacterTrackRecipe(target:StoryMotionClip,source:StoryMotionClip,settings:CharacterTrackRecipeSettings,locked:readonly StoryPoseAxis[]=[]):StoryMotionClip {
  if(!validateCharacterTrackRecipe({name:'配方',sourceName:'来源',source,settings}))throw Error('请检查来源与配方：速度25–400%，各维度幅度0–250%，并选择至少一条轨道。');
  const axes=STORY_POSE_AXES.filter(a=>settings.axes.includes(a) && !locked.includes(a));if(!axes.length)throw Error('所选轨道均已锁定，请先解锁或改选其他轨道。');
  if(target.shape?.path && !target.shape.tracks && !target.shape.envelope?.every(p=>!!p.pose) && !(settings.mode!=='timing' && axes.includes('x') && axes.includes('y')))throw Error('此段仍使用整体路径，局部转换无法保持未选位移的曲线。请先在单人编辑中转换并确认独立轨道，或同时取用横移和纵移姿态。');
  const values=settings.mode!=='timing',sourceUnit=source.shape?.unit ?? 'px',unit=target.shape?.unit ?? 'px';
  if(values && sourceUnit!==unit && axes.some(a=>a==='x' || a==='y') && !settings.reinterpretUnit)throw Error('来源位移单位与目标不同。可只借旋转／缩放，或明确按目标单位使用位移数值。');
  const local=characterPoseTracks(target),donor=characterPoseTracks(source),next={...local};
  for(const axis of axes){
    const factor=settings.amount[axis]/100,sign=(axis==='x' || axis==='rotation') && settings.mirrorX || axis==='y' && settings.mirrorY?-1:1;
    const value=(v:number)=>round(axis==='scale'?1+(v-1)*factor:v*factor*sign,axis==='scale'?5:axis==='rotation'?3:2);
    const a=local[axis],b=donor[axis],segment=(points:readonly StoryMotionTrackPoint[],at:number)=>{const index=points.findIndex(p=>p.at>at);return points[index<0?points.length-1:Math.max(0,index-1)]!;},ease=(at:number,old:StoryMotionTrackPoint['easing'])=>settings.easing==='keep'?old:settings.easing==='source'?segment(b,at).easing:settings.easing;
    if(settings.mode==='tracks')next[axis]=b.map(p=>({...p,value:value(p.value),easing:ease(p.at,segment(a,p.at).easing)}));
    else if(settings.mode==='values')next[axis]=a.map(p=>({...p,value:value(sampleStoryMotionTrack(b,p.at)),easing:ease(p.at,p.easing)}));
    else next[axis]=a.map((p,i)=>{const at=i/(a.length-1)*(b.length-1),index=Math.floor(at),fraction=at-index,t=round(b[index]!.at+(b[Math.min(index+1,b.length-1)]!.at-b[index]!.at)*fraction);return {...p,at:t,easing:ease(t,p.easing)};});
  }
  const duration=settings.duration==='keep'?target.duration:Math.round(source.duration*100/settings.speed);if(duration<100 || duration>5000)throw Error('变速后的动作时长需在100–5000ms之间，请调整速度或时长基准。');
  return withCharacterPoseTracks({...target,duration,repeat:settings.repeat?source.repeat:target.repeat},next);
}
export const CHARACTER_TRACK_RECIPE_BYTES=65536;
export function exportCharacterTrackRecipe(recipe:CharacterTrackRecipe):string {if(!validateCharacterTrackRecipe(recipe))throw Error('请先填写有效名称并修正配方。');return JSON.stringify({format:'world-character-track-recipe',schemaVersion:1,recipe},null,2);}
export function importCharacterTrackRecipe(text:string):CharacterTrackRecipe {
  if(new TextEncoder().encode(text).length>CHARACTER_TRACK_RECIPE_BYTES)throw Error('轨道配方文件最大64KB。');let value:unknown;try{value=JSON.parse(text);}catch{throw Error('轨道配方文件不是有效JSON。');}
  if(!object(value) || !keys(value,['format','schemaVersion','recipe']) || value.format!=='world-character-track-recipe' || value.schemaVersion!==1 || !validateCharacterTrackRecipe(value.recipe))throw Error('轨道配方格式或参数无效，当前动作保持。');return structuredClone(value.recipe);
}
export function readCharacterTrackRecipes(project:CanonicalProject):readonly CharacterTrackRecipe[] {
  const values=project.ui.preservedFields?.characterTrackRecipes ?? [];if(!Array.isArray(values) || values.length>32 || !values.every(validateCharacterTrackRecipe) || new Set(values.map(v=>v.name)).size!==values.length)throw Error('工程动作配方库无效，请保留原数据修复；仍可使用内置动作。');return structuredClone(values);
}
export function writeCharacterTrackRecipes(project:CanonicalProject,recipes:readonly CharacterTrackRecipe[]):CanonicalProject {
  if(recipes.length>32 || !recipes.every(validateCharacterTrackRecipe) || new Set(recipes.map(v=>v.name)).size!==recipes.length)throw Error('最多保存32个名称不同的有效动作配方。');return {...project,ui:{...project.ui,preservedFields:{...project.ui.preservedFields,characterTrackRecipes:structuredClone(recipes) as unknown as JsonValue}}};
}
