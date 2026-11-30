import {storyMotionPathPoint,type StoryMotionCurve} from "./story-motion-route";
export interface StoryMotionPose {readonly x:number;readonly y:number;readonly rotation:number;readonly scale:number;}
/** Signed progress through a reaction's authored peak pose, or an independent pose. */
export interface StoryMotionEnvelopePoint {
  readonly at:number;
  readonly value:number;
  readonly easing:"linear"|"ease-in"|"ease-out"|"ease-in-out";
  readonly pose?:StoryMotionPose;
}
export const STORY_ENVELOPE_LIMIT=12;
const easings=["linear","ease-in","ease-out","ease-in-out"] as const;
const number=(v:unknown,min:number,max:number)=>typeof v === "number" && Number.isFinite(v) && v>=min && v<=max && Number(v.toFixed(2)) === v;
export function validateStoryMotionPose(value:unknown,limit=240):value is StoryMotionPose {
  if(!value || typeof value !== "object" || Array.isArray(value))return false;
  const p=value as Record<string,unknown>,n=(v:unknown,min:number,max:number,d:number)=>typeof v === "number" && Number.isFinite(v) && v>=min && v<=max && Number(v.toFixed(d)) === v;
  return Object.keys(p).sort().join(",") === "rotation,scale,x,y" && n(p.x,-limit,limit,2) && n(p.y,-limit,limit,2) && n(p.rotation,-45,45,3) && n(p.scale,.5,1.5,5);
}
export function validateStoryMotionEnvelope(value:unknown,limit=240):value is readonly StoryMotionEnvelopePoint[] {
  return Array.isArray(value) && value.length>=2 && value.length<=STORY_ENVELOPE_LIMIT && value.every((p,i)=>{
    if(!p || typeof p !== "object" || Array.isArray(p) || Object.keys(p).filter(k=>k !== "pose").sort().join(",") !== "at,easing,value" || !number(p.at,0,100) || !number(p.value,-1,1) || !easings.includes(p.easing) || Object.hasOwn(p,"pose") && !validateStoryMotionPose(p.pose,limit))return false;
    const endpoint=i === 0 || i === value.length-1;
    return (i === 0?p.at === 0:p.at>value[i-1].at) && (i !== value.length-1 || p.at === 100) && (!endpoint || p.value === 0 && (!p.pose || p.pose.x === 0 && p.pose.y === 0 && p.pose.rotation === 0 && p.pose.scale === 1));
  });
}
export const serializeStoryMotionEnvelope=(points:readonly StoryMotionEnvelopePoint[])=>points.map(p=>[p.at,p.value,p.easing,...(p.pose?[p.pose.x,p.pose.y,p.pose.rotation,p.pose.scale]:[])].join(",")).join("/");
export function readStoryMotionEnvelope(raw:unknown,limit=240):readonly StoryMotionEnvelopePoint[]|undefined {
  if(typeof raw !== "string" || raw.length>1536)return;
  const points=raw.split("/").map(row=>{const f=row.split(",");if(![3,7].includes(f.length) || ![...f.slice(0,2),...f.slice(3)].every(v=>/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/u.test(v!)))return null;return {at:Number(f[0]),value:Number(f[1]),easing:f[2],...(f.length === 7?{pose:{x:Number(f[3]),y:Number(f[4]),rotation:Number(f[5]),scale:Number(f[6])}}:{})};});
  return validateStoryMotionEnvelope(points,limit)?points:undefined;
}
/** Sample legacy path geometry once when the author explicitly chooses free pose editing. */
export function storyMotionEnvelopePose(point:StoryMotionEnvelopePoint,shape:StoryMotionPose & {path?:StoryMotionCurve}):StoryMotionPose {
  if(point.pose)return point.pose;
  const p=point.value,xy=shape.path?storyMotionPathPoint({x:shape.x,y:shape.y,...shape.path},Math.abs(p)):{x:shape.x*Math.abs(p),y:shape.y*Math.abs(p)},r=(v:number,d:number)=>Number(v.toFixed(d));
  return {x:r(Math.sign(p)*xy.x,2),y:r(Math.sign(p)*xy.y,2),rotation:r(shape.rotation*p,3),scale:r(1+(shape.scale-1)*p,5)};
}
/** Keep legacy peak times when the author has not enabled a custom curve. */
export function storyMotionEnvelope(clip:{kind:string;easing:StoryMotionEnvelopePoint["easing"];shape?:{envelope?:readonly StoryMotionEnvelopePoint[]}}):readonly StoryMotionEnvelopePoint[] {
  if(clip.shape?.envelope)return clip.shape.envelope;
  const values=clip.kind === "shake"?[[0,0],[20,1],[40,-1],[60,1],[80,-1],[100,0]]: [[0,0],[clip.kind === "nod"?45:50,1],[100,0]];
  return values.map(([at,value])=>({at:at!,value:value!,easing:clip.easing}));
}
