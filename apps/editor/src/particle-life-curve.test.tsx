import {fireEvent,render,screen} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import {ParticleLifeCurveEditor} from "./ParticleLifeCurveEditor";
afterEach(()=>vi.unstubAllGlobals());
it("maps signed angular velocity around zero and keeps keyboard edits inside the negative bound",()=>{
 const commit=vi.fn(),r=render(<ParticleLifeCurveEditor label="自转" value={{start:-120,mid:0,end:120,at:50}} min={-720} max={720} unit="°/秒" easing="linear" onCommit={commit} onPreview={vi.fn()}/>),mid=screen.getByRole("button",{name:"粒子自转生命中点控制点"});expect(mid.style.top).toContain("50%");fireEvent.keyDown(mid,{key:"ArrowDown"});expect(commit).toHaveBeenLastCalledWith({start:-120,mid:-1,end:120,at:50});expect(r.container.textContent).toContain("-120°/秒");
});
it("previews a bounded middle-point drag, commits once, cancels pointer loss/Escape and supports keyboard or unmount",()=>{
 vi.stubGlobal("PointerEvent",class extends MouseEvent {readonly pointerId:number;constructor(type:string,opts:PointerEventInit){super(type,opts);this.pointerId=opts.pointerId??1;}});
 const value={start:0,mid:100,end:0,at:50},commit=vi.fn(),preview=vi.fn(),r=render(<ParticleLifeCurveEditor label="大小" value={value} max={300} easing="linear" onCommit={commit} onPreview={preview}/>);r.container.querySelector(".particle-life-curve-canvas")!.getBoundingClientRect=()=>({width:344,height:144} as DOMRect);const mid=screen.getByRole("button",{name:"粒子大小生命中点控制点"});
 fireEvent.pointerDown(mid,{pointerId:1,button:0,clientX:172,clientY:100});fireEvent.pointerMove(mid,{pointerId:1,clientX:232,clientY:80});expect(preview).toHaveBeenLastCalledWith({...value,mid:160,at:70});expect(commit).not.toHaveBeenCalled();fireEvent.pointerUp(mid,{pointerId:1});expect(commit).toHaveBeenCalledExactlyOnceWith({...value,mid:160,at:70});
 fireEvent.pointerDown(mid,{pointerId:2,button:0,clientX:172,clientY:100});fireEvent.pointerMove(mid,{pointerId:2,clientX:999,clientY:-999});expect(preview).toHaveBeenLastCalledWith({...value,mid:300,at:99});fireEvent.keyDown(mid,{key:"Escape"});fireEvent.pointerUp(mid,{pointerId:2});expect(commit).toHaveBeenCalledTimes(1);expect(preview).toHaveBeenLastCalledWith(null);
 fireEvent.pointerDown(mid,{pointerId:3,button:0,clientX:172,clientY:100});fireEvent.pointerMove(mid,{pointerId:3,clientX:99,clientY:99});fireEvent.lostPointerCapture(mid,{pointerId:3});expect(commit).toHaveBeenCalledTimes(1);expect(preview).toHaveBeenLastCalledWith(null);
 fireEvent.keyDown(mid,{key:"ArrowRight",shiftKey:true});expect(commit).toHaveBeenLastCalledWith({...value,at:60});fireEvent.keyDown(mid,{key:"ArrowUp"});expect(commit).toHaveBeenLastCalledWith({...value,mid:101});
 fireEvent.pointerDown(mid,{pointerId:4,button:0,clientX:172,clientY:100});fireEvent.pointerMove(mid,{pointerId:4,clientX:200,clientY:70});r.unmount();expect(preview).toHaveBeenLastCalledWith(null);expect(commit).toHaveBeenCalledTimes(3);
});
