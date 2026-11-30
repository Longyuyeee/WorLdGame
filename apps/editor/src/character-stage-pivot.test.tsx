import { createRef } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { CharacterStagePivotCanvas } from "./CharacterStagePivotCanvas";
import { characterStageArtPoint, characterStageArtValue } from "./character-stage-path";
import { snapCharacterStagePath } from "./character-stage-path-snapping";
import type { CharacterStagePivotBinding } from "./motion-editing-view";

afterEach(()=>vi.unstubAllGlobals());
it("inverts a rotated non-centred art box, clamps to its bounds and rejects singular geometry",()=>{
  const art={originX:123,originY:81,xx:1.2,xy:.8,yx:-1.6,yy:2.4};
  for(const pivot of [{pivotX:0,pivotY:0},{pivotX:23.45,pivotY:78.91},{pivotX:100,pivotY:100}])expect(characterStageArtValue(art,characterStageArtPoint(art,pivot))).toEqual(pivot);
  expect(characterStageArtValue(art,characterStageArtPoint(art,{pivotX:-10,pivotY:120}))).toEqual({pivotX:0,pivotY:100});
  expect(characterStageArtValue({...art,xx:0,xy:0},{x:1,y:1})).toBeNull();
});
it("snaps paths with screen-space tolerance, allows Alt freedom and Shift axis locking without changing route timing",()=>{
  const geometry={originX:80,originY:300,xx:0,xy:.5,yx:-.5,yy:0,stageWidth:960,stageHeight:540,characterWidth:270,characterHeight:480};
  const path={x:20,y:0,control1X:12,control1Y:-3,control2X:16,control2Y:-3,via:[{x:8,y:-6,control1X:2,control1Y:-10,control2X:6,control2Y:-10,time:1,hold:2}]},before=JSON.stringify(path);
  const result=snapCharacterStagePath(geometry,"stage",2,path,0,"control1",{x:7.9,y:-5.8},{grid:0,align:true},{alt:false,shift:false});expect(result.point).toEqual({x:8,y:-6});expect(result.guides.map(g=>g.source)).toEqual(["point","point"]);
  expect(snapCharacterStagePath(geometry,"stage",2,path,0,"control1",{x:7.9,y:-5.8},{grid:1,align:true},{alt:true,shift:false}).point).toEqual({x:7.9,y:-5.8});
  expect(snapCharacterStagePath(geometry,"stage",2,path,0,"control1",{x:7.9,y:-9},{grid:1,align:false},{alt:false,shift:true}).point).toEqual({x:8,y:-10});
  const px={...geometry,xx:1,xy:0,yx:0,yy:1};expect(snapCharacterStagePath(px,"px",1,path,0,"end",{x:239,y:0},{grid:32,align:false},{alt:false,shift:false}).point.x).toBe(239);
  expect(JSON.stringify(path)).toBe(before);
});
it("drags a pivot on actual art geometry, commits only on release and supports snap bypass, cancel and keyboard",async()=>{
  vi.stubGlobal("DOMMatrixReadOnly",class{a:number;b=0;c=0;d:number;e:number;f:number;constructor(value?:string){const art=value?.includes("matrix(");this.a=art ? .8 : 1;this.d=this.a;this.e=art?-100:0;this.f=art?-400:0;}});
  vi.stubGlobal("PointerEvent",class extends MouseEvent{readonly pointerId:number;constructor(type:string,options:PointerEventInit){super(type,options);this.pointerId=options.pointerId ?? 1;}});
  const iframe=document.createElement("iframe");document.body.append(iframe);const doc=iframe.contentDocument!;
  doc.body.innerHTML='<div class="player-stage-world"><div class="player-character-portrait-layer"><img data-stage-slot="main" style="width:200px;height:400px;transform-origin:100px 400px;transform:matrix(0.8,0,0,0.8,-100,-400)"></div></div>';
  const world=doc.querySelector<HTMLElement>(".player-stage-world")!,layer=world.firstElementChild!,actor=layer.firstElementChild!;
  for(const element of [world,layer,actor])Object.defineProperties(element,{clientWidth:{value:element === actor?200:960},clientHeight:{value:element === actor?400:540},offsetLeft:{value:element === actor?240:0},offsetTop:{value:element === actor?400:0}});
  world.getBoundingClientRect=()=>({left:0,top:0,width:960,height:540} as DOMRect);
  const frame=createRef<HTMLIFrameElement>(),host=createRef<HTMLDivElement>(),change=vi.fn();frame.current=iframe;host.current=document.createElement("div");
  const binding:CharacterStagePivotBinding={owner:"pivot",pivotX:50,pivotY:100,label:"动作中心",onChange:change};
  const view=render(<CharacterStagePivotCanvas frame={frame} host={host} revision={1} scale={.5} preview={{binding,slot:"main"}}/>);
  try{
    const handle=await screen.findByRole("button",{name:"舞台拖动动作中心"});expect(handle).toHaveAttribute("transform","translate(120 200)");
    fireEvent.pointerDown(handle,{pointerId:1,button:0});fireEvent.pointerMove(handle,{pointerId:1,clientX:124,clientY:122});expect(change).not.toHaveBeenCalled();fireEvent.pointerUp(handle,{pointerId:1});expect(change).toHaveBeenLastCalledWith({pivotX:50,pivotY:50});
    fireEvent.pointerDown(handle,{pointerId:2,button:0});fireEvent.pointerMove(handle,{pointerId:2,clientX:124,clientY:122,altKey:true});fireEvent.pointerUp(handle,{pointerId:2});expect(change).toHaveBeenLastCalledWith({pivotX:55,pivotY:51.25});
    fireEvent.pointerDown(handle,{pointerId:3,button:0});fireEvent.pointerMove(handle,{pointerId:3,clientX:100,clientY:100});fireEvent.keyDown(handle,{key:"Escape"});fireEvent.pointerUp(handle,{pointerId:3});expect(change).toHaveBeenCalledTimes(2);
    fireEvent.keyDown(handle,{key:"ArrowRight",shiftKey:true});expect(change).toHaveBeenLastCalledWith({pivotX:51,pivotY:100});
    fireEvent.keyDown(handle,{key:"Home"});expect(change).toHaveBeenLastCalledWith({pivotX:50,pivotY:50});
  }finally{view.unmount();iframe.remove();}
});
