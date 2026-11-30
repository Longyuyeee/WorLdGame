import { expect,it } from "vitest";
import type { WebLayoutMotionCustom } from "@world-studio/project-domain";
import { retimeLayoutMotionKeyframes,scaleLayoutMotionKeyframeTime,alignLayoutMotionKeyframeTime,spaceLayoutMotionKeyframeTime,layoutMotionKeyframeTimeHandleLimits,dragLayoutMotionKeyframeTimeHandle } from "./layout-motion-keyframe-timing";
const custom:WebLayoutMotionCustom={path:"roundtrip",origin:{x:45,y:0},tracks:{rotate:{from:.583,to:8,via:[{at:20,value:-10.123456},{at:30,value:18},{at:60,value:5},{at:85.123456,value:-8.123456}],easings:["linear","ease-in","ease-out","ease-in-out","linear"]},scale:{from:100.775,to:103}}};
const times=(v:WebLayoutMotionCustom)=>v.tracks.rotate!.via!.map(p=>p.at);
it("adapts a selected interval with relative or even spacing while keeping values, eases, unselected precision and other dimensions exact",()=>{
 const relative=retimeLayoutMotionKeyframes(custom,"rotate",[1,2,3],{from:30,to:70});expect(times(relative)).toEqual([30,40,70,85.123456]);expect(relative.tracks.rotate!.via!.map(p=>p.value)).toEqual(custom.tracks.rotate!.via!.map(p=>p.value));expect(relative.tracks.rotate!.via![3]).toBe(custom.tracks.rotate!.via![3]);expect(relative.tracks.rotate!.easings).toBe(custom.tracks.rotate!.easings);expect(relative.tracks.scale).toBe(custom.tracks.scale);expect(relative.origin).toBe(custom.origin);expect(relative.path).toBe("roundtrip");
 expect(times(retimeLayoutMotionKeyframes(custom,"rotate",[1,2,3],{from:30,to:70,spacing:"even"}))).toEqual([30,50,70,85.123456]);
});
it("scales relative time around first, middle, last or custom anchors and aligns a whole selection without changing its rhythm",()=>{
 expect(times(scaleLayoutMotionKeyframeTime(custom,"rotate",[1,2,3],50))).toEqual([20,25,40,85.123456]);expect(times(scaleLayoutMotionKeyframeTime(custom,"rotate",[1,2,3],50,"center"))).toEqual([30,35,50,85.123456]);expect(times(scaleLayoutMotionKeyframeTime(custom,"rotate",[1,2,3],50,"last"))).toEqual([40,45,60,85.123456]);expect(times(scaleLayoutMotionKeyframeTime(custom,"rotate",[1,2,3],50,0))).toEqual([10,15,30,85.123456]);
 expect(times(alignLayoutMotionKeyframeTime(custom,"rotate",[1,2,3],"center",50))).toEqual([30,40,70,85.123456]);expect(times(alignLayoutMotionKeyframeTime(custom,"rotate",[1,2,3],"first",25))).toEqual([25,35,65,85.123456]);expect(times(spaceLayoutMotionKeyframeTime(custom,"rotate",[1,2,3],25,15))).toEqual([25,40,55,85.123456]);
});
it("rejects partial crossings and dense, out of range, stale, sparse and nonfinite timing operations atomically",()=>{
 const before=structuredClone(custom);
 for(const indices of [[],[1],[1,1],[99,1],[NaN,2],Array(2)])expect(()=>retimeLayoutMotionKeyframes(custom,"rotate",indices,{from:10,to:70})).toThrow();
 for(const target of [{from:10,to:90},{from:10,to:10.1},{from:-1,to:70},{from:10,to:101},{from:NaN,to:70},{from:10,to:70,spacing:"bad" as never}])expect(()=>retimeLayoutMotionKeyframes(custom,"rotate",[1,2,3],target)).toThrow();
 expect(()=>retimeLayoutMotionKeyframes(custom,"rotate",[1,3],{from:35,to:70})).toThrow("未选");for(const factor of [0,-1,1001,NaN,Infinity])expect(()=>scaleLayoutMotionKeyframeTime(custom,"rotate",[1,2],factor)).toThrow();expect(()=>scaleLayoutMotionKeyframeTime(custom,"rotate",[1,2],50,Infinity)).toThrow();expect(()=>alignLayoutMotionKeyframeTime(custom,"rotate",[1,2],"bad" as never,50)).toThrow();expect(()=>spaceLayoutMotionKeyframeTime(custom,"rotate",[1,2],20,.05)).toThrow();expect(custom).toEqual(before);
});
it("keeps endpoint times fixed but permits scaling around one fixed endpoint and redistributing interiors between both endpoints",()=>{
 expect(()=>retimeLayoutMotionKeyframes(custom,"rotate",[0,1,2],{from:1,to:35})).toThrow("固定");const next=scaleLayoutMotionKeyframeTime(custom,"rotate",[0,1,2],50,"first");expect(next.tracks.rotate!.from).toBe(.583);expect(times(next)).toEqual([10,15,60,85.123456]);const full=retimeLayoutMotionKeyframes(custom,"rotate",[0,1,2,3,4,5],{from:0,to:100,spacing:"even"});expect(times(full)).toEqual([20,40,60,80]);expect(full.tracks.rotate!.to).toBe(8);
});
it("constrains direct edge movement against unselected neighbors and minimum internal gaps, with keyboard-compatible sub-percent movement",()=>{
 const a=layoutMotionKeyframeTimeHandleLimits(custom,"rotate",[1,2,3],"to");expect(a.max).toBeCloseTo(85.023456);expect(a.min).toBeCloseTo(20.4);const right=dragLayoutMotionKeyframeTimeHandle(custom,"rotate",[1,2,3],"to",99);expect(times(right)[2]).toBeCloseTo(85.023456);expect(times(right)[3]).toBe(85.123456);
 const left=dragLayoutMotionKeyframeTimeHandle(custom,"rotate",[1,2,3],"from",100);expect(times(left).slice(0,3)).toEqual([59.6,59.7,60]);expect(layoutMotionKeyframeTimeHandleLimits(custom,"rotate",[0,1,2],"from").fixed).toBe(true);expect(dragLayoutMotionKeyframeTimeHandle(custom,"rotate",[0,1,2],"from",30)).toBe(custom);
 expect(times(dragLayoutMotionKeyframeTimeHandle(custom,"rotate",[1,2,3],"from",20.3,true))[0]).toBe(20.3);expect(dragLayoutMotionKeyframeTimeHandle(custom,"rotate",[1,2,3],"from",20.3)).toBe(custom);
});
it("does not rewrite unchanged imported points or default easing representation",()=>{
 expect(retimeLayoutMotionKeyframes(custom,"rotate",[1,2,3],{from:20,to:60})).toBe(custom);expect(scaleLayoutMotionKeyframeTime(custom,"rotate",[1,2],100)).toBe(custom);expect(alignLayoutMotionKeyframeTime(custom,"rotate",[1,2],"first",20)).toBe(custom);const plain={path:"once" as const,tracks:{rotate:{from:0,to:8,via:[{at:20.123456,value:1},{at:60.123456,value:2}]}}};const next=retimeLayoutMotionKeyframes(plain,"rotate",[1,2],{from:30.123456,to:70.123456});expect(next.tracks.rotate).not.toHaveProperty("easings");expect(next.tracks.rotate!.via!.map(p=>p.value)).toEqual([1,2]);
});
