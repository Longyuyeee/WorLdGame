import {createRef} from "react";
import {fireEvent,render,screen} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
import {characterPoseCandidate,characterPoseEditable,characterPoseRuleSupported,characterReactionLandmarks,editCharacterPoseShape} from "./character-pose-editing";
import {CharacterStageShapeCanvas} from "./CharacterStageShapeCanvas";
import type {CharacterStageGeometry} from "./use-character-stage-geometry";
const geometry=vi.hoisted(()=>({value:null as import('./use-character-stage-geometry').CharacterStageGeometry|null}));
vi.mock('./use-character-stage-geometry',()=>({useCharacterStageGeometry:()=>geometry.value}));
const g:CharacterStageGeometry={path:{originX:0,originY:0,xx:1,xy:0,yx:0,yy:1,stageWidth:1000,stageHeight:500,characterWidth:200,characterHeight:400},art:{originX:0,originY:0,xx:2,xy:0,yx:0,yy:4},pose:{originX:0,originY:0,xx:2,xy:0,yx:0,yy:4},progress:.5,rest:{width:200,height:400,originX:50,originY:100}};
const shape={x:12,y:4,rotation:10,scale:1.1,pivotX:0,pivotY:0},options={snap:false,alt:false,shift:false};
afterEach(()=>vi.unstubAllGlobals());
it("locates every repeat's native positive and negative peaks without applying preview speed twice",()=>{
 const clip={kind:"shake" as const,duration:389,repeat:2,strength:1,easing:"ease-in-out" as const};
 expect(characterReactionLandmarks(clip).map(x=>Number(x.time.toFixed(2)))).toEqual([0,77.8,155.6,233.4,311.2,466.8,544.6,622.4,700.2,778]);
 expect(characterReactionLandmarks({...clip,kind:"nod"})[1]!.time).toBeCloseTo(175.05);expect(characterReactionLandmarks(undefined)).toEqual([]);
 expect(characterPoseRuleSupported({mode:"replace",content:"rhythm",parts:[]})).toBe(false);expect(characterPoseRuleSupported({mode:"replace",content:"parts",parts:["rotation"]})).toBe(false);expect(characterPoseRuleSupported({mode:"replace",content:"shape",parts:[]})).toBe(true);expect(characterPoseRuleSupported({mode:"keep",content:"all",parts:[]})).toBe(false);
});
it("inverts signed partial offsets, rotation and scale, preserving paths and unrelated parameters",()=>{
 expect(editCharacterPoseShape(g,shape,"offset",{x:0,y:0},{x:10,y:-5},options)).toMatchObject({x:32,y:-6,rotation:10,scale:1.1});
 expect(editCharacterPoseShape({...g,path:{...g.path,xx:0,xy:.5,yx:-.5,yy:0}},shape,"offset",{x:0,y:0},{x:0,y:5},options)).toMatchObject({x:32,y:4});
 expect(editCharacterPoseShape({...g,progress:-.5},shape,"offset",{x:0,y:0},{x:10,y:-5},options)).toMatchObject({x:-8,y:14});
 expect(editCharacterPoseShape(g,{...shape,unit:"stage"},"offset",{x:0,y:0},{x:10,y:10},options)).toMatchObject({x:14,y:8});
 const r=5*Math.PI/180;expect(editCharacterPoseShape(g,shape,"rotation",{x:100,y:0},{x:100*Math.cos(r),y:100*Math.sin(r)},options).rotation).toBeCloseTo(20);
 expect(editCharacterPoseShape({...g,progress:-.5},shape,"rotation",{x:100,y:0},{x:100*Math.cos(r),y:100*Math.sin(r)},options).rotation).toBeCloseTo(0);
 expect(editCharacterPoseShape(g,shape,"scale",{x:100,y:0},{x:110,y:0},options).scale).toBeCloseTo(1.31);
 const path={...shape,path:{control1X:1,control1Y:2,control2X:3,control2Y:4}};expect(editCharacterPoseShape(g,path,"offset",{x:0,y:0},{x:20,y:0},options)).toBe(path);
 expect(characterPoseEditable({...g,progress:.01})).toBe(false);expect(editCharacterPoseShape({...g,progress:0},shape,"rotation",{x:1,y:0},{x:0,y:1},options)).toBe(shape);
 const before=JSON.stringify(g);expect(characterPoseCandidate(g,shape,shape)).toEqual(g.pose);expect(JSON.stringify(g)).toBe(before);
});
it("commits a paused pose drag once, cancels when the time changes and protects nearly neutral poses",()=>{
 geometry.value={...g,progress:-.5};vi.stubGlobal("PointerEvent",class extends MouseEvent{readonly pointerId:number;constructor(type:string,options:PointerEventInit){super(type,options);this.pointerId=options.pointerId ?? 1;}});
 const change=vi.fn(),frame=createRef<HTMLIFrameElement>(),host=createRef<HTMLDivElement>(),binding={owner:"reaction/2",label:"第二段",shape,onChange:change},props={frame,host,revision:1,scale:1,preview:{binding,slot:"a"},sample:"1:100"};
 const view=render(<CharacterStageShapeCanvas {...props}/>),handle=screen.getByRole("button",{name:"舞台拖动动作位移幅度"});
 const drag=(id:number)=>{fireEvent.pointerDown(handle,{button:0,pointerId:id,clientX:100,clientY:100});fireEvent.pointerMove(handle,{pointerId:id,clientX:110,clientY:100});};
 drag(1);expect(change).not.toHaveBeenCalled();fireEvent.pointerUp(handle,{pointerId:1});expect(change).toHaveBeenCalledExactlyOnceWith({...shape,x:-8});
 drag(2);view.rerender(<CharacterStageShapeCanvas {...props} sample="2:120"/>);fireEvent.pointerUp(handle,{pointerId:2});expect(change).toHaveBeenCalledOnce();
 drag(3);fireEvent.keyDown(handle,{key:"Escape"});fireEvent.pointerUp(handle,{pointerId:3});expect(change).toHaveBeenCalledOnce();
 geometry.value={...g,progress:0};view.rerender(<CharacterStageShapeCanvas {...props} sample="3:0"/>);expect(screen.queryByRole("button",{name:"舞台拖动动作位移幅度"})).not.toBeInTheDocument();expect(screen.getByRole("note")).toHaveTextContent("先定位到正向或反向峰值");
});
