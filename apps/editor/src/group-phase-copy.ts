import type {StoryStatement} from "@world-studio/story-core";
import {STORY_MOTION_PHASES,type StoryMotionPhase,type StoryMotionPhaseMode} from "@world-studio/story-language";
import {characterPhaseSource,CHARACTER_PHASE_LABELS,hasCharacterPhase} from "./character-motion-phases";
import {applyCharacterMotionFragment,extractCharacterMotionFragment,type CharacterMotionFragment} from "./character-motion-fragments";
import {applyCharacterFragmentSelection,CHARACTER_FRAGMENT_PARTS,type CharacterFragmentPart} from "./character-fragment-selection";
import {groupActorMotion,groupActorRecipe,validGroupActorEffect,validateGroupPerformance,type GroupActorBaseline,type GroupActorEffect} from "./character-group-performance";
import {DEFAULT_GROUP_TIMING,validGroupActorTiming} from "./character-group-timing";
import {precedingCharacterMotion,selectedObjectMotion} from "./motion-presets";
import type {CharacterGroupCast,GroupCastDraft} from "./character-group-cast";
import {castEditKey} from "./group-cast-editing";
import {characterFragmentEditingMotion} from "./character-motion-fragment-editing";

export interface PhaseCopyActor {readonly slot:string;readonly label:string;readonly assetId?:string;readonly locked?:boolean;readonly modes:Readonly<Record<StoryMotionPhase,StoryMotionPhaseMode>>;readonly fragments:Partial<Record<StoryMotionPhase,CharacterMotionFragment>>;readonly errors?:Partial<Record<StoryMotionPhase,string>>;}
export interface PhaseCopyOptions {readonly phases:readonly StoryMotionPhase[];readonly content:"none"|"all"|"rhythm"|"shape"|"parts";readonly parts:readonly CharacterFragmentPart[];readonly mode:"replace"|"source"|"target";readonly phaseTiming:boolean;}
export const DEFAULT_PHASE_COPY:PhaseCopyOptions={phases:["reaction"],content:"all",parts:[],mode:"replace",phaseTiming:false};
export function castPlanDraft(value:CharacterGroupCast):GroupCastDraft {
 return {recipe:value.recipe,slots:value.roles.map(r=>r.key),effects:Object.fromEntries(value.roles.flatMap(r=>r.effects?[[r.key,r.effects]]:[])),overrides:Object.fromEntries(value.roles.flatMap(r=>r.overrides?[[r.key,r.overrides]]:[])),timing:Object.fromEntries(value.roles.flatMap(r=>r.timing?[[r.key,r.timing]]:[]))};
}
export function castPlanWithDraft(value:CharacterGroupCast,draft:GroupCastDraft):CharacterGroupCast {
 return {...value,roles:value.roles.map(({effects:_e,overrides:_o,timing:_t,...role})=>({...role,...(draft.effects?.[role.key]?{effects:draft.effects[role.key]}:{}),...(draft.overrides[role.key]?{overrides:draft.overrides[role.key]}:{}),...(draft.timing[role.key]?{timing:draft.timing[role.key]}:{})}))};
}
/** Capture resolved source phases before group/actor/phase timing is applied. */
export function scenePhaseCopyActors(rows:readonly StoryStatement[],id:string,draft:GroupCastDraft,people:readonly {slot:string;label:string;assetId:string}[],locked:readonly string[],baselines:readonly GroupActorBaseline[]):readonly PhaseCopyActor[] {
 return people.map(actor=>{
  const own=groupActorRecipe(draft.recipe,draft.effects?.[actor.slot]),modes=Object.fromEntries(STORY_MOTION_PHASES.map(p=>[p,draft.overrides[actor.slot]?.[p] ?? own.rules[p].mode])) as Record<StoryMotionPhase,StoryMotionPhaseMode>,fragments:PhaseCopyActor["fragments"]={},errors:NonNullable<PhaseCopyActor["errors"]>={};
  try {
   const baseline=baselines.find(b=>b.slot===actor.slot && b.assetId===actor.assetId),current=baseline?baseline.current ?? undefined:selectedObjectMotion(rows,id,"character",actor.slot),previous=baseline?baseline.previous ?? undefined:precedingCharacterMotion(rows,id,actor.slot);
   const raw=groupActorMotion(current ?? {kind:"none",duration:700,strength:1,easing:"ease-in-out",repeat:1,handoff:"keep"},previous,own,draft.overrides[actor.slot]);
   for(const phase of STORY_MOTION_PHASES){try{const source=characterPhaseSource(raw,previous,phase);if(source && hasCharacterPhase(source,phase))fragments[phase]=extractCharacterMotionFragment(source,phase,"人物阶段快照");}catch(e){errors[phase]=(e as Error).message;}}
  }catch(e){for(const p of STORY_MOTION_PHASES)errors[p]=(e as Error).message;}
  return {slot:actor.slot,label:actor.label,assetId:actor.assetId,locked:locked.includes(actor.slot),modes,fragments,errors};
 });
}
/** An unbound role has no original scene performance to resolve partial/kept stages against. */
export function rolePhaseCopyActors(value:CharacterGroupCast):readonly PhaseCopyActor[] {
 return value.roles.map(role=>{
  const own=groupActorRecipe(value.recipe,role.effects),modes=Object.fromEntries(STORY_MOTION_PHASES.map(p=>[p,role.overrides?.[p] ?? own.rules[p].mode])) as Record<StoryMotionPhase,StoryMotionPhaseMode>,fragments:PhaseCopyActor["fragments"]={},errors:NonNullable<PhaseCopyActor["errors"]>={};
  for(const phase of STORY_MOTION_PHASES){try{const rule=own.rules[phase];if(modes[phase]!=="replace")continue;if(rule.content!=="all")throw Error("此角色位仅定义局部取用，需先对应场景人物后复制实际阶段；仍可只复制开关或阶段节奏。");if(rule.fragment)fragments[phase]=rule.fragment;else if(hasCharacterPhase(own.source,phase))fragments[phase]=extractCharacterMotionFragment(own.source,phase,"角色位阶段快照");}catch(e){errors[phase]=(e as Error).message;}}
  return {slot:role.key,label:role.label,modes,fragments,errors};
 });
}
export function copyGroupPhases(draft:GroupCastDraft,actors:readonly PhaseCopyActor[],sourceSlot:string,targets:readonly string[],options:PhaseCopyOptions) {
 const issues:string[]=[],source=actors.find(a=>a.slot===sourceSlot);
 if(!source || source.locked || !draft.slots.includes(sourceSlot))issues.push("请选择当前可编辑的来源。");
 if(!targets.length || targets.length>24 || new Set(targets).size!==targets.length || targets.some(s=>s===sourceSlot || !draft.slots.includes(s) || !actors.some(a=>a.slot===s && !a.locked)))issues.push("请选择不同于来源的接收者；锁定或已离开的对象不能接收。");
 if(options.content === "parts" && options.parts.some(p=>["envelope","poses"].includes(p)) && options.phases.some(p=>p!=="reaction"))issues.push("关键帧维度只支持人物反应，请只选择反应阶段。");
 if(!options.phases.length || new Set(options.phases).size!==options.phases.length || !options.phases.every(p=>STORY_MOTION_PHASES.includes(p)) || !["none","all","rhythm","shape","parts"].includes(options.content) || !["replace","source","target"].includes(options.mode) || typeof options.phaseTiming!=="boolean" || new Set(options.parts).size!==options.parts.length || !options.parts.every(p=>Object.hasOwn(CHARACTER_FRAGMENT_PARTS,p)) || options.content==="parts" && (!options.parts.length || options.phases.includes("exit") && options.parts.includes("rotation")))issues.push("请勾选有效的阶段和取用维度；退场不支持独立旋转。");
 if(options.content==="none" && options.mode==="target" && !options.phaseTiming)issues.push("请至少复制动作参数、阶段开关或阶段节奏中的一项。");
 if(issues.length)return {value:null,issues,changed:false};
 const effects:Record<string,GroupActorEffect>={...draft.effects},timing={...draft.timing},overrides={...draft.overrides};
 for(const slot of targets){const actor=actors.find(a=>a.slot===slot)!;
  for(const phase of options.phases){try {
   const own=groupActorRecipe(draft.recipe,effects[slot]),mode=options.mode==="source"?source!.modes[phase]:options.mode==="replace"?"replace":actor.modes[phase];
   // Copying a keep/cancel policy does not require nonexistent action data.
   if(options.content!=="none" && !(options.mode==="source" && source!.modes[phase]!=="replace")){
    if(source!.errors?.[phase])throw Error(source!.errors[phase]);
    const fragment=source!.fragments[phase];if(!fragment)throw Error("来源此阶段没有动作，可改选阶段或只复制开关／节奏。");
    let copied=fragment;
    if(options.content!=="all"){
     if(actor.errors?.[phase])throw Error(actor.errors[phase]);const target=actor.fragments[phase];if(!target)throw Error("目标此阶段没有动作，请先复制全部参数。");
     const local=characterFragmentEditingMotion(phase==="exit"?{...target,exitAfter:"at-time"}:target);
     const incoming=phase==="exit"?{...fragment,exitAfter:"at-time" as const}:fragment;
     const motion=options.content==="parts"?applyCharacterFragmentSelection(local,incoming,{parts:options.parts}):applyCharacterMotionFragment(local,incoming,options.content);
     copied=extractCharacterMotionFragment(motion,phase,"局部复制阶段");
     if(phase==="exit")copied={...copied,exitAfter:(options.content==="rhythm"?fragment.exitAfter:target.exitAfter) ?? "at-time"};
    }
    const rule={...own.rules[phase],content:"all" as const,parts:[],fragment:structuredClone(copied)};
    effects[slot]={...effects[slot],rules:{...effects[slot]?.rules,[phase]:rule}};
   }
   if(options.mode!=="target")overrides[slot]={...overrides[slot],[phase]:mode};
   if(options.phaseTiming){const sourceTiming=draft.timing[sourceSlot],ownTiming=timing[slot] ?? {offset:0};timing[slot]={...ownTiming,phases:{...ownTiming.phases,[phase]:{speed:source!.modes[phase]==="replace" && (draft.recipe.timing ?? DEFAULT_GROUP_TIMING).phases.includes(phase)?sourceTiming?.phases?.[phase]?.speed ?? sourceTiming?.speed ?? (draft.recipe.timing ?? DEFAULT_GROUP_TIMING).speed:100,offset:source!.modes[phase]==="replace" && (draft.recipe.timing ?? DEFAULT_GROUP_TIMING).phases.includes(phase)?sourceTiming?.phases?.[phase]?.offset ?? 0:0}}};}
   if(effects[slot] && !validGroupActorEffect(effects[slot],draft.recipe) || timing[slot] && !validGroupActorTiming(timing[slot]))throw Error("组合后的阶段或速度参数无效，请修正后再复制。");
   const combined=groupActorRecipe(draft.recipe,effects[slot]);if(!validateGroupPerformance({...combined,rules:Object.fromEntries(STORY_MOTION_PHASES.map(p=>[p,{...combined.rules[p],mode:overrides[slot]?.[p] ?? combined.rules[p].mode}]))}))throw Error("目标没有可启用的阶段动作，请同时复制全部动作参数。");
  }catch(e){issues.push(`${actor.label} · ${slot}／${CHARACTER_PHASE_LABELS[phase]}：${(e as Error).message}`);}}
 }
 const value:GroupCastDraft={...draft,effects,timing,overrides};
 return {value:issues.length?null:value,issues,changed:!issues.length && castEditKey(value)!==castEditKey(draft)};
}
