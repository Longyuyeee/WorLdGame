import type { WebLayoutMotionCustom,WebLayoutMotionCurve } from "@world-studio/project-domain";
import { setLayoutMotionCurve,setLayoutMotionCurveHandle,type LayoutMotionCurveHandle } from "./layout-motion-curve";
export interface LayoutMotionCurveScope {readonly side:"both"|LayoutMotionCurveHandle;readonly axis:"both"|"x"|"y";}
export const DEFAULT_LAYOUT_MOTION_CURVE_SCOPE:LayoutMotionCurveScope={side:"both",axis:"both"};
export const layoutMotionCurveSides=(scope:LayoutMotionCurveScope):readonly LayoutMotionCurveHandle[]=>scope.side === "both"?["outgoing","incoming"]:[scope.side];
export const layoutMotionCurveAxes=(scope:LayoutMotionCurveScope):readonly ("x"|"y")[]=>scope.axis === "both"?["x","y"]:[scope.axis];
const rounded=(n:number)=>Math.round(n*1000)/1000;
export function isLayoutMotionCurveScope(scope:LayoutMotionCurveScope){return ["both","outgoing","incoming"].includes(scope.side) && ["both","x","y"].includes(scope.axis);}
/** Missing curves mean linear timing, not zero-length endpoint tangents. */
export function layoutMotionStraightCurve(custom:WebLayoutMotionCustom):WebLayoutMotionCurve {
 const x=rounded(((custom.tracks.x?.to ?? 0)-(custom.tracks.x?.from ?? 0))/3),y=rounded(((custom.tracks.y?.to ?? 0)-(custom.tracks.y?.from ?? 0))/3);
 return {outgoing:{x,y},incoming:{x:-x,y:-y}};
}
/** Borrow only explicit coordinates; a straight source straightens against the destination chord. */
export function mergeLayoutMotionCurve(custom:WebLayoutMotionCustom,source:WebLayoutMotionCurve|undefined,scope:LayoutMotionCurveScope=DEFAULT_LAYOUT_MOTION_CURVE_SCOPE,mirror:{x?:boolean;y?:boolean}={}):WebLayoutMotionCustom {
 if(!isLayoutMotionCurveScope(scope))throw Error("请选择有效的路径控制点和坐标范围。");
 if(scope.side === "both" && scope.axis === "both" && !source)return setLayoutMotionCurve(custom,undefined);
 const straight=layoutMotionStraightCurve(custom),before=custom.curve ?? straight,input=source ?? straight,next={...before,outgoing:{...before.outgoing},incoming:{...before.incoming}};
 for(const side of layoutMotionCurveSides(scope))for(const axis of layoutMotionCurveAxes(scope)){const value=input[side][axis]*(source && mirror[axis]?-1:1);if(!Number.isFinite(value) || Math.abs(value)>200)throw Error("路径控制点超出可编辑范围。");next[side][axis]=rounded(value);}
 if(JSON.stringify(next) === JSON.stringify(before))return custom;
 if(JSON.stringify(next) === JSON.stringify(straight))return setLayoutMotionCurve(custom,undefined);
 return setLayoutMotionCurve(custom,next);
}
export function transformLayoutMotionCurve(custom:WebLayoutMotionCustom,scope:LayoutMotionCurveScope,operation:"mirrorX"|"mirrorY"|"copyOther"|"oppositeOther"|"straight"):WebLayoutMotionCustom {
 if(operation === "straight")return mergeLayoutMotionCurve(custom,undefined,scope);
 if(!custom.curve)return custom;
 const {outgoing:a,incoming:b}=custom.curve,source=operation === "copyOther"?{outgoing:b,incoming:a}:operation === "oppositeOther"?{outgoing:{x:-b.x,y:-b.y},incoming:{x:-a.x,y:-a.y}}:custom.curve;
 return mergeLayoutMotionCurve(custom,source,scope,{x:operation === "mirrorX",y:operation === "mirrorY"});
}
export function layoutMotionCurveVector(custom:WebLayoutMotionCustom,handle:LayoutMotionCurveHandle){const p=custom.curve?.[handle] ?? layoutMotionStraightCurve(custom)[handle];return {angle:rounded(Math.atan2(p.y,p.x)*180/Math.PI),length:rounded(Math.hypot(p.x,p.y))};}
/** Shrink radially at bounds so an authored direction never gets distorted by per-axis clipping. */
export function setLayoutMotionCurveVector(custom:WebLayoutMotionCustom,handle:LayoutMotionCurveHandle,angle:number,length:number){
 if(!Number.isFinite(angle) || !Number.isFinite(length) || length<0)throw Error("请输入有效的方向和非负长度。");
 const a=angle*Math.PI/180,x=length*Math.cos(a),y=length*Math.sin(a),factor=Math.min(1,200/Math.max(Math.abs(x),Math.abs(y)));
 return {custom:setLayoutMotionCurveHandle(custom,handle,{x:rounded(x*factor),y:rounded(y*factor)}),limited:factor<1};
}
