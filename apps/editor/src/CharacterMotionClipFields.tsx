import { CharacterReactionEnvelopeEditor } from "./CharacterReactionEnvelopeEditor";
import { STORY_REACTION_MOTIONS } from "@world-studio/story-language";
import { useMotionViewState } from "./motion-editing-view";
import type { StoryMotionClip } from "@world-studio/story-language";
import { CharacterMotionShapeSettings } from "./CharacterMotionShapeSettings";

const finite=(value:number)=>Number.isFinite(value)?value:"";
const numeric=(value:string)=>value === ""?NaN:Number(value);
export function CharacterMotionClipFields({prefix,clip,reaction,onChange,directTask}:{prefix:string;clip:StoryMotionClip;reaction:boolean;onChange:(clip:StoryMotionClip)=>void;directTask?:'play'|'shape'|'path'|'pivot'|undefined}) {
  const [localTask,setTask]=useMotionViewState<"play"|"shape"|"envelope">(`${prefix}/clip-task`,"play"),task=directTask??localTask;
  const hasEnvelopeTask=reaction && STORY_REACTION_MOTIONS.includes(clip.kind);
  return <>
    {!directTask&&<nav className="motion-clip-task-nav" aria-label={`${prefix}参数任务`}><button type="button" aria-pressed={task === "play"} onClick={()=>setTask("play")}>播放与节奏</button><button type="button" aria-pressed={task === "shape"} onClick={()=>setTask("shape")}>方向与幅度</button>{hasEnvelopeTask && <button type="button" aria-pressed={task === "envelope"} onClick={()=>setTask("envelope")}>节奏关键帧</button>}</nav>}
    {task === "envelope" && hasEnvelopeTask?<CharacterReactionEnvelopeEditor prefix={prefix} clip={clip} onChange={onChange}/>:task === "shape"||task==='path'||task==='pivot'?<CharacterMotionShapeSettings prefix={prefix} clip={clip} directTask={directTask?(task==='shape'?'offset':task):undefined} onChange={onChange}/>:<>
      <label>{prefix}时长（毫秒）<input aria-label={`${prefix}时长`} type="number" min={100} max={5000} step={50} value={finite(clip.duration)} onChange={event=>onChange({...clip,duration:numeric(event.target.value)})}/></label>
      {!clip.shape && <label>{prefix}强度<select aria-label={`${prefix}强度`} value={clip.strength} onChange={event=>onChange({...clip,strength:Number(event.target.value)})}>{[.25,.5,.75,1,1.25,1.5,1.75,2].map(value=><option key={value} value={value}>{value}倍</option>)}</select></label>}
      {clip.shape && <small>已自定方向与幅度；切换上方任务修改数值或恢复预设幅度。</small>}
      <label>{prefix}缓动<select aria-label={`${prefix}缓动`} disabled={!!clip.shape?.envelope || !!clip.shape?.tracks} value={clip.easing} onChange={event=>onChange({...clip,easing:event.target.value as StoryMotionClip["easing"]})}>{([["linear","匀速"],["ease-in","缓入"],["ease-out","缓出"],["ease-in-out","缓入缓出"]] as const).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
      {(clip.shape?.envelope || clip.shape?.tracks) && <small>缓动由各关键帧分别设置，请到“节奏关键帧”调整。</small>}
      {reaction && <label>{prefix}重复次数<input aria-label={`${prefix}重复次数`} type="number" min={1} max={8} step={1} value={finite(clip.repeat)} onChange={event=>onChange({...clip,repeat:numeric(event.target.value)})}/></label>}
    </>}
  </>;
}
