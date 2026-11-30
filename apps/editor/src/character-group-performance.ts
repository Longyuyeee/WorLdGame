import type {GroupTimingSource} from "./group-timing-track-edit";
import {validGroupTrackRecipeAssignment,type GroupTrackRecipeAssignment} from './group-track-recipe-settings';
import {validGroupTrackRecipeStack,type GroupTrackRecipeStack} from './group-track-recipe-stack-settings';
import type { CanonicalProject, JsonObject } from "@world-studio/project-domain";
import type { StoryStatement } from "@world-studio/story-core";
import { STORY_MOTION_PHASES, resolveStoryMotionHandoff, type P0BatchOperation, type StoryMotion, type StoryMotionPhase, type StoryMotionPhaseMode } from "@world-studio/story-language";
import { arrangementActors } from "./character-arrangement";
import { activeArrangementLocks, readCharacterArrangementLocks } from "./character-arrangement-locks";
import { applyCharacterMotionFragment, extractCharacterMotionFragment, validateCharacterMotionFragment, type CharacterMotionFragment } from "./character-motion-fragments";
import { applyCharacterFragmentSelection, CHARACTER_FRAGMENT_PARTS, type CharacterFragmentPart } from "./character-fragment-selection";
import { beginCharacterPhaseEditing, characterPhaseSource, hasCharacterPhase, KEEP_CHARACTER_PHASES, setCharacterPhaseMode } from "./character-motion-phases";
import { effectiveCharacterMotion, motionApplication, motionPreviewProject, precedingCharacterMotion, selectedObjectMotion, validateMotionPreset } from "./motion-presets";
import { applyGroupPerformanceTiming, groupTimingTracks, validGroupTiming, DEFAULT_GROUP_TIMING, type GroupPerformanceTiming, type GroupActorTimings, type GroupTimingTrack } from "./character-group-timing";

export interface GroupPhaseRule {
  readonly mode: StoryMotionPhaseMode;
  readonly content: "all" | "rhythm" | "shape" | "parts";
  readonly parts: readonly CharacterFragmentPart[];
  readonly fragment?: CharacterMotionFragment;
}
export interface CharacterGroupPerformance {
  readonly name: string;
  readonly source: StoryMotion;
  readonly rules: Readonly<Record<StoryMotionPhase, GroupPhaseRule>>;
  readonly scope: "keep" | "hold" | "line";
  readonly timing?: GroupPerformanceTiming;
}
export type GroupActorOverrides = Readonly<Record<string, Partial<Record<StoryMotionPhase, StoryMotionPhaseMode>>>>;
export interface GroupActorEffect {
  readonly trackRecipe?:GroupTrackRecipeAssignment;
  readonly trackRecipeStack?:GroupTrackRecipeStack;
  readonly source?:StoryMotion;
  readonly sourceName?:string;
  readonly rules?:Partial<Record<StoryMotionPhase,GroupPhaseRule>>;
}
export type GroupActorEffects=Readonly<Record<string,GroupActorEffect>>;
const still: StoryMotion = {kind:"none",duration:700,strength:1,easing:"ease-in-out",repeat:1};
export function groupPerformanceRules(source?:StoryMotion):CharacterGroupPerformance["rules"] {
  const stop=!!source && source.kind === "none" && !source.composition && (!source.handoff || source.handoff === "replace");
  return Object.fromEntries(STORY_MOTION_PHASES.map(phase=>[phase,{mode:stop?"cancel":source && characterPhaseSource(source,undefined,phase) && hasCharacterPhase(source,phase)?"replace":"keep",content:"all",parts:[]}])) as unknown as CharacterGroupPerformance["rules"];
}
/** Policies are applied against each actor's own cue and preceding performance. */
export function groupActorMotion(current:StoryMotion, previous:StoryMotion|undefined, recipe:CharacterGroupPerformance, overrides:Partial<Record<StoryMotionPhase,StoryMotionPhaseMode>>={}):StoryMotion {
  let result:StoryMotion={...still,handoff:"phases",phaseModes:KEEP_CHARACTER_PHASES};
  const local=beginCharacterPhaseEditing(current);
  const normalize=(fragment:CharacterMotionFragment):CharacterMotionFragment=>{
    const anchor=fragment.exitAfter,p=anchor === "after-entry"?"entrance":anchor === "after-idle"?"idle":anchor === "after-reaction"?"reaction":undefined;
    const requested=p?overrides[p] ?? recipe.rules[p].mode:undefined,mode=requested === "keep" && p?local.phaseModes![p]:requested;
    return p && mode === "cancel"?{...fragment,exitAfter:"at-time"}:fragment;
  };
  const copy=(fragment:CharacterMotionFragment)=>applyCharacterMotionFragment(result,normalize(fragment),"all");
  for(const phase of STORY_MOTION_PHASES){
    const rule=recipe.rules[phase],mode=overrides[phase] ?? rule.mode;
    if(mode === "keep")continue;
    if(mode === "cancel"){result=setCharacterPhaseMode(result,phase,"cancel");continue;}
    const source=normalize(rule.fragment ?? extractCharacterMotionFragment(recipe.source,phase,"共同演出来源"));
    if(rule.content === "all"){result=copy(source);continue;}
    // Resolve local partial copying first, then copy just that result phase into the patch.
    const local=rule.content === "parts"?applyCharacterFragmentSelection(current,source,{parts:rule.parts},previous):applyCharacterMotionFragment(current,source,rule.content,"replace",previous);
    const fragment=extractCharacterMotionFragment(local,phase,"共同演出结果");
    result=copy(fragment);
  }
  // Keeping means keeping the actor's current authored policy, not dropping a cue already on this line.
  for(const phase of STORY_MOTION_PHASES)if((overrides[phase] ?? recipe.rules[phase].mode) === "keep"){
    if(local.phaseModes![phase] === "replace")result=copy(extractCharacterMotionFragment(local,phase,"保留本句阶段"));
    else result=setCharacterPhaseMode(result,phase,local.phaseModes![phase]);
  }
  if(current.portraitFade !== undefined)result={...result,portraitFade:current.portraitFade};
  const mode=(p:StoryMotionPhase)=>overrides[p] ?? recipe.rules[p].mode;
  if(result.composition && result.phaseModes!.entrance === "replace")result={...result,composition:{...result.composition,sequence:mode("entrance") === "replace" && (mode("idle") === "replace" || mode("reaction") === "replace")?recipe.source.composition?.sequence ?? "together":local.composition?.sequence ?? "together"}};
  // Cancellation must win even when a later copied exit carries a cross-phase anchor.
  for(const phase of STORY_MOTION_PHASES)if(result.phaseModes![phase] === "cancel")result=setCharacterPhaseMode(result,phase,"cancel");
  if(!validateMotionPreset({name:"多人演出",target:"character",motion:result}))throw Error("组合后的演出参数无效，请检查阶段与时序。");
  return result;
}
function keys(value:unknown,allowed:readonly string[],required=allowed):boolean {
  return !!value && typeof value === "object" && !Array.isArray(value) && Object.keys(value).every(k=>allowed.includes(k)) && required.every(k=>Object.hasOwn(value,k));
}
export function validateGroupPerformance(value:unknown):value is CharacterGroupPerformance {
  if(!keys(value,["name","source","rules","scope","timing"],["name","source","rules","scope"]))return false;
  const p=value as CharacterGroupPerformance;
  if(p.timing !== undefined && !validGroupTiming(p.timing))return false;
  if(typeof p.name !== "string" || p.name !== p.name.trim() || !p.name.length || p.name.length>60 || !["keep","hold","line"].includes(p.scope) || !validateMotionPreset({name:p.name,target:"character",motion:p.source}) || !keys(p.rules,STORY_MOTION_PHASES))return false;
  return STORY_MOTION_PHASES.every(phase=>{const r=p.rules[phase];return keys(r,["mode","content","parts","fragment"],["mode","content","parts"]) && ["keep","replace","cancel"].includes(r.mode) && ["all","rhythm","shape","parts"].includes(r.content) && Array.isArray(r.parts) && r.parts.length<=Object.keys(CHARACTER_FRAGMENT_PARTS).length && new Set(r.parts).size===r.parts.length && r.parts.every(k=>Object.hasOwn(CHARACTER_FRAGMENT_PARTS,k)) && (r.fragment === undefined || validateCharacterMotionFragment(r.fragment) && r.fragment.phase === phase) && (r.mode !== "replace" || (r.fragment || characterPhaseSource(p.source,undefined,phase) && hasCharacterPhase(p.source,phase)) && (r.content !== "parts" || r.parts.length>0) && !(phase !== "reaction" && r.content === "parts" && r.parts.some(k=>["envelope","poses"].includes(k))) && !(phase === "exit" && r.content === "parts" && r.parts.includes("rotation")));});
}
/** Merge authoring sources before timing is applied. Never derive a source from baked output. */
export function groupActorRecipe(recipe:CharacterGroupPerformance,effect:GroupActorEffect|undefined):CharacterGroupPerformance {
  return effect?{...recipe,source:effect.source ?? recipe.source,rules:{...recipe.rules,...effect.rules}}:recipe;
}
export function validGroupActorEffect(value:unknown,recipe:CharacterGroupPerformance):value is GroupActorEffect {
  if(!keys(value,["source","sourceName","rules","trackRecipe","trackRecipeStack"],[]))return false;
  const v=value as GroupActorEffect;
  if(v.trackRecipe!==undefined && !validGroupTrackRecipeAssignment(v.trackRecipe))return false;
  if(v.trackRecipeStack!==undefined && !validGroupTrackRecipeStack(v.trackRecipeStack))return false;
  if(v.source!==undefined && !validateMotionPreset({name:"个人效果",target:"character",motion:v.source}))return false;
  if(v.sourceName!==undefined && (!v.source || typeof v.sourceName!=="string" || !v.sourceName.trim() || v.sourceName!==v.sourceName.trim() || v.sourceName.length>60))return false;
  if(v.rules!==undefined && !keys(v.rules,STORY_MOTION_PHASES,[]))return false;
  return validateGroupPerformance(groupActorRecipe(recipe,v));
}
/** Freeze one source phase when borrowing it without replacing other phases' sources. */
export function groupActorPhaseRule(recipe:CharacterGroupPerformance,effect:GroupActorEffect|undefined,phase:StoryMotionPhase):GroupPhaseRule {
  const own=groupActorRecipe(recipe,effect),rule=own.rules[phase];
  return {...rule,...(rule.fragment?{}:hasCharacterPhase(own.source,phase)?{fragment:extractCharacterMotionFragment(own.source,phase,effect?.sourceName ?? "阶段来源快照")}:{})};
}
export function readGroupPerformances(project:CanonicalProject):readonly CharacterGroupPerformance[] {
  const values=project.ui.preservedFields?.characterGroupPerformances;
  if(values === undefined)return [];
  if(!Array.isArray(values) || values.length>32 || !values.every(validateGroupPerformance) || new Set(values.map(p=>p.name)).size !== values.length)throw Error("多人演出方案库无效，请保留工程并修正。");
  return values;
}
export function writeGroupPerformances(project:CanonicalProject,values:readonly CharacterGroupPerformance[]):CanonicalProject {
  if(values.length>32 || !values.every(validateGroupPerformance) || new Set(values.map(p=>p.name)).size !== values.length)throw Error("最多保存32份不同名称、参数有效的多人演出方案。");
  return {...project,ui:{...project.ui,preservedFields:{...project.ui.preservedFields,characterGroupPerformances:JSON.parse(JSON.stringify(values)) as JsonObject[]}}};
}
/** Small virtual cue stream: native operations still go through the owner's single authoring transaction. */
export function groupPerformanceRows(statements:readonly StoryStatement[],operations:readonly P0BatchOperation[]):readonly StoryStatement[] {
  const rows=[...statements];
  for(const op of operations){
    if(op.kind === "delete"){const i=rows.findIndex(r=>r.id === op.statementId);if(i>=0)rows.splice(i,1);}
    if(op.kind === "update"){const i=rows.findIndex(r=>r.id === op.statementId),row=rows[i];if(row?.kind === "direction" && op.patch.argumentsRaw !== undefined)rows[i]={...row,summary:String(op.patch.argumentsRaw)};}
    if(op.kind === "insert" && op.node.kind === "directive")rows.splice(rows.findIndex(r=>r.id === op.afterId)+1,0,{kind:"direction",id:op.node.id!,command:op.node.command,summary:op.node.argumentsRaw});
  }
  return rows;
}
export interface GroupActorBaseline {readonly slot:string;readonly assetId:string;readonly current:StoryMotion|null;readonly previous:StoryMotion|null;}
export function groupPerformanceApplication(project:CanonicalProject,statements:readonly StoryStatement[],selectedId:string,sceneId:string,slots:readonly string[],recipe:CharacterGroupPerformance,overrides:GroupActorOverrides,createId:(prefix:string)=>string,actorTiming:GroupActorTimings={},baselines:readonly GroupActorBaseline[]=[],actorEffects:GroupActorEffects={}) {
  if(!validateGroupPerformance(recipe))throw Error("请检查共同效果、取用维度和阶段参数。");
  if(!slots.length || slots.length>24 || new Set(slots).size !== slots.length)throw Error("请选择1–24位不同人物。");
  const line=statements.find(r=>r.id === selectedId);
  if(line?.kind !== "narration" && line?.kind !== "dialogue")throw Error("请先选择一句对白或旁白。");
  const actors=arrangementActors(project,statements,selectedId),locked=activeArrangementLocks(readCharacterArrangementLocks(project),sceneId,actors);
  if(slots.some(s=>!actors.some(a=>a.slot === s) || locked.includes(s)))throw Error("选择包含已离场、替换或锁定的人物，请重新选择。");
  const operations:P0BatchOperation[]=[],results:{slot:string;motion:StoryMotion;effective:StoryMotion;changed:boolean;tracks:readonly GroupTimingTrack[];rank?:number;timingSource?:GroupTimingSource}[]=[];
  let rank=0;
  let rows=statements;
  for(const slot of slots){
    const baseline=baselines.find(b=>b.slot === slot && b.assetId === actors.find(a=>a.slot === slot)!.assetId);
    const previous=baseline?baseline.previous ?? undefined:precedingCharacterMotion(statements,selectedId,slot),own=baseline?baseline.current ?? undefined:selectedObjectMotion(statements,selectedId,"character",slot),current=own ?? {...still,handoff:"keep" as const};
    const restoringBaseline=!!baseline && JSON.stringify(selectedObjectMotion(statements,selectedId,"character",slot) ?? null)!==JSON.stringify(baseline.current);
    const effect=actorEffects[slot];if(effect && !validGroupActorEffect(effect,recipe))throw Error(`${actors.find(a=>a.slot===slot)!.label} · ${slot}：个人效果来源或阶段参数无效，请原地修正。`);
    const personalRecipe=groupActorRecipe(recipe,effect),rules=personalRecipe.rules,local=overrides[slot] ?? {},changed=restoringBaseline || STORY_MOTION_PHASES.some(p=>(local[p] ?? rules[p].mode) !== "keep") || recipe.scope !== "keep";
    const modes=Object.fromEntries(STORY_MOTION_PHASES.map(p=>[p,local[p] ?? rules[p].mode])) as Record<StoryMotionPhase,StoryMotionPhaseMode>;
    if(!changed){const effective=effectiveCharacterMotion(statements,selectedId,slot) ?? still;results.push({slot,motion:current,effective,changed:false,tracks:groupTimingTracks(current,modes)});continue;}
    const settings=recipe.timing ?? DEFAULT_GROUP_TIMING,hasTiming=settings.phases.some(p=>modes[p] === "replace"),at=rank;
    if(hasTiming)rank++;
    let motion:StoryMotion,source:StoryMotion,ops:readonly P0BatchOperation[];
    try{source=groupActorMotion(current,previous,personalRecipe,local);motion=source;if(recipe.timing || actorTiming[slot])motion=applyGroupPerformanceTiming(motion,modes,settings,at,actorTiming[slot]);ops=motionApplication(rows,selectedId,{name:recipe.name,target:"character",motion},slot,createId,sceneId,recipe.scope === "keep"?{}:{scope:recipe.scope});}catch(e){throw Error(`${actors.find(a=>a.slot === slot)!.label} · ${slot}：${(e as Error).message}`);}
    rows=groupPerformanceRows(rows,ops);operations.push(...ops);results.push({slot,motion,effective:resolveStoryMotionHandoff(previous,motion),changed:true,tracks:groupTimingTracks(motion,modes),timingSource:{motion:source,modes,rank:at},...(hasTiming?{rank:at}:{})});
  }
  return {operations,rows,results};
}
export function groupPerformancePreview(project:CanonicalProject,selectedId:string,rows:readonly StoryStatement[],slots:readonly string[],startAtResult=false):CanonicalProject|null {
  const base=motionPreviewProject(project,rows,selectedId,[],"character",slots[0]);if(!base)return null;
  const sceneId=base.manifest.entrySceneId,script=base.scripts[sceneId]!;
  const index=script.statements.findIndex(r=>r.id === selectedId),cues=[...script.statements.slice(0,index)];
  // One shared handoff boundary gives every actor the same clock. Audio cues are excluded by motionPreviewProject.
  let at=cues.length;while(at>0 && String(cues[at-1]!.id).startsWith("motion_cue_"))at--;
  if(!startAtResult && at<cues.length)cues.splice(at,0,{id:"group_preview_before",kind:"narration",textId:"group_preview_before_words",text:"切换前的演出。继续下一句，查看本次多人接续。"});
  const after=rows.slice(rows.findIndex(r=>r.id === selectedId)+1),resets:JsonObject[]=[];
  for(const row of after){if(row.kind !== "direction" || !row.id.startsWith("motion_reset_"))break;resets.push({...row} as JsonObject);}
  const tail=resets.length?[...resets,{id:"group_preview_after",kind:"narration",textId:"group_preview_after_words",text:"下一句：各人物按作用范围恢复。"}]:[];
  return {...base,scripts:{[sceneId]:{...script,statements:[...cues,script.statements[index]!,...tail,{id:"motion_preview_end",kind:"end",endingName:"多人演出预览结束"}]}}};
}
