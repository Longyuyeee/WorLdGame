import type {CanonicalProject,JsonObject} from "@world-studio/project-domain";
import type {StoryStatement} from "@world-studio/story-core";
import {STORY_MOTION_PHASES,inspectDirectiveArguments,readStoryMotion} from "@world-studio/story-language";
import {arrangementActors} from "./character-arrangement";
import {validGroupActorEffect,validateGroupPerformance,type GroupActorEffects,type CharacterGroupPerformance,type GroupActorBaseline,type GroupActorOverrides} from "./character-group-performance";
import {validGroupActorTiming,type GroupActorTimings} from "./character-group-timing";
import {lineCharacterMotionReset,precedingCharacterMotion,selectedObjectMotion,validateMotionPreset} from "./motion-presets";
import {activeSourceSession,hasPendingDraft,reduceStudioSession,type StudioSession,type StudioAction} from "./studio-session";
import {projectCanonicalWithStory} from "./canonical-project-adapter";

/** Authoring data only. Native cues remain the sole player authority. */
export interface CharacterGroupEdit {
  readonly version:1;
  readonly sceneId:string;
  readonly statementId:string;
  readonly recipe:CharacterGroupPerformance;
  readonly actors:readonly GroupActorBaseline[];
  readonly overrides:GroupActorOverrides;
  readonly timing:GroupActorTimings;
  readonly effects?:GroupActorEffects;
  readonly signature:string;
}
const object=(v:unknown):v is Record<string,unknown>=>!!v && typeof v === "object" && !Array.isArray(v);
const fields=(v:unknown,names:readonly string[],optional:readonly string[]=[])=>object(v) && Object.keys(v).every(k=>names.includes(k) || optional.includes(k)) && names.every(k=>Object.hasOwn(v,k));
const id=(v:unknown):v is string=>typeof v === "string" && v.length>0 && v.length<=256;
function validEdit(value:unknown):value is CharacterGroupEdit {
  if(!fields(value,["version","sceneId","statementId","recipe","actors","overrides","timing","signature"],["effects"]))return false;
  const v=value as CharacterGroupEdit;
  if(v.version!==1 || !id(v.sceneId) || !id(v.statementId) || !validateGroupPerformance(v.recipe) || typeof v.signature!=="string" || v.signature.length>131072 || !Array.isArray(v.actors) || !v.actors.length || v.actors.length>24 || new Set(v.actors.map(a=>a?.slot)).size!==v.actors.length)return false;
  const motion=(m:unknown)=>m===null || validateMotionPreset({name:"本句原演出",target:"character",motion:m});
  if(!v.actors.every(a=>fields(a,["slot","assetId","current","previous"]) && id(a.slot) && id(a.assetId) && motion(a.current) && motion(a.previous)))return false;
  const slots=v.actors.map(a=>a.slot);
  if(v.effects!==undefined && (!object(v.effects) || !Object.entries(v.effects).every(([s,e])=>slots.includes(s) && validGroupActorEffect(e,v.recipe))))return false;
  return object(v.overrides) && Object.entries(v.overrides).every(([s,r])=>slots.includes(s) && object(r) && Object.entries(r).every(([p,m])=>(STORY_MOTION_PHASES as readonly string[]).includes(p) && ["keep","replace","cancel"].includes(String(m)))) && object(v.timing) && Object.entries(v.timing).every(([s,t])=>slots.includes(s) && validGroupActorTiming(t));
}
export function readGroupEdits(project:CanonicalProject):readonly CharacterGroupEdit[] {
  const values=project.ui.preservedFields?.characterGroupEdits;
  if(values===undefined)return [];
  if(!Array.isArray(values) || values.length>4096 || !values.every(validEdit))throw Error("本句多人编排记录无效，请保留工程并修正。");
  return values;
}
export function groupEditBaselines(project:CanonicalProject,rows:readonly StoryStatement[],line:string,slots:readonly string[],original:readonly GroupActorBaseline[]=[]):readonly GroupActorBaseline[] {
  const actors=arrangementActors(project,rows,line);
  return slots.map(slot=>{const a=actors.find(a=>a.slot===slot);if(!a)throw Error(`人物${slot}已离场，请重新选择。`);return original.find(b=>b.slot===slot && b.assetId===a.assetId) ?? {slot,assetId:a.assetId,current:selectedObjectMotion(rows,line,"character",slot) ?? null,previous:precedingCharacterMotion(rows,line,slot) ?? null};});
}
export function groupEditSignature(project:CanonicalProject,rows:readonly StoryStatement[],line:string,actors:readonly GroupActorBaseline[]):string {
  const active=arrangementActors(project,rows,line);
  return JSON.stringify(actors.map(a=>{const reset=lineCharacterMotionReset(rows,line,a.slot),p=reset?inspectDirectiveArguments(reset.summary).parameters:undefined;return {slot:a.slot,assetId:active.find(b=>b.slot===a.slot)?.assetId ?? null,current:selectedObjectMotion(rows,line,"character",a.slot) ?? null,previous:precedingCharacterMotion(rows,line,a.slot) ?? null,reset:reset && p?{id:reset.id,motion:readStoryMotion("show",p.action ?? "show",p) ?? null}:null};}));
}
/** Exact native motion/identity match prevents replaying an old recipe over manual edits. */
export function findGroupEdit(project:CanonicalProject,rows:readonly StoryStatement[],sceneId:string,line:string):CharacterGroupEdit|undefined {
  if(!rows.some(r=>r.id===line && (r.kind==="dialogue" || r.kind==="narration")))return;
  return [...readGroupEdits(project)].reverse().find(e=>e.sceneId===sceneId && e.statementId===line && e.signature===groupEditSignature(project,rows,line,e.actors));
}
export function writeGroupEdit(project:CanonicalProject,edit:CharacterGroupEdit):CanonicalProject {
  if(!validEdit(edit))throw Error("本句多人编排参数无效，演出尚未应用。");
  // Keep eight source-matched versions per line, so ordinary source undo/redo can
  // recover its matching authoring recipe without making metadata a player cue.
  const previous=readGroupEdits(project).filter(e=>!(e.sceneId===edit.sceneId && e.statementId===edit.statementId && e.signature===edit.signature));
  const same=previous.filter(e=>e.sceneId===edit.sceneId && e.statementId===edit.statementId).slice(-7);
  let values=[...previous.filter(e=>e.sceneId!==edit.sceneId || e.statementId!==edit.statementId),...same,edit];
  if(values.length>4096){
    const latest=new Set<CharacterGroupEdit>(),seen=new Set<string>();
    for(const e of [...values].reverse()){const key=JSON.stringify([e.sceneId,e.statementId]);if(!seen.has(key)){seen.add(key);latest.add(e);}}
    if(latest.size>4096)throw Error("本句编排记录已满（4096处），本次未应用，请保留当前草稿。");
    let excess=values.length-4096;values=values.filter(e=>{if(excess>0 && !latest.has(e)){excess--;return false;}return true;});
  }
  return {...project,ui:{...project.ui,preservedFields:{...project.ui.preservedFields,characterGroupEdits:JSON.parse(JSON.stringify(values)) as JsonObject[]}}};
}
export function commitGroupEdit(project:CanonicalProject,session:StudioSession,action:Extract<StudioAction,{type:"p0-batch"}>):{project:CanonicalProject;session:StudioSession} {
  const edit=action.groupPerformanceEdit;
  if(!edit || edit.sceneId!==session.activeSceneId || edit.statementId!==(action.selectedStatementId ?? session.selectedStatementId))throw Error("本句编排位置已变化，请重新打开编辑。");
  if(!validEdit(edit))throw Error("本句多人编排参数无效，演出尚未应用。");
  const next=reduceStudioSession(session,action);
  if(next.notice.tone==="error" || hasPendingDraft(next))throw Error(next.notice.detail);
  if(activeSourceSession(next).revision===activeSourceSession(session).revision)throw Error("本次没有可应用的剧情修改。");
  const canonical=projectCanonicalWithStory(project,next.project),rows=next.project.scenes.find(s=>s.id===edit.sceneId)!.statements;
  if(edit.signature!==groupEditSignature(canonical,rows,edit.statementId,edit.actors))throw Error("本句编排与剧情结果不一致，修改尚未应用。");
  return {session:next,project:writeGroupEdit(canonical,edit)};
}
