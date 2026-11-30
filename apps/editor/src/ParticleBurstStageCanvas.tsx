import {useLayoutEffect,useRef,useState,type PointerEvent,type RefObject} from "react";
import {stageParticleBurstGeometry,type StageParticleBurstLook} from "@world-studio/story-core";
import type {StageCanvasTransform} from "./stage-canvas-view";
import {burstStageGesture,burstStageKey,type ParticleBurstSingleStageBinding} from "./particle-burst-stage";
interface Matrix {a:number;b:number;c:number;d:number;e:number;f:number}
const point=(m:Matrix,x:number,y:number)=>({x:m.a*x+m.c*y+m.e,y:m.b*x+m.d*y+m.f});
const inverse=(m:Matrix,p:{x:number;y:number})=>{const det=m.a*m.d-m.b*m.c;return Math.abs(det)<1e-8?null:{x:((p.x-m.e)*m.d-(p.y-m.f)*m.c)/det,y:((p.y-m.f)*m.a-(p.x-m.e)*m.b)/det};};
/** Measures the native guide, including the actor offset, camera rotation and editor viewport. */
export function ParticleBurstStageCanvas({frame,host,revision,scale,viewport,binding}:{frame:RefObject<HTMLIFrameElement|null>;host:RefObject<HTMLDivElement|null>;revision:number;scale:number;viewport:StageCanvasTransform;binding:ParticleBurstSingleStageBinding}){
 const svg=useRef<SVGSVGElement>(null),[matrix,setMatrix]=useState<Matrix|null>(null),[gesture,setGesture]=useState<StageParticleBurstLook|null>(null),latest=useRef(binding);latest.current=binding;
 const drag=useRef<{id:number;matrix:Matrix;start:{x:number;y:number};before:StageParticleBurstLook;draft:StageParticleBurstLook}|null>(null);
 const cancel=()=>{if(drag.current){drag.current=null;setGesture(null);latest.current.onPreview(null);}};
 useLayoutEffect(()=>{
  const doc=frame.current?.contentDocument,view=doc?.defaultView;if(!doc||!view)return;let frameId=0,disposed=false;
  const measure=()=>{frameId=0;if(disposed||drag.current)return;const group=doc.querySelector<SVGGElement>('.player-particle-guide [data-particle-emitter-guide]'),m=group?.getScreenCTM();if(!m||view.getComputedStyle(group!).visibility==="hidden"){setMatrix(null);return;}const s=scale*viewport.zoom,next={a:m.a*s,b:m.b*s,c:m.c*s,d:m.d*s,e:m.e*s+viewport.offsetX,f:m.f*s+viewport.offsetY};setMatrix(old=>JSON.stringify(old)===JSON.stringify(next)?old:next);};
  const schedule=()=>{if(!disposed&&!frameId)frameId=requestAnimationFrame(measure);};
  const observer=new MutationObserver(schedule);observer.observe(doc.body,{subtree:true,childList:true,attributes:true,attributeFilter:["data-particle-region"]});
  const resize=typeof view.ResizeObserver==="undefined"?undefined:new view.ResizeObserver(schedule);resize?.observe(doc.body);view.addEventListener("resize",schedule);doc.addEventListener("load",schedule,true);schedule();
  return()=>{disposed=true;cancelAnimationFrame(frameId);observer.disconnect();resize?.disconnect();view.removeEventListener("resize",schedule);doc.removeEventListener("load",schedule,true);cancel();};
 },[revision,scale,viewport.zoom,viewport.offsetX,viewport.offsetY,binding.stage]);
 useLayoutEffect(()=>{cancel();},[binding.stage,binding.mode]);
 useLayoutEffect(()=>{window.addEventListener("blur",cancel);return()=>{window.removeEventListener("blur",cancel);cancel();};},[]);
 const position=(event:PointerEvent<SVGGElement>,m:Matrix)=>{const r=svg.current!.getBoundingClientRect();return inverse(m,{x:event.clientX-r.left,y:event.clientY-r.top});};
 const down=(event:PointerEvent<SVGGElement>)=>{if(event.button!==0||!matrix)return;const start=position(event,matrix);if(!start)return;event.preventDefault();event.stopPropagation();event.currentTarget.focus();event.currentTarget.setPointerCapture?.(event.pointerId);drag.current={id:event.pointerId,matrix,start,before:binding.value,draft:binding.value};};
 const move=(event:PointerEvent<SVGGElement>)=>{const d=drag.current;if(!d||d.id!==event.pointerId)return;const at=position(event,d.matrix);if(!at)return;d.draft=burstStageGesture(d.before,binding.base,binding.mode,d.start,at,!event.altKey,event.shiftKey);setGesture(d.draft);binding.onPreview(d.draft);};
 const finish=(event:PointerEvent<SVGGElement>,abandon=false)=>{const d=drag.current;if(!d||d.id!==event.pointerId)return;if(abandon){cancel();return;}drag.current=null;setGesture(null);binding.onPreview(null);if(JSON.stringify(d.before)!==JSON.stringify(d.draft))binding.onCommit(d.draft);};
 const value=gesture??binding.value,g=stageParticleBurstGeometry(binding.base,value),x=(binding.base.emitterX+g.offsetX)*10,y=(binding.base.emitterY+g.offsetY)*5.625,theta=g.direction*Math.PI/180;
 const center=matrix?point(matrix,x,y):null,actual=matrix?point(matrix,binding.mode==="range"?x+g.width*5:binding.mode==="direction"?x+Math.sin(theta)*100:x,binding.mode==="range"?y+g.height*2.8125:binding.mode==="direction"?y+Math.cos(theta)*100:y):null;
 const handle=actual?{x:Math.max(24,Math.min((host.current?.clientWidth??0)-24,actual.x)),y:Math.max(24,Math.min((host.current?.clientHeight??0)-24,actual.y))}:null;
 const label={offset:"舞台拖动本次爆发位置",range:"舞台拖动本次爆发范围",direction:"舞台拖动本次爆发方向"}[binding.mode];
 return <div className="particle-burst-stage-canvas" role="group" aria-label="真实爆发布局编辑">{matrix&&center&&actual&&handle?<svg ref={svg} onKeyDown={e=>{if(e.key==="Escape"&&drag.current){e.preventDefault();e.stopPropagation();cancel();}}}>
 <polygon className="particle-burst-stage-box" points={[[-1,-1],[1,-1],[1,1],[-1,1]].map(([dx,dy])=>{const p=point(matrix,x+dx!*g.width*5,y+dy!*g.height*2.8125);return `${p.x},${p.y}`;}).join(" ")}/><path className="particle-burst-stage-arrow" d={`M${center.x} ${center.y}L${point(matrix,x+Math.sin(theta)*100,y+Math.cos(theta)*100).x} ${point(matrix,x+Math.sin(theta)*100,y+Math.cos(theta)*100).y}`}/>
 <circle data-stage-focus-point="true" cx={actual.x} cy={actual.y} r={0}/>{(handle.x!==actual.x||handle.y!==actual.y)&&<path className="particle-burst-stage-link" d={`M${actual.x} ${actual.y}L${handle.x} ${handle.y}`}/>}
 <g role="button" tabIndex={0} aria-label={label} className="particle-burst-stage-handle" transform={`translate(${handle.x} ${handle.y})`} onPointerDown={down} onPointerMove={move} onPointerUp={e=>finish(e)} onPointerCancel={e=>finish(e,true)} onLostPointerCapture={e=>finish(e,true)} onKeyDown={e=>{if(!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key))return;e.preventDefault();e.stopPropagation();binding.onCommit(burstStageKey(binding.value,binding.base,binding.mode,e.key,e.shiftKey));}}><circle r={23}/><text textAnchor="middle" dominantBaseline="central">{binding.mode==="offset"?"✥":binding.mode==="range"?"⤡":"↗"}</text></g>
 </svg>:<p role="status">正在定位本次爆发；角色参照需在场。</p>}</div>;
}
