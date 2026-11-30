import type { StageCanvasTransform } from "./stage-canvas-view";
import { useLayoutEffect, useRef, useState, type PointerEvent, type RefObject } from "react";
import { characterStageArtPoint, characterStageArtValue, type CharacterStageArtGeometry } from "./character-stage-path";
import { useCharacterStageGeometry } from "./use-character-stage-geometry";
import { type CharacterStagePivotBinding } from "./motion-editing-view";

export interface CharacterStagePivotPreview { readonly binding:CharacterStagePivotBinding; readonly slot:string }
type Pivot={pivotX:number;pivotY:number};
export function CharacterStagePivotCanvas({frame,host,revision,scale,viewport,preview,snap=true,sample}:{frame:RefObject<HTMLIFrameElement|null>;host:RefObject<HTMLDivElement|null>;revision:number;scale:number;viewport?:StageCanvasTransform | undefined;preview:CharacterStagePivotPreview;snap?:boolean;sample?:string|undefined}) {
  const {binding,slot}=preview,g=useCharacterStageGeometry(frame,host,revision,scale,slot,viewport,sample),geometry=(sample!==undefined?g?.pose:g?.art) ?? null,svg=useRef<SVGSVGElement>(null);
  const [gesture,setGesture]=useState<Pivot|null>(null),[snapped,setSnapped]=useState(false);
  const drag=useRef<{id:number;geometry:CharacterStageArtGeometry;draft:Pivot;changed:boolean}|null>(null);
  useLayoutEffect(()=>{drag.current=null;setGesture(null);setSnapped(false);},[binding.owner,binding.pivotX,binding.pivotY,revision,scale,viewport?.zoom,viewport?.offsetX,viewport?.offsetY,sample,JSON.stringify(geometry)]);
  const shown=gesture ?? binding,at=geometry?characterStageArtPoint(geometry,shown):{x:0,y:0};
  const point=(x:number,y:number)=>geometry?characterStageArtPoint(geometry,{pivotX:x,pivotY:y}):{x:0,y:0};
  const line=(x1:number,y1:number,x2:number,y2:number)=>{const a=point(x1,y1),b=point(x2,y2);return `M${a.x} ${a.y}L${b.x} ${b.y}`;};
  const begin=(event:PointerEvent<SVGGElement>)=>{if(!geometry || event.button !== 0)return;event.preventDefault();event.currentTarget.focus();event.currentTarget.setPointerCapture?.(event.pointerId);drag.current={id:event.pointerId,geometry,draft:{pivotX:binding.pivotX,pivotY:binding.pivotY},changed:false};};
  const move=(event:PointerEvent<SVGGElement>)=>{
    const active=drag.current,rect=svg.current?.getBoundingClientRect();if(!active || active.id !== event.pointerId || !rect)return;
    const value=characterStageArtValue(active.geometry,{x:event.clientX-rect.left,y:event.clientY-rect.top});if(!value)return;
    let aligned=false;
    if(snap && !event.altKey){for(const [field,length] of [["pivotX",Math.hypot(active.geometry.xx,active.geometry.xy)],["pivotY",Math.hypot(active.geometry.yx,active.geometry.yy)]] as const){const nearest=[0,50,100].sort((a,b)=>Math.abs(a-value[field])-Math.abs(b-value[field]))[0]!;if(Math.abs(nearest-value[field])*length<=6){value[field]=nearest;aligned=true;}}}
    active.draft=value;active.changed=true;setGesture(value);setSnapped(aligned);
  };
  const finish=(event:PointerEvent<SVGGElement>,cancel=false)=>{const active=drag.current;if(!active || active.id !== event.pointerId)return;drag.current=null;setGesture(null);setSnapped(false);if(!cancel && active.changed)binding.onChange(active.draft);};
  return <div className="character-stage-pivot-canvas" role="group" aria-label="真实立绘动作中心编辑">

    {geometry?<svg ref={svg} aria-label="立绘显示框与动作中心" onKeyDown={event=>{if(event.key === "Escape" && drag.current){event.preventDefault();event.stopPropagation();drag.current=null;setGesture(null);setSnapped(false);}}}>
      <path className="stage-pivot-box" d={`${line(0,0,100,0)} ${line(100,0,100,100)} ${line(100,100,0,100)} ${line(0,100,0,0)}`}/>
      {snap && <path className="stage-pivot-grid" d={`${line(50,0,50,100)} ${line(0,50,100,50)}`}/>}
      <g role="button" tabIndex={0} aria-label="舞台拖动动作中心" data-stage-pivot="true" data-stage-focus-point="true" transform={`translate(${at.x} ${at.y})`} onPointerDown={begin} onPointerMove={move} onPointerUp={event=>finish(event)} onPointerCancel={event=>finish(event,true)} onLostPointerCapture={event=>finish(event,true)} onKeyDown={event=>{if(!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Home"].includes(event.key))return;event.preventDefault();const step=event.shiftKey?1:.1,clamp=(v:number)=>Number(Math.max(0,Math.min(100,v)).toFixed(2));binding.onChange(event.key === "Home"?{pivotX:50,pivotY:50}:{pivotX:clamp(binding.pivotX+(event.key === "ArrowLeft"?-step:event.key === "ArrowRight"?step:0)),pivotY:clamp(binding.pivotY+(event.key === "ArrowUp"?-step:event.key === "ArrowDown"?step:0))});}}>
        <circle r={23} fill="transparent"/><circle r={10} className={`stage-pivot-handle${snapped?" is-snapped":""}`}/><path className="stage-pivot-cross" d="M-17 0H17 M0 -17V17"/><text x={17} y={-17}>{shown.pivotX}%, {shown.pivotY}%</text>
      </g>
    </svg>:<p role="status">正在定位立绘显示框…</p>}
  </div>;
}
