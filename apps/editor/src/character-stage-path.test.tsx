import { createRef } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { characterPathStagePoint, characterPathStageValue, type CharacterStagePathGeometry } from "./character-stage-path";
import { CharacterStagePathCanvas } from "./CharacterStagePathCanvas";
import type { CharacterStagePathBinding } from "./motion-editing-view";

afterEach(()=>vi.unstubAllGlobals());
const geometry:CharacterStagePathGeometry={originX:80,originY:300,xx:0,xy:.5,yx:-.5,yy:0,stageWidth:960,stageHeight:540,characterWidth:270,characterHeight:480};
it("maps and inverts pixel, stage and art units under a rotated scaled camera, including exit strength",()=>{
  for(const unit of ["px","stage","character"] as const)for(const strength of [.25,1,2]){
    const point={x:12.34,y:-7.89},screen=characterPathStagePoint(geometry,unit,strength,point);
    expect(characterPathStageValue(geometry,unit,strength,screen)).toEqual(point);
  }
  expect(characterPathStagePoint({...geometry,xx:.5,xy:0,yx:0,yy:.5},"stage",2,{x:10,y:10})).toEqual({x:176,y:354});
  expect(characterPathStageValue({...geometry,xx:0,xy:0},"px",1,{x:10,y:10})).toBeNull();
  expect(characterPathStageValue({...geometry,xx:1,xy:0,yx:0,yy:1},"stage",1,{x:99999,y:-99999})).toEqual({x:100,y:-100});
});

it("commits a stage drag only on release, cancels interrupted gestures, and selects another node",async()=>{
  vi.stubGlobal("DOMMatrixReadOnly",class{a=1;b=0;c=0;d=1;});
  vi.stubGlobal("PointerEvent",class extends MouseEvent{readonly pointerId:number;constructor(type:string,options:PointerEventInit){super(type,options);this.pointerId=options.pointerId ?? 1;}});
  const iframe=document.createElement("iframe");document.body.append(iframe);const doc=iframe.contentDocument!;
  doc.body.innerHTML='<div class="player-stage-world"><div class="player-character-portrait-layer"><img data-stage-slot="main" style="width:200px;height:400px;transform:scale(0.8)"></div></div>';
  const world=doc.querySelector<HTMLElement>(".player-stage-world")!,layer=world.firstElementChild!,actor=layer.firstElementChild!;
  for(const element of [world,layer,actor])Object.defineProperties(element,{clientWidth:{value:element === actor?200:960},clientHeight:{value:element === actor?400:540},offsetLeft:{value:element === actor?240:0},offsetTop:{value:element === actor?400:0}});
  world.getBoundingClientRect=()=>({left:0,top:0,width:960,height:540} as DOMRect);
  const host=document.createElement("div"),change=vi.fn(),select=vi.fn();
  const binding:CharacterStagePathBinding={owner:"test",label:"持续",index:0,unit:"stage",strength:2,reverse:false,path:{x:20,y:0,control1X:12,control1Y:-3,control2X:16,control2Y:-3,via:[{x:8,y:-6,control1X:2,control1Y:-10,control2X:6,control2Y:-10,time:1,hold:2}]},onChange:change,onSelect:select};
  const frameRef=createRef<HTMLIFrameElement>();frameRef.current=iframe;const hostRef=createRef<HTMLDivElement>();hostRef.current=host;
  const view=render(<CharacterStagePathCanvas frame={frameRef} host={hostRef} revision={1} scale={.5} preview={{binding,slot:"main"}}/>);
  try{
    const control=await screen.findByRole("button",{name:"舞台拖动控制点1"});await waitFor(()=>expect(control).toHaveAttribute("transform","translate(139.2 146)"));
    fireEvent.pointerDown(control,{pointerId:1,button:0});fireEvent.pointerMove(control,{pointerId:1,clientX:216,clientY:200});expect(change).not.toHaveBeenCalled();
    fireEvent.pointerUp(control,{pointerId:1});expect(change).toHaveBeenCalledTimes(1);expect(change.mock.calls[0]![0]).toMatchObject({control1X:12,via:[{control1X:10,control1Y:0,time:1,hold:2}]});
    fireEvent.pointerDown(control,{pointerId:2,button:0});fireEvent.pointerMove(control,{pointerId:2,clientX:250,clientY:220});fireEvent.pointerCancel(control,{pointerId:2});expect(change).toHaveBeenCalledTimes(1);
    fireEvent.pointerDown(control,{pointerId:3,button:0});fireEvent.pointerMove(control,{pointerId:3,clientX:250,clientY:220});fireEvent.keyDown(control,{key:"Escape"});fireEvent.pointerUp(control,{pointerId:3});expect(change).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(control,{key:"ArrowRight",shiftKey:true});expect(change.mock.calls.at(-1)![0].via[0].control1X).toBe(3);
    fireEvent.click(screen.getByRole("button",{name:"舞台选择第2段路径"}));expect(select).toHaveBeenCalledWith(1);
  }finally{view.unmount();iframe.remove();}
});
