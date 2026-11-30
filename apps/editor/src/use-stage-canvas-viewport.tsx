import { useContext, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from "react";
import { MotionEditingViewContext, useMotionViewState } from "./motion-editing-view";
import { FIT_STAGE_CANVAS, focusStageCanvas, panStageCanvas, stageCanvasTransform, zoomStageCanvas, type StageCanvasView } from "./stage-canvas-view";
import "./styles/stage-canvas-viewport.css";

const ZOOMS=[.5,.75,1,1.5,2,3,4,6,8];
/** View-only state: gestures never call an authored-parameter callback or rebuild the Player. */
export function useStageCanvasViewport({active,host,width,height,contentWidth=width,contentHeight=height,device,expanded}:{active:boolean;host:RefObject<HTMLDivElement|null>;width:number;height:number;contentWidth?:number;contentHeight?:number;device:string;expanded:boolean}) {
  const context=useContext(MotionEditingViewContext);
  const [saved,setSaved]=useMotionViewState<StageCanvasView>(`stage-canvas:${device}`,FIT_STAGE_CANVAS),[panMode,setPanMode]=useMotionViewState("stage-canvas-pan-tool",false);
  const [gesture,setGesture]=useState<StageCanvasView|null>(null),[space,setSpace]=useState(false),[notice,setNotice]=useState("");
  const [targetReady,setTargetReady]=useState(false);
  const drag=useRef<{id:number;start:{x:number;y:number};from:StageCanvasView;draft:StageCanvasView}|null>(null);
  const view=gesture ?? saved,transform=stageCanvasTransform(active?view:FIT_STAGE_CANVAS,width,height,{width:contentWidth,height:contentHeight}),panning=active && (panMode || space || !!gesture);
  const cancel=()=>{drag.current=null;setGesture(null);setSpace(false);};
  useLayoutEffect(()=>{cancel();setNotice("");},[active,width,height,contentWidth,contentHeight,device,expanded,context?.scope]);
  useEffect(()=>{
    const node=host.current;if(!active || !node){setTargetReady(false);return;}
    const check=()=>setTargetReady(!!node.querySelector("[data-stage-focus-point]")),observer=new MutationObserver(check);observer.observe(node,{childList:true,subtree:true});check();return()=>observer.disconnect();
  },[active,host,expanded]);
  const latest=useRef({view,width,height,contentWidth,contentHeight,setSaved});latest.current={view,width,height,contentWidth,contentHeight,setSaved};
  useEffect(()=>{
    const node=host.current;if(!active || !node)return;
    const wheel=(event:WheelEvent)=>{
      if(!(event.ctrlKey || event.metaKey) || drag.current)return;
      event.preventDefault();const {view,width,height,contentWidth,contentHeight,setSaved}=latest.current,rect=node.getBoundingClientRect(),amount=event.deltaY*(event.deltaMode === 1?16:event.deltaMode === 2?height:1);
      setSaved(zoomStageCanvas(view,view.zoom*Math.exp(-clampWheel(amount)*.002),width,height,{x:event.clientX-rect.left,y:event.clientY-rect.top},{width:contentWidth,height:contentHeight}));
    };
    const releaseSpace=()=>{drag.current=null;setGesture(null);setSpace(false);};node.addEventListener("wheel",wheel,{passive:false});window.addEventListener("blur",releaseSpace);
    return()=>{node.removeEventListener("wheel",wheel);window.removeEventListener("blur",releaseSpace);};
  },[active,host,expanded]);
  const changeZoom=(zoom:number)=>{cancel();setSaved(zoomStageCanvas(view,zoom,width,height,undefined,{width:contentWidth,height:contentHeight}));setNotice("");};
  const reset=()=>{cancel();setSaved(FIT_STAGE_CANVAS);setNotice("");};
  const locate=()=>{
    const target=host.current?.querySelector<SVGElement>("[data-stage-focus-point]");
    if(!target){setNotice("等对象与编辑点显示后，再定位当前点。");return;}
    const coordinates=target.getAttribute("transform")?.match(/translate\(([-\d.e+]+)[ ,]+([-\d.e+]+)\)/iu),x=coordinates?Number(coordinates[1]):Number(target.getAttribute("cx")),y=coordinates?Number(coordinates[2]):Number(target.getAttribute("cy"));
    if(!Number.isFinite(x) || !Number.isFinite(y))return;
    cancel();setSaved(focusStageCanvas(view,{x,y},width,height,{width:contentWidth,height:contentHeight}));setNotice("");host.current?.focus({preventScroll:true});
  };
  const finish=(event:PointerEvent<HTMLDivElement>,abort=false)=>{const pending=drag.current;if(!pending || pending.id !== event.pointerId)return;drag.current=null;setGesture(null);if(!abort)setSaved(pending.draft);};
  const keyDown=(event:KeyboardEvent<HTMLDivElement>)=>{
    if(event.key === "Escape" && (drag.current || panMode || space)){event.preventDefault();event.stopPropagation();cancel();setPanMode(false);return;}
    if(event.code === "Space" || event.key === " "){if((event.target as Element).closest?.('[data-stage-selection-control]'))return;event.preventDefault();event.stopPropagation();setSpace(true);return;}
    if(["+","=","-"].includes(event.key)){event.preventDefault();event.stopPropagation();changeZoom(view.zoom*(event.key === "-"?.8:1.25));return;}
    if(event.target !== event.currentTarget && !panMode && !space)return;
    if(event.key === "Home"){event.preventDefault();event.stopPropagation();reset();return;}
    if(event.key.startsWith("Arrow")){event.preventDefault();event.stopPropagation();const n=event.shiftKey?80:20;setSaved(panStageCanvas(view,event.key === "ArrowLeft"?n:event.key === "ArrowRight"?-n:0,event.key === "ArrowUp"?n:event.key === "ArrowDown"?-n:0,contentWidth,contentHeight));}
  };
  const bindings=active?{
    tabIndex:0,role:"group", "aria-label":"可缩放舞台画布",
    onPointerDownCapture:(event:PointerEvent<HTMLDivElement>)=>{
      if(event.button !== 1 && !(event.button === 0 && (panMode || space)))return;
      event.preventDefault();event.stopPropagation();event.currentTarget.focus({preventScroll:true});event.currentTarget.setPointerCapture?.(event.pointerId);drag.current={id:event.pointerId,start:{x:event.clientX,y:event.clientY},from:view,draft:view};setGesture(view);
    },
    onPointerMove:(event:PointerEvent<HTMLDivElement>)=>{const pending=drag.current;if(!pending || pending.id !== event.pointerId)return;event.preventDefault();event.stopPropagation();pending.draft=panStageCanvas(pending.from,event.clientX-pending.start.x,event.clientY-pending.start.y,contentWidth,contentHeight);setGesture(pending.draft);},
    onPointerUp:(event:PointerEvent<HTMLDivElement>)=>finish(event),onPointerCancel:(event:PointerEvent<HTMLDivElement>)=>finish(event,true),onLostPointerCapture:(event:PointerEvent<HTMLDivElement>)=>finish(event,true),
    onKeyDownCapture:keyDown,onKeyUpCapture:(event:KeyboardEvent<HTMLDivElement>)=>{if(event.code === "Space" || event.key === " "){event.preventDefault();event.stopPropagation();setSpace(false);}},onBlur:(event:import("react").FocusEvent<HTMLDivElement>)=>{if(!event.currentTarget.contains(event.relatedTarget))setSpace(false);}
  }:{};
  const controls=active?<div className="stage-canvas-navigation" role="group" aria-label="舞台画布视图">
    <button type="button" aria-label="缩小舞台画布" disabled={view.zoom<=.5} onClick={()=>changeZoom(view.zoom*.8)}>−</button>
    <select aria-label="舞台画布缩放" title="相对适合窗口的显示比例" value={view.zoom} onChange={event=>changeZoom(Number(event.target.value))}>{!ZOOMS.includes(view.zoom) && <option value={view.zoom}>{Number((view.zoom*100).toFixed(1))}%</option>}{ZOOMS.map(v=><option key={v} value={v}>{v*100}%{v === 1?" · 适合":""}</option>)}</select>
    <button type="button" aria-label="放大舞台画布" disabled={view.zoom>=8} onClick={()=>changeZoom(view.zoom*1.25)}>＋</button>
    <button type="button" aria-label="平移舞台画布" aria-pressed={panMode} title="也可按住空格或鼠标中键拖动" onClick={()=>{cancel();setPanMode(!panMode);host.current?.focus({preventScroll:true});}}>✥ 平移</button>
    <button type="button" onClick={reset}>适合窗口</button><button type="button" disabled={!targetReady} title={targetReady?"把当前编辑点移到画布中央":"等待静音编辑点就绪"} onClick={locate}>定位当前点</button>
    <small title="Ctrl／⌘＋滚轮缩放；空格／中键拖动；聚焦画布后方向键平移、Home复位">只改变编辑视角</small>{notice && <span role="status">{notice}</span>}
  </div>:null;
  return {view,transform,bindings,controls,panning};
}
const clampWheel=(n:number)=>Math.max(-600,Math.min(600,n));
