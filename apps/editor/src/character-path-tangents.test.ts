import { expect,it } from "vitest";
import { storyMotionPathSegments,validateStoryMotionCurve,type StoryMotionExitPath } from "@world-studio/story-language";
import { editCharacterPathGeometry,setCharacterPathTangent,smoothCharacterPath,straightenCharacterPathLeg } from "./character-path-tangents";
import { BUILTIN_MOTION_PRESETS,exportMotionPreset,importMotionPreset } from "./motion-presets";
import { applyCharacterMotionFragment,extractCharacterMotionFragment,exportCharacterMotionFragment,importCharacterMotionFragment } from "./character-motion-fragments";
const path:StoryMotionExitPath={x:20,y:0,control1X:16,control1Y:2,control2X:18,control2Y:1,time:3,hold:.5,via:[{x:8,y:-4,control1X:2,control1Y:-6,control2X:6,control2Y:-6,time:1,hold:2},{x:14,y:-2,control1X:11,control1Y:-1,control2X:12,control2Y:-4,time:2,hold:1}]};
const vertices=(p:StoryMotionExitPath)=>storyMotionPathSegments(p).map(n=>[n.x,n.y,n.time,n.hold]);
it("keeps corner controls independent and changes only the linked pair in symmetric mode, including from the next segment",()=>{
 const snapshot=JSON.stringify(path),corner=editCharacterPathGeometry(path,0,"control2",6,-8,100);expect(corner.via![1]).toBe(path.via![1]);expect(corner.via![0]!.control2Y).toBe(-8);
 const locked=setCharacterPathTangent(path,0,"symmetric",100),changed=editCharacterPathGeometry(locked,0,"control2",6,-8,100);expect(changed.via).toMatchObject([{control2X:6,control2Y:-8,tangent:"symmetric"},{control1X:10,control1Y:0,control2X:12,control2Y:-4}]);expect(vertices(changed)).toEqual(vertices(path));expect(changed.control1X).toBe(path.control1X);expect(validateStoryMotionCurve(changed,100,true)).toBe(true);
 const otherSide=editCharacterPathGeometry(locked,1,"control1",12,0,100);expect(otherSide.via![0]).toMatchObject({control2X:4,control2Y:-8});expect(JSON.stringify(path)).toBe(snapshot);
});
it("preserves the opposite handle's own length in smooth mode and moves both handles with a linked node",()=>{
 const locked=setCharacterPathTangent(path,0,"smooth",100),node=locked.via![0]!,right=locked.via![1]!,size=Math.hypot(right.control1X-node.x,right.control1Y-node.y),changed=editCharacterPathGeometry(locked,0,"control2",6,-8,100),n=changed.via![0]!,r=changed.via![1]!;
 expect(Math.hypot(r.control1X-n.x,r.control1Y-n.y)).toBeCloseTo(size,1);expect(Math.abs((n.control2X-n.x)*(r.control1Y-n.y)-(n.control2Y-n.y)*(r.control1X-n.x))).toBeLessThan(.05);
 const moved=editCharacterPathGeometry(setCharacterPathTangent(path,0,"symmetric",100),0,"end",9,-3,100);expect(moved.via).toMatchObject([{x:9,y:-3,control2X:7,control2Y:-5},{control1X:11,control1Y:-1}]);expect(moved.via![1]!.x).toBe(14);expect(vertices(moved).map(n=>n.slice(2))).toEqual(vertices(path).map(n=>n.slice(2)));
});
it("shortens both symmetric handles at bounds, handles collapsed controls, and leaves invalid drafts visible",()=>{
 const near={...path,via:[{...path.via![0]!,x:99,y:0,control2X:90,control2Y:-20}]},bounded=setCharacterPathTangent(near,0,"symmetric",100);expect(bounded.via![0]!.control2X).toBe(98);expect(bounded.control1X).toBe(100);expect(bounded.via![0]!.control2Y+bounded.control1Y).toBe(0);expect(validateStoryMotionCurve(bounded,100,true)).toBe(true);
 const locked=setCharacterPathTangent(path,0,"symmetric",100),zero=editCharacterPathGeometry(locked,0,"control2",8,-4,100);expect(zero.via).toMatchObject([{control2X:8,control2Y:-4},{control1X:8,control1Y:-4}]);const bad=editCharacterPathGeometry(locked,0,"control2",NaN,-4,100);expect(bad.via![1]).toEqual(locked.via![1]);expect(validateStoryMotionCurve(bad,100,true)).toBe(false);
});
it("smooths a whole path and straightens one linked segment without changing nodes or timing",()=>{
 const smooth=smoothCharacterPath(path,100),parts=storyMotionPathSegments(smooth);expect(vertices(smooth)).toEqual(vertices(path));expect(validateStoryMotionCurve(smooth,100,true)).toBe(true);
 for(let i=0;i<parts.length-1;i++){const n=parts[i]!,r=parts[i+1]!;expect(n.tangent).toBe("smooth");expect(Math.abs((n.control2X-n.x)*(r.control1Y-n.y)-(n.control2Y-n.y)*(r.control1X-n.x))).toBeLessThan(.08);}
 const straight=straightenCharacterPathLeg(smooth,1,100),s=storyMotionPathSegments(straight)[1]!;expect(vertices(straight)).toEqual(vertices(path));expect(s.control1X).toBe(10);expect(s.control2X).toBe(12);expect(s.control1Y).toBe(-3.33);expect(s.control2Y).toBe(-2.67);expect(validateStoryMotionCurve(straight,100,true)).toBe(true);
});
it("keeps tangent modes in presets and reusable fragments while timing-only reuse preserves the target's mode",()=>{
 for(const name of ["柔顺折返登场","对称弧线漂浮","平滑绕行告别"]){const p=BUILTIN_MOTION_PRESETS.find(p=>p.name === name)!;expect(importMotionPreset(exportMotionPreset(p))).toEqual(p);}
 const source=BUILTIN_MOTION_PRESETS.find(p=>p.name === "平滑绕行告别")!.motion,fragment=extractCharacterMotionFragment(source,"exit","平滑告别");expect(importCharacterMotionFragment(exportCharacterMotionFragment(fragment))).toEqual(fragment);
 const exit=source.composition!.exit!,target={...source,composition:{...source.composition!,exit:{...exit,path:setCharacterPathTangent(exit.path!,0,"symmetric",100)}}},copied=applyCharacterMotionFragment(target,fragment,"path-timing");expect(copied.composition!.exit!.path!.via![0]!.tangent).toBe("symmetric");expect(applyCharacterMotionFragment(target,fragment,"shape").composition!.exit!.path!.via![0]!.tangent).toBe("smooth");
});
