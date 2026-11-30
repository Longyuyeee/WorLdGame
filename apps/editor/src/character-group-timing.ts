import { STORY_MOTION_PHASES, storyMotionReactionDuration, storyMotionTimings, type StoryMotion, type StoryMotionClip, type StoryMotionPhase, type StoryMotionPhaseMode } from "@world-studio/story-language";
import { validateMotionPreset } from "./motion-presets";
import { CHARACTER_PHASE_LABELS } from "./character-motion-phases";

export interface GroupPerformanceTiming {
  readonly speed:number;
  readonly stagger:number;
  readonly phases:readonly StoryMotionPhase[];
}
export interface GroupPhaseTiming {readonly offset?:number;readonly speed?:number;}
export interface GroupActorTiming {readonly offset:number;readonly speed?:number;readonly phases?:Partial<Record<StoryMotionPhase,GroupPhaseTiming>>;}
export type GroupActorTimings=Readonly<Record<string,GroupActorTiming>>;
export const DEFAULT_GROUP_TIMING:GroupPerformanceTiming={speed:100,stagger:0,phases:STORY_MOTION_PHASES};
const record=(v:unknown):v is Record<string,unknown>=>!!v && typeof v === "object" && !Array.isArray(v);
const integer=(v:unknown,min:number,max:number)=>typeof v === "number" && Number.isInteger(v) && v>=min && v<=max;
export function validGroupTiming(value:unknown):value is GroupPerformanceTiming {
  return record(value) && Object.keys(value).sort().join(",") === "phases,speed,stagger" && integer(value.speed,25,400) && integer(value.stagger,0,2000) && Array.isArray(value.phases) && value.phases.length<=4 && new Set(value.phases).size === value.phases.length && value.phases.every(p=>(STORY_MOTION_PHASES as readonly unknown[]).includes(p));
}
export function validGroupActorTiming(value:unknown):value is GroupActorTiming {
  return record(value) && Object.keys(value).every(k=>["offset","speed","phases"].includes(k)) && integer(value.offset,-5000,5000) && (value.speed === undefined || integer(value.speed,25,400)) && (value.phases === undefined || record(value.phases) && Object.entries(value.phases).every(([p,v])=>(STORY_MOTION_PHASES as readonly string[]).includes(p) && record(v) && Object.keys(v).every(k=>["offset","speed"].includes(k)) && (v.offset === undefined || integer(v.offset,-5000,5000)) && (v.speed === undefined || integer(v.speed,25,400))));
}
/** Offsets address phase starts, so shared dependency delays are added only once. */
export function applyGroupPerformanceTiming(motion:StoryMotion,modes:Readonly<Record<StoryMotionPhase,StoryMotionPhaseMode>>,settings:GroupPerformanceTiming,rank:number,personal:GroupActorTiming={offset:0}):StoryMotion {
  if(!validGroupTiming(settings) || !validGroupActorTiming(personal) || !Number.isInteger(rank) || rank<0 || rank>23)throw Error("请检查节奏：速度25–400%，错峰0–2000ms，个人偏移−5000–5000ms。");
  const chosen=(p:StoryMotionPhase)=>settings.phases.includes(p) && modes[p] === "replace";
  const speed=(p:StoryMotionPhase)=>personal.phases?.[p]?.speed ?? personal.speed ?? settings.speed,offset=(p:StoryMotionPhase)=>settings.stagger*rank+personal.offset+(personal.phases?.[p]?.offset ?? 0);
  if(!STORY_MOTION_PHASES.some(chosen) || STORY_MOTION_PHASES.every(p=>!chosen(p) || speed(p) === 100 && offset(p) === 0))return motion;
  const duration=(value:number,phase:StoryMotionPhase)=>{const n=Math.round(value*100/speed(phase));if(n<100 || n>5000)throw Error(`${CHARACTER_PHASE_LABELS[phase]}调整后时长${n}ms，需在100–5000ms内；请调整速度或来源时长。`);return n;};
  const clip=<T extends StoryMotionClip>(value:T,phase:StoryMotionPhase):T=>({...value,duration:duration(value.duration,phase)});
  let result=motion,c={sequence:"together" as const,idleDelay:0,reactionDelay:0,...motion.composition};
  if(chosen("entrance") && c.entrance)c={...c,entrance:clip(c.entrance,"entrance")};
  if(chosen("idle") && motion.kind !== "none")result={...result,duration:duration(motion.duration,"idle")};
  if(chosen("reaction") && c.reaction)c={...c,reaction:clip(c.reaction,"reaction"),...(c.reactionTail?{reactionTail:c.reactionTail.map(s=>({...s,clip:clip(s.clip,"reaction"),delay:Math.round(s.delay*100/speed("reaction"))}))}:{})};
  if(chosen("exit") && c.exit)c={...c,exit:{...c.exit,duration:duration(c.exit.duration,"exit")}};
  const hasEntry=!!c.entrance && motion.phaseModes?.entrance === "replace",entryShift=chosen("entrance")?offset("entrance"):0;
  const dependency=c.sequence === "after-entry" && hasEntry?entryShift:0;
  const idleShift=chosen("idle")?offset("idle"):dependency,reactionShift=chosen("reaction")?offset("reaction"):dependency;
  const delay=(value:number,phase:StoryMotionPhase)=>{const max=phase === "exit"?10000:5000;if(value<0 || value>max || !Number.isInteger(value))throw Error(`${CHARACTER_PHASE_LABELS[phase]}调整后等待${value}ms，需在0–${max}ms内；请调整顺序、错峰或个人偏移。`);return value;};
  if(chosen("entrance"))c={...c,entranceDelay:delay((c.entranceDelay ?? 0)+entryShift,"entrance")};
  if(chosen("idle"))c={...c,idleDelay:delay(c.idleDelay+idleShift-dependency,"idle")};
  if(chosen("reaction"))c={...c,reactionDelay:delay(c.reactionDelay+reactionShift-dependency,"reaction")};
  if(chosen("exit") && c.exit){
    const anchor=c.exitAfter === "after-entry"?entryShift:c.exitAfter === "after-idle"?idleShift:c.exitAfter === "after-reaction"?reactionShift:0;
    c={...c,exitDelay:delay((c.exitDelay ?? 0)+offset("exit")-anchor,"exit")};
  }
  result={...result,composition:c};
  if(!validateMotionPreset({name:"多人时间编排",target:"character",motion:result}))throw Error("时间编排后的反应间隔、时长或阶段引用无效，请调整速度和错峰。");
  return result;
}
export interface GroupTimingTrack {readonly phase:StoryMotionPhase;readonly mode:StoryMotionPhaseMode;readonly start?:number;readonly duration?:number;readonly loop?:boolean;}
export function groupTimingTracks(motion:StoryMotion,modes:Readonly<Record<StoryMotionPhase,StoryMotionPhaseMode>>):readonly GroupTimingTrack[] {
  const t=storyMotionTimings(motion),c=motion.composition;
  return STORY_MOTION_PHASES.map(phase=>{
    const mode=modes[phase];if(mode !== "replace")return {phase,mode};
    const duration=phase === "idle"?motion.duration*motion.repeat:phase === "reaction"?storyMotionReactionDuration(motion):phase === "entrance"?c?.entrance?.duration:c?.exit?.duration;
    return {phase,mode,start:t[phase] ?? 0,duration:duration ?? 0,...(phase === "idle" && motion.loop?{duration:motion.duration,loop:true}:{})};
  });
}
