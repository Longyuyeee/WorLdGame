import type {ReactionDraftPreview} from "./ReactionFragmentLibraryContext";
import { MotionViewScope } from "./motion-editing-view";
import { characterMotionComposition, STORY_MOTION_PHASES, storyMotionReactionSteps, type StoryMotion, type StoryMotionPhase, type StoryMotionPhaseMode } from "@world-studio/story-language";
import { CharacterMotionComposition } from "./CharacterMotionComposition";
import { beginCharacterPhaseEditing, CHARACTER_PHASE_LABELS, CHARACTER_PHASE_MODE_LABELS, copyCharacterPhase, emptyCharacterComposition, hasCharacterPhase, setCharacterPhaseMode } from "./character-motion-phases";
const clipNames:Record<string,string>={none:"静止",breathe:"呼吸",sway:"摇摆",float:"浮动",nod:"点头",shake:"轻颤",pulse:"强调","fade-in":"柔和入场","rise-in":"轻步入场"};

export function CharacterPhaseEditor({motion,previous,phase,onPhase,onChange,onReactionPreview,onCandidatePreview,onFragments}:{motion:StoryMotion;previous:StoryMotion|undefined;phase:StoryMotionPhase;onPhase:(phase:StoryMotionPhase)=>void;onChange:(motion:StoryMotion)=>void;onReactionPreview:(index:number|null)=>void;onCandidatePreview?:ReactionDraftPreview|undefined;onFragments:()=>void}) {
  const m=beginCharacterPhaseEditing(motion),mode=m.phaseModes![phase],before=previous?characterMotionComposition(previous):undefined;
  const priorClip=phase === "idle"?before:phase === "exit"?before?.composition?.exit:before?.composition?.[phase];
  const priorName=priorClip?(phase === "exit"?"退场计划":clipNames[priorClip.kind] ?? "人物动作"):"没有该阶段动作";
  const update=(value:StoryMotion)=>onChange(hasCharacterPhase(value,phase)?value:setCharacterPhaseMode(value,phase,"cancel",previous));
  return <section className="character-phase-editor" aria-label="阶段局部编辑">
    <nav className="character-phase-nav" aria-label="局部编辑阶段">{STORY_MOTION_PHASES.map(p=><button type="button" key={p} aria-label={`局部编辑${CHARACTER_PHASE_LABELS[p]}`} aria-pressed={phase === p} onClick={()=>onPhase(p)}><span>{CHARACTER_PHASE_LABELS[p]}</span><small data-phase-mode={m.phaseModes![p]}>{CHARACTER_PHASE_MODE_LABELS[m.phaseModes![p]]}</small></button>)}</nav>
    <label>{CHARACTER_PHASE_LABELS[phase]}怎么处理<select aria-label={`${CHARACTER_PHASE_LABELS[phase]}处理方式`} value={mode} onChange={event=>onChange(setCharacterPhaseMode(m,phase,event.target.value as StoryMotionPhaseMode,previous))}><option value="keep">保留前序表现，继续原进度</option><option value="replace">替换本阶段，按新参数播放</option><option value="cancel">取消本阶段，其余按各自选择接续</option></select></label>
    {mode === "keep"?<div className="character-phase-source" role="note"><strong>来源：前序人物演出 · {priorName}</strong><p>{hasCharacterPhase(before,phase)?phase === "reaction"?`沿用${storyMotionReactionSteps(before!).length || 1}段反应及原播放进度。`:phase === "exit"?"原退场时点继续，已经退场的人物保持隐藏。":"继续原来的时点与进度，这次操作不重播。":"前序没有这一阶段，保留后仍不播放。"}</p>{hasCharacterPhase(before,phase) && <button type="button" onClick={()=>onChange(setCharacterPhaseMode(copyCharacterPhase(m,before!,phase),phase,"replace",previous))}>用前序参数替换</button>}</div>:mode === "cancel"?<div className="character-phase-source" role="note"><strong>本阶段取消</strong><p>{phase === "exit"?"取消原退场计划，人物恢复显示；其他动作按各自选择接续。":"本阶段不再播放，其他阶段仍按各自选择接续。"}</p></div>:<>
      <MotionViewScope name={`phase:${phase}`}><CharacterMotionComposition key={phase} motion={m} onlyPhase={phase} previous={previous} onChange={update} onReactionPreview={onReactionPreview} onCandidatePreview={onCandidatePreview}/></MotionViewScope>
      {(phase === "reaction" || phase === "idle") && m.phaseModes!.entrance === "replace" && <details className="character-phase-timing"><summary>与本次新入场怎样接续</summary><label>新阶段播放顺序<select aria-label="局部新阶段播放顺序" value={m.composition?.sequence ?? "together"} onChange={event=>onChange({...m,composition:{...emptyCharacterComposition(),...m.composition,sequence:event.target.value as "together"|"after-entry"}})}><option value="together">本次入场、持续与反应同时开始</option><option value="after-entry">本次入场结束后开始新的持续与反应</option></select></label></details>}
    </>}
    <div className="character-phase-actions"><button type="button" onClick={()=>onReactionPreview(null)}>预览本次接续</button><button type="button" onClick={onFragments}>保存／选用动作片段</button></div>
    <small>替换的持续／反应从本次操作起算，仅与本次重新入场接续。保留不会重播，取消只影响所选阶段；取消退场参考阶段时，新退场改为从本次操作计时。</small>
  </section>;
}
