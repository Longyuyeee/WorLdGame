import type {CanonicalProject,JsonObject} from "@world-studio/project-domain";
import {STORY_MOTION_PHASES,type StoryMotionPhase,type StoryMotionPhaseMode} from "@world-studio/story-language";
import type {ArrangementActor} from "./character-arrangement";
import {groupActorPhaseRule,groupActorRecipe,validGroupActorEffect,validateGroupPerformance,type GroupActorEffect,type GroupActorEffects,type CharacterGroupPerformance,type GroupActorOverrides} from "./character-group-performance";
import {validGroupActorTiming,type GroupActorTiming,type GroupActorTimings} from "./character-group-timing";

export interface GroupCastRole {
  readonly key:string;
  readonly label:string;
  readonly overrides?:Partial<Record<StoryMotionPhase,StoryMotionPhaseMode>>;
  readonly timing?:GroupActorTiming;
  readonly effects?:GroupActorEffect;
}
export interface CharacterGroupCast {readonly version:1;readonly name:string;readonly recipe:CharacterGroupPerformance;readonly roles:readonly GroupCastRole[];}
export interface GroupCastDraft {readonly recipe:CharacterGroupPerformance;readonly slots:readonly string[];readonly overrides:GroupActorOverrides;readonly timing:GroupActorTimings;readonly effects?:GroupActorEffects;}
export type GroupCastTarget={readonly slot:string;readonly assetId:string}|"skip";
export type GroupCastMapping=Readonly<Record<string,GroupCastTarget>>;
export interface GroupCastReuseOptions {
  readonly effects:boolean;readonly commonTiming:boolean;readonly scope:boolean;readonly order:boolean;
  readonly personalEffects?:boolean;readonly personalTiming:boolean;readonly phaseRules:boolean;readonly phaseTiming:boolean;
  readonly phases:readonly StoryMotionPhase[];
}
export interface GroupCastPreview {readonly value:GroupCastDraft|null;readonly error:string;readonly returnToEditor?:(()=>void)|undefined;}
export const DEFAULT_CAST_REUSE:GroupCastReuseOptions={effects:true,personalEffects:true,commonTiming:true,scope:true,order:true,personalTiming:true,phaseRules:true,phaseTiming:true,phases:STORY_MOTION_PHASES};
const object=(v:unknown):v is Record<string,unknown>=>!!v && typeof v==="object" && !Array.isArray(v);
const keys=(v:unknown,allowed:readonly string[],required=allowed):v is Record<string,unknown>=>object(v) && Object.keys(v).every(k=>allowed.includes(k)) && required.every(k=>Object.hasOwn(v,k));
const name=(v:unknown):v is string=>typeof v==="string" && v.trim()===v && v.length>0 && v.length<=60;
const clone=<T,>(v:T):T=>JSON.parse(JSON.stringify(v)) as T;
const validOverrides=(v:unknown):v is Partial<Record<StoryMotionPhase,StoryMotionPhaseMode>>=>object(v) && Object.entries(v).every(([p,m])=>(STORY_MOTION_PHASES as readonly string[]).includes(p) && ["keep","replace","cancel"].includes(String(m)));
function validRole(value:unknown,recipe:CharacterGroupPerformance):value is GroupCastRole {
  if(!keys(value,["key","label","overrides","timing","effects"],["key","label"]))return false;
  const r=value as unknown as GroupCastRole;
  return typeof r.key==="string" && /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/u.test(r.key) && name(r.label) && (r.overrides===undefined || validOverrides(r.overrides)) && (r.timing===undefined || validGroupActorTiming(r.timing)) && (r.effects===undefined || validGroupActorEffect(r.effects,recipe)) && validateGroupPerformance({...groupActorRecipe(recipe,r.effects),rules:Object.fromEntries(STORY_MOTION_PHASES.map(phase=>{const rule=groupActorRecipe(recipe,r.effects).rules[phase];return [phase,{...rule,mode:r.overrides?.[phase] ?? rule.mode}];}))});
}
export function validGroupCast(v:unknown):v is CharacterGroupCast {
  if(!keys(v,["version","name","recipe","roles"]))return false;
  const p=v as unknown as CharacterGroupCast;
  return p.version===1 && name(p.name) && validateGroupPerformance(p.recipe) && Array.isArray(p.roles) && p.roles.length>0 && p.roles.length<=24 && p.roles.every(r=>validRole(r,p.recipe)) && new Set(p.roles.map(r=>r.key)).size===p.roles.length && new Set(p.roles.map(r=>r.label)).size===p.roles.length;
}
const validLibrary=(v:unknown):v is readonly CharacterGroupCast[]=>Array.isArray(v) && v.length<=32 && v.every(validGroupCast) && new Set(v.map(p=>p.name)).size===v.length;
export function readGroupCasts(project:CanonicalProject):readonly CharacterGroupCast[] {
  const list=project.ui.preservedFields?.characterGroupCasts;if(list===undefined)return [];
  if(!validLibrary(list))throw Error("人物编排方案库无效，请保留工程并修正。");return list;
}
export function writeGroupCasts(project:CanonicalProject,list:readonly CharacterGroupCast[]):CanonicalProject {
  if(!validLibrary(list))throw Error("最多保存32份不同名称的有效人物编排方案；每份1–24个不同名称的角色位。");
  return {...project,ui:{...project.ui,preservedFields:{...project.ui.preservedFields,characterGroupCasts:clone(list) as unknown as JsonObject[]}}};
}
/** Capture portable authoring choices, never actor identities, geometry or baked output. */
export function snapshotGroupCast(title:string,draft:GroupCastDraft,labels:Readonly<Record<string,string>>):CharacterGroupCast {
  if(!draft.slots.length || draft.slots.length>24 || new Set(draft.slots).size!==draft.slots.length)throw Error("请先选择1–24位不同人物。");
  const result:CharacterGroupCast={version:1,name:title.trim(),recipe:draft.recipe,roles:draft.slots.map((slot,i)=>({key:`role_${i+1}`,label:(labels[slot] ?? `人物${i+1}`).trim(),...(draft.overrides[slot]?{overrides:draft.overrides[slot]}:{}),...(draft.timing[slot]?{timing:draft.timing[slot]}:{}),...(draft.effects?.[slot]?{effects:draft.effects[slot]}:{})}))};
  if(!validGroupCast(result))throw Error("请检查方案名称、角色位名称、共同效果和个人参数；角色位名称不能重复。");
  return clone(result);
}
export function inspectGroupCastMapping(preset:CharacterGroupCast,mapping:GroupCastMapping,actors:readonly ArrangementActor[],locked:readonly string[]) {
  const issues:{key:string;message:string}[]=[],mapped:{role:GroupCastRole;actor:ArrangementActor}[]=[],used=new Map<string,string>();
  for(const role of preset.roles){
    const target=Object.hasOwn(mapping,role.key)?mapping[role.key]:undefined;if(target==="skip")continue;
    if(!target || typeof target!=="object"){issues.push({key:role.key,message:`请为“${role.label}”选择人物，或明确选择本次跳过。`});continue;}
    const actor=actors.find(a=>a.slot===target.slot);
    if(!actor || actor.assetId!==target.assetId){issues.push({key:role.key,message:`“${role.label}”对应的人物已离场或素材已变化，请重新对应。`});continue;}
    if(locked.includes(actor.slot)){issues.push({key:role.key,message:`“${role.label}”对应的人物${actor.slot}已锁定，请换人或本次跳过。`});continue;}
    if(used.has(actor.slot)){issues.push({key:role.key,message:`“${role.label}”与“${used.get(actor.slot)}”重复对应${actor.slot}，请为角色位选择不同人物。`});continue;}
    used.set(actor.slot,role.label);mapped.push({role,actor});
  }
  if(!issues.length && !mapped.length)issues.push({key:"",message:"请至少对应一位当前可编辑人物。"});
  return {issues,mapped};
}
export function reuseGroupCast(preset:CharacterGroupCast,mapping:GroupCastMapping,actors:readonly ArrangementActor[],locked:readonly string[],options:GroupCastReuseOptions,current:GroupCastDraft):GroupCastDraft {
  if(!validGroupCast(preset))throw Error("人物编排方案无效。");
  const flags=["effects","commonTiming","scope","order","personalTiming","phaseRules","phaseTiming"] as const;
  if(!keys(options,[...flags,"phases","personalEffects"],[...flags,"phases"]) || flags.some(k=>typeof options[k]!=="boolean") || options.personalEffects!==undefined && typeof options.personalEffects!=="boolean" || !Array.isArray(options.phases) || new Set(options.phases).size!==options.phases.length || !options.phases.every(p=>STORY_MOTION_PHASES.includes(p)) || !(flags.some(k=>options[k] && (!(k==="phaseRules" || k==="phaseTiming") || options.phases.length>0)) || options.personalEffects && options.phases.length>0))throw Error("请至少选择一项取用内容，并检查个人阶段范围。");
  const checked=inspectGroupCastMapping(preset,mapping,actors,locked);if(checked.issues.length)throw Error(checked.issues[0]!.message);
  const phases:readonly StoryMotionPhase[]=options.phases;
  const roleSlots=checked.mapped.map(m=>m.actor.slot),slots=options.order?roleSlots:[...current.slots.filter(s=>roleSlots.includes(s)),...roleSlots.filter(s=>!current.slots.includes(s))];
  let recipe={...current.recipe,...(options.effects?{source:preset.recipe.source,rules:preset.recipe.rules}:{}),...(options.scope?{scope:preset.recipe.scope}:{})};
  if(options.commonTiming){const {timing:_timing,...base}=recipe;recipe=preset.recipe.timing?{...base,timing:preset.recipe.timing}:base;}
  if(!validateGroupPerformance(recipe))throw Error("组合后的共同规则无效，请调整取用内容。");
  const effects:Record<string,GroupActorEffect>={...current.effects};
  const timing:Record<string,GroupActorTiming>={...current.timing},overrides:Record<string,Partial<Record<StoryMotionPhase,StoryMotionPhaseMode>>>={...current.overrides};
  for(const {role,actor} of checked.mapped){
    const slot=actor.slot;
    if(options.personalEffects && phases.length){
      if(phases.length===4){if(role.effects)effects[slot]=clone(role.effects);else delete effects[slot];}
      else {
        const before=effects[slot],rules={...before?.rules};
        for(const phase of phases){
          if(!role.effects?.source && !role.effects?.rules?.[phase] && !before?.source)delete rules[phase];
          else rules[phase]=groupActorPhaseRule(recipe,role.effects,phase);
        }
        const {rules:_rules,trackRecipe:_single,trackRecipeStack:_stack,...plain}=before ?? {};
        const base=phases.includes('reaction')?{...plain,...(role.effects?.trackRecipe?{trackRecipe:clone(role.effects.trackRecipe)}:{}),...(role.effects?.trackRecipeStack?{trackRecipeStack:clone(role.effects.trackRecipeStack)}:{})}:before ?? {};
        const {rules:_baseRules,...rest}=base;const value={...rest,...(Object.keys(rules).length?{rules}:{})};
        if(Object.keys(value).length)effects[slot]=value;else delete effects[slot];
      }
    }
    if(effects[slot] && !validGroupActorEffect(effects[slot],recipe))throw Error(`人物${slot}的独立来源或阶段取用无效，请调整所选维度。`);
    const old=timing[slot] ?? {offset:0};let own:GroupActorTiming=old;
    if(options.personalTiming){const {speed:_speed,...base}=own;own={...base,offset:role.timing?.offset ?? 0,...(role.timing?.speed===undefined?{}:{speed:role.timing.speed})};}
    if(options.phaseTiming){const values={...own.phases};for(const phase of phases){const source=role.timing?.phases?.[phase];if(source)values[phase]=source;else delete values[phase];}const {phases:_phases,...base}=own;own=Object.keys(values).length?{...base,phases:values}:base;}
    if(!validGroupActorTiming(own))throw Error(`人物${slot}的个人节奏无效，请调整取用内容或当前参数。`);
    if(own.offset===0 && own.speed===undefined && !Object.keys(own.phases ?? {}).length)delete timing[slot];else timing[slot]=own;
    if(options.phaseRules){const value={...overrides[slot]};for(const phase of phases){const source=role.overrides?.[phase];if(source)value[phase]=source;else delete value[phase];}if(Object.keys(value).length)overrides[slot]=value;else delete overrides[slot];}
  }
  return {recipe,slots,overrides,timing,...(Object.keys(effects).length?{effects}:{})};
}
const FORMAT="world-studio/character-group-cast",MAX_BYTES=1024*1024;
export function exportGroupCasts(presets:readonly CharacterGroupCast[]):string {
  if(!validLibrary(presets) || !presets.length)throw Error("请选择有效的人物编排方案。");
  const text=JSON.stringify({format:FORMAT,version:1,presets},null,2);if(new TextEncoder().encode(text).length>MAX_BYTES)throw Error("方案文件超过1MiB，请减少单次导出数量。");return text;
}
export function importGroupCasts(text:string):readonly CharacterGroupCast[] {
  if(text.length>MAX_BYTES || new TextEncoder().encode(text).length>MAX_BYTES)throw Error("人物编排方案文件不能超过1MiB。");
  let value:unknown;try{value=JSON.parse(text.replace(/^\uFEFF/u,""));}catch{throw Error("文件不是有效的JSON人物编排方案。");}
  if(!keys(value,["format","version","presets"]) || value.format!==FORMAT || value.version!==1 || !validLibrary(value.presets) || !value.presets.length)throw Error("人物编排方案文件无效或版本不支持，尚未导入。");return clone(value.presets);
}
export function mergeGroupCasts(before:readonly CharacterGroupCast[],incoming:readonly CharacterGroupCast[],mode:"copy"|"replace"):readonly CharacterGroupCast[] {
  if(!validLibrary(before) || !validLibrary(incoming) || !["copy","replace"].includes(mode))throw Error("人物编排方案无效，尚未导入。");
  const result=[...before];for(const preset of incoming){const index=result.findIndex(p=>p.name===preset.name);if(mode==="replace" && index>=0){result[index]=preset;continue;}let title=preset.name,n=1;while(result.some(p=>p.name===title)){const suffix=`（导入${n++}）`;title=preset.name.slice(0,60-suffix.length)+suffix;}result.push({...preset,name:title});}
  if(!validLibrary(result))throw Error("导入后超过32份方案，请减少勾选或使用同名替换。");return clone(result);
}
