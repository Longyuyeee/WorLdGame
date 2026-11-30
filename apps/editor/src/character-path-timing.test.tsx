import { useState } from "react";
import { fireEvent,render,screen } from "@testing-library/react";
import { expect,it,vi } from "vitest";
import { createProjectTemplate,loadProject,saveProject } from "@world-studio/project-domain";
import type { StoryMotionExit } from "@world-studio/story-language";
import { CharacterExitPathEditor } from "./CharacterExitPathEditor";
import { CharacterClipPathEditor } from "./CharacterClipPathEditor";
import { characterPathMilliseconds,characterPathPassFraction,setCharacterPathMilliseconds } from "./character-path-timing";
import { insertCharacterPathNode } from "./character-path-route";
import { BUILTIN_MOTION_PRESETS,exportMotionPreset,importMotionPreset } from "./motion-presets";
import { applyCharacterMotionFragment,extractCharacterMotionFragment,readCharacterMotionFragments,writeCharacterMotionFragments } from "./character-motion-fragments";
import { characterFragmentChanges } from "./character-motion-fragment-editing";
const preset=BUILTIN_MOTION_PRESETS.find(p=>p.name === "停稳后加速告别")!,exit=preset.motion.composition!.exit!,path=exit.path!;
it("changes one leg's absolute time, keeps other milliseconds and all geometry, and rejects an invalid total without mutation",()=>{
 const before=JSON.stringify(path),next=setCharacterPathMilliseconds(path,2400,1,0,600,200);expect(next.duration).toBe(2000);expect(characterPathMilliseconds(next.path,next.duration)).toEqual([{move:600,hold:200},{move:1200,hold:0}]);expect(next.path.via![0]).toMatchObject({x:8,tangent:"smooth",easing:"decelerate"});expect(next.path.control1X).toBe(path.control1X);
 for(const pair of [[0,0],[5000,5000],[NaN,0],[1.5,0],[-1,0]])expect(()=>setCharacterPathMilliseconds(path,2400,1,0,pair[0]!,pair[1]!)).toThrow();expect(JSON.stringify(path)).toBe(before);
 expect(characterPathPassFraction("rise-in")).toBe(1);expect(characterPathPassFraction("float")).toBe(.5);expect(characterPathPassFraction("sway")).toBe(.25);expect(characterPathPassFraction("shake")).toBe(.2);expect(characterPathPassFraction("nod")).toBe(.45);
 const nod=setCharacterPathMilliseconds(path,2400,.45,0,200,100);expect(nod.duration).toBe(1867);expect(characterPathMilliseconds(nod.path,nod.duration,.45)[0]!.move).toBeCloseTo(200,0);
});
it("authors milliseconds and segment easing atomically, scrubs a held node, and preserves the draft after invalid input",()=>{
 const change=vi.fn();function Host(){const [value,setValue]=useState<StoryMotionExit>({...exit,easing:"ease-out"});return <CharacterExitPathEditor exit={value} onChange={e=>{setValue(e);change(e);}}/>;}render(<Host/>);
 fireEvent.click(screen.getByText("本段移动与停留用时"));fireEvent.change(screen.getByLabelText("本段路径缓动"),{target:{value:"smooth"}});fireEvent.change(screen.getByLabelText("本段移动毫秒"),{target:{value:"600"}});fireEvent.change(screen.getByLabelText("本段停留毫秒"),{target:{value:"200"}});fireEvent.click(screen.getByRole("button",{name:"应用本段用时"}));expect(change.mock.calls.at(-1)![0]).toMatchObject({duration:2000,easing:"linear",path:{via:[{time:6,hold:2,easing:"smooth",tangent:"smooth"}]}});
 fireEvent.click(screen.getByRole("button",{name:"查看路径节奏"}));fireEvent.change(screen.getByLabelText("路径节奏预览进度"),{target:{value:"350"}});expect(screen.getByRole("status")).toHaveTextContent("到点停留");expect(screen.getByRole("status")).toHaveTextContent("坐标(8, -6)");
 fireEvent.click(screen.getByRole("button",{name:"调整本段用时"}));const count=change.mock.calls.length;fireEvent.change(screen.getByLabelText("本段移动毫秒"),{target:{value:"5000"}});fireEvent.click(screen.getByRole("button",{name:"应用本段用时"}));expect(screen.getByRole("alert")).toHaveTextContent("100–5000");expect(change).toHaveBeenCalledTimes(count);
 fireEvent.click(screen.getByRole("button",{name:"查看路径节奏"}));fireEvent.click(screen.getByRole("button",{name:"定位第2段用时"}));fireEvent.click(screen.getByRole("button",{name:"调整本段用时"}));expect(screen.getByLabelText("本段移动毫秒")).toHaveValue(1200);expect(screen.getByLabelText("本段路径缓动")).toHaveValue("accelerate");
});
it("maps a returning clip's first pass to the existing full cycle and preserves repeat and pose",()=>{
 const change=vi.fn(),initial=BUILTIN_MOTION_PRESETS.find(p=>p.name === "柔和启停浮动")!.motion;function Host(){const [value,setValue]=useState(initial);return <CharacterClipPathEditor prefix="持续" clip={value} onChange={v=>{setValue({...v,loop:true});change(v);}}/>;}render(<Host/>);
 fireEvent.click(screen.getByText("本段移动与停留用时"));expect(screen.getByLabelText("持续本段移动毫秒")).toHaveValue(2000);fireEvent.change(screen.getByLabelText("持续本段移动毫秒"),{target:{value:"900"}});fireEvent.change(screen.getByLabelText("持续本段停留毫秒"),{target:{value:"100"}});fireEvent.click(screen.getByRole("button",{name:"应用本段用时"}));expect(change.mock.calls.at(-1)![0]).toMatchObject({duration:2000,repeat:initial.repeat,easing:"linear",shape:{x:6,y:-2,path:{time:9,hold:1,easing:"smooth"}}});
});
it("persists local easing and copies path timing without replacing destination tangents, geometry, phase easing or scheduling",()=>{
 expect(importMotionPreset(exportMotionPreset(preset))).toEqual(preset);const fragment=extractCharacterMotionFragment(preset.motion,"exit","停稳起步"),p=createProjectTemplate("路径节奏","018f08d8-71a1-7bc2-a627-2f4a843ee150");expect(readCharacterMotionFragments(loadProject(saveProject(writeCharacterMotionFragments(p,[fragment]))))[0]).toEqual(fragment);
 const target={...preset.motion,composition:{...preset.motion.composition!,exitDelay:700,exit:{...exit,duration:3000,easing:"ease-out" as const,path:{...path,x:12,easing:"smooth" as const,via:[{...path.via![0]!,x:4,tangent:"symmetric" as const,easing:"linear" as const}]}}}},copied=applyCharacterMotionFragment(target,fragment,"path-timing");expect(copied.composition).toMatchObject({exitDelay:700,exit:{duration:3000,easing:"ease-out",path:{x:12,easing:"accelerate",via:[{x:4,tangent:"symmetric",easing:"decelerate"}]}}});
 expect(characterFragmentChanges(extractCharacterMotionFragment(target,"exit",fragment.name),fragment).some(c=>c.label.includes("路径第1段") && c.after.includes("逐渐减速"))).toBe(true);
 const reset=applyCharacterMotionFragment(target,extractCharacterMotionFragment({...preset.motion,composition:{...preset.motion.composition!,exit:{...exit,path:{...path,easing:"linear",via:[{...path.via![0]!,easing:"linear"}]}}}},"exit","线性"),"path-timing");expect(reset.composition!.exit!.path).toMatchObject({easing:"linear",via:[{easing:"linear"}]});
});
it("splits eased geometry while explicitly resetting both halves' local easing and retaining the old endpoint lock",()=>{
 const split=insertCharacterPathNode(path,0);expect(split.via).toHaveLength(2);expect(split.via).toMatchObject([{easing:"linear",tangent:"symmetric"},{easing:"linear",tangent:"smooth",hold:4}]);expect(split.easing).toBe("accelerate");
});
