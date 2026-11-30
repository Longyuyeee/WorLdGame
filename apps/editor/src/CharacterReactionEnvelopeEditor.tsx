import {CharacterReactionPoseEditor} from "./CharacterReactionPoseEditor";
import {CharacterPoseTracksEditor} from './CharacterPoseTracksEditor';
import {CharacterTrackRecipePanel} from './CharacterTrackRecipePanel';
import {characterPoseTracks,withCharacterPoseTracks} from './character-pose-tracks';
import { useLayoutEffect,useRef,useState,type PointerEvent as ReactPointerEvent } from "react";
import { STORY_ENVELOPE_LIMIT,storyMotionEnvelope,storyMotionShape,type StoryMotionClip,type StoryMotionEnvelopePoint } from "@world-studio/story-language";
import "./styles/character-reaction-envelope.css";
import {CHARACTER_REACTION_ENVELOPES,characterReactionEnvelopeTemplate} from "./character-reaction-envelope";
const easingNames={linear:"匀速","ease-in":"缓入","ease-out":"缓出","ease-in-out":"缓入缓出"};
const xy=(p:StoryMotionEnvelopePoint)=>({x:36+4.08*p.at,y:110-80*p.value});
const round=(n:number)=>Number(n.toFixed(2));
function editPoint(points:readonly StoryMotionEnvelopePoint[],i:number,patch:Partial<StoryMotionEnvelopePoint>) {
  return points.map((p,index)=>index !== i?p:{...p,...patch,at:i === 0?0:i === points.length-1?100:round(Math.max(points[i-1]!.at+.01,Math.min(points[i+1]!.at-.01,patch.at ?? p.at))),value:i === 0 || i === points.length-1?0:round(Math.max(-1,Math.min(1,patch.value ?? p.value)))});
}
function curve(points:readonly StoryMotionEnvelopePoint[]) {
  const first=xy(points[0]!);let d=`M${first.x} ${first.y}`;
  points.slice(1).forEach((p,i)=>{const from=points[i]!,a=xy(from),b=xy(p),dx=b.x-a.x,dy=b.y-a.y,c=from.easing === "ease-in"?[.42,0,1,1]:from.easing === "ease-out"?[0,0,.58,1]:from.easing === "ease-in-out"?[.42,0,.58,1]:[0,0,1,1];d+=`C${a.x+dx*c[0]!} ${a.y+dy*c[1]!} ${a.x+dx*c[2]!} ${a.y+dy*c[3]!} ${b.x} ${b.y}`;});return d;
}
type Drag={index:number;pointer:number;points:readonly StoryMotionEnvelopePoint[];element:SVGGElement};
function CharacterReactionEnvelopeRatioEditor({prefix,clip,onChange}:{prefix:string;clip:StoryMotionClip;onChange:(clip:StoryMotionClip)=>void}) {
  const points=storyMotionEnvelope(clip),enabled=!!clip.shape?.envelope,svg=useRef<SVGSVGElement>(null),drag=useRef<Drag|null>(null),[gesture,setGesture]=useState<Drag|null>(null),[selected,setSelected]=useState(1);
  const index=Math.min(selected,points.length-1),point=points[index]!,endpoint=index === 0 || index === points.length-1,shown=gesture?.points ?? points;
  const write=(next:readonly StoryMotionEnvelopePoint[])=>{if(JSON.stringify(next) !== JSON.stringify(clip.shape?.envelope))onChange({...clip,shape:{...storyMotionShape(clip),envelope:next}});};
  const cancel=()=>{const g=drag.current;drag.current=null;setGesture(null);if(g?.element.hasPointerCapture(g.pointer))g.element.releasePointerCapture(g.pointer);};
  useLayoutEffect(()=>{if(drag.current)cancel();},[JSON.stringify(clip)]);
  useLayoutEffect(()=>()=>{const g=drag.current;drag.current=null;if(g?.element.hasPointerCapture(g.pointer))g.element.releasePointerCapture(g.pointer);},[]);
  const finish=(event:ReactPointerEvent<SVGGElement>,aborted=false)=>{const g=drag.current;if(!g || event.pointerId !== g.pointer)return;cancel();if(!aborted)write(g.points);};
  const move=(event:ReactPointerEvent<SVGGElement>)=>{const g=drag.current,el=svg.current;if(!g || !el || g.pointer !== event.pointerId)return;const matrix=el.getScreenCTM();if(!matrix)return;const p=el.createSVGPoint();p.x=event.clientX;p.y=event.clientY;const at=p.matrixTransform(matrix.inverse()),next={...g,points:editPoint(g.points,g.index,{at:(at.x-36)/4.08,value:(110-at.y)/80})};drag.current=next;setGesture(next);};
  const change=(patch:Partial<StoryMotionEnvelopePoint>)=>write(editPoint(points,index,patch));
  const insertAt=index === points.length-1?index-1:index,a=points[insertAt]!,b=points[insertAt+1]!,canInsert=points.length<STORY_ENVELOPE_LIMIT && b.at-a.at>=.02;
  return <section className="reaction-envelope-editor" aria-label={`${prefix}动作节奏关键帧`}>
    <header><strong>动作节奏关键帧</strong><span>{enabled?`${points.length}个关键帧`:"当前使用预设节奏"}</span></header>
    <p>横向是一次动作的时间，纵向是已设幅度的比例。负值向相反方向运动，相同幅度可形成停留。每次重复都沿用这条节奏。</p>
    <div className="reaction-envelope-presets" role="group" aria-label={`${prefix}节奏模板`}>{CHARACTER_REACTION_ENVELOPES.map((p,i)=><button type="button" key={p.name} onClick={()=>{cancel();setSelected(1);write(characterReactionEnvelopeTemplate(i));}}>{p.name}</button>)}</div>
    {!enabled && <button type="button" onClick={()=>write(points)}>从当前节奏开始自定</button>}
    <svg ref={svg} viewBox="0 0 480 220" aria-label={`${prefix}节奏曲线`} onKeyDown={e=>{if(e.key === "Escape" && drag.current){e.preventDefault();e.stopPropagation();cancel();}}}>
      <rect x="36" y="30" width="408" height="80" className="envelope-positive"/><rect x="36" y="110" width="408" height="80" className="envelope-negative"/>
      {[30,110,190].map(y=><path key={y} d={`M36 ${y}H444`} className="envelope-grid"/>)}
      {[0,25,50,75,100].map(at=><g key={at}><path d={`M${36+at*4.08} 30V190`} className="envelope-grid"/><text x={36+at*4.08} y="212" textAnchor="middle">{at}%</text></g>)}
      <text x="4" y="35">+100</text><text x="14" y="115">0</text><text x="6" y="195">−100</text>
      <path d={curve(shown)} className="envelope-curve"/>
      {shown.map((p,i)=>{const at=xy(p);return <g key={i} role="button" tabIndex={0} aria-label={`${prefix}关键帧${i+1}`} aria-pressed={index === i} transform={`translate(${at.x} ${at.y})`} onFocus={()=>setSelected(i)} onClick={()=>setSelected(i)} onPointerDown={e=>{if(!enabled || i === 0 || i === points.length-1 || e.button !== 0)return;e.preventDefault();e.currentTarget.focus();setSelected(i);e.currentTarget.setPointerCapture(e.pointerId);const g={index:i,pointer:e.pointerId,points,element:e.currentTarget};drag.current=g;setGesture(g);}} onPointerMove={move} onPointerUp={e=>finish(e)} onPointerCancel={e=>finish(e,true)} onLostPointerCapture={e=>finish(e,true)} onKeyDown={e=>{if(!enabled || !["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key) || i === 0 || i === points.length-1)return;e.preventDefault();const step=e.shiftKey?10:1;write(editPoint(points,i,{at:p.at+(e.key === "ArrowRight"?.1*step:e.key === "ArrowLeft"?-.1*step:0),value:p.value+(e.key === "ArrowUp"?.01*step:e.key === "ArrowDown"?-.01*step:0)}));}}><circle r="14" className="envelope-hit"/><circle r={index === i?7:5} className="envelope-node"/><text y="-14" textAnchor="middle">{i+1}</text></g>;})}
    </svg>
    <small>选择节点调参；拖动后松开更新舞台。方向键微调，Shift加大步幅，Esc取消拖动。起止帧固定回到原姿态。</small>
    <div className="reaction-envelope-node-list" role="group" aria-label={`${prefix}选择关键帧`}>{points.map((p,i)=><button type="button" key={i} aria-pressed={index === i} onClick={()=>setSelected(i)}>{i+1} · {p.at}%</button>)}</div>
    {enabled && <><fieldset><legend>关键帧{index+1} · {round(clip.duration*point.at/100)}毫秒</legend>
      <label>时间（%）<input aria-label={`${prefix}关键帧时间`} type="number" min={endpoint?point.at:points[index-1]!.at+.01} max={endpoint?point.at:points[index+1]!.at-.01} step={.1} disabled={endpoint} value={point.at} onChange={e=>{if(e.target.value !== "" && Number.isFinite(e.target.valueAsNumber))change({at:e.target.valueAsNumber});}}/></label>
      <label>幅度（%）<input aria-label={`${prefix}关键帧幅度`} type="number" min={-100} max={100} step={1} disabled={endpoint} value={round(point.value*100)} onChange={e=>{if(e.target.value !== "" && Number.isFinite(e.target.valueAsNumber))change({value:e.target.valueAsNumber/100});}}/></label>
      <label>到下一帧的缓动<select aria-label={`${prefix}关键帧缓动`} disabled={index === points.length-1} value={point.easing} onChange={e=>change({easing:e.target.value as StoryMotionEnvelopePoint["easing"]})}>{Object.entries(easingNames).map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label>
    </fieldset><div className="reaction-envelope-actions"><button type="button" disabled={!canInsert} onClick={()=>{const next=[...points];next.splice(insertAt+1,0,{at:round((a.at+b.at)/2),value:round((a.value+b.value)/2),easing:a.easing});write(next);setSelected(insertAt+1);}}>在相邻两帧间插入</button><button type="button" disabled={endpoint} onClick={()=>{write(points.filter((_,i)=>i !== index));setSelected(Math.max(0,index-1));}}>删除选中帧</button><button type="button" onClick={()=>{cancel();const {envelope:_old,...shape}=clip.shape!;onChange({...clip,shape});setSelected(1);}}>恢复效果的预设节奏</button></div></>}
    <small>在上方“方向与幅度”设置动作的最大位移、旋转、缩放和路径；用舞台播放查看完整效果。保存动效或动作片段会保留这些关键帧。</small>
  </section>;
}

export function CharacterReactionEnvelopeEditor(props:{prefix:string;clip:StoryMotionClip;onChange:(clip:StoryMotionClip)=>void}) {
  const [pose,setPose]=useState(false),[inspiration,setInspiration]=useState(false),free=props.clip.shape?.envelope?.some(p=>!!p.pose);
  if(props.clip.shape?.tracks)return <CharacterPoseTracksEditor {...props} onExit={()=>setPose(!!props.clip.shape?.envelope?.some(p=>p.pose))}/>;
  if(inspiration)return <><button type='button' onClick={()=>setInspiration(false)}>返回当前关键帧</button><CharacterTrackRecipePanel {...props}/></>;
  return <><button type="button" className="motion-next-task" onClick={()=>setInspiration(true)}>挑选动作灵感</button><button type='button' className='motion-next-task' onClick={()=>props.onChange(withCharacterPoseTracks(props.clip,characterPoseTracks(props.clip)))}>转换为独立参数轨道</button>{pose || free?<CharacterReactionPoseEditor {...props} onExit={()=>setPose(false)}/>:<><button type="button" className="motion-next-task" onClick={()=>setPose(true)}>逐帧设置位移、旋转与缩放</button><CharacterReactionEnvelopeRatioEditor {...props}/></>}</>;
}
