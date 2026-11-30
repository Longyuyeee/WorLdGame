import { reverseWebLayoutMotionRange,WEB_LAYOUT_MOTION_TRACKS,type WebLayoutMotionSegmentEasing, type WebLayoutMotionCustom, type WebLayoutMotionTrack } from "@world-studio/project-domain";

export type LayoutMotionEndpoint = "from" | "to";
export type LayoutMotionStageMode = "position" | "rotate" | "scale" | "origin" | "curve" | "route" | "keyframes";
export interface LayoutMotionStagePoint { readonly x:number; readonly y:number; }
export interface LayoutMotionStageGeometry { readonly center:LayoutMotionStagePoint; readonly width:number; readonly height:number; readonly pivot?:LayoutMotionStagePoint; }
export function layoutMotionStagePose(custom:WebLayoutMotionCustom,endpoint:LayoutMotionEndpoint) {
 return Object.fromEntries(Object.entries(WEB_LAYOUT_MOTION_TRACKS).map(([key,definition])=>[key,custom.tracks[key as WebLayoutMotionTrack]?.[endpoint] ?? definition.neutral])) as Record<WebLayoutMotionTrack,number>;
}
function number(value:number,key:WebLayoutMotionTrack) {const d=WEB_LAYOUT_MOTION_TRACKS[key];return Math.round(Math.max(d.min,Math.min(d.max,value))*1000)/1000;}
export function setLayoutMotionStageValue(custom:WebLayoutMotionCustom,endpoint:LayoutMotionEndpoint,key:WebLayoutMotionTrack,value:number):WebLayoutMotionCustom {
 if(!Number.isFinite(value))return custom;
 const current=custom.tracks[key] ?? {from:WEB_LAYOUT_MOTION_TRACKS[key].neutral,to:WEB_LAYOUT_MOTION_TRACKS[key].neutral};
 if(current[endpoint] === number(value,key))return custom;
 return {...custom,tracks:{...custom.tracks,[key]:{...current,[endpoint]:number(value,key)}}};
}
/** Geometry is measured in displayed pixels; translation is relative to the component's unscaled size. */
export function gestureLayoutMotionStage(custom:WebLayoutMotionCustom,endpoint:LayoutMotionEndpoint,mode:LayoutMotionStageMode,g:LayoutMotionStageGeometry,start:LayoutMotionStagePoint,end:LayoutMotionStagePoint,options:{readonly shift?:boolean;readonly free?:boolean;readonly snap?:boolean}={}):WebLayoutMotionCustom {
 if(![g.width,g.height,start.x,start.y,end.x,end.y,g.center.x,g.center.y].every(Number.isFinite) || g.width<=0 || g.height<=0)return custom;
 if(mode === "origin" || mode === "curve" || mode === "route" || mode === "keyframes")return custom;
 const pose=layoutMotionStagePose(custom,endpoint);let next=custom;
 if(mode === "position"){
  let dx=end.x-start.x,dy=end.y-start.y;if(options.shift){if(Math.abs(dx)>=Math.abs(dy))dy=0;else dx=0;}
  for(const [key,delta,size] of [["x",dx,g.width],["y",dy,g.height]] as const)if(delta !== 0){let value=pose[key]+delta/size*100;if(options.snap && !options.free)value=Math.round(value);next=setLayoutMotionStageValue(next,endpoint,key,value);}
 }else{
  const pivot=g.pivot ?? g.center,a={x:start.x-pivot.x,y:start.y-pivot.y},b={x:end.x-pivot.x,y:end.y-pivot.y};
  if(Math.hypot(a.x,a.y)<1 || Math.hypot(b.x,b.y)<.01)return custom;
  if(mode === "scale")next=setLayoutMotionStageValue(next,endpoint,"scale",pose.scale*Math.hypot(b.x,b.y)/Math.hypot(a.x,a.y));
  else {let delta=(Math.atan2(b.y,b.x)-Math.atan2(a.y,a.x))*180/Math.PI;delta=((delta+540)%360)-180;let value=pose.rotate+delta;if(options.snap && !options.free)value=Math.round(value/15)*15;next=setLayoutMotionStageValue(next,endpoint,"rotate",value);}
 }
 return next;
}
export function nudgeLayoutMotionStage(custom:WebLayoutMotionCustom,endpoint:LayoutMotionEndpoint,mode:LayoutMotionStageMode,key:string,shift=false):WebLayoutMotionCustom {
 if(mode === "origin" || mode === "curve" || mode === "route" || mode === "keyframes")return custom;
 if(!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(key))return custom;
 const direction=key === "ArrowLeft" || key === "ArrowDown"?-1:1,pose=layoutMotionStagePose(custom,endpoint);
 if(mode === "position") {const track=key === "ArrowLeft" || key === "ArrowRight"?"x":"y",sign=key === "ArrowLeft" || key === "ArrowUp"?-1:1;return setLayoutMotionStageValue(custom,endpoint,track,pose[track]+sign*(shift?5:1));}
 const track=mode === "rotate"?"rotate":"scale";return setLayoutMotionStageValue(custom,endpoint,track,pose[track]+direction*(shift?(mode === "rotate"?15:10):1));
}
const reverseSegmentEasing=(e:WebLayoutMotionSegmentEasing):WebLayoutMotionSegmentEasing=>e === "ease-in"?"ease-out":e === "ease-out"?"ease-in":e;
export function layoutMotionStageEndpoints(custom:WebLayoutMotionCustom,endpoint:LayoutMotionEndpoint,operation:"copy"|"neutral"|"swap"):WebLayoutMotionCustom {
 return {...custom,...(custom.curve && operation === "swap"?{curve:{outgoing:custom.curve.incoming,incoming:custom.curve.outgoing,...(custom.curve.easings?{easings:[...custom.curve.easings].reverse().map(reverseSegmentEasing)}:{}),...(custom.curve.via?{via:[...custom.curve.via].reverse().map(n=>({...n,at:Math.round((100-n.at-(n.hold ?? 0))*1000)/1000,incoming:n.outgoing,outgoing:n.incoming}))}:{})}}:{}),tracks:Object.fromEntries(Object.entries(custom.tracks).map(([key,range])=>[key,operation === "swap"?reverseWebLayoutMotionRange(range!):operation === "copy"?{...range,from:range![endpoint],to:range![endpoint]}:{...range,[endpoint]:WEB_LAYOUT_MOTION_TRACKS[key as WebLayoutMotionTrack].neutral}]))};
}
