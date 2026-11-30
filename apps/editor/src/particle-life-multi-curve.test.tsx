import {fireEvent,render,screen} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import {ParticleLifeMultiCurve} from "./ParticleLifeMultiCurve";
import {readStageParticleLifeCurve} from "@world-studio/story-core";
afterEach(()=>vi.unstubAllGlobals());
it("edits negative angular velocity without clipping it to zero",()=>{
 const points=readStageParticleLifeCurve("0,-120,linear/50,0,linear/100,120,linear","spin")!,commit=vi.fn();render(<ParticleLifeMultiCurve label="自转" points={points} min={-720} max={720} unit="°/秒" color={false} selected={0} disabled={false} onSelect={vi.fn()} onPreview={vi.fn()} onCommit={commit}/>);fireEvent.keyDown(screen.getByRole("button",{name:"粒子自转生命第1点控制点"}),{key:"ArrowDown",shiftKey:true});expect(commit.mock.calls[0]![0][0].value).toBe(-130);expect(screen.getByText(/-120°\/秒/u)).toBeTruthy();
});
it("previews and commits one bounded point drag, cancels pointer loss/Escape and constrains keyboard motion to neighbors",()=>{
 vi.stubGlobal("PointerEvent",class extends MouseEvent {readonly pointerId:number;constructor(type:string,opts:PointerEventInit){super(type,opts);this.pointerId=opts.pointerId??1;}});
 const points=readStageParticleLifeCurve("0,0,linear/50,100,ease-out/80,80,hold/100,0,linear","size")!,commit=vi.fn(),preview=vi.fn(),select=vi.fn(),r=render(<ParticleLifeMultiCurve label="大小" points={points} max={300} color={false} selected={1} disabled={false} onSelect={select} onPreview={preview} onCommit={commit}/>);r.container.querySelector(".particle-life-multi-canvas")!.getBoundingClientRect=()=>({width:344,height:144} as DOMRect);const handle=screen.getByRole("button",{name:"粒子大小生命第2点控制点"});
 fireEvent.pointerDown(handle,{pointerId:1,button:0,clientX:172,clientY:100});fireEvent.pointerMove(handle,{pointerId:1,clientX:232,clientY:80});expect(preview.mock.calls.at(-1)![0][1]).toEqual({at:70,value:160,easing:"ease-out"});expect(commit).not.toHaveBeenCalled();fireEvent.pointerUp(handle,{pointerId:1});expect(commit).toHaveBeenCalledOnce();expect(commit.mock.calls[0]![0][1]).toEqual({at:70,value:160,easing:"ease-out"});
 fireEvent.pointerDown(handle,{pointerId:2,button:0,clientX:172,clientY:100});fireEvent.pointerMove(handle,{pointerId:2,clientX:999,clientY:-999});expect(preview.mock.calls.at(-1)![0][1]).toMatchObject({at:79,value:300});fireEvent.keyDown(handle,{key:"Escape"});fireEvent.pointerUp(handle,{pointerId:2});expect(commit).toHaveBeenCalledTimes(1);expect(preview).toHaveBeenLastCalledWith(null);
 fireEvent.pointerDown(handle,{pointerId:3,button:0,clientX:172,clientY:100});fireEvent.pointerMove(handle,{pointerId:3,clientX:200,clientY:90});fireEvent.lostPointerCapture(handle,{pointerId:3});expect(commit).toHaveBeenCalledTimes(1);
 fireEvent.keyDown(handle,{key:"ArrowRight",shiftKey:true});expect(commit.mock.calls.at(-1)![0][1].at).toBe(60);r.unmount();expect(preview).toHaveBeenLastCalledWith(null);
});
