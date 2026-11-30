import type { StoryMotionExit } from "@world-studio/story-language";
import { CharacterPathRouteEditor } from "./CharacterPathRouteEditor";
import { createCharacterExitPath } from "./character-exit-path";
export function CharacterExitPathEditor({exit,onChange}:{exit:StoryMotionExit;onChange:(exit:StoryMotionExit)=>void}) {
  const path=exit.path;
  return <section className="character-exit-path" aria-label="退场路径编辑">
    <label className="motion-loop-check"><input aria-label="自定退场路径" type="checkbox" checked={!!path} onChange={event=>{if(event.target.checked)onChange({...exit,path:createCharacterExitPath(exit,"line")});else {const {path:_path,...rest}=exit;onChange(rest);}}}/>自定移动路径，可与缩小一起播放</label>
    {!path?<p>开启后可设置斜向终点、弧线和S形轨迹。关闭时按外观页的离开方向或原地缩小播放。</p>:<>
      <label>路径位移单位<select aria-label="退场路径单位" value={exit.unit ?? "px"} onChange={event=>{const unit=event.target.value as NonNullable<StoryMotionExit["unit"]>;onChange({...exit,unit,distance:unit === "px"?Math.round(exit.distance):Math.min(100,exit.distance)});}}><option value="px">固定像素</option><option value="stage">舞台宽高百分比</option><option value="character">立绘宽高百分比</option></select></label>
      <small>切换单位保留数值。横向参考宽度、纵向参考高度；所有点均受外观页的位移倍率影响。</small>
      <CharacterPathRouteEditor path={path} unit={exit.unit} strength={exit.strength} timing={{duration:exit.duration,easing:exit.easing,fraction:1,description:"退场单程用时",onChange:(path,duration,easing)=>onChange({...exit,path,duration,easing})}} onChange={path=>onChange({...exit,path})}/>

    </>}
  </section>;
}
