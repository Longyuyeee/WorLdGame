import { expect,it } from "vitest";
import type { WebLayoutMotionCustom } from "@world-studio/project-domain";
import { adjustLayoutMotionKeyframeSelection,moveLayoutMotionKeyframeSelection,removeLayoutMotionKeyframeSelection } from "./layout-motion-keyframe-selection";
const custom:WebLayoutMotionCustom={path:"roundtrip",origin:{x:45,y:0},curve:{outgoing:{x:2,y:-20},incoming:{x:4,y:-60}},tracks:{x:{from:0,to:3},y:{from:0,to:16},rotate:{from:.583,to:8,via:[{at:20.123456,value:-10.123456},{at:40,value:18},{at:60,value:5},{at:80,value:-8}],easings:["linear","ease-in","ease-out","ease-in-out","linear"]},scale:{from:100.775,to:103}}};
it("moves a noncontiguous selection atomically while keeping unselected imported values and all other dimensions exact",()=>{
 const before=structuredClone(custom),next=adjustLayoutMotionKeyframeSelection(custom,"rotate",[1,3],{timeOffset:5,valueOffset:2});
 expect(next.tracks.rotate!.via).toEqual([{at:25.123456,value:-8.123456},{at:40,value:18},{at:65,value:7},{at:80,value:-8}]);expect(next.tracks.rotate!.from).toBe(.583);expect(next.tracks.rotate!.easings).toEqual(custom.tracks.rotate!.easings);expect(next.curve).toBe(custom.curve);expect(next.tracks.scale).toBe(custom.tracks.scale);expect(next.origin).toBe(custom.origin);expect(custom).toEqual(before);
 expect(adjustLayoutMotionKeyframeSelection(custom,"rotate",[1,2],{valueOffset:3}).tracks.rotate!.via![0]!.at).toBe(20.123456);
});
it("scales only selected values around the first or custom pivot, then offsets them and eases only outgoing selected segments",()=>{
 const next=adjustLayoutMotionKeyframeSelection(custom,"rotate",[2,3],{strength:50,valueOffset:2,easing:"ease-in"});expect(next.tracks.rotate!.via).toEqual([{at:20.123456,value:-10.123456},{at:40,value:20},{at:60,value:13.5},{at:80,value:-8}]);expect(next.tracks.rotate!.easings).toEqual(["linear","ease-in","ease-in","ease-in","linear"]);
 expect(adjustLayoutMotionKeyframeSelection(custom,"rotate",[2,3],{strength:0,pivot:10}).tracks.rotate!.via!.slice(1,3).map(p=>p.value)).toEqual([10,10]);expect(adjustLayoutMotionKeyframeSelection(custom,"rotate",[2],{strength:200,pivot:0}).tracks.rotate!.via![1]!.value).toBe(36);
});
it("rejects crossing, invalid, sparse or stale selection and out of range group results without clipping or partial mutation",()=>{
 for(const indices of [[],[1,1],[99],[NaN],Array(2)])expect(()=>adjustLayoutMotionKeyframeSelection(custom,"rotate",indices,{valueOffset:1})).toThrow();
 for(const patch of [{timeOffset:20},{timeOffset:-21},{valueOffset:800},{strength:201},{strength:-1},{strength:NaN},{pivot:Infinity},{easing:"bad" as never}])expect(()=>adjustLayoutMotionKeyframeSelection(custom,"rotate",[1,2],patch)).toThrow();
 expect(()=>adjustLayoutMotionKeyframeSelection(custom,"rotate",[0,2],{timeOffset:1})).toThrow("进度固定");expect(custom.tracks.rotate!.via![1]!.value).toBe(18);
});
it("constrains pointer movement with one shared delta, preserves spacing and locks group time when endpoints participate",()=>{
 const next=moveLayoutMotionKeyframeSelection(custom,"rotate",[2,3],90,900),a=next.tracks.rotate!.via!;expect(a[1]!.at).toBe(59.9);expect(a[2]!.at).toBe(79.9);expect(a[2]!.at-a[1]!.at).toBeCloseTo(20);expect(a[1]!.value).toBe(720);expect(a[2]!.value).toBe(707);
 const ends=moveLayoutMotionKeyframeSelection(custom,"rotate",[0,2],5,2);expect(ends.tracks.rotate!.via![1]!.at).toBe(40);expect(ends.tracks.rotate!.from).toBe(2.583);expect(ends.tracks.rotate!.via![1]!.value).toBe(20);
 expect(moveLayoutMotionKeyframeSelection(custom,"rotate",[2,3],.45,.45).tracks.rotate).toBe(custom.tracks.rotate);expect(moveLayoutMotionKeyframeSelection(custom,"rotate",[2,3],.45,.45,true).tracks.rotate!.via![1]).toEqual({at:40.45,value:18.45});
});
it("deletes only selected interior frames, merges using the incoming ease and keeps endpoints when included",()=>{
 const next=removeLayoutMotionKeyframeSelection(custom,"rotate",[0,2,4,5]);expect(next.tracks.rotate).toEqual({from:.583,to:8,via:[{at:20.123456,value:-10.123456},{at:60,value:5}],easings:["linear","ease-in","ease-in-out"]});expect(next.tracks.scale).toBe(custom.tracks.scale);
 expect(removeLayoutMotionKeyframeSelection(custom,"rotate",[0,5])).toBe(custom);expect(removeLayoutMotionKeyframeSelection(custom,"rotate",[1,2,3,4]).tracks.rotate).toEqual({from:.583,to:8,easings:["linear"]});
});
it("returns semantic no-ops unchanged including implicit linear ease and final point easing",()=>{
 expect(adjustLayoutMotionKeyframeSelection(custom,"rotate",[1,2],{strength:100})).toBe(custom);const neutral={path:"once" as const,tracks:{rotate:{from:0,to:1}}};expect(adjustLayoutMotionKeyframeSelection(neutral,"rotate",[0,1],{easing:"linear"})).toBe(neutral);expect(adjustLayoutMotionKeyframeSelection(neutral,"rotate",[1],{easing:"ease-out"})).toBe(neutral);
});
