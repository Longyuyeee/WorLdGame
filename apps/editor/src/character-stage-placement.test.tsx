import { createRef } from "react";
import { fireEvent,render,screen } from "@testing-library/react";
import { afterEach,expect,it,vi } from "vitest";
import { CharacterStagePlacementCanvas } from "./CharacterStagePlacementCanvas";
afterEach(()=>vi.unstubAllGlobals());
it("commits one stage movement on release, cancels gestures and keeps mode keyboard controls independent",async()=>{
 vi.stubGlobal("DOMMatrixReadOnly",class{a:number;b=0;c=0;d:number;e:number;f:number;constructor(value?:string){const art=value?.includes("matrix(");this.a=art?.8:1;this.d=this.a;this.e=art?-100:0;this.f=art?-400:0;}});
 vi.stubGlobal("PointerEvent",class extends MouseEvent{readonly pointerId:number;constructor(type:string,options:PointerEventInit){super(type,options);this.pointerId=options.pointerId ?? 1;}});
 const iframe=document.createElement("iframe");document.body.append(iframe);const doc=iframe.contentDocument!;doc.body.innerHTML='<div class="player-stage-world"><div class="player-character-portrait-layer"><img data-stage-slot="main" style="width:200px;height:400px;transform-origin:100px 400px;transform:matrix(0.8,0,0,0.8,-100,-400)"></div></div>';
 const world=doc.querySelector<HTMLElement>(".player-stage-world")!,layer=world.firstElementChild!,actor=layer.firstElementChild!;
 for(const element of [world,layer,actor])Object.defineProperties(element,{clientWidth:{value:element === actor?200:960},clientHeight:{value:element === actor?400:540},offsetLeft:{value:element === actor?240:0},offsetTop:{value:element === actor?400:0}});
 world.getBoundingClientRect=()=>({left:0,top:0,width:960,height:540} as DOMRect);
 const frame=createRef<HTMLIFrameElement>(),host=createRef<HTMLDivElement>(),change=vi.fn();frame.current=iframe;host.current=document.createElement("div");Object.defineProperties(host.current,{clientWidth:{value:120},clientHeight:{value:100}});
 const binding={owner:"placement",label:"人物",geometry:{x:25,y:80,scale:.8,rotation:0,anchorX:.5,anchorY:1},mode:"position" as const,keepPicture:true,onChange:change};
 const view=render(<CharacterStagePlacementCanvas frame={frame} host={host} revision={1} scale={.5} preview={{binding,slot:"main"}}/>);
 try{
  const handle=await screen.findByRole("button",{name:"舞台拖动人物站位"});fireEvent.pointerDown(handle,{pointerId:1,button:0,clientX:120,clientY:120});fireEvent.pointerMove(handle,{pointerId:1,clientX:130,clientY:135,altKey:true});expect(change).not.toHaveBeenCalled();fireEvent.pointerUp(handle,{pointerId:1});expect(change).toHaveBeenLastCalledWith({...binding.geometry,x:27.08,y:85.56});
  fireEvent.pointerDown(handle,{pointerId:2,button:0,clientX:120,clientY:120});fireEvent.pointerMove(handle,{pointerId:2,clientX:180,clientY:180});fireEvent.pointerCancel(handle,{pointerId:2});expect(change).toHaveBeenCalledTimes(1);
  fireEvent.pointerDown(handle,{pointerId:3,button:0,clientX:120,clientY:120});fireEvent.pointerMove(handle,{pointerId:3,clientX:180,clientY:180});fireEvent.keyDown(handle,{key:"Escape"});fireEvent.pointerUp(handle,{pointerId:3});expect(change).toHaveBeenCalledTimes(1);
  fireEvent.keyDown(handle,{key:"ArrowRight",shiftKey:true});expect(change).toHaveBeenLastCalledWith({...binding.geometry,x:26});
  view.rerender(<CharacterStagePlacementCanvas frame={frame} host={host} revision={1} scale={.5} preview={{binding:{...binding,geometry:{...binding.geometry,x:46.895,y:61.8385}},slot:"main"}}/>);fireEvent.keyDown(handle,{key:"ArrowRight"});expect(change).toHaveBeenLastCalledWith({...binding.geometry,x:46.995,y:61.8385});
  fireEvent.pointerDown(handle,{pointerId:4,button:0,clientX:120,clientY:120});fireEvent.pointerMove(handle,{pointerId:4,clientX:130,clientY:120,altKey:true});fireEvent.pointerUp(handle,{pointerId:4});expect(change).toHaveBeenLastCalledWith({...binding.geometry,x:48.98,y:61.8385});
  view.rerender(<CharacterStagePlacementCanvas frame={frame} host={host} revision={1} scale={.5} preview={{binding:{...binding,mode:"scale"},slot:"main"}}/>);fireEvent.keyDown(screen.getByRole("button",{name:"舞台拖动人物大小"}),{key:"ArrowUp"});expect(change).toHaveBeenLastCalledWith({...binding.geometry,scale:.81});
  view.rerender(<CharacterStagePlacementCanvas frame={frame} host={host} revision={1} scale={.5} preview={{binding:{...binding,mode:"rotation"},slot:"main"}}/>);const rotation=screen.getByRole("button",{name:"舞台拖动人物旋转"});expect(rotation).toHaveAttribute("transform","translate(102 40)");fireEvent.keyDown(rotation,{key:"ArrowLeft",shiftKey:true});expect(change).toHaveBeenLastCalledWith({...binding.geometry,rotation:-15});
 }finally{view.unmount();iframe.remove();}
});
