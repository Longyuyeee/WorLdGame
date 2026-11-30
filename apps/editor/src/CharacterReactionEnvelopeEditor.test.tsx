import {useState} from "react";
import {fireEvent,render,screen} from "@testing-library/react";
import {afterEach,beforeEach,expect,it,vi} from "vitest";
import type {StoryMotionClip} from "@world-studio/story-language";
import {CharacterMotionClipFields} from "./CharacterMotionClipFields";
const original:StoryMotionClip={kind:"nod",duration:1000,repeat:2,strength:1,easing:"ease-in-out",shape:{x:12,y:3,rotation:5,scale:1.04}};
beforeEach(()=>vi.stubGlobal("PointerEvent",class extends MouseEvent{pointerId:number;constructor(t:string,i:PointerEventInit={}){super(t,i);this.pointerId=i.pointerId ?? 1;}}));afterEach(()=>vi.unstubAllGlobals());
function host(){const changed=vi.fn();function Host(){const [clip,setClip]=useState(original);return <><CharacterMotionClipFields prefix="反应" clip={clip} reaction onChange={c=>{changed(c);setClip(c);}}/><output aria-label="当前参数">{JSON.stringify(clip)}</output><button onClick={()=>setClip({...original,duration:800})}>更换外部来源</button></>;}render(<Host/>);fireEvent.click(screen.getByRole("button",{name:"节奏关键帧"}));return changed;}
const current=()=>JSON.parse(screen.getByLabelText("当前参数").textContent!) as StoryMotionClip;
it("authors a held negative pose, per-segment easing and inserted frames without changing peak shape, then restores only the envelope",()=>{
  host();fireEvent.click(screen.getByRole("button",{name:"蓄力后回应"}));expect(current().shape?.envelope).toHaveLength(6);
  fireEvent.change(screen.getByLabelText("反应关键帧时间"),{target:{value:"18"}});fireEvent.change(screen.getByLabelText("反应关键帧幅度"),{target:{value:"-40"}});fireEvent.change(screen.getByLabelText("反应关键帧缓动"),{target:{value:"linear"}});
  expect(current().shape?.envelope?.[1]).toEqual({at:18,value:-.4,easing:"linear"});expect(current()).toMatchObject({...original,shape:{...original.shape!,envelope:expect.any(Array)}});
  fireEvent.click(screen.getByRole("button",{name:"在相邻两帧间插入"}));expect(current().shape?.envelope).toHaveLength(7);fireEvent.click(screen.getByRole("button",{name:"删除选中帧"}));expect(current().shape?.envelope).toHaveLength(6);
  fireEvent.click(screen.getByRole("button",{name:"反应关键帧1"}));expect(screen.getByLabelText("反应关键帧时间")).toBeDisabled();expect(screen.getByLabelText("反应关键帧幅度")).toBeDisabled();expect(screen.getByRole("button",{name:"删除选中帧"})).toBeDisabled();
  fireEvent.click(screen.getByRole("button",{name:"恢复效果的预设节奏"}));expect(current()).toEqual(original);
});
it("commits one full drag, handles keyboard fine tuning and cancels Escape, lost capture and external changes",()=>{
  const changed=host();fireEvent.click(screen.getByRole("button",{name:"短促回弹"}));changed.mockClear();
  const svg=screen.getByLabelText("反应节奏曲线") as unknown as SVGSVGElement;
  Object.defineProperty(svg,"getScreenCTM",{value:()=>({inverse:()=>({})})});Object.defineProperty(svg,"createSVGPoint",{value:()=>({x:0,y:0,matrixTransform(){return {x:this.x,y:this.y};}})});
  const node=screen.getByRole("button",{name:"反应关键帧2"});Object.defineProperties(node,{setPointerCapture:{value:vi.fn()},hasPointerCapture:{value:()=>false},releasePointerCapture:{value:vi.fn()}});
  const begin=()=>fireEvent.pointerDown(node,{button:0,pointerId:1}),move=()=>fireEvent.pointerMove(node,{pointerId:1,clientX:158.4,clientY:70});
  begin();move();expect(changed).not.toHaveBeenCalled();fireEvent.pointerUp(node,{pointerId:1});expect(changed).toHaveBeenCalledOnce();expect(current().shape?.envelope?.[1]).toEqual({at:30,value:.5,easing:"ease-in-out"});
  changed.mockClear();begin();move();fireEvent.keyDown(node,{key:"Escape"});fireEvent.pointerUp(node,{pointerId:1});expect(changed).not.toHaveBeenCalled();
  begin();move();fireEvent.lostPointerCapture(node,{pointerId:1});fireEvent.pointerUp(node,{pointerId:1});expect(changed).not.toHaveBeenCalled();
  fireEvent.keyDown(node,{key:"ArrowDown",shiftKey:true});expect(current().shape?.envelope?.[1]?.value).toBe(.4);
  changed.mockClear();begin();move();fireEvent.click(screen.getByRole("button",{name:"更换外部来源"}));fireEvent.pointerUp(node,{pointerId:1});expect(changed).not.toHaveBeenCalled();expect(current().duration).toBe(800);
});
