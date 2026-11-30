import type {StoryMotion, StoryMotionPhase, StoryMotionPhaseMode} from "@world-studio/story-language";
import {applyGroupPerformanceTiming, groupTimingTracks, type GroupActorTiming, type GroupPerformanceTiming} from "./character-group-timing";

/** Keep the unscaled source: a second edit must never scale an already scaled clip. */
export interface GroupTimingSource {
  readonly motion:StoryMotion;
  readonly modes:Readonly<Record<StoryMotionPhase,StoryMotionPhaseMode>>;
  readonly rank:number;
}
export type GroupTrackEdit={readonly kind:"start"|"duration";readonly value:number;readonly follow?:boolean};
export function editGroupTimingTrack(source:GroupTimingSource, shared:GroupPerformanceTiming, personal:GroupActorTiming|undefined, phase:StoryMotionPhase, edit:GroupTrackEdit) {
  if(source.modes[phase]!=="replace" || !shared.phases.includes(phase))throw Error("先将此阶段设为替换，并勾选参与节奏调整。保留和取消的阶段不能拖动。");
  if(!Number.isInteger(edit.value) || edit.value<0 || edit.kind==="duration" && edit.value===0)throw Error("起点需为非负整数，时长需大于0ms。");
  const own=personal ?? {offset:0};
  const plan=(value:GroupActorTiming)=>groupTimingTracks(applyGroupPerformanceTiming(source.motion,source.modes,shared,source.rank,value),source.modes);
  const current=plan(own).find(t=>t.phase===phase)!;
  if(!current.duration)throw Error("此阶段没有可编辑的动作。");
  if(edit.kind==="start") {
    const delta=edit.value-current.start!,affected=new Set<StoryMotionPhase>([phase]);
    const c=source.motion.composition;
    if(edit.follow!==false){
      if(phase==="entrance" && c?.sequence==="after-entry")for(const p of ["idle","reaction"] as const)if(source.modes[p]==="replace")affected.add(p);
      const anchor=c?.exitAfter==="after-entry"?"entrance":c?.exitAfter==="after-idle"?"idle":c?.exitAfter==="after-reaction" || c?.exitAfter===undefined && !!c?.reaction?"reaction":null;
      if(anchor && affected.has(anchor) && source.modes.exit==="replace")affected.add("exit");
    }
    const phases={...own.phases};
    for(const p of affected)if(shared.phases.includes(p))phases[p]={...phases[p],offset:(phases[p]?.offset ?? 0)+delta};
    const timing={...own,phases};
    const tracks=plan(timing);
    return {timing,tracks,actual:tracks.find(t=>t.phase===phase)!.start!,requested:edit.value};
  }
  // Native speed is an integer percentage. Search the small native domain so
  // repeats, reaction tail gaps and per-clip rounding agree with the player.
  const speed=own.phases?.[phase]?.speed ?? own.speed ?? shared.speed;
  const candidates=[];
  for(let next=25;next<=400;next++) {
    const timing={...own,phases:{...own.phases,[phase]:{...own.phases?.[phase],speed:next}}};
    try {const tracks=plan(timing),actual=tracks.find(t=>t.phase===phase)!.duration!;candidates.push({timing,tracks,actual,requested:edit.value,speed:next});}catch { /* Invalid native durations or dependent waits are not candidates. */ }
  }
  if(!candidates.length)throw Error("当前参数没有可用的阶段速度，请先检查数值设置。");
  const min=Math.min(...candidates.map(c=>c.actual)),max=Math.max(...candidates.map(c=>c.actual));
  if(edit.value<min || edit.value>max)throw Error(`此阶段当前可调整为${min}–${max}ms；速度为25–400%，每段动作需在100–5000ms内。`);
  candidates.sort((a,b)=>Math.abs(a.actual-edit.value)-Math.abs(b.actual-edit.value) || Math.abs(a.speed-speed)-Math.abs(b.speed-speed));
  return candidates[0]!;
}
