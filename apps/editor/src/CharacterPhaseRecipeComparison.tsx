import {phaseAxisEasingLabel} from './character-phase-axis-timing';
import {characterMotionComposition,storyMotionShape,type StoryMotion,type StoryMotionClip} from '@world-studio/story-language';
import type {EditableCharacterPhase} from './character-phase-starts';
const names:Record<string,string>={'fade-in':'柔和入场','rise-in':'轻步入场',breathe:'呼吸',sway:'摇摆',float:'浮动','fade-out':'淡出','slide-out':'移出','shrink-out':'缩小离开'};
function values(motion:StoryMotion,phase:EditableCharacterPhase):Record<string,string>{
 const m=characterMotionComposition(motion),c=phase==='idle'?m:phase==='exit'?m.composition?.exit:m.composition?.entrance;
 if(!c)return {'效果':'没有动作'};
 const unit=(phase==='exit'?m.composition!.exit!.unit:storyMotionShape(c as StoryMotionClip).unit)??'px',unitName=unit==='px'?'px':unit==='stage'?'%舞台':'%立绘';
 const timing=phase==='exit'?m.composition!.exit!.timing:(c as StoryMotionClip).shape?.timing;
 const base:Record<string,string>={'效果':names[c.kind]??c.kind,'单次时长':`${c.duration}ms`,'整体缓动':({linear:'匀速','ease-in':'加速','ease-out':'减速','ease-in-out':'先加速后减速'} as Record<string,string>)[c.easing]??c.easing,'强度':String(c.strength),'重复与循环':phase==='idle'&&m.loop?'持续循环':`${c.repeat}次`,...Object.fromEntries((['rotation','scale','opacity'] as const).map(axis=>{const w=timing?.[axis];return [`${{rotation:'旋转',scale:'缩放',opacity:'淡变'}[axis]}时点`,w?`${w.start}%–${w.end}% · ${phaseAxisEasingLabel(w.easing)}${w.points?` · 变化点 ${w.points.map(p=>`${p.at}%到${p.value}%(${phaseAxisEasingLabel(p.easing)})`).join(' / ')}`:''}`:'跟随阶段'];}))};
 if(phase==='exit'){
  const e=m.composition!.exit!;return {...base,'方向与位移':`${{left:'左',right:'右',up:'上',down:'下'}[e.direction]} ${e.distance}${unitName} ×${e.strength}`,'结束缩放':String(e.scale),'动作中心':`${e.pivotX??'默认'} / ${e.pivotY??'默认'}`,'路径参数':JSON.stringify(e.path??null)};
 }
 const s=storyMotionShape(c as StoryMotionClip);return {...base,'横向位移':`${s.x}${unitName}`,'纵向位移':`${s.y}${unitName}`,'旋转角度':`${s.rotation}°`,'相对缩放':String(s.scale),'动作中心':`${s.pivotX??'默认'} / ${s.pivotY??'默认'}`,'路径参数':JSON.stringify(s.path??null)};
}
export function CharacterPhaseRecipeComparison({before,after,phase}:{before:StoryMotion;after:StoryMotion;phase:EditableCharacterPhase}){
 const a=values(before,phase),b=values(after,phase),rows=[...new Set([...Object.keys(a),...Object.keys(b)])].filter(k=>a[k]!==b[k]);
 const display=(key:string,value:string|undefined,isAfter=false)=>key==='路径参数'?(value==='null'?'无曲线':isAfter?'曲线形状或段内节奏变化':'原曲线'):value??'—';
 return <details className='phase-recipe-comparison'><summary>查看取用前后差异 · {rows.length}项</summary>{rows.length?<table aria-label='调配取用前后参数对照'><thead><tr><th>参数</th><th>当前候选</th><th>取用结果</th></tr></thead><tbody>{rows.map(k=><tr key={k}><th>{k}</th><td>{display(k,a[k])}</td><td>{display(k,b[k],true)}</td></tr>)}</tbody></table>:<p>当前取用结果与候选相同。</p>}<small>本句等待、阶段接续参考和其他阶段保持。可用静音对照在真实舞台查看差异。</small></details>;
}
