import {storyMotionReactionSteps,type StoryMotionClip} from '@world-studio/story-language';
import {characterTrackInspirationClip,CHARACTER_TRACK_INSPIRATIONS} from './character-track-recipe-catalog';
import {composeCharacterTrackRecipe,newCharacterTrackRecipeSettings} from './character-track-recipes';
import {extractCharacterMotionFragment,type CharacterMotionFragment} from './character-motion-fragments';
import {setCharacterReactionSteps} from './character-reaction-sequence';
import {validGroupActorEffect,type GroupActorEffect} from './character-group-performance';
import {validGroupTrackRecipeStack,type GroupTrackRecipeStack,type GroupTrackRecipePiece} from './group-track-recipe-stack-settings';
import type {GroupCastDraft} from './character-group-cast';
import type {PhaseCopyActor} from './group-phase-copy';
import {castEditKey} from './group-cast-editing';

export interface GroupTrackStackPlan {readonly slot:string;readonly assetId:string;readonly stack:GroupTrackRecipeStack;}
export interface GroupTrackStackChange {readonly id:string;readonly segment:number;readonly sourceName:string;readonly before?:StoryMotionClip;readonly after:StoryMotionClip;readonly delay:number;}
export function newGroupTrackRecipeStack(actor:PhaseCopyActor,effect?:GroupActorEffect):GroupTrackRecipeStack {
 if(effect?.trackRecipeStack)return structuredClone(effect.trackRecipeStack);
 return {version:1,base:structuredClone(actor.fragments.reaction ?? null),mode:actor.modes.reaction,pieces:[]};
}
export function newGroupTrackRecipePiece(id:string,placement:'replace'|'append'='append'):GroupTrackRecipePiece {
 return {id,enabled:true,source:{kind:'builtin',id:'soft-answer'},placement,segment:0,delay:null,settings:newCharacterTrackRecipeSettings()};
}
export function groupTrackPieceName(p:GroupTrackRecipePiece):string {const source=p.source;return source.kind==='personal'?source.recipe.name:CHARACTER_TRACK_INSPIRATIONS.find(s=>s.id===source.id)?.name ?? '未知动作';}
/** All edits are evaluated from the frozen original phase, never last preview's generated output. */
export function evaluateGroupTrackRecipeStack(stack:GroupTrackRecipeStack) {
 if(!validGroupTrackRecipeStack(stack))throw Error('请检查组合片段：每人最多12项，目标段1–6，等待0–5000ms，来源与参数需有效。');
 let fragment:CharacterMotionFragment|null=structuredClone(stack.base),steps=fragment?storyMotionReactionSteps(fragment.motion):[],delay=fragment?.delay ?? 0;
 const changes:GroupTrackStackChange[]=[];
 for(const [index,piece] of stack.pieces.entries()){
  if(!piece.enabled)continue;
  try{
   const segment=piece.placement==='append'?steps.length:piece.segment,before=steps[segment]?.clip;
   if(piece.placement==='replace' && !before)throw Error('目标段尚不存在；请改为追加，或先启用创建该段的前置片段。');
   if(piece.placement==='append' && steps.length>=6)throw Error('最多6段反应，请移除一段或改为取用已有段。');
   const donor=piece.source.kind==='builtin'?characterTrackInspirationClip(piece.source.id,before?.shape?.unit ?? 'px'):piece.source.recipe.source;
   if(!before && piece.settings.mode!=='tracks')throw Error('追加新段需要“替换所选轨道”，建立后再借姿态或节奏。');
   const seed:StoryMotionClip=before ?? {kind:donor.kind,duration:donor.duration,strength:1,easing:donor.easing,repeat:1,shape:{x:0,y:0,rotation:0,scale:1,unit:donor.shape?.unit ?? 'px'}};
   const after=composeCharacterTrackRecipe(seed,donor,piece.settings),wait=piece.delay ?? (before?segment===0?delay:steps[segment]!.delay:steps.length?200:0);
   if(segment===0)delay=wait;
   steps=before?steps.map((step,i)=>i===segment?{clip:after,delay:segment===0?0:wait}:step):[...steps,{clip:after,delay:segment===0?0:wait}];
   const motion=setCharacterReactionSteps(fragment?.motion ?? {kind:'none',duration:700,strength:1,easing:'ease-in-out',repeat:1},steps);
   fragment={...extractCharacterMotionFragment(motion,'reaction','多人组合反应快照'),delay};
   changes.push({id:piece.id,segment,sourceName:groupTrackPieceName(piece),...(before?{before}:{}),after,delay:wait});
  }catch(e){throw Error(`片段${index+1}「${groupTrackPieceName(piece)}」：${(e as Error).message}`);}
 }
 return {fragment,mode:changes.length?'replace' as const:stack.mode,changes};
}
/** Atomic across all people; unrelated stages, sources, geometry and group timing remain authored separately. */
export function composeGroupTrackRecipeStacks(draft:GroupCastDraft,actors:readonly PhaseCopyActor[],plans:readonly GroupTrackStackPlan[]) {
 const issues:string[]=[],effects:Record<string,GroupActorEffect>={...draft.effects},overrides={...draft.overrides},changes:{slot:string;before:CharacterMotionFragment|null;after:CharacterMotionFragment|null;pieces:readonly GroupTrackStackChange[]}[]=[];
 if(!plans.length || plans.length>24 || new Set(plans.map(p=>p.slot)).size!==plans.length)issues.push('请选择1–24位不同人物进行组合。');
 for(const plan of plans){const actor=actors.find(a=>a.slot===plan.slot);try{
  if(!actor || !draft.slots.includes(plan.slot) || actor.locked || actor.assetId!==plan.assetId)throw Error('人物已离场、更换素材或锁定，请重新对应。');
  if(actor.errors?.reaction)throw Error(actor.errors.reaction);
  if(!validGroupTrackRecipeStack(plan.stack))throw Error('组合设置无效，请检查来源、目标段、等待和参数范围。');
  // Untouched people do not receive redundant snapshot metadata.
  if(!plan.stack.pieces.length && !draft.effects?.[plan.slot]?.trackRecipeStack)continue;
  const result=evaluateGroupTrackRecipeStack(plan.stack),before=effects[plan.slot],{trackRecipe:_single,trackRecipeStack:_stack,...base}=before ?? {};
  const oldRule=draft.effects?.[plan.slot]?.rules?.reaction ?? draft.recipe.rules.reaction;
  const {fragment:_fragment,...rule}=oldRule;
  const effect:GroupActorEffect={...base,trackRecipeStack:structuredClone(plan.stack),rules:{...base.rules,reaction:{...rule,mode:result.mode,content:'all',parts:[],...(result.fragment?{fragment:result.fragment}:{})}}};
  if(!validGroupActorEffect(effect,draft.recipe))throw Error('组合后的反应阶段无效，请检查起点和阶段开关。');
  effects[plan.slot]=effect;overrides[plan.slot]={...overrides[plan.slot],reaction:result.mode};
  changes.push({slot:plan.slot,before:actor.fragments.reaction ?? null,after:result.fragment,pieces:result.changes});
 }catch(e){issues.push(`${actor?.label ?? plan.slot} · ${plan.slot}：${(e as Error).message}`);}}
 const value:GroupCastDraft={...draft,effects,overrides};return {value:issues.length?null:value,issues,changes:issues.length?[]:changes,changed:!issues.length && castEditKey(draft)!==castEditKey(value)};
}
