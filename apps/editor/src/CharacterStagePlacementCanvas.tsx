import type { StageCanvasTransform } from "./stage-canvas-view";
import { useLayoutEffect, useRef, useState, type PointerEvent, type RefObject } from "react";
import { characterStageArtPoint, characterStageArtValue } from "./character-stage-path";
import { placementAnchor, placementArt, placementNumber, placementPivot, placementStageDelta, type CharacterPlacement, type PlacementMode } from "./character-placement";
import { useCharacterStageGeometry, type CharacterStageGeometry } from "./use-character-stage-geometry";

export interface CharacterStagePlacementBinding {readonly owner:string;readonly label:string;readonly geometry:CharacterPlacement;readonly mode:PlacementMode;readonly keepPicture:boolean;readonly onChange:(value:CharacterPlacement)=>void;}
export interface CharacterStagePlacementPreview {readonly binding:CharacterStagePlacementBinding;readonly slot:string;}
export function CharacterStagePlacementCanvas({frame,host,revision,scale,viewport,preview,snap=true}:{frame:RefObject<HTMLIFrameElement|null>;host:RefObject<HTMLDivElement|null>;revision:number;scale:number;viewport?:StageCanvasTransform | undefined;preview:CharacterStagePlacementPreview;snap?:boolean}) {
  const {binding,slot}=preview,measured=useCharacterStageGeometry(frame,host,revision,scale,slot,viewport),svg=useRef<SVGSVGElement>(null),[gesture,setGesture]=useState<CharacterPlacement|null>(null),[limit,setLimit]=useState(false);
  // Player refreshes are debounced. Keep pending grips at the authored pose between frames.
  const g=measured?{...measured,art:placementArt(measured,measured.rest.placement ?? binding.geometry,binding.geometry)}:null;
  const drag=useRef<{id:number;g:CharacterStageGeometry;from:CharacterPlacement;start:{x:number;y:number};draft:CharacterPlacement;changed:boolean}|null>(null);
  useLayoutEffect(()=>{drag.current=null;setGesture(null);setLimit(false);},[binding.owner,binding.mode,revision,scale,viewport?.zoom,viewport?.offsetX,viewport?.offsetY]);
  const shown=gesture ?? binding.geometry,art=g?placementArt(g,binding.geometry,shown):null;
  const point=(x:number,y:number)=>art?characterStageArtPoint(art,{pivotX:x,pivotY:y}):{x:0,y:0};
  const anchor=point(shown.anchorX*100,shown.anchorY*100),corner=point(100,0),pivot=point(g?.rest.originX ?? 50,g?.rest.originY ?? 100);
  const actualHandle=binding.mode === "anchor"?anchor:binding.mode === "position"?point(50,50):corner;
  const canvasWidth=host.current?.clientWidth ?? 960*scale;
  const handle={x:Math.max(18,Math.min(canvasWidth-18,actualHandle.x)),y:Math.max(18,Math.min((host.current?.clientHeight ?? 620*scale)-18,actualHandle.y))};
  const labelText=binding.mode === "position"?`${shown.x}%, ${shown.y}%`:binding.mode === "scale"?`${shown.scale}×`:binding.mode === "rotation"?`${shown.rotation}°`:`${shown.anchorX}, ${shown.anchorY}`;
  const halfLabel=Math.min(labelText.length*3.75,canvasWidth/2-4),labelX=Math.max(halfLabel+4,Math.min(canvasWidth-halfLabel-4,handle.x+16+halfLabel))-handle.x;
  const position=(event:PointerEvent<SVGGElement>)=>{const rect=svg.current!.getBoundingClientRect();return {x:event.clientX-rect.left,y:event.clientY-rect.top};};
  const finish=(event:PointerEvent<SVGGElement>,cancel=false)=>{const active=drag.current;if(!active || active.id !== event.pointerId)return;drag.current=null;setGesture(null);if(!cancel && active.changed)binding.onChange(active.draft);};
  const move=(event:PointerEvent<SVGGElement>)=>{
    const active=drag.current;if(!active || active.id !== event.pointerId)return;const at=position(event),{g,from,start}=active;let next={...from};
    if(binding.mode === "position"){
      const d=placementStageDelta(g,{x:at.x-start.x,y:at.y-start.y});if(!d)return;
      if(event.shiftKey){if(Math.abs(d.x)>Math.abs(d.y))d.y=0;else d.x=0;}
      next.x=d.x === 0?from.x:placementNumber(from.x+d.x/g.path.stageWidth*100,0,100);next.y=d.y === 0?from.y:placementNumber(from.y+d.y/g.path.stageHeight*100,0,100);
      if(snap && !event.altKey){for(const [key,axis,length,targets] of [["x",Math.hypot(g.path.xx,g.path.xy),g.path.stageWidth,[0,20,50,80,100]],["y",Math.hypot(g.path.yx,g.path.yy),g.path.stageHeight,[0,50,100]]] as const){const closest=[...targets].sort((a,b)=>Math.abs(a-next[key])-Math.abs(b-next[key]))[0]!;if(Math.abs(closest-next[key])*length/100*axis<=6 && !(event.shiftKey && (key === "x"?d.x===0:d.y===0)))next[key]=closest;}}
    }else if(binding.mode === "anchor"){
      const value=characterStageArtValue(g.art,at);if(!value)return;let x=value.pivotX,y=value.pivotY;
      if(snap && !event.altKey){for(const key of ["x","y"] as const){const v=key === "x"?x:y,n=[0,50,100].sort((a,b)=>Math.abs(a-v)-Math.abs(b-v))[0]!,axis=key === "x"?Math.hypot(g.art.xx,g.art.xy):Math.hypot(g.art.yx,g.art.yy);if(Math.abs(n-v)*axis<=6){if(key === "x")x=n;else y=n;}}}
      next=placementAnchor(from,x/100,y/100,g,binding.keepPicture);
      setLimit(next === from && (x/100 !== from.anchorX || y/100 !== from.anchorY));
    }else{
      const pivot=placementPivot(g),a=placementStageDelta(g,{x:start.x-pivot.x,y:start.y-pivot.y}),b=placementStageDelta(g,{x:at.x-pivot.x,y:at.y-pivot.y});if(!a || !b)return;
      if(binding.mode === "scale"){const length=Math.hypot(a.x,a.y);if(length<1e-6)return;next.scale=placementNumber(from.scale*Math.hypot(b.x,b.y)/length,.1,4);}
      else {let angle=(Math.atan2(b.y,b.x)-Math.atan2(a.y,a.x))*180/Math.PI;angle=((angle+540)%360)-180;next.rotation=placementNumber(from.rotation+angle,-360,360);if(snap && !event.altKey)next.rotation=placementNumber(Math.round(next.rotation/15)*15,-360,360);}
    }
    active.draft=next;active.changed=true;setGesture(next);
  };
  const label={position:"舞台拖动人物站位",scale:"舞台拖动人物大小",rotation:"舞台拖动人物旋转",anchor:"舞台拖动人物锚点"}[binding.mode];
  const keyboard=(key:string,shift:boolean)=>{const step=shift?1:.1,next={...binding.geometry};if(binding.mode === "position"){if(key === "ArrowLeft" || key === "ArrowRight")next.x=placementNumber(next.x+(key === "ArrowLeft"?-step:step),0,100,4);else next.y=placementNumber(next.y+(key === "ArrowUp"?-step:step),0,100,4);}else if(binding.mode === "scale")next.scale=placementNumber(next.scale+(["ArrowLeft","ArrowDown"].includes(key)?-1:1)*(shift?.1:.01),.1,4,4);else if(binding.mode === "rotation")next.rotation=placementNumber(next.rotation+(["ArrowLeft","ArrowDown"].includes(key)?-1:1)*(shift?15:1),-360,360,4);else if(g) return binding.onChange(placementAnchor(next,placementNumber(next.anchorX+(key === "ArrowLeft"?-1:key === "ArrowRight"?1:0)*(shift?.1:.01),0,1,4),placementNumber(next.anchorY+(key === "ArrowUp"?-1:key === "ArrowDown"?1:0)*(shift?.1:.01),0,1,4),g,binding.keepPicture));binding.onChange(next);};
  return <div className="character-stage-pivot-canvas character-stage-placement-canvas" role="group" aria-label="真实人物站位编辑">{g && art?<svg ref={svg} onKeyDown={event=>{if(event.key === "Escape" && drag.current){event.preventDefault();event.stopPropagation();drag.current=null;setGesture(null);}}}>
    <polygon className="stage-pivot-box" points={[[0,0],[100,0],[100,100],[0,100]].map(([x,y])=>{const p=point(x!,y!);return `${p.x},${p.y}`;}).join(" ")}/>
    <path className="stage-pivot-cross" d={`M${pivot.x-6} ${pivot.y}h12 M${pivot.x} ${pivot.y-6}v12`}/>
    <circle data-stage-focus-point="true" cx={actualHandle.x} cy={actualHandle.y} r={0}/><circle className="stage-pivot-handle" cx={anchor.x} cy={anchor.y} r={4}/>
    {(handle.x !== actualHandle.x || handle.y !== actualHandle.y) && <path className="stage-pivot-grid" d={`M${actualHandle.x} ${actualHandle.y}L${handle.x} ${handle.y}`}/>}
    <g role="button" tabIndex={0} aria-label={label} transform={`translate(${handle.x} ${handle.y})`} onPointerDown={event=>{if(event.button !== 0)return;event.preventDefault();event.currentTarget.focus();event.currentTarget.setPointerCapture?.(event.pointerId);drag.current={id:event.pointerId,g,from:binding.geometry,start:position(event),draft:binding.geometry,changed:false};}} onPointerMove={move} onPointerUp={event=>finish(event)} onPointerCancel={event=>finish(event,true)} onLostPointerCapture={event=>finish(event,true)} onKeyDown={event=>{if(!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(event.key))return;event.preventDefault();keyboard(event.key,event.shiftKey);}}>
      {binding.mode === "position" && <polygon className="stage-placement-hit" points={[[0,0],[100,0],[100,100],[0,100]].map(([x,y])=>{const p=point(x!,y!);return `${p.x-handle.x},${p.y-handle.y}`;}).join(" ")}/>}
      <circle r={23} fill="transparent"/><circle r={11} className="stage-pivot-handle"/><path className="stage-pivot-cross" d="M-6 0h12 M0 -6v12"/>
      <text x={labelX} y={handle.y<32?24:-16} textAnchor="middle">{labelText}</text>
    </g>
  </svg>:<p role="status">正在定位人物…</p>}{limit && <p className="placement-limit-note" role="status">保持画面位置会使站位超出0–100%，请先移动人物，或关闭“保持画面位置”。</p>}</div>;
}
