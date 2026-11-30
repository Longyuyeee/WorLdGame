import { mirrorCharacterPath } from "./character-path-route";
import { CharacterClipPathEditor } from "./CharacterClipPathEditor";
import { CharacterMotionCenterSettings } from "./CharacterMotionCenterSettings";
import { useContext,useId,useLayoutEffect,useRef } from "react";
import { MotionEditingViewContext,useMotionViewState } from "./motion-editing-view";
import { STORY_ENTRANCE_MOTIONS, storyMotionShape, type StoryMotionClip, type StoryMotionShape } from "@world-studio/story-language";

const finite=(value:number)=>Number.isFinite(value)?value:"";
const numeric=(value:string)=>value === ""?NaN:Number(value);
export function CharacterMotionShapeSettings({prefix,clip,onChange,directTask}:{prefix:string;clip:StoryMotionClip;onChange:(clip:StoryMotionClip)=>void;directTask?:'offset'|'pivot'|'path'|undefined}) {
  const [localTask,setTask]=useMotionViewState<"offset"|"pivot"|"path">(`${prefix}/shape-task`,"offset"),task=directTask??localTask;
  const shape=storyMotionShape(clip),entrance=STORY_ENTRANCE_MOTIONS.includes(clip.kind),alternating=clip.kind === "sway" || clip.kind === "shake";
  const unit=shape.unit ?? "px",relative=unit !== "px",limit=relative?100:240;
  const edit=(patch:Partial<StoryMotionShape>)=>onChange({...clip,strength:1,shape:{...shape,...patch}});
  const context=useContext(MotionEditingViewContext),owner=useId(),latest=useRef(edit);latest.current=edit;
  const bind=context?.bindShape,shapeKey=JSON.stringify(shape),free=!!shape.tracks || shape.envelope?.some(p=>p.pose);
  useLayoutEffect(()=>{bind?.(task === "offset" && !free && !!clip.shape && [shape.x,shape.y,shape.rotation,shape.scale].every(Number.isFinite)?{owner,shape,label:`${context?.label ?? "剧情实例"} · ${prefix}幅度`,onChange:value=>latest.current(value)}:null,owner);},[bind,owner,task,!!clip.shape,shapeKey,prefix,context?.label]);
  useLayoutEffect(()=>()=>bind?.(null,owner),[bind,owner]);
  if(free)return <fieldset className="character-motion-shape"><legend>逐帧姿态的共同设置</legend><p>位移、旋转和大小由各姿态帧决定，请到“节奏关键帧”编辑。原比例幅度和路径保留供恢复使用。</p><label>全部姿态帧的位移单位<select aria-label={`${prefix}位移单位`} value={unit} onChange={e=>edit({unit:e.target.value as NonNullable<StoryMotionShape["unit"]>})}><option value="px">固定像素</option><option value="stage">舞台宽高百分比</option><option value="character">立绘宽高百分比</option></select></label><small>切换单位保留每一帧的数值；相对位移范围为±100%，请检查各帧后试看。</small><CharacterMotionCenterSettings prefix={prefix} pivotX={shape.pivotX} pivotY={shape.pivotY} onChange={pivot=>{const {pivotX:_x,pivotY:_y,...rest}=shape;onChange({...clip,shape:{...rest,...pivot}});}}/></fieldset>;
  return <fieldset className="character-motion-shape" aria-label={`${prefix}方向与幅度`}><legend>{entrance?"从怎样的姿态入场":alternating?"向两侧往返的幅度":"动作最明显时的幅度"}</legend>
    <p>{shape.envelope?"这里定义正向100%的姿态，反向与中间比例由节奏关键帧控制。":entrance?"从这里设置的偏移、角度和大小回到原站位。":alternating?"第一下朝这里设置的方向，随后向另一侧往返，结束回到原姿态。":"从原姿态到达这里设置的幅度，再回到原姿态。"}不改变人物最终站位、大小和锚点。</p>
    {!clip.shape?<><small>当前预设：横移{shape.x}px，纵移{shape.y}px，转角{shape.rotation}°，缩放{shape.scale}。</small><button type="button" onClick={()=>edit({})}>自定这一阶段的幅度</button></>:<>
      {!directTask&&<nav className="motion-clip-task-nav" aria-label={`${prefix}空间设置任务`}><button type="button" aria-pressed={task === "offset"} onClick={()=>setTask("offset")}>位移与幅度</button><button type="button" aria-pressed={task === "path"} onClick={()=>setTask("path")}>移动路径</button><button type="button" aria-pressed={task === "pivot"} onClick={()=>setTask("pivot")}>动作中心</button></nav>}
      {task === "offset"?<>
      <label>位移按什么计算<select aria-label={`${prefix}位移单位`} value={unit} onChange={event=>edit({unit:event.target.value as NonNullable<StoryMotionShape["unit"]>})}><option value="px">固定像素 · 精细微调</option><option value="stage">舞台宽高百分比 · 随舞台变化</option><option value="character">立绘宽高百分比 · 随人物大小变化</option></select></label>
      <small>切换单位保留数值，请按新单位调整后试看。百分比横向参考宽度，纵向参考高度。</small>
      <div className="motion-shape-directions" role="group" aria-label={`${prefix}快捷方向`}>{([["left","向左"],["right","向右"],["up","向上"],["down","向下"]] as const).map(([id,label])=><button type="button" key={id} onClick={()=>{const distance=Math.max(Math.abs(shape.x)||0,Math.abs(shape.y)||0)||(relative?3:24);edit({x:id === "left"?-distance:id === "right"?distance:0,y:id === "up"?-distance:id === "down"?distance:0});}}>{label}</button>)}</div>
      <div className="motion-shape-values">
        <label>横向位移（{relative?"%":"像素"}）<input aria-label={`${prefix}横向位移`} type="number" min={-limit} max={limit} step={.01} value={finite(shape.x)} onChange={event=>edit({x:numeric(event.target.value)})}/></label>
        <label>纵向位移（{relative?"%":"像素"}）<input aria-label={`${prefix}纵向位移`} type="number" min={-limit} max={limit} step={.01} value={finite(shape.y)} onChange={event=>edit({y:numeric(event.target.value)})}/></label>
        <label>旋转角度（度）<input aria-label={`${prefix}旋转角度`} type="number" min={-45} max={45} step={.001} value={finite(shape.rotation)} onChange={event=>edit({rotation:numeric(event.target.value)})}/></label>
        <label>相对缩放<input aria-label={`${prefix}相对缩放`} type="number" min={.5} max={1.5} step={.00001} value={finite(shape.scale)} onChange={event=>edit({scale:numeric(event.target.value)})}/></label>
      </div>
      <small>正横移向右，正纵移向下，正角度顺时针；缩放1保持原大小。{unit === "px"?"位移为舞台内CSS像素。":unit === "stage"?"舞台百分比随当前游戏舞台大小变化。":"立绘百分比按图片／图集显示框的宽高与人物缩放计算，包含素材透明边缘。"}自定数值替代预设强度倍数。</small>
      </>:task === "path"?<CharacterClipPathEditor prefix={prefix} clip={clip} onChange={onChange}/>:<>
      <CharacterMotionCenterSettings prefix={prefix} pivotX={shape.pivotX} pivotY={shape.pivotY} onChange={pivot=>{const {pivotX:_x,pivotY:_y,...rest}=shape;onChange({...clip,strength:1,shape:{...rest,...pivot}});}}/>
      </>}
      <div className="motion-shape-actions"><button type="button" onClick={()=>edit({x:-shape.x,y:-shape.y,rotation:-shape.rotation,...(shape.path?{path:mirrorCharacterPath(shape.path)}:{})})}>反转方向与角度</button><button type="button" onClick={()=>{const {shape:_shape,...base}=clip;onChange({...base,strength:1,...(shape.envelope||shape.timing?{shape:{...storyMotionShape({...base,strength:1}),...(shape.envelope?{envelope:shape.envelope}:{}),...(shape.timing?{timing:shape.timing}:{})}}:{})});}}>恢复预设幅度</button></div>
      <small>恢复预设幅度会一并恢复默认位移单位、动作中心和路径。</small>
    </>}
  </fieldset>;
}
