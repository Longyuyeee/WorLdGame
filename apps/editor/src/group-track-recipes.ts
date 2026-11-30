import {storyMotionReactionSteps,type StoryMotionClip} from '@world-studio/story-language';
import {characterTrackInspirationClip} from './character-track-recipe-catalog';
import {composeCharacterTrackRecipe,type CharacterTrackRecipeSettings} from './character-track-recipes';
import {validGroupTrackRecipeSource,type GroupTrackRecipeSource} from './group-track-recipe-settings';
export type {GroupTrackRecipeSource} from './group-track-recipe-settings';
import {setCharacterReactionSteps} from './character-reaction-sequence';
import {extractCharacterMotionFragment} from './character-motion-fragments';
import {groupActorRecipe,validGroupActorEffect,type GroupActorEffect} from './character-group-performance';
import type {GroupCastDraft} from './character-group-cast';
import type {PhaseCopyActor} from './group-phase-copy';
import {castEditKey} from './group-cast-editing';

export interface GroupTrackRecipeTarget {readonly slot:string;readonly assetId:string;readonly segment:number;readonly settings:CharacterTrackRecipeSettings;}
export interface GroupTrackRecipeChange {readonly slot:string;readonly segment:number;readonly before?:StoryMotionClip;readonly after:StoryMotionClip;readonly enabled:boolean;}
/** Work on raw authoring phases; the existing group pipeline applies speed/offset exactly once. */
export function mapGroupTrackRecipe(draft:GroupCastDraft,actors:readonly PhaseCopyActor[],source:GroupTrackRecipeSource,targets:readonly GroupTrackRecipeTarget[]) {
 const issues:string[]=[],changes:GroupTrackRecipeChange[]=[],effects:Record<string,GroupActorEffect>={...draft.effects},overrides={...draft.overrides};
 const validSource=validGroupTrackRecipeSource(source);
 if(!validSource)issues.push('动作来源已失效，请重新选择内置动作或有效的个人配方。');
 if(!targets.length || targets.length>24 || new Set(targets.map(t=>t.slot)).size!==targets.length)issues.push('请为1–24位不同人物分配动作。');
 if(issues.length)return {value:null,issues,changes,changed:false};
 for(const target of targets){const actor=actors.find(a=>a.slot===target.slot);try{
  if(!actor || !draft.slots.includes(target.slot) || actor.locked || actor.assetId!==target.assetId)throw Error('人物已离场、更换素材、未参与或已锁定，请重新选择。');
  if(actor.errors?.reaction)throw Error(actor.errors.reaction);
  const fragment=actor.fragments.reaction,steps=fragment?storyMotionReactionSteps(fragment.motion):[];
  if(!Number.isInteger(target.segment) || target.segment<0 || (steps.length?target.segment>=steps.length:target.segment!==0))throw Error('目标反应段已变化，请重新选择。');
  const before=steps[target.segment]?.clip,unit=before?.shape?.unit ?? 'px';
  const donor=source.kind==='builtin'?characterTrackInspirationClip(source.id,unit):source.recipe.source;
  const seed:StoryMotionClip=before ?? {kind:donor.kind,duration:donor.duration,strength:1,easing:donor.easing,repeat:1,shape:{x:0,y:0,rotation:0,scale:1,unit:donor.shape?.unit ?? 'px'}};
  if(!before && target.settings.mode!=='tracks')throw Error('此人还没有反应，请先使用“替换所选轨道”建立动作。');
  const after=composeCharacterTrackRecipe(seed,donor,target.settings);
  const motion=fragment?.motion ?? {kind:'none' as const,duration:700,strength:1,easing:'ease-in-out' as const,repeat:1};
  const result=setCharacterReactionSteps(motion,steps.length?steps.map((step,i)=>i===target.segment?{...step,clip:after}:step):[{clip:after,delay:0}]);
  const next={...extractCharacterMotionFragment(result,'reaction','多人动作配方快照'),delay:fragment?.delay ?? 0};
  const {trackRecipeStack:_stack,...effectBase}=effects[target.slot] ?? {};
  const effect:GroupActorEffect={...effectBase,trackRecipe:structuredClone({source,segment:target.segment,settings:target.settings}),rules:{...effects[target.slot]?.rules,reaction:{...groupActorRecipe(draft.recipe,effects[target.slot]).rules.reaction,mode:'replace',content:'all',parts:[],fragment:next}}};
  if(!validGroupActorEffect(effect,draft.recipe))throw Error('动作组合无效，请检查所选维度、幅度与时长。');
  effects[target.slot]=effect;overrides[target.slot]={...overrides[target.slot],reaction:'replace'};
  changes.push({slot:target.slot,segment:target.segment,...(before?{before}:{}),after,enabled:actor.modes.reaction!=='replace'});
 }catch(e){issues.push(`${actor?.label ?? target.slot} · ${target.slot}：${(e as Error).message}`);}}
 const value:GroupCastDraft={...draft,effects,overrides};
 return {value:issues.length?null:value,issues,changes:issues.length?[]:changes,changed:!issues.length && castEditKey(draft)!==castEditKey(value)};
}
