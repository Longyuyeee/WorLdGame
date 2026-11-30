import { editCharacterPathGeometry,characterPathJoin } from "./character-path-tangents";
import type { StageCanvasTransform } from "./stage-canvas-view";
import { snapCharacterStagePath, type CharacterPathSnapGuide, type CharacterPathSnapSettings } from "./character-stage-path-snapping";
import { useCharacterStageGeometry } from "./use-character-stage-geometry";
import { useLayoutEffect, useRef, useState, type PointerEvent, type RefObject } from "react";
import { storyMotionPathSegments, type StoryMotionExitPath } from "@world-studio/story-language";
import { EXIT_PATH_POINTS, exitPathPosition, type ExitPathPoint } from "./character-exit-path";
import { characterPathStagePoint, characterPathStageValue, type CharacterStagePathGeometry } from "./character-stage-path";
import type { CharacterStagePathBinding } from "./motion-editing-view";

export interface CharacterStagePathPreview { readonly binding: CharacterStagePathBinding; readonly slot: string }
export function CharacterStagePathCanvas({ frame, host, revision, scale, viewport, preview, snapSettings={grid:0,align:true}, activePoint:chosenPoint, onActivePoint,sample }:  { frame: RefObject<HTMLIFrameElement | null>; host: RefObject<HTMLDivElement | null>; revision: number; scale: number; viewport?:StageCanvasTransform | undefined; preview: CharacterStagePathPreview; snapSettings?:CharacterPathSnapSettings; sample?:string|undefined; activePoint?:ExitPathPoint; onActivePoint?:((point:ExitPathPoint)=>void)|undefined }) {
  const { binding, slot } = preview, svg = useRef<SVGSVGElement>(null);
  const g=useCharacterStageGeometry(frame,host,revision,scale,slot,viewport,sample),geometry=g?.path ?? null;
  const [guides,setGuides]=useState<readonly CharacterPathSnapGuide[]>([]);
  const [ownPoint,setOwnPoint]=useState<ExitPathPoint>("end"),activePoint=chosenPoint ?? ownPoint;
  const setActivePoint=(point:ExitPathPoint)=>{setOwnPoint(point);onActivePoint?.(point);};
  const [gesture, setGesture] = useState<StoryMotionExitPath | null>(null);
  const drag = useRef<{ id: number; point: ExitPathPoint; path: StoryMotionExitPath; geometry: CharacterStagePathGeometry; draft: StoryMotionExitPath } | null>(null);
  const identity=`${binding.owner}:${binding.index}:${binding.unit}:${binding.strength}:${JSON.stringify(binding.path)}`;
  useLayoutEffect(()=>{drag.current=null;setGesture(null);setGuides([]);},[identity,revision,scale,viewport?.zoom,viewport?.offsetX,viewport?.offsetY,sample,JSON.stringify(geometry)]);
  const path=gesture ?? binding.path,parts=storyMotionPathSegments(path),index=Math.min(binding.index,parts.length-1),selected=parts[index]!;
  const localPath:StoryMotionExitPath={x:selected.x,y:selected.y,control1X:selected.control1X,control1Y:selected.control1Y,control2X:selected.control2X,control2Y:selected.control2Y};
  const point=(x:number,y:number)=>geometry?characterPathStagePoint(geometry,binding.unit,binding.strength,{x,y}):{x:0,y:0};
  const curve=(part:typeof selected)=>{const a=point(part.fromX,part.fromY),b=point(part.control1X,part.control1Y),c=point(part.control2X,part.control2Y),d=point(part.x,part.y);return `M${a.x} ${a.y}C${b.x} ${b.y} ${c.x} ${c.y} ${d.x} ${d.y}`;};
  const begin=(point:ExitPathPoint,event:PointerEvent<SVGGElement>)=>{if(!geometry || event.button !== 0)return;event.preventDefault();setActivePoint(point);event.currentTarget.focus();event.currentTarget.setPointerCapture?.(event.pointerId);drag.current={id:event.pointerId,point,path:binding.path,geometry,draft:binding.path};};
  const move=(event:PointerEvent<SVGGElement>)=>{const active=drag.current,rect=svg.current?.getBoundingClientRect();if(!active || active.id !== event.pointerId || !rect)return;const value=characterPathStageValue(active.geometry,binding.unit,binding.strength,{x:event.clientX-rect.left,y:event.clientY-rect.top});if(!value)return;const snapped=snapCharacterStagePath(active.geometry,binding.unit,binding.strength,active.path,index,active.point,value,snapSettings,{alt:event.altKey,shift:event.shiftKey});setGuides(snapped.guides);active.draft=editCharacterPathGeometry(active.path,index,active.point,snapped.point.x,snapped.point.y,(binding.unit ?? "px") === "px"?240:100);setGesture(active.draft);};
  const finish=(event:PointerEvent<SVGGElement>,cancel=false)=>{const active=drag.current;if(!active || active.id !== event.pointerId)return;drag.current=null;setGesture(null);setGuides([]);if(!cancel && active.draft !== active.path)binding.onChange(active.draft);};
  const valid=geometry && parts.every(p=>[p.x,p.y,p.control1X,p.control1Y,p.control2X,p.control2Y].every(Number.isFinite));
  return <div className="character-stage-path-canvas" role="group" aria-label="真实舞台路径编辑">

    {valid?<svg ref={svg} aria-label="舞台路径与控制点" onKeyDown={event=>{if(event.key === "Escape" && drag.current){event.preventDefault();event.stopPropagation();drag.current=null;setGesture(null);setGuides([]);}}}>
      {g?.pose && <polygon className="stage-pose-reference" points={[[0,0],[100,0],[100,100],[0,100]].map(([x,y])=>`${g.pose!.originX+g.pose!.xx*x!+g.pose!.yx*y!},${g.pose!.originY+g.pose!.xy*x!+g.pose!.yy*y!}`).join(" ")}/>}
      {guides.map(guide=>{const limit=(binding.unit ?? "px") === "px"?240:100,a=guide.axis === "x"?point(guide.value,-limit):point(-limit,guide.value),b=guide.axis === "x"?point(guide.value,limit):point(limit,guide.value);return <path key={guide.axis} className="stage-path-snap-guide" d={`M${a.x} ${a.y}L${b.x} ${b.y}`}/>;})}
      {parts.map((part,i)=><path key={i} className={i === index?"stage-path-selected":"stage-path-context"} d={curve(part)}/>)}
      <path className="stage-path-guide" d={`M${point(selected.fromX,selected.fromY).x} ${point(selected.fromX,selected.fromY).y}L${point(selected.control1X,selected.control1Y).x} ${point(selected.control1X,selected.control1Y).y}M${point(selected.x,selected.y).x} ${point(selected.x,selected.y).y}L${point(selected.control2X,selected.control2Y).x} ${point(selected.control2X,selected.control2Y).y}`}/>
      {(()=>{const join=characterPathJoin(path,index,activePoint),node=join === null?undefined:path.via![join];if(!node?.tangent || node.tangent === "corner")return null;const p=parts[join!+1]!,at=point(node.x,node.y),a=point(node.control2X,node.control2Y),b=point(p.control1X,p.control1Y);return <g className="stage-tangent-link"><path d={`M${a.x} ${a.y}L${at.x} ${at.y}L${b.x} ${b.y}`}/><circle cx={a.x} cy={a.y} r={4}/><circle cx={b.x} cy={b.y} r={4}/><text x={at.x+12} y={at.y+32}>{node.tangent === "symmetric"?"对称联动":"平滑联动"}</text></g>;})()}
      <circle cx={geometry.originX} cy={geometry.originY} r={5} className="stage-path-origin"/>
      <text x={geometry.originX+10} y={geometry.originY+18}>原站位{binding.reverse?" · 入场终点":""}</text>
      {parts.map((part,i)=>{const p=point(part.x,part.y);return i !== index?<g key={i} role="button" tabIndex={0} aria-label={`舞台选择第${i+1}段路径`} transform={`translate(${p.x} ${p.y})`} onClick={()=>binding.onSelect(i)} onKeyDown={event=>{if(event.key === "Enter" || event.key === " "){event.preventDefault();binding.onSelect(i);}}}><circle r={19} fill="transparent"/><circle r={6} className="stage-path-node"/><text x={9} y={-9}>{i+1}</text></g>:null;})}
      {[...EXIT_PATH_POINTS.filter(id=>id !== activePoint),activePoint].map(id=>{const p=exitPathPosition(localPath,id),at=point(p.x,p.y),label=id === "end"?`节点${index+1}`:id === "control1"?"控制点1":"控制点2";return <g key={id} role="button" tabIndex={0} aria-label={`舞台拖动${label}`} data-stage-path-point={id} data-stage-focus-point={id === activePoint?"true":undefined} transform={`translate(${at.x} ${at.y})`} onPointerDown={event=>begin(id,event)} onPointerMove={move} onPointerUp={event=>finish(event)} onPointerCancel={event=>finish(event,true)} onLostPointerCapture={event=>finish(event,true)} onKeyDown={event=>{if(!event.key.startsWith("Arrow"))return;event.preventDefault();const step=((binding.unit ?? "px") === "px"?1:.1)*(event.shiftKey?10:1),limit=(binding.unit ?? "px") === "px"?240:100,clamp=(v:number)=>Number(Math.max(-limit,Math.min(limit,v)).toFixed(2));setActivePoint(id);binding.onChange(editCharacterPathGeometry(binding.path,index,id,clamp(p.x+(event.key === "ArrowRight"?step:event.key === "ArrowLeft"?-step:0)),clamp(p.y+(event.key === "ArrowDown"?step:event.key === "ArrowUp"?-step:0)),limit));}}><circle r={id === activePoint?21:6} fill="transparent"/><circle r={id === "end"?7:6} className={id === "end"?"stage-path-end":"stage-path-control"}/><text x={10} y={id === "control2"?20:-12}>{id === "end"?label:id === "control1"?"1":"2"}</text></g>;})}
    </svg>:<p role="status">{geometry?"请先修正路径数值，再在舞台上调整。":"正在定位人物原站位；请确认当前舞台有可用立绘。"}</p>}

  </div>;
}
