import { expect,it } from "vitest";
import { defaultWebLayoutMotionCue,isWebLayoutMotionCustom,type WebLayoutMotionCustom } from "@world-studio/project-domain";
import { dragLayoutMotionOrigin,layoutMotionOriginPoint,setLayoutMotionOrigin } from "./layout-motion-origin";
import { gestureLayoutMotionStage,layoutMotionStagePose } from "./layout-motion-stage";
import { applyLayoutMotionSelection } from "./layout-motion-selection";
import { BUILTIN_MOTION_PRESETS } from "./layout-motion-presets";
const custom:WebLayoutMotionCustom={path:"once",tracks:{rotate:{from:0,to:90},scale:{from:100,to:100}}},g={center:{x:100,y:50},width:200,height:100};
it("moves the common origin independently and compensates only the selected endpoint when requested",()=>{
 const moved=setLayoutMotionOrigin(custom,0,50);expect(moved).toEqual({...custom,origin:{x:0,y:50}});expect(custom.origin).toBeUndefined();
 const held=setLayoutMotionOrigin(custom,0,50,{geometry:g,endpoint:"to",keepPicture:true});expect(held.tracks.x).toEqual({from:0,to:50});expect(held.tracks.y).toEqual({from:0,to:-100});expect(held.tracks.rotate).toEqual(custom.tracks.rotate);
 const shift=(c:WebLayoutMotionCustom)=>{const p=layoutMotionStagePose(c,"to"),d={x:(c.origin?.x ?? 50)-50,y:((c.origin?.y ?? 50)-50)/2};return {x:p.x+d.x-(d.x*Math.cos(p.rotate*Math.PI/180)-d.y*Math.sin(p.rotate*Math.PI/180))*p.scale/100,y:p.y/2+d.y-(d.x*Math.sin(p.rotate*Math.PI/180)+d.y*Math.cos(p.rotate*Math.PI/180))*p.scale/100};};
 expect(shift(held).x).toBeCloseTo(shift(custom).x,3);expect(shift(held).y).toBeCloseTo(shift(custom).y,3);
 expect(setLayoutMotionOrigin(custom,0,50,{geometry:g,endpoint:"from",keepPicture:true}).tracks).toEqual(custom.tracks);expect(isWebLayoutMotionCustom(held)).toBe(true);
});
it("rejects impossible picture compensation atomically and bounds direct origin editing without touching other values",()=>{
 expect(()=>setLayoutMotionOrigin(custom,0,50,{geometry:{...g,width:1000,height:10},endpoint:"to",keepPicture:true})).toThrow("超出");expect(custom.tracks).not.toHaveProperty("x");
 expect(setLayoutMotionOrigin(custom,-8,130).origin).toEqual({x:0,y:100});expect(()=>setLayoutMotionOrigin(custom,NaN,50)).toThrow();
});
it("drags the pivot in the correct coordinate space and rotates or scales around the displayed pivot",()=>{
 const from={x:100,y:50},to={x:120,y:50};expect(dragLayoutMotionOrigin(custom,"to",g,from,to,{snap:false,free:false,keepPicture:false}).origin).toEqual({x:60,y:50});
 expect(dragLayoutMotionOrigin(custom,"to",g,from,to,{snap:false,free:false,keepPicture:true}).origin).toEqual({x:50,y:30});
 const origin=setLayoutMotionOrigin(custom,0,50),pivot=layoutMotionOriginPoint(g,origin,layoutMotionStagePose(origin,"to"));expect(pivot.x).toBeCloseTo(100);expect(pivot.y).toBeCloseTo(-50);
 const spun=gestureLayoutMotionStage(origin,"to","rotate",{...g,pivot},{x:pivot.x+100,y:pivot.y},{x:pivot.x,y:pivot.y+100});expect(spun.tracks.rotate!.to).toBe(180);
 const scaled=gestureLayoutMotionStage(origin,"to","scale",{...g,pivot},{x:pivot.x+100,y:pivot.y},{x:pivot.x+150,y:pivot.y});expect(scaled.tracks.scale!.to).toBe(150);
});
it("borrows either origin axis while preserving tracks and policies, resets from legacy defaults, and offers three valid origin starters",()=>{
 const source={id:"motion_origin",name:"悬挂",phase:"emphasis" as const,cue:{...defaultWebLayoutMotionCue("emphasis","custom"),custom:{...custom,origin:{x:50,y:0}}}},target={...source.cue,custom:{...custom,origin:{x:20,y:75}},loop:true,trigger:"click" as const,retrigger:"toggle" as const,stopOn:"none" as const};
 const x=applyLayoutMotionSelection(target,"emphasis",source,{fields:["originX"]});expect(x.custom!.origin).toEqual({x:50,y:75});expect(x.custom!.tracks).toEqual(custom.tracks);expect(x.trigger).toBe("click");
 const legacy={...source,cue:{...source.cue,custom}};expect(applyLayoutMotionSelection(target,"emphasis",legacy,{fields:["originY"]}).custom!.origin).toEqual({x:20,y:50});
 expect(applyLayoutMotionSelection(target,"emphasis",source,{fields:["rotate"],endpoint:"to"}).custom!.origin).toEqual({x:20,y:75});
 for(const name of ["悬挂轻摆","角落展开","侧边轻按"]){const row=BUILTIN_MOTION_PRESETS.find(p=>p.name === name)!;expect(row).toBeDefined();expect(isWebLayoutMotionCustom(row.cue.custom)).toBe(true);}
});
