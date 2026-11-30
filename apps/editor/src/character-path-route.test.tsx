import { useState } from "react";
import { fireEvent,render,screen } from "@testing-library/react";
import { expect,it,vi } from "vitest";
import { createProjectTemplate,loadProject,saveProject } from "@world-studio/project-domain";
import { storyMotionExitPathPoint,type StoryMotionExit } from "@world-studio/story-language";
import { CharacterExitPathEditor } from "./CharacterExitPathEditor";
import { insertCharacterPathNode,removeCharacterPathNode,mirrorCharacterPath } from "./character-path-route";
import { BUILTIN_MOTION_PRESETS,exportMotionPreset,importMotionPreset,validateMotionPreset } from "./motion-presets";
import { applyCharacterMotionFragment,extractCharacterMotionFragment,readCharacterMotionFragments,writeCharacterMotionFragments } from "./character-motion-fragments";
import { characterFragmentChanges } from "./character-motion-fragment-editing";
const named=(name:string)=>BUILTIN_MOTION_PRESETS.find(p=>p.name === name)!;
it("splits a non-origin segment without changing the trajectory, and removes intermediate nodes without changing the final endpoint",()=>{
 const p=named("分段告别并停留").motion.composition!.exit!.path!,split=insertCharacterPathNode(p,1);expect(split.via).toHaveLength(2);
 for(const t of [0,.1,.25,.5,.75,.8,.9,1]){const before=storyMotionExitPathPoint(p,t),after=storyMotionExitPathPoint(split,t);expect(after.x).toBeCloseTo(before.x,2);expect(after.y).toBeCloseTo(before.y,2);}
 expect(mirrorCharacterPath(split).via![0]).toMatchObject({x:-8,y:6,hold:2});const removed=removeCharacterPathNode(split,1);expect(removed).toMatchObject({x:p.x,y:p.y});expect(removed.via).toHaveLength(1);expect(()=>removeCharacterPathNode(p,1)).toThrow(/最终端点/);
 const full={...p,via:Array(5).fill(p.via![0])};expect(()=>insertCharacterPathNode(full,0)).toThrow(/最多6段/);
});
it("edits selected nodes, dwell shares and final controls independently, preserving unrelated legs",()=>{
 const change=vi.fn();function Host(){const [exit,setExit]=useState<StoryMotionExit>(named("沿S形缩小离开").motion.composition!.exit!);return <CharacterExitPathEditor exit={exit} onChange={value=>{setExit(value);change(value);}}/>;}render(<Host/>);
 fireEvent.click(screen.getByRole("button",{name:"在本段中间加节点"}));expect(screen.getByLabelText("路径节点1横向")).toHaveValue(9);fireEvent.click(screen.getByText("本段移动与停留用时"));fireEvent.change(screen.getByLabelText("本段停留份数"),{target:{value:"2"}});expect(change.mock.calls.at(-1)![0].path.via[0].hold).toBe(2);
 fireEvent.click(screen.getByRole("button",{name:"编辑第2段路径"}));fireEvent.change(screen.getByLabelText("控制点1横向"),{target:{value:"12"}});expect(change.mock.calls.at(-1)![0].path).toMatchObject({control1X:12,via:[{hold:2,x:9}]});expect(screen.getByRole("button",{name:"删除当前中间节点"})).toBeDisabled();
 fireEvent.click(screen.getByRole("button",{name:"编辑第1段路径"}));fireEvent.click(screen.getByRole("button",{name:"删除当前中间节点"}));expect(change.mock.calls.at(-1)![0].path).not.toHaveProperty("via");
});
it("round-trips routes through presets and project fragments, and copies only path timing without replacing geometry or playback",()=>{
 const source=named("绕行停留再浮动"),fragment=extractCharacterMotionFragment(source.motion,"idle","停留节奏"),p=createProjectTemplate("多段路径","018f08d8-71a1-7bc2-a627-2f4a843ee150");expect(importMotionPreset(exportMotionPreset(source))).toEqual(source);expect(readCharacterMotionFragments(loadProject(saveProject(writeCharacterMotionFragments(p,[fragment]))))[0]).toEqual(fragment);
 const s=source.motion.shape!,target={...source.motion,duration:2800,easing:"ease-out" as const,shape:{...s,x:8,path:{...s.path!,time:4,hold:0,via:[{...s.path!.via![0]!,x:4,y:-1,time:3,hold:0}]}}};
 const result=applyCharacterMotionFragment(target,fragment,"path-timing");expect(result).toMatchObject({duration:2800,easing:"ease-out",shape:{x:8,path:{control1X:3,time:2,hold:.5,via:[{x:4,y:-1,time:1,hold:1}]}}});
 expect(applyCharacterMotionFragment(target,fragment,"rhythm").shape).toEqual(target.shape);expect(applyCharacterMotionFragment(target,fragment,"shape").shape).toEqual(source.motion.shape);
 const {via:_via,...single}=target.shape.path;expect(()=>applyCharacterMotionFragment({...target,shape:{...target.shape,path:single}},fragment,"path-timing")).toThrow(/路径段数不同/);
 expect(characterFragmentChanges(fragment,extractCharacterMotionFragment(target,"idle",fragment.name)).some(c=>c.label.includes("路径第1段"))).toBe(true);
});
it("validates nested node data before preset import and preserves exit scheduling during timing-only reuse",()=>{
 const original=named("分段告别并停留"),e=original.motion.composition!.exit!,path=e.path!;
 for(const via of [[],[{...path.via![0],x:NaN}],[{...path.via![0],script:"bad"}],[{...path.via![0],hold:-1}]])expect(validateMotionPreset({...original,motion:{...original.motion,composition:{...original.motion.composition!,exit:{...e,path:{...path,via}}}}})).toBe(false);
 const source=extractCharacterMotionFragment(original.motion,"exit","退场停留"),target={...original.motion,composition:{...original.motion.composition!,exitDelay:700,exit:{...e,duration:2200,path:{...path,x:-10,time:5,via:[{...path.via![0]!,x:-4,time:2,hold:0}]}}}},result=applyCharacterMotionFragment(target,source,"path-timing");expect(result.composition).toMatchObject({exitDelay:700,exitAfter:"at-time",exit:{duration:2200,path:{x:-10,time:1,via:[{x:-4,time:1,hold:2}]}}});
});
