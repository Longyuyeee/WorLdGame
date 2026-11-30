import {useState} from "react";
import {STORY_MOTION_PHASES,type StoryMotionPhase} from "@world-studio/story-language";
import {CHARACTER_PHASE_LABELS} from "./character-motion-phases";
import type {GroupActorTiming,GroupPhaseTiming,GroupPerformanceTiming} from "./character-group-timing";

export function GroupActorPhaseTimingEditor({slot,value,shared,replacePhases,onChange}:{slot:string;value:GroupActorTiming;shared:GroupPerformanceTiming;replacePhases:readonly StoryMotionPhase[];onChange:(v:GroupActorTiming)=>void}) {
  const [phase,setPhase]=useState<StoryMotionPhase>(()=>STORY_MOTION_PHASES.find(p=>value.phases?.[p]) ?? "reaction"),own=value.phases?.[phase] ?? {},enabled=shared.phases.includes(phase) && replacePhases.includes(phase);
  const edit=(patch:GroupPhaseTiming)=>Object.keys(patch).length?onChange({...value,phases:{...value.phases,[phase]:patch}}):reset();
  const reset=()=>{const phases={...value.phases};delete phases[phase];const {phases:_old,...base}=value;onChange(Object.keys(phases).length?{...base,phases}:base);};
  return <details className="group-time-phase-details"><summary>分别调整入场、持续、反应与退场{value.phases && Object.keys(value.phases).length?` · ${Object.keys(value.phases).length}阶段自定`:""}</summary>
    <label>调整阶段<select aria-label={`${slot}个人节奏阶段`} value={phase} onChange={e=>setPhase(e.target.value as StoryMotionPhase)}>{STORY_MOTION_PHASES.map(p=><option key={p} value={p}>{CHARACTER_PHASE_LABELS[p]}{value.phases?.[p]?" · 自定":" · 跟随"}</option>)}</select></label>
    {!enabled && <p role="note">此阶段未参与共同节奏调整，或正在保留／取消。个人参数会保留，启用替换并勾选该阶段后生效。</p>}
    <fieldset disabled={!enabled}><legend>{CHARACTER_PHASE_LABELS[phase]}的个人节奏</legend><label className="group-phase-speed-mode">阶段速度<select aria-label={`${slot}${CHARACTER_PHASE_LABELS[phase]}速度方式`} value={own.speed===undefined?"inherit":"custom"} onChange={e=>{const {speed:_speed,...base}=own;edit(e.target.value==="inherit"?base:{...base,speed:value.speed ?? shared.speed});}}><option value="inherit">跟随此人速度（{Number.isFinite(value.speed ?? shared.speed)?value.speed ?? shared.speed:"待填"}%）</option><option value="custom">单独设置本阶段速度</option></select></label>
    {own.speed!==undefined && <label>阶段速度（%）<input aria-label={`${slot}${CHARACTER_PHASE_LABELS[phase]}播放速度`} type="number" min={25} max={400} step={5} value={Number.isFinite(own.speed)?own.speed:""} onChange={e=>edit({...own,speed:e.target.value===""?NaN:Number(e.target.value)})}/></label>}
    <label>阶段额外偏移（毫秒）<input aria-label={`${slot}${CHARACTER_PHASE_LABELS[phase]}额外偏移`} type="number" min={-5000} max={5000} step={50} value={Number.isFinite(own.offset ?? 0)?own.offset ?? 0:""} onChange={e=>edit({...own,offset:e.target.value===""?NaN:Number(e.target.value)})}/></label></fieldset>
    <small>阶段速度覆盖此人速度；阶段偏移叠加个人偏移与错峰。依赖阶段只计一次等待；无法提前到参考阶段之前时，会提示调整。</small><button type="button" disabled={!value.phases?.[phase]} onClick={reset}>还原此阶段节奏</button>
  </details>;
}
