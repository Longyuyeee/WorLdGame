import {expect,it} from "vitest";
import {createProjectTemplate,loadProject,saveProject} from "@world-studio/project-domain";
import {readStoryMotion,storyMotionParameters,type StoryMotionClip} from "@world-studio/story-language";
import {captureCharacterPoseRange,editCharacterPoseRange,moveCharacterPoseRange,stretchCharacterPoseRange,pasteCharacterPoseRange,sampleCharacterPoseFrame,exportCharacterPoseRange,importCharacterPoseRange,validateCharacterPoseRange,readCharacterPoseRanges,writeCharacterPoseRanges,type PoseRangePaste} from "./character-pose-ranges";
export const rangeClip:StoryMotionClip={kind:"nod",duration:1000,repeat:2,strength:1,easing:"ease-in-out",shape:{x:0,y:1,rotation:1,scale:1,envelope:[
 {at:0,value:0,easing:"ease-in-out",pose:{x:0,y:0,rotation:0,scale:1}},{at:18,value:-.4,easing:"linear",pose:{x:-18,y:6,rotation:-8,scale:.94}},
 {at:35,value:-.4,easing:"ease-in-out",pose:{x:-4,y:10,rotation:3,scale:1.02}},{at:60.73,value:.61,easing:"ease-in-out",pose:{x:57,y:-40,rotation:4.561,scale:1.01}},
 {at:72,value:.85,easing:"ease-in-out",pose:{x:0,y:.82,rotation:-.612,scale:1}},{at:100,value:0,easing:"ease-in-out",pose:{x:0,y:0,rotation:0,scale:1}}]}};
const paste:PoseRangePaste={mode:"replace",axes:["rotation"],easing:false,timing:false,start:75,span:20,reinterpretUnit:false};
it("captures only selected frames with relative times and independent geometry",()=>{
 const range=captureCharacterPoseRange(rangeClip,[3,1],"回弹"),old=JSON.stringify(rangeClip);expect(range.points.map(p=>p.at)).toEqual([0,42.73]);expect(range.points[0]!.pose).toEqual({x:-18,y:6,rotation:-8,scale:.94});(range.points[0]!.pose as {x:number}).x=88;expect(JSON.stringify(rangeClip)).toBe(old);
 expect(()=>captureCharacterPoseRange(rangeClip,[0,1])).toThrow("起止帧");expect(()=>captureCharacterPoseRange(rangeClip,[1,1])).toThrow();
});
it("moves a whole selection without changing relative distances or unselected frames and clamps a drag uniformly",()=>{
 const moved=moveCharacterPoseRange(rangeClip,[1,2],5,"x",3);expect(moved.shape!.envelope![1]).toMatchObject({at:23,pose:{x:-15,y:6,rotation:-8,scale:.94}});expect(moved.shape!.envelope![2]).toMatchObject({at:40,pose:{x:-1}});expect(moved.shape!.envelope![3]).toBe(rangeClip.shape!.envelope![3]);
 const clamped=moveCharacterPoseRange(rangeClip,[1,2],100,"rotation",100,true);expect(clamped.shape!.envelope!.slice(1,3).map(p=>p.at)).toEqual([43.72,60.72]);expect(clamped.shape!.envelope!.slice(1,3).map(p=>p.pose!.rotation)).toEqual([34,45]);
 expect(()=>moveCharacterPoseRange(rangeClip,[1,2],40,"x",0)).toThrow("不能重叠");expect(()=>moveCharacterPoseRange(rangeClip,[1],0,"scale",NaN)).toThrow("有效");
});
it("stretches selected timing from its first frame and rejects crossings without mutating the source",()=>{
 const before=JSON.stringify(rangeClip),result=stretchCharacterPoseRange(rangeClip,[1,2],160);expect(result.shape!.envelope!.slice(1,3).map(p=>p.at)).toEqual([18,45.2]);expect(result.shape!.envelope![2]!.pose).toEqual(rangeClip.shape!.envelope![2]!.pose);
 expect(()=>stretchCharacterPoseRange(rangeClip,[1,3],10)).toThrow();expect(()=>stretchCharacterPoseRange(rangeClip,[1],200)).toThrow("两帧");expect(JSON.stringify(rangeClip)).toBe(before);
});
it("mirrors only selected horizontal poses, changes easing or deletes selected interiors while preserving endpoints",()=>{
 const mirrored=editCharacterPoseRange(rangeClip,[1,3],"mirror");expect(mirrored.shape!.envelope![1]!.pose).toEqual({x:18,y:6,rotation:8,scale:.94});expect(mirrored.shape!.envelope![2]).toBe(rangeClip.shape!.envelope![2]);
 const eased=editCharacterPoseRange(rangeClip,[1,3],"ease-out");expect(eased.shape!.envelope![3]!.easing).toBe("ease-out");expect(eased.shape!.envelope![2]!.easing).toBe("ease-in-out");
 const deleted=editCharacterPoseRange(rangeClip,[1,3],"delete");expect(deleted.shape!.envelope!.map(p=>p.at)).toEqual([0,35,72,100]);
});
it("replaces chosen dimensions, broadcasts one pose and optionally fits the source time distribution",()=>{
 const one=captureCharacterPoseRange(rangeClip,[1]),result=pasteCharacterPoseRange(rangeClip,[2,3],one,paste).clip;expect(result.shape!.envelope![2]).toMatchObject({at:35,easing:"ease-in-out",pose:{x:-4,y:10,rotation:-8,scale:1.02}});expect(result.shape!.envelope![3]!.pose!.rotation).toBe(-8);
 const source=captureCharacterPoseRange(rangeClip,[1,2,3]),target={...rangeClip,shape:{...rangeClip.shape!,envelope:rangeClip.shape!.envelope!.map((p,i)=>i === 2?{...p,at:25}:p)}};
 const fit=pasteCharacterPoseRange(target,[1,2,3],source,{...paste,timing:true});expect(fit.clip.shape!.envelope!.slice(1,4).map(p=>p.at)).toEqual([18,35,60.73]);expect(fit.clip.duration).toBe(rangeClip.duration);
 expect(()=>pasteCharacterPoseRange(rangeClip,[1],source,paste)).toThrow("帧数相同");
});
it("inserts a partial range with sampled target geometry, preserving old frames, native validity and selection",()=>{
 const range=captureCharacterPoseRange(rangeClip,[1,2,3]),result=pasteCharacterPoseRange(rangeClip,[],range,{...paste,mode:"insert"}),points=result.clip.shape!.envelope!;
 expect(points).toHaveLength(9);expect(result.indices.map(i=>points[i]!.at)).toEqual([75,82.96,95]);expect(points[result.indices[0]!]!.pose).toEqual({...sampleCharacterPoseFrame(rangeClip,75).pose,rotation:-8});
 for(const old of rangeClip.shape!.envelope!)expect(points).toContain(old);expect(readStoryMotion("show","show",storyMotionParameters(result.clip))).toEqual(result.clip);
});
it("overwrites only the indicated interval and rejects collisions, overflow and exceeding the frame budget",()=>{
 const range=captureCharacterPoseRange(rangeClip,[1,2,3]),result=pasteCharacterPoseRange(rangeClip,[],range,{...paste,mode:"overwrite",start:20,span:45});expect(result.clip.shape!.envelope!.map(p=>p.at)).toEqual([0,18,20,37.9,65,72,100]);
 expect(()=>pasteCharacterPoseRange(rangeClip,[],range,{...paste,mode:"insert",start:18})).toThrow("已有关键帧");expect(()=>pasteCharacterPoseRange(rangeClip,[],range,{...paste,mode:"insert",start:90,span:20})).toThrow("0%与100%");
 const full={...rangeClip,shape:{...rangeClip.shape!,envelope:Array.from({length:12},(_,i)=>({...rangeClip.shape!.envelope![0]!,at:Number((i*100/11).toFixed(2))}))}};expect(()=>pasteCharacterPoseRange(full,[],range,{...paste,mode:"insert"})).toThrow("超过12帧");
});
it("requires an explicit interpretation for mismatched position units but permits rotation-only reuse",()=>{
 const range={...captureCharacterPoseRange(rangeClip,[1]),unit:"stage" as const};expect(()=>pasteCharacterPoseRange(rangeClip,[2],range,{...paste,axes:["x"]})).toThrow("位移单位不同");expect(pasteCharacterPoseRange(rangeClip,[2],range,paste).clip.shape!.envelope![2]!.pose!.rotation).toBe(-8);
 expect(pasteCharacterPoseRange(rangeClip,[2],range,{...paste,axes:["x"],reinterpretUnit:true}).clip.shape!.envelope![2]!.pose!.x).toBe(-18);
});
it("samples native CSS timing instead of treating ease-in as a linear value",()=>{
 const clip={...rangeClip,shape:{...rangeClip.shape!,envelope:[{at:0,value:0,easing:"ease-in" as const,pose:{x:0,y:0,rotation:0,scale:1}},{at:50,value:1,easing:"linear" as const,pose:{x:100,y:0,rotation:0,scale:1}},{at:100,value:0,easing:"linear" as const,pose:{x:0,y:0,rotation:0,scale:1}}]}};expect(sampleCharacterPoseFrame(clip,25).pose.x).toBe(31.54);
});
it("round-trips bounded portable snapshots and rejects unknown or malformed imported data",()=>{
 const range=captureCharacterPoseRange(rangeClip,[1,2,3],"回弹");expect(importCharacterPoseRange(exportCharacterPoseRange(range))).toEqual(range);const raw=JSON.parse(exportCharacterPoseRange(range));raw.range.points[0].pose.code="bad";expect(()=>importCharacterPoseRange(JSON.stringify(raw))).toThrow("格式或参数");expect(()=>importCharacterPoseRange("x".repeat(16385))).toThrow("16KB");expect(validateCharacterPoseRange({...range,points:range.points.map(p=>({...p,at:1}))})).toBe(false);
});
it("saves independent project range snapshots without changing script data and validates the library",()=>{
 const base=createProjectTemplate("姿态区间","018f08d8-71a1-7bc2-a627-2f4a843ee150"),range=captureCharacterPoseRange(rangeClip,[1,2],"起步"),saved=writeCharacterPoseRanges(base,[range]);expect(saved.scripts).toBe(base.scripts);expect(readCharacterPoseRanges(loadProject(saveProject(saved)))).toEqual([range]);expect(()=>writeCharacterPoseRanges(base,[range,range])).toThrow("32");expect(()=>readCharacterPoseRanges({...base,ui:{...base.ui,preservedFields:{characterPoseRanges:"bad"}}})).toThrow("无效");
});
