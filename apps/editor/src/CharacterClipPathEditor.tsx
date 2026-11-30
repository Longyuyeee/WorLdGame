import { characterPathPassFraction } from "./character-path-timing";
import { STORY_ENTRANCE_MOTIONS,storyMotionShape,type StoryMotionClip,type StoryMotionCurve } from "@world-studio/story-language";
import { CharacterPathRouteEditor } from "./CharacterPathRouteEditor";
import { createCharacterPath } from "./character-exit-path";

export function CharacterClipPathEditor({prefix,clip,onChange}:{prefix:string;clip:StoryMotionClip;onChange:(clip:StoryMotionClip)=>void}) {
  const shape=storyMotionShape(clip),entrance=STORY_ENTRANCE_MOTIONS.includes(clip.kind);
  const edit=(path:StoryMotionCurve|undefined)=>{const {path:_path,...base}=shape;onChange({...clip,strength:1,shape:{...base,...(path?{path}:{})}});};
  return <section className="character-exit-path" aria-label={`${prefix}移动路径编辑`}>
    <label className="motion-loop-check"><input type="checkbox" aria-label={`${prefix}自定路径`} checked={!!shape.path} onChange={event=>{if(!event.target.checked)edit(undefined);else {const {x:_x,y:_y,...path}=createCharacterPath(shape,shape.unit,"line");edit(path);}}}/>自定这一阶段的移动路径</label>
    <p>{entrance?"从图中的起始偏移沿曲线回到原站位。原点是入场完成的位置。":"从原站位沿曲线到达幅度点，再沿原路返回；摇摆和轻颤的另一侧使用镜像曲线。"}角度、缩放和播放节奏仍按原设置。</p>
    {shape.path && <>
      <label>路径位移单位<select aria-label={`${prefix}路径单位`} value={shape.unit ?? "px"} onChange={event=>onChange({...clip,strength:1,shape:{...shape,unit:event.target.value as NonNullable<typeof shape.unit>}})}><option value="px">固定像素</option><option value="stage">舞台宽高百分比</option><option value="character">立绘宽高百分比</option></select></label>
      <small>切换单位保留数值。路径点与位移页的横纵幅度联动；关闭路径后保留幅度、中心和节奏。</small>
      <CharacterPathRouteEditor prefix={prefix} path={{x:shape.x,y:shape.y,...shape.path}} unit={shape.unit} originLabel="站位" endLabel={entrance?"入场起点":"幅度点"} endName={entrance?"路径起点":"路径幅度点"} reverse={entrance} timing={{duration:clip.duration,easing:clip.easing,fraction:characterPathPassFraction(clip.kind),description:entrance?"入场单程用时（沿图中反向）":"首次从站位到幅度点的单程用时",onChange:({x,y,...path},duration,easing)=>onChange({...clip,duration,easing,strength:1,shape:{...shape,x,y,path}})}} onChange={({x,y,...path})=>onChange({...clip,strength:1,shape:{...shape,x,y,path}})}/>
    </>}
  </section>;
}
