import { insertLayoutMotionRouteNode } from "./layout-motion-route";
import { act,fireEvent,render,screen,waitFor } from "@testing-library/react";
import { afterEach,expect,it,vi } from "vitest";
import { LayoutMotionStageCanvas,type LayoutMotionStageBinding } from "./LayoutMotionStageCanvas";
afterEach(()=>vi.unstubAllGlobals());
it("edits a native reading object instead of searching for a free layout component",async()=>{
 const t=setup();t.target.removeAttribute("data-layout-component");t.target.setAttribute("data-reading-object","name");
 const hidden=t.target.cloneNode(true) as HTMLElement;hidden.hidden=true;t.target.before(hidden);
 t.view.rerender(<LayoutMotionStageCanvas {...t.props} binding={{...t.props.binding,componentId:"reading_name",nativeTarget:"name",custom:{path:"once",tracks:{x:{from:0,to:8},opacity:{from:100,to:50}}}}}/>);
 await waitFor(()=>expect(t.target.style.translate).toBe("8% 0%"));expect(t.target.style.opacity).toBe("0.4");
 fireEvent.keyDown(screen.getByRole("button",{name:"拖动组件动效位移"}),{key:"ArrowRight",shiftKey:true});expect(t.changed.mock.lastCall![0].tracks.x.to).toBe(13);
 t.cleanup();expect(t.target.style.translate).toBe("");
});
function setup(){
 vi.stubGlobal("PointerEvent",MouseEvent);const callbacks:ResizeObserverCallback[]=[],observed:Element[]=[];
 vi.stubGlobal("ResizeObserver",class{constructor(callback:ResizeObserverCallback){callbacks.push(callback);}observe(element:Element){observed.push(element);}unobserve(){}disconnect(){}});
 const frame=document.createElement("iframe"),host=document.createElement("div");document.body.append(frame,host);frame.contentDocument!.body.innerHTML='<div data-layout-component="layout_1" style="opacity:0.8">真实按钮</div>';
 const target=frame.contentDocument!.querySelector<HTMLElement>("[data-layout-component]")!;
 for(const [node,values] of [[target,{offsetWidth:200,offsetHeight:50}],[frame,{offsetWidth:400}],[host,{clientWidth:400,clientHeight:200}]] as const)for(const [key,value] of Object.entries(values))Object.defineProperty(node,key,{configurable:true,value});
 const rect={left:0,top:0,width:200,height:100,right:200,bottom:100,x:0,y:0,toJSON(){return this;}};
 frame.getBoundingClientRect=()=>rect;host.getBoundingClientRect=()=>rect;target.getBoundingClientRect=()=>({...rect,left:50,top:50,width:200,height:50,right:250,bottom:100});
 const changed=vi.fn(),binding:LayoutMotionStageBinding={componentId:"layout_1",phase:"emphasis",custom:{path:"once",tracks:{opacity:{from:100,to:50},rotate:{from:0,to:2}}},endpoint:"to",mode:"position",snap:false,baseline:false,onChange:changed};
 const props={frame:{current:frame},host:{current:host},revision:1,binding},view=render(<LayoutMotionStageCanvas {...props}/>);
 return {frame,host,target,callbacks,observed,changed,view,props,cleanup:()=>{view.unmount();frame.remove();host.remove();}};
}
it("edits confirmation motion directly on a native button, without requiring a nested button",async()=>{
 const t=setup(),button=t.frame.contentDocument!.createElement("button");button.setAttribute("data-reading-object","choice");button.style.opacity="0.8";t.target.replaceWith(button);for(const [key,value] of Object.entries({offsetWidth:200,offsetHeight:50}))Object.defineProperty(button,key,{configurable:true,value});button.getBoundingClientRect=t.target.getBoundingClientRect;
 t.view.rerender(<LayoutMotionStageCanvas {...t.props} binding={{...t.props.binding,nativeTarget:"choice",phase:"click",custom:{path:"once",tracks:{x:{from:0,to:10}}}}}/>);await waitFor(()=>expect(button.style.translate).toBe("10% 0%"));fireEvent.keyDown(screen.getByRole("button",{name:"拖动组件动效位移"}),{key:"ArrowRight"});expect(t.changed.mock.lastCall![0].tracks.x.to).toBe(11);t.cleanup();
});
it("keeps a hidden first number in source ordering when locating the second option",async()=>{
 const t=setup();t.target.setAttribute("data-reading-object","choiceNumber");const hidden=t.target.cloneNode(true) as HTMLElement;hidden.hidden=true;t.target.before(hidden);t.view.rerender(<LayoutMotionStageCanvas {...t.props} binding={{...t.props.binding,nativeTarget:"choiceNumber",nativeInstance:1,custom:{path:"once",tracks:{x:{from:0,to:12}}}}}/>);await waitFor(()=>expect(t.target.style.translate).toBe("12% 0%"));expect(hidden.style.translate).toBe("");t.cleanup();
});
it("selects the requested visible number instance, excludes old choice copies and keeps zoomed dragging in object units",async()=>{
 const t=setup();t.target.removeAttribute("data-layout-component");t.target.setAttribute("data-reading-object","choiceNumber");const second=t.target.cloneNode(true) as HTMLElement;second.style.opacity="0.6";t.target.after(second);
 for(const [key,value] of Object.entries({offsetWidth:200,offsetHeight:50}))Object.defineProperty(second,key,{configurable:true,value});second.getBoundingClientRect=()=>({...t.target.getBoundingClientRect(),left:250});
 const layer=t.frame.contentDocument!.createElement("div");layer.className="player-choice-exit-layer";layer.append(t.target.cloneNode(true));t.target.before(layer);
 t.frame.getBoundingClientRect=()=>({...t.target.getBoundingClientRect(),left:0,top:0,width:800,height:400});
 const binding={...t.props.binding,nativeTarget:"choiceNumber" as const,nativeInstance:1,custom:{path:"once" as const,tracks:{x:{from:0,to:8},opacity:{from:100,to:50}}}};
 t.view.rerender(<LayoutMotionStageCanvas {...t.props} viewportKey="zoom2" binding={binding}/>);await waitFor(()=>expect(second.style.translate).toBe("8% 0%"));expect(second.style.opacity).toBe("0.3");expect(t.target.style.translate).toBe("");expect(t.view.container.querySelector('[data-stage-focus-point]')).toHaveAttribute("cx","700");
 const handle=screen.getByRole("button",{name:"拖动组件动效位移"});fireEvent.pointerDown(handle,{button:0,clientX:100,clientY:100});fireEvent.pointerMove(handle,{clientX:120,clientY:100});fireEvent.pointerUp(handle);expect(t.changed.mock.lastCall![0].tracks.x.to).toBe(13);
 t.view.rerender(<LayoutMotionStageCanvas {...t.props} viewportKey="zoom2" binding={{...binding,nativeInstance:0}}/>);await waitFor(()=>expect(t.target.style.translate).toBe("8% 0%"));expect(second.style.translate).toBe("");expect(second.style.opacity).toBe("0.6");t.cleanup();
});
it("applies static endpoint styles without accumulating opacity during resize and restores original styles for baseline and cleanup",async()=>{
 const t=setup();await waitFor(()=>expect(t.target.style.opacity).toBe("0.4"));
 await act(async()=>{t.callbacks.forEach(fn=>fn([],{} as ResizeObserver));await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));});expect(t.target.style.opacity).toBe("0.4");
 t.view.rerender(<LayoutMotionStageCanvas {...t.props} binding={{...t.props.binding,baseline:true}}/>);await waitFor(()=>expect(t.target.getAttribute("style")).toBe("opacity:0.8"));expect(t.changed).not.toHaveBeenCalled();t.cleanup();expect(t.target.getAttribute("style")).toBe("opacity:0.8");
});
it("keeps pointer drafts local, commits one scaled gesture, and discards Escape, pointer cancellation and focus loss",async()=>{
 const t=setup(),handle=await screen.findByRole("button",{name:"拖动组件动效位移"});
 fireEvent.pointerDown(handle,{button:0,clientX:100,clientY:100});fireEvent.pointerMove(handle,{clientX:120,clientY:100});expect(t.changed).not.toHaveBeenCalled();fireEvent.pointerUp(handle,{clientX:120,clientY:100});expect(t.changed).toHaveBeenCalledTimes(1);expect(t.changed.mock.lastCall![0].tracks.x).toEqual({from:0,to:20});
 for(const cancel of [()=>fireEvent.keyDown(handle,{key:"Escape"}),()=>fireEvent.pointerCancel(handle),()=>fireEvent(window,new Event("blur"))]){fireEvent.pointerDown(handle,{button:0,clientX:100,clientY:100});fireEvent.pointerMove(handle,{clientX:130,clientY:100});cancel();fireEvent.pointerUp(handle,{clientX:130,clientY:100});}
 expect(t.changed).toHaveBeenCalledTimes(1);t.cleanup();
});
it("renders eased read-only samples and reference outlines without exposing editing handles or writing endpoint values",async()=>{
 const t=setup();t.view.rerender(<LayoutMotionStageCanvas {...t.props} binding={{...t.props.binding,sample:.5,easing:"linear",referencePose:{x:0,y:0,rotate:0,scale:100,opacity:100,brightness:100}}}/>);
 await waitFor(()=>expect(t.target.style.opacity).toBe("0.6"));expect(t.target.style.rotate).toBe("1deg");expect(screen.queryByRole("button",{name:"拖动组件动效位移"})).toBeNull();expect(screen.getByLabelText("参照姿态轮廓")).toBeInTheDocument();expect(t.changed).not.toHaveBeenCalled();expect(t.props.binding.custom.tracks.rotate).toEqual({from:0,to:2});t.cleanup();
});
it("observes player nodes in their own document and keeps the outer host observer separate",async()=>{
 const t=setup(),inner:Element[]=[];Object.defineProperty(t.frame.contentWindow,"ResizeObserver",{configurable:true,value:class{observe(element:Element){inner.push(element);}unobserve(){}disconnect(){}}});
 t.view.rerender(<LayoutMotionStageCanvas {...t.props} revision={2}/>);await waitFor(()=>expect(inner).toContain(t.target));expect(t.observed).toContain(t.host);expect(t.observed).not.toContain(t.target);expect(t.changed).not.toHaveBeenCalled();t.cleanup();
});
it("updates the actual transform origin even when endpoint values stay unchanged and restores it on baseline comparison",async()=>{
 const t=setup();t.view.rerender(<LayoutMotionStageCanvas {...t.props} binding={{...t.props.binding,mode:"origin",custom:{...t.props.binding.custom,origin:{x:0,y:100}}}}/>);await waitFor(()=>expect(t.target.style.transformOrigin).toBe("0% 100%"));expect(await screen.findByRole("button",{name:"拖动组件动作中心"})).toBeInTheDocument();expect(t.changed).not.toHaveBeenCalled();
 t.view.rerender(<LayoutMotionStageCanvas {...t.props} binding={{...t.props.binding,mode:"origin",baseline:true}}/>);await waitFor(()=>expect(t.target.style.transformOrigin).toBe(""));t.cleanup();
});

it("drags curve controls locally, cancels gestures, nudges one control and keeps a sampled route read-only",async()=>{
 const t=setup(),custom={...t.props.binding.custom,curve:{outgoing:{x:0,y:-40},incoming:{x:0,y:-40}},tracks:{...t.props.binding.custom.tracks,x:{from:0,to:20},y:{from:0,to:0}}};t.view.rerender(<LayoutMotionStageCanvas {...t.props} binding={{...t.props.binding,mode:"curve",custom}}/>);const handle=await screen.findByRole("button",{name:"拖动路径控制点1"});expect(screen.getByLabelText("组件运动路线")).toBeInTheDocument();
 fireEvent.pointerDown(handle,{button:0,clientX:100,clientY:100});fireEvent.pointerMove(handle,{clientX:120,clientY:105});expect(t.changed).not.toHaveBeenCalled();fireEvent.pointerUp(handle);expect(t.changed).toHaveBeenCalledTimes(1);expect(t.changed.mock.lastCall![0].curve).toEqual({outgoing:{x:20,y:-20},incoming:{x:0,y:-40}});expect(t.changed.mock.lastCall![0].tracks).toEqual(custom.tracks);
 for(const cancel of [()=>fireEvent.keyDown(handle,{key:"Escape"}),()=>fireEvent.pointerCancel(handle),()=>fireEvent(window,new Event("blur"))]){fireEvent.pointerDown(handle,{button:0,clientX:100,clientY:100});fireEvent.pointerMove(handle,{clientX:130,clientY:100});cancel();fireEvent.pointerUp(handle);}
 expect(t.changed).toHaveBeenCalledTimes(1);fireEvent.keyDown(handle,{key:"ArrowLeft",shiftKey:true});expect(t.changed.mock.lastCall![0].curve.outgoing.x).toBe(-5);expect(t.changed.mock.lastCall![0].curve.incoming).toEqual(custom.curve.incoming);
 t.view.rerender(<LayoutMotionStageCanvas {...t.props} binding={{...t.props.binding,mode:"curve",custom,sample:.5,easing:"linear"}}/>);await waitFor(()=>expect(t.target.style.translate).toBe("10% -30%"));expect(screen.queryByRole("button",{name:"拖动路径控制点1"})).toBeNull();t.cleanup();
});

it("selects a curve side on the stage, keeps locked coordinates exact during gestures and ignores forbidden arrow nudges",async()=>{
 const t=setup(),selected=vi.fn(),custom={...t.props.binding.custom,curve:{outgoing:{x:1.125,y:-40.25},incoming:{x:8,y:12}},tracks:{...t.props.binding.custom.tracks,x:{from:0,to:20},y:{from:0,to:0}}};t.view.rerender(<LayoutMotionStageCanvas {...t.props} binding={{...t.props.binding,mode:"curve",custom,snap:true,curveScope:{side:"both",axis:"x"},onCurveSide:selected}}/>);const handle=await screen.findByRole("button",{name:"拖动路径控制点1"});fireEvent.pointerDown(handle,{button:0,clientX:100,clientY:100});expect(selected).toHaveBeenLastCalledWith("outgoing");fireEvent.pointerMove(handle,{clientX:120,clientY:105});fireEvent.pointerUp(handle);expect(t.changed).toHaveBeenCalledTimes(1);expect(t.changed.mock.lastCall![0].curve.outgoing).toEqual({x:21,y:-40.25});expect(t.changed.mock.lastCall![0].curve.incoming).toEqual(custom.curve.incoming);fireEvent.keyDown(handle,{key:"ArrowUp"});expect(t.changed).toHaveBeenCalledTimes(1);fireEvent.keyDown(handle,{key:"ArrowRight",shiftKey:true});expect(t.changed.mock.lastCall![0].curve.outgoing).toEqual({x:6.125,y:-40.25});
 fireEvent.pointerDown(handle,{button:0,clientX:100,clientY:100});fireEvent.pointerMove(handle,{clientX:130,clientY:100});t.view.rerender(<LayoutMotionStageCanvas {...t.props} binding={{...t.props.binding,mode:"curve",custom,snap:true,curveScope:{side:"outgoing",axis:"y"},onCurveSide:selected}}/>);fireEvent.pointerUp(handle);expect(t.changed).toHaveBeenCalledTimes(2);t.cleanup();
});

it("drags and nudges an intermediate route node locally, cancels unfinished movement and edits only the selected segment tangent",async()=>{
 const t=setup(),selected=vi.fn(),custom=insertLayoutMotionRouteNode({...t.props.binding.custom,curve:{outgoing:{x:0,y:-40},incoming:{x:0,y:-40}},tracks:{...t.props.binding.custom.tracks,x:{from:0,to:20},y:{from:0,to:0}}},0);t.view.rerender(<LayoutMotionStageCanvas {...t.props} binding={{...t.props.binding,mode:"route",custom,routeNode:0,onRouteNode:selected}}/>);const handle=await screen.findByRole("button",{name:"拖动路径节点1"});fireEvent.pointerDown(handle,{button:0,clientX:100,clientY:100});fireEvent.pointerMove(handle,{clientX:120,clientY:105});expect(t.changed).not.toHaveBeenCalled();fireEvent.pointerUp(handle);expect(t.changed).toHaveBeenCalledTimes(1);expect(selected).toHaveBeenCalledWith(0);expect(t.changed.mock.lastCall![0].curve.via[0]).toMatchObject({x:30,y:-10,at:50});expect(t.changed.mock.lastCall![0].tracks).toEqual(custom.tracks);
 fireEvent.pointerDown(handle,{button:0,clientX:100,clientY:100});fireEvent.pointerMove(handle,{clientX:140,clientY:100});fireEvent.keyDown(handle,{key:"Escape"});fireEvent.pointerUp(handle);expect(t.changed).toHaveBeenCalledTimes(1);fireEvent.keyDown(handle,{key:"ArrowRight"});expect(t.changed.mock.lastCall![0].curve.via[0].x).toBe(11);
 t.view.rerender(<LayoutMotionStageCanvas {...t.props} binding={{...t.props.binding,mode:"curve",custom,curveSegment:1}}/>);const tangent=await screen.findByRole("button",{name:"拖动路径控制点1"});fireEvent.pointerDown(tangent,{button:0,clientX:100,clientY:100});fireEvent.pointerMove(tangent,{clientX:120,clientY:100});fireEvent.pointerUp(tangent);expect(t.changed.mock.lastCall![0].curve.via[0].outgoing.x).toBe(25);expect(t.changed.mock.lastCall![0].curve.outgoing).toEqual(custom.curve!.outgoing);expect(t.changed.mock.lastCall![0].curve.via[0].x).toBe(10);t.cleanup();
});
it("renders exact one-way property keyframes without reapplying global easing or roundtrip and exposes no stage gesture",async()=>{
 const t=setup();t.view.rerender(<LayoutMotionStageCanvas {...t.props} binding={{...t.props.binding,custom:{...t.props.binding.custom,path:"roundtrip",tracks:{...t.props.binding.custom.tracks,opacity:{from:100,to:50,via:[{at:40,value:20}]}}},mode:"keyframes",oneWayProgress:.4,easing:"ease-in"}}/>);await waitFor(()=>expect(t.target.style.opacity).toBe("0.16"));expect(t.target.style.rotate).toBe("0.8deg");expect(screen.queryByRole("button",{name:"编辑属性关键帧"})).toBeNull();expect(t.changed).not.toHaveBeenCalled();t.cleanup();
});
