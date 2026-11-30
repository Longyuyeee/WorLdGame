import type {ReactionDraftPreview} from "./ReactionFragmentLibraryContext";
import {useEffect} from "react";
import { useMotionViewState } from "./motion-editing-view";
import { STORY_ENTRANCE_MOTIONS, STORY_LOOP_MOTIONS, STORY_REACTION_MOTIONS, storyMotionTimings, type StoryMotion, type StoryMotionClip, type StoryMotionComposition, type StoryMotionKind, type StoryMotionPhase } from "@world-studio/story-language";
import { MOTION_DETAILS } from "./motion-authoring";
import { CharacterExitSettings, defaultCharacterExit } from "./CharacterExitSettings";
import { CharacterMotionClipFields as ClipFields } from "./CharacterMotionClipFields";
import { CharacterReactionSequence } from "./CharacterReactionSequence";

const LABELS: Partial<Record<StoryMotionKind, string>> = { none: "不播放", "fade-in": "柔和入场", "rise-in": "轻步入场", breathe: "呼吸", sway: "摇摆", float: "浮动", pulse: "强调", shake: "轻颤", nod: "点头" };
const defaultClip = (kind: StoryMotionKind): StoryMotionClip => ({ kind, duration: 700, strength: 1, easing: "ease-in-out", repeat: 1 });
const finite = (value: number) => Number.isFinite(value) ? value : "";
const numeric = (value: string) => value === "" ? NaN : Number(value);

export type CharacterPhaseDirectTask='play'|'shape'|'path'|'pivot'|'timing';
export function CharacterMotionComposition({ directTask, motion, onChange, onReactionPreview,onCandidatePreview, onlyPhase, previous }: { directTask?:CharacterPhaseDirectTask|undefined;motion: StoryMotion; onChange: (motion: StoryMotion) => void; onReactionPreview?:((index:number|null)=>void)|undefined;onCandidatePreview?:ReactionDraftPreview|undefined; onlyPhase?:StoryMotionPhase|undefined;previous?:StoryMotion|undefined }) {
  const [selectedPhase, setPhase] = useMotionViewState<"entrance" | "idle" | "reaction" | "exit" | "timing">("composition-phase","idle");
  const [sequenceOpen,setSequenceOpen]=useMotionViewState("reaction-timeline-open",false);
  useEffect(()=>{if(motion.composition?.reactionTail?.length)setSequenceOpen(true);},[!!motion.composition?.reactionTail?.length]);
  const reactionOnly=motion.handoff === "reaction",phase=onlyPhase ?? (reactionOnly && selectedPhase !== "exit"?"reaction":selectedPhase);
  const c = motion.composition ?? (onlyPhase?{sequence:"together" as const,idleDelay:0,reactionDelay:0}:undefined);
  if (!c) return <section className="motion-composition-entry" aria-label="人物演出组合">
    <p>还想加入登场或人物反应？可以把多个阶段组合，再分别调整。</p>
    {STORY_REACTION_MOTIONS.includes(motion.kind) && <button type="button" onClick={()=>{const {shape:_shape,loop:_loop,...base}=motion;const reaction:StoryMotionClip={kind:motion.kind,duration:motion.duration,strength:motion.strength,easing:motion.easing,repeat:motion.repeat,...(motion.shape?{shape:motion.shape}:{})};onChange({...base,...defaultClip("none"),composition:{reaction,reactionTail:[{clip:defaultClip("nod"),delay:200}],sequence:"together",idleDelay:0,reactionDelay:0}});setPhase("reaction");}}>编排连续反应</button>}
    {motion.kind !== "fade-out" && <button type="button" onClick={() => {
      const clip: StoryMotionClip = { kind: motion.kind, duration: motion.duration, strength: motion.strength, easing: motion.easing, repeat: motion.repeat,...(motion.shape?{shape:motion.shape}:{}) };
      const entrance = STORY_ENTRANCE_MOTIONS.includes(motion.kind), reaction = STORY_REACTION_MOTIONS.includes(motion.kind);
      const composition: StoryMotionComposition = { ...(entrance ? { entrance: clip } : reaction ? { reaction: clip } : { entrance: defaultClip("fade-in") }), sequence: "after-entry", idleDelay: 0, reactionDelay: 0 };
      const {loop:_loop,shape:_shape,...base}=motion;
      onChange({ ...(entrance || reaction ? {...base,...defaultClip("none")} : motion), composition }); setPhase(entrance ? "entrance" : reaction ? "reaction" : "idle");
    }}>叠加入场与人物反应</button>}
    <button type="button" onClick={()=>{
      const clip:StoryMotionClip={kind:motion.kind,duration:motion.duration,strength:motion.strength,easing:motion.easing,repeat:motion.repeat,...(motion.shape?{shape:motion.shape}:{})};
      const entrance=STORY_ENTRANCE_MOTIONS.includes(motion.kind),reaction=STORY_REACTION_MOTIONS.includes(motion.kind),standaloneExit=motion.kind === "fade-out",{loop:_loop,shape:_shape,...base}=motion;
      onChange({...(entrance || reaction || standaloneExit?{...base,...defaultClip("none")}:motion),composition:{...(entrance?{entrance:clip}:reaction?{reaction:clip}:{}),sequence:"after-entry",idleDelay:0,reactionDelay:0,exit:{...defaultCharacterExit(),...(standaloneExit?{duration:clip.duration,strength:clip.strength,easing:clip.easing}:{})},exitAfter:reaction?"after-reaction":entrance?"after-entry":"at-time",exitDelay:entrance || reaction || standaloneExit?0:1000}});setPhase("exit");
    }}>{motion.kind === "fade-out"?"把退场加入组合":"编排退场"}</button>
  </section>;
  const edit = (patch: Partial<StoryMotionComposition>) => onChange({ ...motion, composition: { ...c, ...patch } });
  const editClip = (part: "entrance" | "reaction", value: StoryMotionClip | undefined) => {
    const next = { ...c }; if (value) next[part] = value; else delete next[part];
    if(part === "reaction" && !value)delete next.reactionTail;
    if (!next.entrance && !next.reaction && !next.exit) { const { composition: _old, ...base } = motion; onChange(base); }
    else onChange({ ...motion, composition: next });
  };
  const timing = storyMotionTimings(motion);
  const selectedClip = phase === "entrance" ? c.entrance : c.reaction;
  const clipPrefix = phase === "entrance" ? "入场" : "人物反应";
  return <section className="motion-composition-settings" aria-label="人物演出组合">
    {!onlyPhase && <nav className="motion-composition-nav" aria-label="人物演出阶段">{([["entrance", "入场"], ["idle", "持续表现"], ["reaction", "人物反应"], ["exit","退场"], ["timing", "播放时序"]] as const).filter(([id])=>!reactionOnly || id === "reaction" || id === "exit").map(([id, label]) => <button key={id} type="button" aria-pressed={phase === id} onClick={() => setPhase(id)}>{label}</button>)}</nav>}
    {(phase === "entrance" || phase === "reaction" && !c.reactionTail?.length && !sequenceOpen) && <fieldset><legend>{clipPrefix}阶段</legend>
      <label>{clipPrefix}效果<select aria-label={`${clipPrefix}效果`} value={selectedClip?.kind ?? "none"} onChange={event => {
        const kind = event.target.value as StoryMotionKind;
        editClip(phase, kind === "none" ? undefined : { ...(selectedClip ?? defaultClip(kind)), kind, ...(phase === "entrance" ? { repeat: 1 } : {}) });
      }}>{!reactionOnly && <option value="none">不播放这一阶段</option>}{(phase === "entrance" ? STORY_ENTRANCE_MOTIONS : STORY_REACTION_MOTIONS).map(kind => <option key={kind} value={kind}>{LABELS[kind]}</option>)}</select></label>
      {selectedClip && <><p>{selectedClip.shape?.envelope?"已自定动作节奏关键帧；方向与幅度定义最大姿态。":selectedClip.shape?`已自定姿态幅度，播放节奏沿用${LABELS[selectedClip.kind] ?? "当前效果"}。`:MOTION_DETAILS[selectedClip.kind].description}</p><ClipFields key={clipPrefix} prefix={clipPrefix} clip={selectedClip} directTask={directTask==='timing'?'play':directTask} reaction={phase === "reaction"} onChange={value => editClip(phase, value)} /></>}
    </fieldset>}
    {phase === "reaction" && (c.reactionTail?.length || sequenceOpen)? <CharacterReactionSequence motion={motion} keepOne onChange={onChange} onPreview={onReactionPreview} onCandidatePreview={onCandidatePreview}/>:null}
    {phase === "reaction" && c.reaction && !c.reactionTail?.length && !sequenceOpen && <button type="button" onClick={()=>edit({reactionTail:[{clip:{kind:"shake",duration:300,strength:1,easing:"ease-in-out",repeat:2},delay:200}]})}>编排连续反应</button>}
    {phase === "reaction" && c.reaction && !c.reactionTail?.length && !sequenceOpen && <button type="button" onClick={()=>setSequenceOpen(true)}>直接编辑反应时间轨道</button>}
    {phase === "idle" && <fieldset><legend>持续表现</legend>
      <label>持续效果<select aria-label="持续效果" value={motion.kind} onChange={event => {
        const kind = event.target.value as StoryMotionKind, { loop: _old, shape:_shape, ...base } = motion;
        onChange({ ...base, ...(motion.kind === "none" ? { duration: 2400, strength: 1, repeat: 1 } : {}), kind, ...(kind !== "none" ? { loop: motion.kind === "none" ? true : !!motion.loop,...(motion.shape?{shape:motion.shape}:{}) } : {}) });
      }}><option value="none">静止，仅播放入场／反应</option>{STORY_LOOP_MOTIONS.map(kind => <option key={kind} value={kind}>{LABELS[kind]}</option>)}</select></label>
      {motion.kind !== "none" && <><ClipFields prefix="持续效果" clip={motion} directTask={directTask==='timing'?'play':directTask} reaction={!motion.loop} onChange={clip => {const {shape:_shape,...base}=motion;onChange({ ...base, ...clip });}} />
        {(!directTask||directTask==='play')&&<label className="motion-loop-check"><input aria-label="组合持续循环" type="checkbox" checked={!!motion.loop} onChange={event => { const { loop: _old, ...base } = motion; onChange({ ...base, ...(event.target.checked ? { loop: true } : {}) }); }} />持续循环，直到替换或停止</label>}</>}
    </fieldset>}
    {phase === "timing" && <fieldset><legend>各阶段何时开始</legend>
      <label>阶段播放顺序<select aria-label="人物组合播放顺序" value={c.sequence} onChange={event => edit({ sequence: event.target.value as StoryMotionComposition["sequence"] })}><option value="after-entry">入场结束后，接续持续表现与反应</option><option value="together">入场、持续表现与反应同时开始</option></select></label>
      {motion.kind !== "none" && <label>持续表现再延迟（毫秒）<input aria-label="持续效果开始延迟" type="number" min={0} max={5000} step={50} value={finite(c.idleDelay)} onChange={event => edit({ idleDelay: numeric(event.target.value) })} /></label>}
      {c.reaction && <label>人物反应再延迟（毫秒）<input aria-label="人物反应开始延迟" type="number" min={0} max={5000} step={50} value={finite(c.reactionDelay)} onChange={event => edit({ reactionDelay: numeric(event.target.value) })} /></label>}
      <small>延迟为0–5000ms；选择接续时，从入场结束算起。组合不会等待动画完成才允许翻页。</small>
    </fieldset>}
    {phase === "exit" && <CharacterExitSettings directTask={directTask?(directTask==='play'||directTask==='shape'?'look':directTask):undefined} motion={motion} onChange={onChange} previous={previous}/>}
    {(reactionOnly || onlyPhase === "reaction") && phase === "reaction" && !c.reactionTail?.length && !sequenceOpen && <label>新反应开始延迟（毫秒）<input aria-label="人物反应开始延迟" type="number" min={0} max={5000} step={50} value={finite(c.reactionDelay)} onChange={event=>edit({reactionDelay:numeric(event.target.value)})}/></label>}
    {onlyPhase === "idle" && (!directTask||directTask==='play') && <label>新持续表现开始延迟（毫秒）<input aria-label="持续效果开始延迟" type="number" min={0} max={5000} step={50} value={finite(c.idleDelay)} onChange={event=>edit({idleDelay:numeric(event.target.value)})}/></label>}
    {(onlyPhase === "entrance" || phase === "timing") && (!directTask||directTask==='play') && c.entrance && <label>入场开始延迟（毫秒）<input aria-label="入场开始延迟" type="number" min={0} max={5000} step={50} value={finite(c.entranceDelay ?? 0)} onChange={event=>edit({entranceDelay:numeric(event.target.value)})}/></label>}
    {!reactionOnly && !onlyPhase && <div className="motion-composition-plan" aria-label="人物组合时序摘要">
      {c.entrance && <span>入场 · {timing.entrance}–{timing.entrance+c.entrance.duration}ms</span>}
      {motion.kind !== "none" && <span>持续 · 从{timing.idle}ms{motion.loop ? "循环" : `播放${motion.repeat}次`}</span>}
      {c.reaction && <span>反应 · 从{timing.reaction}ms{c.reactionTail?.length?`接续${c.reactionTail.length+1}段`:`播放${c.reaction.repeat}次`}</span>}
      {c.exit && <span>退场 · {timing.exit}–{(timing.exit ?? 0)+c.exit.duration}ms</span>}
    </div>}
    {reactionOnly && c.exit && <small>退场 · 从{storyMotionTimings(motion,c.reactionDelay).exit}ms开始，持续{c.exit.duration}ms</small>}
    {!reactionOnly && !onlyPhase && <button type="button" onClick={() => { const { composition: _old, ...base } = motion; onChange(base); }}>只保留持续效果</button>}
  </section>;
}

