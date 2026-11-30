import { expect,it } from "vitest";
import type { WebLayoutMotionCustom } from "@world-studio/project-domain";
import { DEFAULT_MOTION_TRACKS_SNAP as options,snapLayoutMotionTracksTime as snap } from "./layout-motion-tracks-snap";
const custom:WebLayoutMotionCustom={path:"once",tracks:{rotate:{from:0,to:8,via:[{at:20,value:10},{at:40,value:8}]},scale:{from:100,to:103,via:[{at:33.4,value:120}]}}},request={at:33.8,anchor:20,min:.1,max:39.9,head:33.4,tolerance:.8};
it("prioritizes a frozen playhead on ties, excludes moving points and uses locked points as references",()=>{
 expect(snap(custom,{rotate:[1]},[],options,request)).toEqual({at:33.4,label:"播放头"});expect(snap(custom,{rotate:[1]},["scale"],{...options,head:false},request)).toEqual({at:33.4,label:"缩放"});expect(snap(custom,{rotate:[1],scale:[1]},[],{...options,head:false},request)).toBeNull();
});
it("ignores unreachable neighbors, respects pixel-derived tolerance and keeps exact stationary or disabled gestures",()=>{
 expect(snap(custom,{rotate:[1]},[],options,{...request,at:39.96,head:40})).toBeNull();expect(snap(custom,{rotate:[1]},[],options,{...request,tolerance:.1})).toBeNull();expect(snap(custom,{rotate:[1]},[],options,{...request,at:20,head:20.3})).toBeNull();expect(snap(custom,{rotate:[1]},[],{...options,enabled:false},request)).toBeNull();expect(()=>snap(custom,{rotate:[1]},[],options,{...request,tolerance:NaN})).toThrow("无效");
});
it("offers opt-in grid references without inventing points or mutating the source",()=>{
 const before=structuredClone(custom);expect(snap(custom,{rotate:[1]},[],{enabled:true,head:false,points:false,grid:true},{...request,at:29.7})).toEqual({at:30,label:"10%网格"});expect(custom).toEqual(before);
});
