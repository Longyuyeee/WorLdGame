import { webLayoutMotionCurveOffsets,webLayoutMotionCurveSegments,webLayoutMotionPoseAt,type WebLayoutMotionCustom,type WebLayoutMotionCurve } from "@world-studio/project-domain";
import type { LayoutMotionPose } from "./layout-motion-sampling";
import type { LayoutMotionStageGeometry,LayoutMotionStagePoint } from "./layout-motion-stage";
export type LayoutMotionCurveHandle=keyof WebLayoutMotionCurve & ("outgoing"|"incoming");
export const LAYOUT_MOTION_CURVE_SHAPES={arc:{label:"上拱弧线",outgoing:{x:0,y:-40},incoming:{x:0,y:-40}},s:{label:"S形掠过",outgoing:{x:0,y:-50},incoming:{x:0,y:50}},loop:{label:"绕行回落",outgoing:{x:-30,y:-60},incoming:{x:30,y:-60}}} as const;
export function setLayoutMotionCurve(custom:WebLayoutMotionCustom,curve:WebLayoutMotionCurve|undefined):WebLayoutMotionCustom {
 if(!curve){const {curve:_curve,...rest}=custom;return rest;}
 return {...custom,tracks:{...custom.tracks,x:custom.tracks.x ?? {from:0,to:0},y:custom.tracks.y ?? {from:0,to:0}},curve:structuredClone(curve)};
}
export function setLayoutMotionCurveHandle(custom:WebLayoutMotionCustom,handle:LayoutMotionCurveHandle,point:LayoutMotionStagePoint):WebLayoutMotionCustom {
 if(!custom.curve || ![point.x,point.y].every(Number.isFinite))return custom;
 const bounded=(n:number)=>Math.round(Math.max(-200,Math.min(200,n))*1000)/1000;
 return setLayoutMotionCurve(custom,{...custom.curve,[handle]:{x:point.x === custom.curve[handle].x?point.x:bounded(point.x),y:point.y === custom.curve[handle].y?point.y:bounded(point.y)}});
}
export function dragLayoutMotionCurve(custom:WebLayoutMotionCustom,handle:LayoutMotionCurveHandle,g:LayoutMotionStageGeometry,start:LayoutMotionStagePoint,end:LayoutMotionStagePoint,options:{shift?:boolean;free?:boolean;snap?:boolean;axis?:"both"|"x"|"y"|undefined}={}){
 if(!custom.curve || g.width<=0 || g.height<=0)return custom;
 let dx=options.axis === "y"?0:end.x-start.x,dy=options.axis === "x"?0:end.y-start.y;if(options.shift){if(Math.abs(dx)>=Math.abs(dy))dy=0;else dx=0;}
 let x=custom.curve[handle].x+dx/g.width*100,y=custom.curve[handle].y+dy/g.height*100;if(options.snap && !options.free){if(dx !== 0)x=Math.round(x);if(dy !== 0)y=Math.round(y);}
 return setLayoutMotionCurveHandle(custom,handle,{x,y});
}
export function layoutMotionCurveProjection(custom:WebLayoutMotionCustom,g:LayoutMotionStageGeometry,pose:LayoutMotionPose){
 const origin=custom.origin ?? {x:50,y:50},offset=(p:LayoutMotionPose)=>{const dx=(origin.x-50)/100*g.width,dy=(origin.y-50)/100*g.height,a=p.rotate*Math.PI/180,s=p.scale/100;return {x:dx-s*(dx*Math.cos(a)-dy*Math.sin(a)),y:dy-s*(dx*Math.sin(a)+dy*Math.cos(a))};},current=offset(pose),base={x:g.center.x-pose.x/100*g.width-current.x,y:g.center.y-pose.y/100*g.height-current.y};
 const at=(p:LayoutMotionPose)=>{const o=offset(p);return {x:base.x+p.x/100*g.width+o.x,y:base.y+p.y/100*g.height+o.y};},once={...custom,path:"once" as const,...(custom.curve?{curve:{outgoing:custom.curve.outgoing,incoming:custom.curve.incoming,...(custom.curve.via?{via:custom.curve.via.map(({hold:_hold,...n})=>n)}:{})}}:{})},points=webLayoutMotionCurveOffsets(once).map(p=>at(webLayoutMotionPoseAt(once,p))),from=points[0]!,to=points[points.length-1]!;
 const segments=webLayoutMotionCurveSegments(once).map(s=>{const from=at(webLayoutMotionPoseAt(once,s.start)),to=at(webLayoutMotionPoseAt(once,s.end));return {from,to,outgoing:{x:from.x+s.outgoing.x/100*g.width,y:from.y+s.outgoing.y/100*g.height},incoming:{x:to.x+s.incoming.x/100*g.width,y:to.y+s.incoming.y/100*g.height}};});
 return {points,segments,nodes:segments.slice(0,-1).map(s=>s.to),from,to,outgoing:{x:from.x+(custom.curve?.outgoing.x ?? 0)/100*g.width,y:from.y+(custom.curve?.outgoing.y ?? 0)/100*g.height},incoming:{x:to.x+(custom.curve?.incoming.x ?? 0)/100*g.width,y:to.y+(custom.curve?.incoming.y ?? 0)/100*g.height}};
}
