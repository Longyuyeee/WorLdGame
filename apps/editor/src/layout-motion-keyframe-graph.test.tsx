import { useState } from "react";
import { fireEvent,render,screen } from "@testing-library/react";
import { afterEach,expect,it,vi } from "vitest";
import { LayoutMotionKeyframeSettings } from "./LayoutMotionKeyframeSettings";
import type { WebLayoutMotionCustom } from "@world-studio/project-domain";
const custom:WebLayoutMotionCustom={path:"once",origin:{x:45,y:0},tracks:{rotate:{from:.583,to:8,via:[{at:40,value:15}]},scale:{from:100,to:103}}};
afterEach(()=>vi.unstubAllGlobals());
function setup(){vi.stubGlobal("PointerEvent",MouseEvent);const changed=vi.fn(),preview=vi.fn(),position=vi.fn();function Host(){const [value,setValue]=useState(custom);return <LayoutMotionKeyframeSettings custom={value} track="rotate" onTrack={()=>{}} onChange={v=>{changed(v);setValue(v);}} onPreview={preview} onPosition={position}/>;}render(<Host/>);const svg=screen.getByRole("group",{name:"旋转关键帧曲线"});svg.getBoundingClientRect=()=>({left:0,top:0,x:0,y:0,width:300,height:160,right:300,bottom:160,toJSON(){return this;}});return {changed,preview,position};}
it("shows live pointer drafts, commits once at release and cancels Escape, pointer cancellation, lost capture and focus loss",()=>{
 const t=setup(),dot=screen.getByRole("button",{name:"选择旋转关键帧2"});fireEvent.pointerDown(dot,{button:0,clientX:100,clientY:50});fireEvent.pointerMove(dot,{clientX:125.2,clientY:38.4});expect(t.changed).not.toHaveBeenCalled();expect(t.preview.mock.lastCall![0].tracks.rotate.via[0].at).toBe(50);fireEvent.pointerUp(dot);expect(t.changed).toHaveBeenCalledTimes(1);expect(t.changed.mock.lastCall![0].tracks.scale).toEqual(custom.tracks.scale);
 for(const cancel of [()=>fireEvent.keyDown(dot,{key:"Escape"}),()=>fireEvent.pointerCancel(dot),()=>fireEvent.lostPointerCapture(dot),()=>fireEvent(window,new Event("blur"))]){fireEvent.pointerDown(dot,{button:0,clientX:100,clientY:50});fireEvent.pointerMove(dot,{clientX:130,clientY:40});cancel();fireEvent.pointerUp(dot);}expect(t.changed).toHaveBeenCalledTimes(1);expect(t.preview.mock.lastCall![0]).toBeNull();expect(t.position.mock.lastCall![0]).toBe(50);
});
it("navigates points by keyboard, changes only the chosen value/time and protects endpoint times",()=>{
 const t=setup(),first=screen.getByRole("button",{name:"选择旋转关键帧1"}),middle=screen.getByRole("button",{name:"选择旋转关键帧2"});fireEvent.keyDown(first,{key:"ArrowRight"});expect(t.changed).not.toHaveBeenCalled();fireEvent.keyDown(middle,{key:"ArrowUp",shiftKey:true});expect(t.changed.mock.lastCall![0].tracks.rotate.via).toEqual([{at:40,value:20}]);fireEvent.keyDown(middle,{key:"ArrowLeft"});expect(t.changed.mock.lastCall![0].tracks.rotate.via).toEqual([{at:39,value:20}]);expect(t.changed.mock.lastCall![0].tracks.rotate.from).toBe(.583);
});
