import { motionPresetMatches } from "./motion-authoring";
import { useState } from "react";
import { fireEvent,render,screen } from "@testing-library/react";
import { expect,it,vi } from "vitest";
import { createProjectTemplate,loadProject,saveProject } from "@world-studio/project-domain";
import type { StoryMotionClip } from "@world-studio/story-language";
import { CharacterMotionShapeSettings } from "./CharacterMotionShapeSettings";
import { applyCharacterMotionFragment,extractCharacterMotionFragment,readCharacterMotionFragments,writeCharacterMotionFragments } from "./character-motion-fragments";
import { characterFragmentChanges } from "./character-motion-fragment-editing";
import { BUILTIN_MOTION_PRESETS,validateMotionPreset } from "./motion-presets";
const named=(name:string)=>BUILTIN_MOTION_PRESETS.find(p=>p.name === name)!;
it("links curve endpoints to offsets, mirrors all controls and removes only the path on disable",()=>{
 const change=vi.fn();function Host(){const [clip,setClip]=useState<StoryMotionClip>(named("沿弧线轻盈登场").motion);return <CharacterMotionShapeSettings prefix="入场" clip={clip} onChange={value=>{setClip(value);change(value);}}/>;}render(<Host/>);
 fireEvent.click(screen.getByRole("button",{name:"移动路径"}));fireEvent.keyDown(screen.getByRole("button",{name:"入场拖动路径起点"}),{key:"ArrowLeft",shiftKey:true});expect(change.mock.calls.at(-1)![0].shape.x).toBe(-19);
 fireEvent.change(screen.getByLabelText("入场控制点1纵向"),{target:{value:"-12"}});fireEvent.click(screen.getByRole("button",{name:"反转方向与角度"}));expect(change.mock.calls.at(-1)![0].shape).toMatchObject({x:19,y:-2,rotation:3,path:{control1X:4,control1Y:12,control2X:15,control2Y:8}});
 fireEvent.click(screen.getByLabelText("入场自定路径"));expect(change.mock.calls.at(-1)![0].shape).toMatchObject({x:19,pivotY:100,unit:"stage",scale:.96});expect(change.mock.calls.at(-1)![0].shape).not.toHaveProperty("path");
 fireEvent.click(screen.getByRole("button",{name:"位移与幅度"}));expect(screen.getByLabelText("入场横向位移")).toHaveValue(19);
});
it("carries paths through reusable fragments and only-shape/only-rhythm application",()=>{
 expect(motionPresetMatches(named("沿S形持续浮动"),"character","all","路径")).toBe(true);
 const m=named("沿S形持续浮动").motion,fragment=extractCharacterMotionFragment(m,"idle","轨迹浮动"),p=createProjectTemplate("曲线路径","018f08d8-71a1-7bc2-a627-2f4a843ee150");expect(readCharacterMotionFragments(loadProject(saveProject(writeCharacterMotionFragments(p,[fragment]))))[0]).toEqual(fragment);
 const target=named("持续呼吸").motion,shape=applyCharacterMotionFragment(target,fragment,"shape"),rhythm=applyCharacterMotionFragment(m,extractCharacterMotionFragment(target,"idle","节奏"),"rhythm");expect(shape).toMatchObject({kind:"breathe",duration:2400,shape:m.shape});expect(rhythm.shape).toEqual(m.shape);
 const old=extractCharacterMotionFragment(target,"idle","旧版"),changes=characterFragmentChanges(old,{...fragment,name:old.name});expect(changes.some(c=>c.label.includes("路径"))).toBe(true);
 for(const path of [null,{},false,{...m.shape!.path!,script:"run"},{...m.shape!.path!,control1X:Infinity}])expect(validateMotionPreset({...named("沿S形持续浮动"),motion:{...m,shape:{...m.shape!,path}}})).toBe(false);
});
