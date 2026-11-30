import { isWebLayoutMotionCustom,webLayoutMotionPoseAt,WEB_LAYOUT_MOTION_TRACKS,type WebLayoutMotionCue,type WebLayoutMotionCustom,type WebLayoutMotionTrack } from "@world-studio/project-domain";
import { setLayoutMotionStageValue,type LayoutMotionEndpoint } from "./layout-motion-stage";

export type LayoutMotionPose=Record<WebLayoutMotionTrack,number>;
const curves:Record<string,readonly [number,number,number,number]>={"ease-out":[0,0,.58,1],"ease-in":[.42,0,1,1],"ease-in-out":[.42,0,.58,1],"cubic-bezier(0.22,1,0.36,1)":[.22,1,.36,1],"cubic-bezier(0.34,1.56,0.64,1)":[.34,1.56,.64,1]};
/** Matches the supported CSS timing functions, including intentional overshoot. */
export function layoutMotionEasedProgress(progress:number,easing:WebLayoutMotionCue["easing"]):number {
 if(!Number.isFinite(progress))throw Error("取样进度无效。");
 const p=Math.max(0,Math.min(1,progress));if(p===0 || p===1 || easing === "linear")return p;
 if(easing === "steps(4,end)")return Math.floor(p*4)/4;
 const curve=curves[easing];if(!curve)throw Error("当前缓动不支持静止取样。");
 const [x1,y1,x2,y2]=curve,bezier=(t:number,a:number,b:number)=>3*(1-t)*(1-t)*t*a+3*(1-t)*t*t*b+t*t*t;
 let lo=0,hi=1;for(let i=0;i<40;i++){const t=(lo+hi)/2;if(bezier(t,x1,x2)<p)lo=t;else hi=t;}
 return bezier((lo+hi)/2,y1,y2);
}
export function sampleLayoutMotion(custom:WebLayoutMotionCustom,progress:number,easing:WebLayoutMotionCue["easing"]):LayoutMotionPose {
 if(!isWebLayoutMotionCustom(custom))throw Error("当前自定属性无效，无法取样。");
 return webLayoutMotionPoseAt(custom,layoutMotionEasedProgress(progress,easing));
}
/** Sampling is read-only until the author explicitly chooses tracks and an endpoint. */
export function applyLayoutMotionSample(custom:WebLayoutMotionCustom,endpoint:LayoutMotionEndpoint,pose:LayoutMotionPose,fields:readonly WebLayoutMotionTrack[]){
 if(!fields.length || new Set(fields).size !== fields.length || fields.some(k=>!Object.hasOwn(WEB_LAYOUT_MOTION_TRACKS,k) || !custom.tracks[k] || !Number.isFinite(pose[k])))throw Error("请选择已启用且取样有效的属性。");
 let next=custom;const clamped:WebLayoutMotionTrack[]=[];
 for(const key of fields){const d=WEB_LAYOUT_MOTION_TRACKS[key];if(pose[key]<d.min || pose[key]>d.max)clamped.push(key);next=setLayoutMotionStageValue(next,endpoint,key,pose[key]);}
 if(!isWebLayoutMotionCustom(next))throw Error("取样结果不适用于当前动效。");
 return {custom:next,clamped};
}
