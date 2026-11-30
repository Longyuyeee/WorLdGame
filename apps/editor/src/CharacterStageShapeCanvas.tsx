import {characterPoseCandidate,characterPoseEditable,characterPosePivot,editCharacterPoseShape} from "./character-pose-editing";
import {useLayoutEffect,useRef,useState,type PointerEvent,type RefObject} from "react";
import type {StoryMotionShape} from "@world-studio/story-language";
import type {CharacterStageShapeBinding} from "./motion-editing-view";
import {characterStageArtPoint} from "./character-stage-path";
import {characterShapeArt,characterShapePivot,editCharacterStageShape,type CharacterShapeHandle} from "./character-stage-shape";
import {useCharacterStageGeometry,type CharacterStageGeometry} from "./use-character-stage-geometry";
import type {StageCanvasTransform} from "./stage-canvas-view";

export interface CharacterStageShapePreview {readonly binding:CharacterStageShapeBinding;readonly slot:string;}
export function CharacterStageShapeCanvas({frame,host,revision,scale,viewport,preview,mode="offset",snap=true,sample}:{frame:RefObject<HTMLIFrameElement|null>;host:RefObject<HTMLDivElement|null>;revision:number;scale:number;viewport?:StageCanvasTransform|undefined;preview:CharacterStageShapePreview;mode?:CharacterShapeHandle;snap?:boolean;sample?:string|undefined}) {
 const {binding,slot}=preview,g=useCharacterStageGeometry(frame,host,revision,scale,slot,viewport,sample),svg=useRef<SVGSVGElement>(null),[gesture,setGesture]=useState<StoryMotionShape|null>(null);
 const key=JSON.stringify(binding.shape),drag=useRef<{id:number;g:CharacterStageGeometry;from:StoryMotionShape;start:{x:number;y:number};draft:StoryMotionShape}|null>(null);
 useLayoutEffect(()=>{drag.current=null;setGesture(null);},[binding.owner,key,mode,revision,scale,viewport?.zoom,viewport?.offsetX,viewport?.offsetY,sample,JSON.stringify(g)]);
 const shown=gesture ?? binding.shape,art=g?(sample!==undefined && g.pose?characterPoseCandidate(g,binding.shape,shown):characterShapeArt(g,shown)):null;
 const point=(x:number,y:number)=>art?characterStageArtPoint(art,{pivotX:x,pivotY:y}):{x:0,y:0};
 const actual=point(mode === "offset"?50:100,mode === "offset"?50:0),width=host.current?.clientWidth ?? 960*scale,height=host.current?.clientHeight ?? 620*scale;
 const handle={x:Math.max(24,Math.min(width-24,actual.x)),y:Math.max(24,Math.min(height-24,actual.y))},pathBlocked=mode === "offset" && !!shown.path,poseBlocked=sample!==undefined && (!g || !characterPoseEditable(g)),blocked=pathBlocked || poseBlocked;
 const position=(event:PointerEvent<SVGGElement>)=>{const rect=svg.current!.getBoundingClientRect();return {x:event.clientX-rect.left,y:event.clientY-rect.top};};
 const finish=(event:PointerEvent<SVGGElement>,cancel=false)=>{const active=drag.current;if(!active || active.id !== event.pointerId)return;drag.current=null;setGesture(null);if(!cancel && JSON.stringify(active.draft)!==JSON.stringify(active.from))binding.onChange(active.draft);};
 const label=(binding.frame?{offset:"舞台拖动关键帧位移",rotation:"舞台拖动关键帧旋转",scale:"舞台拖动关键帧缩放"}:{offset:"舞台拖动动作位移幅度",rotation:"舞台拖动动作旋转幅度",scale:"舞台拖动动作缩放幅度"})[mode];
 const format=(n:number,d=2)=>Number(n.toFixed(d));
 const text=mode === "offset"?`${format(shown.x)}, ${format(shown.y)}${(shown.unit ?? "px") === "px"?"px":"%"}`:mode === "rotation"?`${format(shown.rotation,3)}°`:`${format(shown.scale,5)}×`;
 return <div className="character-stage-shape-canvas" role="group" aria-label="真实舞台动作幅度编辑" data-pose-progress={sample!==undefined?g?.progress:undefined}>{g && art?<svg ref={svg} onKeyDown={event=>{if(event.key === "Escape" && drag.current){event.preventDefault();event.stopPropagation();drag.current=null;setGesture(null);}}}>
  <polygon className="stage-shape-rest" points={[[0,0],[100,0],[100,100],[0,100]].map(([x,y])=>{const p=characterStageArtPoint(g.art,{pivotX:x!,pivotY:y!});return `${p.x},${p.y}`;}).join(" ")}/>
  <polygon className="stage-shape-peak" points={[[0,0],[100,0],[100,100],[0,100]].map(([x,y])=>{const p=point(x!,y!);return `${p.x},${p.y}`;}).join(" ")}/>
  {(()=>{const pivot=sample!==undefined?characterPosePivot(g,shown):characterShapePivot(g,shown);return <path className="stage-shape-axis" d={`M${pivot.x-6} ${pivot.y}h12 M${pivot.x} ${pivot.y-6}v12 M${actual.x} ${actual.y}L${handle.x} ${handle.y}`}/>;})()}
  <circle data-stage-focus-point="true" cx={actual.x} cy={actual.y} r={0}/>
  {!blocked && <g role="button" tabIndex={0} aria-label={label} transform={`translate(${handle.x} ${handle.y})`} onPointerDown={event=>{if(event.button!==0)return;event.preventDefault();event.currentTarget.focus();event.currentTarget.setPointerCapture?.(event.pointerId);drag.current={id:event.pointerId,g,from:binding.shape,start:position(event),draft:binding.shape};}} onPointerMove={event=>{const active=drag.current;if(!active || active.id!==event.pointerId)return;active.draft=(sample!==undefined?editCharacterPoseShape:editCharacterStageShape)(active.g,active.from,mode,active.start,position(event),{snap,alt:event.altKey,shift:event.shiftKey});if(binding.axis)active.draft={...active.from,[binding.axis]:active.draft[binding.axis]};setGesture(active.draft);}} onPointerUp={event=>finish(event)} onPointerCancel={event=>finish(event,true)} onLostPointerCapture={event=>finish(event,true)} onKeyDown={event=>{if(!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Home"].includes(event.key))return;event.preventDefault();const shape=binding.shape,n=(value:number,min:number,max:number,p=2)=>Number(Math.max(min,Math.min(max,value)).toFixed(p)),sign=["ArrowLeft","ArrowUp"].includes(event.key)?-1:1;
   if(mode === "offset"){const step=((shape.unit ?? "px")==="px"?1:.1)*(event.shiftKey?10:1),limit=(shape.unit ?? "px")==="px"?240:100;binding.onChange({...shape,x:event.key==="Home"?0:n(shape.x+(event.key==="ArrowLeft"?-step:event.key==="ArrowRight"?step:0),-limit,limit),y:event.key==="Home"?0:n(shape.y+(event.key==="ArrowUp"?-step:event.key==="ArrowDown"?step:0),-limit,limit)});}
   else if(mode === "rotation")binding.onChange({...shape,rotation:event.key==="Home"?0:n(shape.rotation+sign*(event.shiftKey?5:1),-45,45,3)});
   else binding.onChange({...shape,scale:event.key==="Home"?1:n(shape.scale+sign*(event.shiftKey?.1:.01),.5,1.5,5)});
  }}><circle r={24} fill="transparent"/><circle r={11} className="stage-shape-handle"/><text x={handle.x>width-130?-17:17} textAnchor={handle.x>width-130?"end":"start"} y={handle.y<32?28:-16}>{text}{binding.frame?` · ${binding.frame.label ?? `帧${binding.frame.index+1}`}`:sample!==undefined?` · 当前${Math.round((g?.progress ?? 0)*100)}%`:""}</text><path className="stage-shape-axis" d={mode==="offset"?"M-6 0h12 M0 -6v12":mode==="rotation"?"M-5 4a7 7 0 1 1 9 0 M4 -2v6h6":"M-5 5L5 -5 M-5 -1v6h6 M-1 -5h6v6"}/></g>}
 </svg>:<p role="status">正在定位当前人物与动作幅度…</p>}{poseBlocked && <p role="note">当前接近原姿态，先定位到正向或反向峰值，再拖动幅度。</p>}{pathBlocked && <p role="note">这段由移动路径决定位置。切换左侧「移动路径」调整位置，仍可在这里拖动旋转和缩放幅度。</p>}</div>;
}
