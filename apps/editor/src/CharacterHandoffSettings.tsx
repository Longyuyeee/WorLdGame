import { STORY_REACTION_MOTIONS, type StoryMotion, type StoryMotionClip } from "@world-studio/story-language";
import { beginCharacterPhaseEditing } from "./character-motion-phases";

export function CharacterHandoffSettings({motion,onChange}:{motion:StoryMotion;onChange:(motion:StoryMotion)=>void}) {
  if(motion.kind === "fade-out")return <p>当前为退场。选择入场、持续表现或人物反应后，可设置表情切换与动效交接。</p>;
  return <fieldset className="character-handoff-settings"><legend>换表情时，人物表现怎么接续</legend>
    <label>接续人物表现<select aria-label="接续人物表现" value={motion.handoff ?? "replace"} onChange={event=>{
      const {handoff:_old,phaseModes:_modes,...base}=motion,mode=event.target.value as NonNullable<StoryMotion["handoff"]>;
      if(mode === "phases"){onChange(beginCharacterPhaseEditing(motion));return;}
      if(mode !== "reaction"){
        if(mode === "keep" && base.composition?.exit){const {exit:_exit,exitAfter:_after,exitDelay:_delay,...composition}=base.composition;const {composition:_oldComposition,...rest}=base;onChange({...rest,...(composition.entrance || composition.reaction?{composition}:{}),handoff:mode});}
        else onChange({...base,...(mode === "keep"?{handoff:mode}:{})});return;
      }
      const reaction:StoryMotionClip=motion.composition?.reaction ?? (STORY_REACTION_MOTIONS.includes(motion.kind)?{kind:motion.kind,duration:motion.duration,strength:motion.strength,easing:motion.easing,repeat:motion.repeat,...(motion.shape?{shape:motion.shape}:{})}:{kind:"nod",duration:600,strength:1,easing:"ease-in-out",repeat:1});
      const {shape:_shape,...withoutShape}=base;
      onChange({...(!motion.composition?withoutShape:base),...(!motion.composition?{kind:"none",duration:700,strength:1,easing:"ease-in-out",repeat:1,loop:false}:{}),handoff:mode,composition:{...(base.composition ?? {sequence:"together",idleDelay:0,reactionDelay:0}),reaction,...(base.composition?.exit?{exitAfter:"after-reaction"}:{})}});
    }}><option value="replace">替换整套效果，从头播放当前草稿</option><option value="keep">保留正在播放的表现，只换表情</option><option value="reaction">保留持续表现，只更新人物反应</option><option value="phases">按阶段局部修改：分别保留、替换或取消</option></select></label>
    <p>{motion.handoff === "phases"?"到“调参数”分别选择入场、持续、反应与退场的保留、替换或取消。":"keep" === motion.handoff?"延续人物当前的入场、持续动作、反应进度及原退场计划；这次换表情不会重播它们。":"reaction" === motion.handoff?"呼吸、摇摆或浮动继续播放，新反应从这次操作开始计时；到“调参数”调整反应或新增退场。":"当前草稿会接替人物已有的表现，入场、持续动作、反应和退场重新开始。"}</p>
    <label>表情切换方式<select aria-label="表情切换方式" value={motion.portraitFade === undefined || motion.portraitFade === 0?"instant":"fade"} onChange={event=>{const {portraitFade:_old,...base}=motion;onChange(event.target.value === "fade"?{...base,portraitFade:300}:base);}}><option value="instant">立即切换</option><option value="fade">柔和淡变</option></select></label>
    {motion.portraitFade !== undefined && motion.portraitFade !== 0 && <label>表情淡变时长（毫秒）<input aria-label="表情淡变时长" type="number" min={0} max={2000} step={50} value={Number.isFinite(motion.portraitFade)?motion.portraitFade:""} onChange={event=>onChange({...motion,portraitFade:event.target.value === ""?NaN:Number(event.target.value)})}/></label>}
    <small>0–2000ms；新图准备好后开始淡变。预览分切换前后两句，点击继续可查看真实交接。</small>
  </fieldset>;
}
