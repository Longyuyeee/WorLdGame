import {fireEvent,render,screen} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import {ParticleBurstTimeline} from "./ParticleBurstTimeline";
afterEach(()=>vi.unstubAllGlobals());
it("previews drag timing, commits once, respects neighbours, cancels lost gestures and supports keyboard fine tuning",()=>{
 vi.stubGlobal('PointerEvent',class extends MouseEvent {readonly pointerId:number;constructor(type:string,opts:PointerEventInit){super(type,opts);this.pointerId=opts.pointerId??1;}});
 const rows=[{at:0,count:12,enabled:true},{at:500,count:24,enabled:true},{at:1000,count:36,enabled:false}],commit=vi.fn(),preview=vi.fn(),r=render(<ParticleBurstTimeline rows={rows} selected={1} disabled={false} onSelect={vi.fn()} onCommit={commit} onPreview={preview}/>);r.container.querySelector('.particle-burst-track')!.getBoundingClientRect=()=>({left:0,top:0,width:1044,height:84} as DOMRect);const handle=screen.getByRole('button',{name:'第2次爆发时间控制点'});
 fireEvent.pointerDown(handle,{pointerId:1,button:0,clientX:300});fireEvent.pointerMove(handle,{pointerId:1,clientX:400});expect(preview).toHaveBeenLastCalledWith([rows[0],{...rows[1]!,at:660},rows[2]]);expect(commit).not.toHaveBeenCalled();fireEvent.pointerUp(handle,{pointerId:1});expect(commit).toHaveBeenCalledExactlyOnceWith([rows[0],{...rows[1]!,at:660},rows[2]]);
 fireEvent.pointerDown(handle,{pointerId:2,button:0,clientX:300});fireEvent.pointerMove(handle,{pointerId:2,clientX:3000});expect(preview.mock.calls.at(-1)![0][1].at).toBe(999);fireEvent.keyDown(handle,{key:'Escape'});fireEvent.pointerUp(handle,{pointerId:2});expect(commit).toHaveBeenCalledTimes(1);
 fireEvent.pointerDown(handle,{pointerId:3,button:0,clientX:300});fireEvent.pointerMove(handle,{pointerId:3,clientX:0});fireEvent.lostPointerCapture(handle,{pointerId:3});expect(commit).toHaveBeenCalledTimes(1);fireEvent.keyDown(handle,{key:'ArrowRight',shiftKey:true});expect(commit.mock.calls.at(-1)![0][1].at).toBe(600);r.unmount();expect(preview).toHaveBeenLastCalledWith(null);
});
