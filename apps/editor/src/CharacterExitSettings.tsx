import { CharacterMotionCenterSettings } from "./CharacterMotionCenterSettings";
import { CharacterExitPathEditor } from "./CharacterExitPathEditor";
import { useMotionViewState } from "./motion-editing-view";
import { characterMotionComposition, type StoryMotion, type StoryMotionComposition, type StoryMotionExit, type StoryMotionExitAfter } from "@world-studio/story-language";
import { characterPhaseSource, hasCharacterPhase } from "./character-motion-phases";

export const defaultCharacterExit=(kind:StoryMotionExit["kind"]="fade-out"):StoryMotionExit=>({kind,duration:700,strength:1,easing:"ease-in-out",repeat:1,direction:"right",distance:48,scale:.75});
const numeric=(text:string)=>text === ""?NaN:Number(text);
const finite=(value:number)=>Number.isFinite(value)?value:"";
export function CharacterExitSettings({motion,onChange,previous,fragment=false,directTask}:{motion:StoryMotion;onChange:(motion:StoryMotion)=>void;previous?:StoryMotion|undefined;fragment?:boolean;directTask?:'look'|'path'|'pivot'|'timing'|undefined}){
  const [localTask,setTask]=useMotionViewState<"look"|"path"|"pivot"|"timing">("exit-task","look"),task=directTask??localTask,c=motion.composition!;
  const exit=c.exit,relative=(exit?.unit ?? "px") !== "px";
  const reference=(phase:"entrance"|"idle"|"reaction")=>motion.handoff === "phases"?characterPhaseSource(motion,previous,phase):motion;
  const entranceReference=reference("entrance"),reactionReference=reference("reaction"),idleReference=reference("idle");
  const change=(patch:Partial<StoryMotionComposition>)=>onChange({...motion,composition:{...c,...patch}});
  const edit=(patch:Partial<StoryMotionExit>)=>change({exit:{...exit!,...patch}});
  return <section aria-label="人物退场编排" className="character-exit-settings">
    <label>退场效果<select aria-label="退场效果" value={exit?.kind ?? "none"} onChange={event=>{
      if(event.target.value === "none"){
        const {exit:_exit,exitAfter:_after,exitDelay:_delay,...rest}=c;
        if(rest.entrance || rest.reaction)onChange({...motion,composition:rest});else {const {composition:_c,...base}=motion;onChange(base);}return;
      }
      const kind=event.target.value as StoryMotionExit["kind"];
      change({exit:{...(exit ?? defaultCharacterExit()),kind},exitAfter:c.exitAfter ?? (c.reaction?"after-reaction":"at-time"),exitDelay:c.exitDelay ?? (c.reaction?0:1000)});
    }}><option value="none" disabled={fragment}>{motion.handoff === "reaction"?"沿用已有退场安排（如有）":"不安排退场"}</option><option value="fade-out">柔和淡出</option><option value="slide-out">移出并淡出</option><option value="shrink-out">缩小离开</option></select></label>
    {motion.handoff === "reaction" && !exit && <p>本次不新增退场，已有计划继续播放。要取消已有退场，请改为替换整套效果。</p>}
    {exit && <>
      {!directTask&&<nav className="motion-exit-task-nav" aria-label="退场编辑任务"><button type="button" aria-pressed={task === "look"} onClick={()=>setTask("look")}>外观与方向</button><button type="button" aria-pressed={task === "path"} onClick={()=>setTask("path")}>移动路径</button><button type="button" aria-pressed={task === "pivot"} onClick={()=>setTask("pivot")}>动作中心</button><button type="button" aria-pressed={task === "timing"} onClick={()=>setTask("timing")}>开始时间</button></nav>}
      {task === "look"?<fieldset><legend>退场怎么表现</legend>
        <label>退场时长（毫秒）<input aria-label="退场时长" type="number" min={100} max={5000} step={50} value={finite(exit.duration)} onChange={event=>edit({duration:numeric(event.target.value)})}/></label>
        <label>退场缓动<select aria-label="退场缓动" value={exit.easing} onChange={event=>edit({easing:event.target.value as StoryMotionExit["easing"]})}><option value="linear">匀速</option><option value="ease-in">缓入</option><option value="ease-out">缓出</option><option value="ease-in-out">缓入缓出</option></select></label>
        {exit.kind === "slide-out" && !exit.path && <>
          <label>位移单位<select aria-label="退场位移单位" value={exit.unit ?? "px"} onChange={event=>edit({unit:event.target.value as NonNullable<StoryMotionExit["unit"]>})}><option value="px">固定像素</option><option value="stage">舞台宽高百分比</option><option value="character">立绘宽高百分比</option></select></label>
          <small>切换单位保留数值，请按新单位调整后试看。</small>
          <label>离开方向<select aria-label="退场方向" value={exit.direction} onChange={event=>edit({direction:event.target.value as StoryMotionExit["direction"]})}><option value="left">向左</option><option value="right">向右</option><option value="up">向上</option><option value="down">向下</option></select></label>
          <label>位移（{relative?"%":"像素"}）<input aria-label="退场位移" type="number" min={0} max={relative?100:240} step={relative?.01:1} value={finite(exit.distance)} onChange={event=>edit({distance:numeric(event.target.value)})}/></label>

        </>}
        {(exit.kind === "slide-out" || exit.path) && <label>位移倍率<select aria-label="退场位移倍率" value={exit.strength} onChange={event=>edit({strength:Number(event.target.value)})}>{[.25,.5,.75,1,1.25,1.5,1.75,2].map(value=><option key={value} value={value}>{value}倍</option>)}</select></label>}
        {exit.path && <p>已启用自定路径，在“移动路径”调整终点和控制点。</p>}
        {exit.kind === "shrink-out" && <label>结束时缩放<input aria-label="退场结束缩放" type="number" min={.1} max={1} step={.05} value={finite(exit.scale)} onChange={event=>edit({scale:numeric(event.target.value)})}/></label>}
        <small>退场只播放一次。相对单位随舞台或立绘显示框变化；动作中心在单独任务中调整。</small>
      </fieldset>:task === "path"?<CharacterExitPathEditor exit={exit} onChange={value=>change({exit:value})}/>:task === "pivot"?<fieldset><legend>退场缩放中心</legend><CharacterMotionCenterSettings prefix="退场" pivotX={exit.pivotX} pivotY={exit.pivotY} onChange={pivot=>{const {pivotX:_x,pivotY:_y,...rest}=exit;change({exit:{...rest,...pivot}});}}/>{exit.kind !== "shrink-out" && <small>当前退场不缩放。选择“缩小离开”后可看到这个中心的作用。</small>}</fieldset>:<fieldset><legend>从何时开始离开</legend>
        <label>退场开始方式<select aria-label="退场开始方式" value={c.exitAfter ?? (c.reaction?"after-reaction":"at-time")} onChange={event=>change({exitAfter:event.target.value as StoryMotionExitAfter})}>
          <option value="after-reaction" disabled={!fragment && !hasCharacterPhase(reactionReference,"reaction")}>{reactionReference && characterMotionComposition(reactionReference).composition?.reactionTail?.length?"整组反应结束后":"人物反应结束后"}</option><option value="after-entry" disabled={!fragment && (!hasCharacterPhase(entranceReference,"entrance") || motion.handoff === "reaction")}>入场结束后</option><option value="after-idle" disabled={!fragment && (!hasCharacterPhase(idleReference,"idle") || !!idleReference?.loop || motion.handoff === "reaction")}>持续表现播放结束后</option><option value="at-time">从这次演出开始计时</option>
        </select></label>
        <label>{c.exitAfter === "at-time"?"开始时刻":"再等多久"}（毫秒）<input aria-label="退场开始延迟" type="number" min={0} max={10000} step={50} value={finite(c.exitDelay ?? 0)} onChange={event=>change({exitDelay:numeric(event.target.value)})}/></label>
        <small>{fragment?"参考点在套入剧情时检查。独立试看从片段起点计时，只播放等待与退场。":"0–10000ms。持续循环没有结束点，可选择反应结束后或指定时刻。"}</small>
      </fieldset>}
      {motion.handoff === "phases" && <small>参考保留阶段时等待其剩余时间；开始时点已过则从现在播放退场。实际路线缺少参考动作时，从本次操作计时。</small>}
      <p>退场按时间播放，阅读可以继续。结束后在后续普通台词中保持隐藏；重新登场请选择替换整套效果。单句范围按原规则恢复。</p>
    </>}
  </section>;
}
