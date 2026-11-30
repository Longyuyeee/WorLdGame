import {copyCharacterFrameTiming,copyCharacterFrameGeometry} from "./character-pose-frame-reuse";
import {copyCharacterPoseTracks} from './character-pose-tracks';
import type { CanonicalProject, JsonObject } from "@world-studio/project-domain";
import { characterMotionComposition, storyMotionReactionSteps, storyMotionShape, type StoryMotion, type StoryMotionClip, type StoryMotionExitAfter, type StoryMotionPhase,type StoryMotionCurve } from "@world-studio/story-language";
import { validateMotionPreset } from "./motion-presets";
import { beginCharacterPhaseEditing, characterPhaseSource, copyCharacterPhase, emptyCharacterComposition, hasCharacterPhase, KEEP_CHARACTER_PHASES } from "./character-motion-phases";
import { setCharacterReactionSteps } from "./character-reaction-sequence";
import {copyCharacterPhaseAxisTiming} from './character-phase-axis-timing';

export interface CharacterMotionFragment { readonly name:string; readonly phase:StoryMotionPhase; readonly motion:StoryMotion; readonly delay:number; readonly exitAfter?:StoryMotionExitAfter; }
export type CharacterFragmentContent = "all" | "shape" | "rhythm" | "path-timing";
export type CharacterReactionPlacement = "replace" | "append" | number;
const still:StoryMotion={kind:"none",duration:700,strength:1,easing:"ease-in-out",repeat:1};
const bareClip=(m:StoryMotion):StoryMotionClip=>({kind:m.kind,duration:m.duration,strength:m.strength,easing:m.easing,repeat:m.repeat,...(m.shape?{shape:{...m.shape}}:{})});
export function extractCharacterMotionFragment(source:StoryMotion,phase:StoryMotionPhase,name:string,reactionIndex?:number):CharacterMotionFragment {
  const m=characterMotionComposition(source),c=m.composition;
  if(!hasCharacterPhase(m,phase))throw Error("当前阶段没有动作可保存，请先替换并选择动作。");
  let motion:StoryMotion=still;
  if(phase === "idle")motion={...bareClip(m),...(m.loop?{loop:true}:{})};
  else if(phase === "entrance")motion={...still,composition:{...emptyCharacterComposition(),entrance:c!.entrance!}};
  else if(phase === "exit")motion={...still,composition:{...emptyCharacterComposition(),exit:c!.exit!,exitAfter:"at-time",exitDelay:0}};
  else {
    const steps=storyMotionReactionSteps(m),chosen=reactionIndex === undefined?steps:steps[reactionIndex]?[steps[reactionIndex]!]:[];
    if(!chosen.length)throw Error("所选反应已不存在，请重新选择。");
    motion=setCharacterReactionSteps(still,chosen.map((step,index)=>({...step,delay:index === 0?0:step.delay})));
  }
  const result={name:name.trim(),phase,motion,delay:phase === "entrance"?c?.entranceDelay ?? 0:phase === "idle"?c?.idleDelay ?? 0:phase === "exit"?c?.exitDelay ?? 0:phase === "reaction" && reactionIndex === undefined?c?.reactionDelay ?? 0:0,...(phase === "exit"?{exitAfter:c?.exitAfter ?? "at-time" as const}:{})};
  if(!validateCharacterMotionFragment(result))throw Error("请填写1–60字的片段名称，并修正该阶段参数。");
  return JSON.parse(JSON.stringify(result)) as CharacterMotionFragment;
}
export function validateCharacterMotionFragment(value:unknown):value is CharacterMotionFragment {
  if(!value || typeof value !== "object" || Array.isArray(value))return false;
  const f=value as CharacterMotionFragment;
  if(Object.keys(f).filter(k=>k !== "exitAfter").sort().join(",") !== "delay,motion,name,phase" || !["entrance","idle","reaction","exit"].includes(f.phase) || !Number.isInteger(f.delay) || f.delay<0 || f.delay>(f.phase === "exit"?10000:5000) || (f.phase === "exit"?!["after-entry","after-idle","after-reaction","at-time"].includes(f.exitAfter ?? ""):f.exitAfter !== undefined) || !validateMotionPreset({name:f.name,target:"character",motion:f.motion}) || f.motion.handoff !== undefined || f.motion.phaseModes !== undefined || f.motion.portraitFade !== undefined || !hasCharacterPhase(f.motion,f.phase))return false;
  const c=f.motion.composition;
  if(f.phase !== "idle" && f.motion.kind !== "none" || f.phase !== "entrance" && c?.entrance || f.phase !== "reaction" && c?.reaction || f.phase !== "exit" && c?.exit)return false;
  return !c?.entranceDelay && c?.sequence !== "after-entry" && (f.phase === "exit" || c?.exitAfter === undefined && c?.exitDelay === undefined) && (f.phase === "idle" || !c?.idleDelay) && (f.phase === "reaction" || !c?.reactionDelay);
}
export function readCharacterMotionFragments(project:CanonicalProject):readonly CharacterMotionFragment[] {
  const data=project.ui.preservedFields?.motionFragments;
  if(data === undefined)return [];
  if(!Array.isArray(data) || data.length>64 || !data.every(validateCharacterMotionFragment) || new Set(data.map(f=>f.name)).size !== data.length)throw Error("动作片段库无效，请保留工程并修正；当前剧情不受影响。");
  return data;
}
export function writeCharacterMotionFragments(project:CanonicalProject,fragments:readonly CharacterMotionFragment[]):CanonicalProject {
  if(fragments.length>64 || !fragments.every(validateCharacterMotionFragment) || new Set(fragments.map(f=>f.name)).size !== fragments.length)throw Error("最多保存64个不同名称的有效动作片段。");
  return {...project,ui:{...project.ui,preservedFields:{...project.ui.preservedFields,motionFragments:JSON.parse(JSON.stringify(fragments)) as JsonObject[]}}};
}
function copyPathTiming<T extends StoryMotionCurve>(target:T|undefined,source:StoryMotionCurve|undefined):T {
  if(!target || !source)throw Error("仅路径用时需要来源和目标都已启用路径。");
  if((target.via?.length ?? 0) !== (source.via?.length ?? 0))throw Error("路径段数不同，不能单独套用用时；请先调整为相同段数，或套用全部参数。");
  return {...target,time:source.time ?? 1,hold:source.hold ?? 0,easing:source.easing ?? "linear",...(target.via?{via:target.via.map((node,i)=>{const s=source.via![i]!;return {...node,time:s.time,hold:s.hold,easing:s.easing ?? "linear"};})}:{})};
}
const tuneClip=(target:StoryMotionClip,source:StoryMotionClip,content:CharacterFragmentContent):StoryMotionClip=>{
  const {envelope:_source,tracks:_sourceTracks,timing:_sourceTiming,...sourceShape}=storyMotionShape(source),{envelope:_target,tracks:_targetTracks,...targetShape}=storyMotionShape(target);
  const tracks=copyCharacterPoseTracks(target,source,new Set(content==='shape'?['position','rotation','scale']:content==='rhythm'?['envelope']:[]));
  const envelope=content === "shape"?copyCharacterFrameGeometry(target,source,new Set(["position","rotation","scale"])):content === "rhythm"?copyCharacterFrameTiming(target,source):target.shape?.envelope;
  return content === "shape"?{...target,shape:{...sourceShape,...(target.shape?.timing?{timing:target.shape.timing}:{}),...(envelope?{envelope}:{}),...(tracks?{tracks}:{})}}:content === "path-timing"?{...target,shape:{...target.shape!,path:copyPathTiming(target.shape?.path,source.shape?.path)}}:{...target,duration:source.duration,easing:source.easing,repeat:source.repeat,...(target.shape || source.shape?.envelope || tracks?{shape:{...targetShape,...(envelope?{envelope}:{}),...(tracks?{tracks}:{})}}:{})};
};
export function applyCharacterMotionFragment(current:StoryMotion,fragment:CharacterMotionFragment,content:CharacterFragmentContent="all",placement:CharacterReactionPlacement="replace",previous?:StoryMotion,appendDelay=200):StoryMotion {
  if(!validateCharacterMotionFragment(fragment))throw Error("片段参数无效，当前草稿保留。");
  let draft=beginCharacterPhaseEditing(current);
  if(current.handoff !== "phases")draft={...draft,phaseModes:KEEP_CHARACTER_PHASES};
  const targetSource=characterPhaseSource(current,previous,fragment.phase),target=targetSource?characterMotionComposition(targetSource):undefined,source=fragment.motion,phase=fragment.phase;
  if(content !== "all" && !hasCharacterPhase(target,phase))throw Error("目标阶段还没有动作，请先套用全部参数，再按姿态或节奏细调。");
  if(phase === "reaction") {
    const old=target?storyMotionReactionSteps(target):[],incoming=storyMotionReactionSteps(source);
    let steps=incoming;
    if(placement === "append") {
      if(content !== "all")throw Error("追加反应需要套用全部参数。");
      if(!Number.isInteger(appendDelay) || appendDelay<0 || appendDelay>5000)throw Error("追加段前间隔应为0–5000ms的整数。");
      steps=[...old,...incoming.map((step,index)=>({...step,delay:index === 0 && old.length?appendDelay:step.delay}))];
    } else if(typeof placement === "number") {
      if(!old[placement] || incoming.length !== 1)throw Error("替换指定位置需要一个单段片段和仍存在的目标反应。");
      steps=old.map((step,index)=>index === placement?{...step,clip:content === "all"?incoming[0]!.clip:tuneClip(step.clip,incoming[0]!.clip,content)}:step);
    } else if(content !== "all") {
      if(old.length !== incoming.length)throw Error("只套用姿态或节奏时，整组段数需相同；也可选择替换指定一段。");
      steps=old.map((step,index)=>({clip:tuneClip(step.clip,incoming[index]!.clip,content),delay:content === "rhythm" && index>0?incoming[index]!.delay:step.delay}));
    }
    if(steps.length>6)throw Error("最多六段反应，请先删除部分段落。");
    draft=setCharacterReactionSteps(draft,steps);
    const delay=placement === "replace" && (content === "all" || content === "rhythm")?fragment.delay:target?.composition?.reactionDelay ?? 0;
    draft={...draft,composition:{...draft.composition!,reactionDelay:delay}};
  } else if(content === "all") {
    draft=copyCharacterPhase(draft,source,phase);
    if(phase === "entrance" && fragment.delay)draft={...draft,composition:{...draft.composition!,entranceDelay:fragment.delay}};
    if(phase === "idle")draft={...draft,composition:{...emptyCharacterComposition(),...draft.composition,idleDelay:fragment.delay}};
    if(phase === "exit")draft={...draft,composition:{...draft.composition!,exitAfter:fragment.exitAfter!,exitDelay:fragment.delay}};
  }
  else {
    draft=copyCharacterPhase(draft,target!,phase);
    if(phase === "idle") {
      const tuned=tuneClip(bareClip(target!),bareClip(source),content);
      draft={...draft,...tuned,...(content === "rhythm"?{loop:!!source.loop,composition:{...emptyCharacterComposition(),...draft.composition,idleDelay:fragment.delay}}:{})};
    } else if(phase === "entrance")draft={...draft,composition:{...draft.composition!,entrance:tuneClip(target!.composition!.entrance!,source.composition!.entrance!,content),...(content === "rhythm"?{entranceDelay:fragment.delay}:{})}};
    else {
      const e=source.composition!.exit!,old=target!.composition!.exit!;
      const {unit:_unit,pivotX:_x,pivotY:_y,path:_path,...base}=old;
      draft={...draft,composition:{...draft.composition!,exit:content === "path-timing"?{...old,path:copyPathTiming(old.path,e.path)}:content === "shape"?{...base,direction:e.direction,distance:e.distance,scale:e.scale,strength:e.strength,...(e.unit === undefined?{}:{unit:e.unit}),...(e.pivotX === undefined?{}:{pivotX:e.pivotX,pivotY:e.pivotY!}),...(e.path?{path:{...e.path}}:{})}:{...old,duration:e.duration,easing:e.easing},...(content === "rhythm"?{exitAfter:fragment.exitAfter!,exitDelay:fragment.delay}:{})}};
    }
  }
  if(content==='rhythm'&&phase!=='reaction')draft=copyCharacterPhaseAxisTiming(draft,source,phase);
  draft={...draft,phaseModes:{...draft.phaseModes!,[phase]:"replace"}};
  if(!validateMotionPreset({name:"片段草稿",target:"character",motion:draft}))throw Error("片段组合后的时长或阶段参数无效，请调整后再套用。");
  return draft;
}
export function exportCharacterMotionFragment(fragment:CharacterMotionFragment):string {
  if(!validateCharacterMotionFragment(fragment))throw Error("片段无效，请先修正参数。");
  return JSON.stringify({format:"world-character-motion-fragment",schemaVersion:1,fragment},null,2);
}
export function importCharacterMotionFragment(text:string):CharacterMotionFragment {
  if(new TextEncoder().encode(text).length>65536)throw Error("动作片段配置最大64KB。");
  let data:unknown;try{data=JSON.parse(text);}catch{throw Error("无法读取动作片段配置。");}
  if(!data || typeof data !== "object" || Object.keys(data).sort().join(",") !== "format,fragment,schemaVersion")throw Error("请选择有效的动作片段配置。");
  const d=data as {format:unknown;schemaVersion:unknown;fragment:unknown};
  if(d.format !== "world-character-motion-fragment" || d.schemaVersion !== 1 || !validateCharacterMotionFragment(d.fragment))throw Error("动作片段格式或参数无效，当前草稿保留。");
  return d.fragment;
}
