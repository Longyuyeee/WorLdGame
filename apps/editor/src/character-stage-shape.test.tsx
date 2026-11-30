import {createRef} from "react";
import {fireEvent,render,screen} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import {characterShapeArt,editCharacterStageShape} from "./character-stage-shape";
import {CharacterStageShapeCanvas} from "./CharacterStageShapeCanvas";
import {characterStageArtPoint} from "./character-stage-path";
import type {CharacterStageGeometry} from "./use-character-stage-geometry";
import type {StoryMotionShape} from "@world-studio/story-language";
const g:CharacterStageGeometry={path:{originX:80,originY:300,xx:0,xy:.5,yx:-.5,yy:0,stageWidth:960,stageHeight:540,characterWidth:200,characterHeight:400},art:{originX:280,originY:250,xx:0,xy:1,yx:-2,yy:0},rest:{width:200,height:400,originX:50,originY:100}};
const shape:StoryMotionShape={x:12,y:4,rotation:6,scale:1.035};
afterEach(()=>vi.unstubAllGlobals());
it("edits offsets in camera axes for px, stage and art percentages while preserving the other authored dimensions",()=>{
 for(const [unit,x,y] of [["px",52,24],["stage",16.17,7.7],["character",32,9]] as const){const source={...shape,unit,pivotX:20,pivotY:30},before=JSON.stringify(source),result=editCharacterStageShape(g,source,"offset",{x:100,y:100},{x:90,y:120},{snap:false,alt:false,shift:false});expect(result).toEqual({...source,x,y});expect(JSON.stringify(source)).toBe(before);}
 expect(editCharacterStageShape(g,shape,"offset",{x:0,y:0},{x:0,y:999},{snap:true,alt:false,shift:true})).toEqual({...shape,x:240});
 expect(editCharacterStageShape(g,{...shape,path:{control1X:1,control1Y:0,control2X:2,control2Y:0}},"offset",{x:0,y:0},{x:20,y:20},{snap:true,alt:false,shift:false})).toMatchObject({x:12,y:4});
});
it("rotates and scales about the selected translated pivot, clamps supported ranges and projects a stable peak footprint",()=>{
 const source={...shape,x:0,y:0,rotation:0,scale:1,pivotX:50,pivotY:100},options={snap:true,alt:false,shift:false};
 expect(characterShapeArt(g,source)).toEqual(g.art);
 const center=characterStageArtPoint(g.art,{pivotX:50,pivotY:100});
 expect(editCharacterStageShape(g,source,"rotation",{x:center.x+100,y:center.y},{x:center.x,y:center.y+100},options).rotation).toBe(45);
 expect(editCharacterStageShape(g,source,"scale",{x:center.x+100,y:center.y},{x:center.x+200,y:center.y},options).scale).toBe(1.5);
 const peak=characterShapeArt(g,{...source,rotation:45,scale:1.5});const result=characterStageArtPoint(peak,{pivotX:50,pivotY:100});expect(result.x).toBeCloseTo(center.x);expect(result.y).toBeCloseTo(center.y);
});
it("keeps a canvas gesture local, cancels without a write, commits once, and invalidates candidates when the source changes",async()=>{
 vi.stubGlobal("DOMMatrixReadOnly",class{a=1;b=0;c=0;d=1;e=0;f=0;});
 vi.stubGlobal("PointerEvent",class extends MouseEvent{readonly pointerId:number;constructor(type:string,options:PointerEventInit){super(type,options);this.pointerId=options.pointerId ?? 1;}});
 const iframe=document.createElement("iframe");document.body.append(iframe);const doc=iframe.contentDocument!;
 doc.body.innerHTML='<div class="player-stage-world"><div class="player-character-portrait-layer"><img data-stage-slot="b" style="width:200px;height:400px;transform-origin:100px 400px"></div></div>';
 const world=doc.querySelector<HTMLElement>(".player-stage-world")!,layer=world.firstElementChild!,actor=layer.firstElementChild!;
 for(const el of [world,layer,actor])Object.defineProperties(el,{clientWidth:{value:el===actor?200:960},clientHeight:{value:el===actor?400:540},offsetLeft:{value:el===actor?240:0},offsetTop:{value:el===actor?0:0}});
 world.getBoundingClientRect=()=>({left:0,top:0,width:960,height:540} as DOMRect);
 const frame=createRef<HTMLIFrameElement>(),host=createRef<HTMLDivElement>();frame.current=iframe;host.current=document.createElement("div");
 const change=vi.fn(),binding={owner:"b/react/2",label:"第2段",shape,onChange:change},props={frame,host,revision:1,scale:.5};
 const view=render(<CharacterStageShapeCanvas {...props} preview={{binding,slot:"b"}}/>);
 try{const handle=await screen.findByRole("button",{name:"舞台拖动动作位移幅度"});
  const drag=(id:number)=>{fireEvent.pointerDown(handle,{pointerId:id,button:0,clientX:100,clientY:100});fireEvent.pointerMove(handle,{pointerId:id,clientX:110,clientY:95});};
  drag(1);expect(change).not.toHaveBeenCalled();fireEvent.pointerUp(handle,{pointerId:1});expect(change).toHaveBeenCalledExactlyOnceWith({...shape,x:32,y:-6});
  drag(2);fireEvent.keyDown(handle,{key:"Escape"});fireEvent.pointerUp(handle,{pointerId:2});expect(change).toHaveBeenCalledTimes(1);
  drag(3);fireEvent.pointerCancel(handle,{pointerId:3});fireEvent.pointerUp(handle,{pointerId:3});expect(change).toHaveBeenCalledTimes(1);
  drag(4);view.rerender(<CharacterStageShapeCanvas {...props} preview={{binding:{...binding,shape:{...shape,x:50}},slot:"b"}}/>);fireEvent.pointerUp(handle,{pointerId:4});expect(change).toHaveBeenCalledTimes(1);
  fireEvent.keyDown(handle,{key:"ArrowRight",shiftKey:true});expect(change).toHaveBeenLastCalledWith({...shape,x:60});
  view.rerender(<CharacterStageShapeCanvas {...props} preview={{binding,slot:"b"}} mode="rotation"/>);fireEvent.keyDown(screen.getByRole("button",{name:"舞台拖动动作旋转幅度"}),{key:"Home"});expect(change).toHaveBeenLastCalledWith({...shape,rotation:0});
 }finally{view.unmount();iframe.remove();}
});
