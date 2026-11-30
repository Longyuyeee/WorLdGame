import {fireEvent,render,screen} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import {StageParticleRegionEditor} from "./StageParticleRegionEditor";
afterEach(()=>vi.unstubAllGlobals());
it("previews a continuous emitter drag, commits once, bounds resize and cancels Escape or pointer loss",()=>{
 vi.stubGlobal("PointerEvent",class extends MouseEvent {readonly pointerId:number;constructor(type:string,opts:PointerEventInit){super(type,opts);this.pointerId=opts.pointerId??1;}});
 const value={emitterX:50,emitterY:50,emitterWidth:30,emitterHeight:20},commit=vi.fn(),preview=vi.fn(),r=render(<StageParticleRegionEditor value={value} direction={90} onPreview={preview} onCommit={commit}/>);r.container.querySelector(".particle-region-canvas")!.getBoundingClientRect=()=>({left:0,top:0,width:1000,height:562.5} as DOMRect);const handle=screen.getByRole("button",{name:"移动粒子发射范围"});
 fireEvent.pointerDown(handle,{pointerId:1,button:0,clientX:500,clientY:281.25});fireEvent.pointerMove(handle,{pointerId:1,clientX:650,clientY:337.5});expect(preview).toHaveBeenLastCalledWith({...value,emitterX:65,emitterY:60});expect(commit).not.toHaveBeenCalled();fireEvent.pointerUp(handle,{pointerId:1});expect(commit).toHaveBeenCalledExactlyOnceWith({...value,emitterX:65,emitterY:60});
 fireEvent.pointerDown(handle,{pointerId:2,button:0,clientX:500,clientY:281.25});fireEvent.pointerMove(handle,{pointerId:2,clientX:700,clientY:337.5});fireEvent.keyDown(handle,{key:"Escape"});fireEvent.pointerUp(handle,{pointerId:2});expect(commit).toHaveBeenCalledTimes(1);expect(preview).toHaveBeenLastCalledWith(null);
 const resize=screen.getByRole("button",{name:"调整粒子发射范围大小"});fireEvent.pointerDown(resize,{pointerId:3,button:0,clientX:650,clientY:337.5});fireEvent.pointerMove(resize,{pointerId:3,clientX:3000,clientY:3000});fireEvent.pointerUp(resize,{pointerId:3});expect(commit).toHaveBeenLastCalledWith({...value,emitterWidth:200,emitterHeight:200});
 fireEvent.pointerDown(handle,{pointerId:4,button:0,clientX:500,clientY:281.25});fireEvent.pointerMove(handle,{pointerId:4,clientX:700,clientY:337.5});fireEvent.lostPointerCapture(handle,{pointerId:4});expect(commit).toHaveBeenCalledTimes(2);expect(preview).toHaveBeenLastCalledWith(null);
 fireEvent.keyDown(handle,{key:"ArrowDown",shiftKey:true});expect(commit).toHaveBeenLastCalledWith({...value,emitterY:60});
 fireEvent.pointerDown(handle,{pointerId:5,button:0,clientX:500,clientY:281.25});fireEvent.pointerMove(handle,{pointerId:5,clientX:700,clientY:337.5});r.unmount();expect(preview).toHaveBeenLastCalledWith(null);expect(commit).toHaveBeenCalledTimes(3);
});
