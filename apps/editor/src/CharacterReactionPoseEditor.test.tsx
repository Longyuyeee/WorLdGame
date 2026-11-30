import {useState} from "react";
import {act,fireEvent,render,screen} from "@testing-library/react";
import {afterEach,beforeEach,expect,it,vi} from "vitest";
import type {StoryMotionClip} from "@world-studio/story-language";
import {CharacterReactionEnvelopeEditor} from "./CharacterReactionEnvelopeEditor";
import {MotionEditingViewContext,type CharacterStageShapeBinding} from "./motion-editing-view";
const original:StoryMotionClip={kind:"nod",duration:1000,repeat:2,strength:1,easing:"ease-in-out",shape:{x:8,y:3,rotation:6,scale:1.04,unit:"stage",pivotX:50,pivotY:90}};
beforeEach(()=>vi.stubGlobal("PointerEvent",class extends MouseEvent{pointerId:number;constructor(t:string,i:PointerEventInit={}){super(t,i);this.pointerId=i.pointerId ?? 1;}}));afterEach(()=>vi.unstubAllGlobals());
function host(){const changed=vi.fn(),bind=vi.fn(),view={values:new Map(),scope:"test",poseFrames:true,bindPath:vi.fn(),bindShape:bind};function Host(){const [clip,setClip]=useState(original);return <MotionEditingViewContext.Provider value={view}><CharacterReactionEnvelopeEditor prefix="反应" clip={clip} onChange={c=>{changed(c);setClip(c);}}/><output aria-label="参数">{JSON.stringify(clip)}</output></MotionEditingViewContext.Provider>;}render(<Host/>);fireEvent.click(screen.getByRole("button",{name:"逐帧设置位移、旋转与缩放"}));fireEvent.click(screen.getByRole("button",{name:"将当前动作转换为逐帧姿态"}));return {changed,bind};}
const current=()=>JSON.parse(screen.getByLabelText("参数").textContent!) as StoryMotionClip;
it("converts legacy frames, edits four independent values and routes stage changes only to the selected frame",()=>{
  const {bind}=host();expect(current().shape?.envelope?.[1]?.pose).toEqual({x:8,y:3,rotation:6,scale:1.04});
  fireEvent.change(screen.getByLabelText("反应姿态帧横向位移"),{target:{value:"-12"}});fireEvent.change(screen.getByLabelText("反应姿态帧旋转角度"),{target:{value:"-8"}});fireEvent.change(screen.getByLabelText("反应姿态帧相对缩放"),{target:{value:".92"}});
  const binding=bind.mock.calls.map(c=>c[0] as CharacterStageShapeBinding|null).filter(Boolean).at(-1)!;expect(binding.frame).toMatchObject({time:450,index:1});expect(binding.shape).toMatchObject({x:-12,rotation:-8,scale:.92,unit:"stage",pivotX:50,pivotY:90});
  act(()=>binding.onChange({...binding.shape,y:9}));expect(current().shape?.envelope?.[1]?.pose).toEqual({x:-12,y:9,rotation:-8,scale:.92});expect(current().shape?.envelope?.[0]?.pose).toEqual({x:0,y:0,rotation:0,scale:1});
  fireEvent.click(screen.getByRole("button",{name:"插入姿态帧"}));expect(current().shape?.envelope).toHaveLength(4);fireEvent.click(screen.getByRole("button",{name:"沿用上一帧姿态"}));expect(current().shape?.envelope?.[2]?.pose).toEqual(current().shape?.envelope?.[1]?.pose);
  fireEvent.click(screen.getByRole("button",{name:"删除姿态帧"}));fireEvent.click(screen.getByRole("button",{name:"恢复比例驱动，保留关键帧时间"}));expect(current().shape?.envelope?.some(p=>p.pose)).toBe(false);expect(current().shape?.x).toBe(8);
});
it("changes only the selected graph dimension, commits a drag once and cancels an unfinished drag",()=>{
  const {changed}=host();fireEvent.click(screen.getByRole("button",{name:"旋转角度"}));const node=screen.getByRole("button",{name:"反应姿态帧2"});fireEvent.keyDown(node,{key:"ArrowUp"});expect(current().shape?.envelope?.[1]?.pose).toEqual({x:8,y:3,rotation:7,scale:1.04});
  const svg=screen.getByLabelText("反应旋转角度关键帧曲线") as unknown as SVGSVGElement;Object.defineProperty(svg,"getScreenCTM",{value:()=>({inverse:()=>({})})});Object.defineProperty(svg,"createSVGPoint",{value:()=>({x:0,y:0,matrixTransform(){return {x:this.x,y:this.y};}})});Object.defineProperties(node,{setPointerCapture:{value:vi.fn()},hasPointerCapture:{value:()=>false},releasePointerCapture:{value:vi.fn()}});
  changed.mockClear();fireEvent.pointerDown(node,{button:0,pointerId:1});fireEvent.pointerMove(node,{pointerId:1,clientX:260,clientY:60});expect(changed).not.toHaveBeenCalled();fireEvent.pointerUp(node,{pointerId:1});expect(changed).toHaveBeenCalledOnce();expect(current().shape?.envelope?.[1]?.pose).toMatchObject({x:8,y:3,scale:1.04});
  changed.mockClear();fireEvent.pointerDown(node,{button:0,pointerId:1});fireEvent.pointerMove(node,{pointerId:1,clientX:280,clientY:120});fireEvent.keyDown(node,{key:"Escape"});fireEvent.pointerUp(node,{pointerId:1});expect(changed).not.toHaveBeenCalled();
});
