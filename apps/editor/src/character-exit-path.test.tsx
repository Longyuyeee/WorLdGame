import { useState } from "react";
import { fireEvent,render,screen } from "@testing-library/react";
import { expect,it,vi } from "vitest";
import { createProjectTemplate,loadProject,saveProject } from "@world-studio/project-domain";
import type { StoryMotionExit } from "@world-studio/story-language";
import { CharacterExitPathEditor } from "./CharacterExitPathEditor";
import { createCharacterExitPath } from "./character-exit-path";
import { applyCharacterMotionFragment,extractCharacterMotionFragment,readCharacterMotionFragments,writeCharacterMotionFragments } from "./character-motion-fragments";
import { BUILTIN_MOTION_PRESETS,validateMotionPreset } from "./motion-presets";
const source=()=>BUILTIN_MOTION_PRESETS.find(p=>p.name === "沿S形缩小离开")!.motion;
it("preserves exit shape and rhythm independently through library and project round-trips",()=>{
 const m=source(),fragment=extractCharacterMotionFragment(m,"exit","曲线离场"),p=createProjectTemplate("路径片段","018f08d8-71a1-7bc2-a627-2f4a843ee150"),saved=readCharacterMotionFragments(loadProject(saveProject(writeCharacterMotionFragments(p,[fragment]))))[0]!;
 expect(saved).toEqual(fragment);
 const target=BUILTIN_MOTION_PRESETS.find(p=>p.name === "轻步登场后向右离开")!.motion,shape=applyCharacterMotionFragment(target,saved,"shape"),rhythm=applyCharacterMotionFragment(m,extractCharacterMotionFragment(target,"exit","节奏"),"rhythm");
 expect(shape.composition?.exit).toMatchObject({kind:"slide-out",duration:800,path:fragment.motion.composition!.exit!.path,unit:"stage",pivotY:100});expect(rhythm.composition?.exit?.path).toEqual(m.composition!.exit!.path);expect(rhythm.composition?.exit?.duration).toBe(800);
 const cleared=applyCharacterMotionFragment(m,extractCharacterMotionFragment(target,"exit","旧幅度"),"shape");expect(cleared.composition?.exit).not.toHaveProperty("path");expect(cleared.composition?.exit).not.toHaveProperty("unit");
 for(const path of [{...m.composition!.exit!.path!,x:NaN},{...m.composition!.exit!.path!,run:"bad"},{x:1,y:2},null])expect(validateMotionPreset({name:"坏路径",target:"character",motion:{...m,composition:{...m.composition!,exit:{...m.composition!.exit!,path}}}})).toBe(false);
});
it("edits an accessible path with keyboard steps and keeps presets relative to the selected endpoint",()=>{
 const change=vi.fn();function Host(){const [exit,setExit]=useState<StoryMotionExit>(source().composition!.exit!);return <CharacterExitPathEditor exit={exit} onChange={value=>{change(value);setExit(value);}}/>;}render(<Host/>);
 fireEvent.keyDown(screen.getByRole("button",{name:"拖动路径终点"}),{key:"ArrowRight"});expect(change.mock.calls.at(-1)![0].path.x).toBe(18.1);fireEvent.keyDown(screen.getByRole("button",{name:"拖动控制点1"}),{key:"ArrowUp",shiftKey:true});expect(change.mock.calls.at(-1)![0].path.control1Y).toBe(-15);
 fireEvent.click(screen.getByRole("button",{name:"直线"}));expect(change.mock.calls.at(-1)![0].path).toMatchObject({x:18.1,y:-6,control1X:6.03,control2X:12.07,control1Y:-2,control2Y:-4});
 fireEvent.change(screen.getByLabelText("路径终点横向"),{target:{value:""}});expect(screen.getByLabelText("路径终点横向")).toHaveValue(null);expect(change.mock.calls.at(-1)![0].path.x).toBeNaN();
 const {path:_path,...base}=source().composition!.exit!;expect(createCharacterExitPath(base,"up")).toMatchObject({x:18,y:0});
});
it("commits one pointer gesture only on release and abandons a cancelled drag",()=>{
 const exit=source().composition!.exit!,change=vi.fn(),view=render(<CharacterExitPathEditor exit={exit} onChange={change}/>),svg=view.container.querySelector('svg')!,handle=screen.getByRole("button",{name:"拖动路径终点"});
 Object.assign(handle,{setPointerCapture:vi.fn(),hasPointerCapture:()=>true,releasePointerCapture:vi.fn()});
 Object.assign(svg,{getScreenCTM:()=>({inverse:()=>({})}),createSVGPoint:()=>({x:0,y:0,matrixTransform(){return {x:30,y:-20};}})});
 const event=(name:string)=>{const e=new Event(name,{bubbles:true});Object.defineProperty(e,"pointerId",{value:1});Object.defineProperty(e,"button",{value:0});Object.defineProperty(e,"clientX",{value:100});Object.defineProperty(e,"clientY",{value:100});fireEvent(handle,e);};
 event("pointerdown");event("pointermove");expect(change).not.toHaveBeenCalled();event("pointerup");expect(change).toHaveBeenCalledTimes(1);expect(change.mock.calls[0]![0].path).toMatchObject({x:30,y:-20});
 event("pointerdown");event("pointermove");event("pointercancel");expect(change).toHaveBeenCalledTimes(1);
});
it("normalizes the hidden cardinal fallback when switching path units without changing visible points",()=>{
 const exit={...source().composition!.exit!,unit:"px" as const,distance:240},change=vi.fn();
 render(<CharacterExitPathEditor exit={exit} onChange={change}/>);
 fireEvent.change(screen.getByLabelText("退场路径单位"),{target:{value:"stage"}});
 expect(change.mock.calls.at(-1)![0]).toMatchObject({unit:"stage",distance:100,path:exit.path});
});
