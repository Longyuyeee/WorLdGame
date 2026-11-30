import { storyMotionEnvelope } from "@world-studio/story-language";
import {STORY_POSE_AXES} from '@world-studio/story-language';
import type {StoryMotionClip,StoryMotionShape} from "@world-studio/story-language";
import {characterStageArtPoint,type CharacterStageArtGeometry} from "./character-stage-path";
import {placementStageDelta} from "./character-placement";
import type {CharacterStageGeometry} from "./use-character-stage-geometry";
import type {CharacterShapeHandle} from "./character-stage-shape";
type Point={x:number;y:number};
const bounded=(n:number,min:number,max:number,p=3)=>Number(Math.max(min,Math.min(max,n)).toFixed(p));
/** A sampled picture can invert source handles only when all its spatial dimensions are adopted. */
export function characterPoseRuleSupported(rule:{mode:string;content:string;parts:readonly string[]},mode=rule.mode) {
 return mode==="replace" && (rule.content==="all" || rule.content==="shape" || rule.content==="parts" && ["position","rotation","scale","pivot"].every(part=>rule.parts.includes(part)));
}
export function characterReactionLandmarks(clip:StoryMotionClip|undefined) {
 if(!clip || !Number.isFinite(clip.duration) || !Number.isInteger(clip.repeat))return [];
 if(clip.shape?.tracks){const names={x:'横移',y:'纵移',rotation:'旋转',scale:'缩放'},tracks=clip.shape.tracks,at=[...new Set(STORY_POSE_AXES.flatMap(axis=>tracks[axis].slice(1,-1).map(p=>p.at)))].sort((a,b)=>a-b);return [{time:0,label:'动作起点'},...Array.from({length:clip.repeat},(_,i)=>at.map(t=>({time:clip.duration*(i+t/100),label:`第${i+1}次 · ${STORY_POSE_AXES.filter(a=>tracks[a].some(p=>p.at===t)).map(a=>names[a]).join('／')} · ${t}%`}))).flat(),{time:clip.duration*clip.repeat,label:'动作结束'}];}
 const points:readonly (readonly [number,string])[]=clip.shape?.envelope?storyMotionEnvelope(clip).slice(1,-1).map((p,i)=>[p.at/100,p.pose?`姿态帧${i+2}`:`关键帧${i+2} · ${Math.round(p.value*100)}%幅度`] as const):clip.kind==="shake"?[[.2,"正向峰值"],[.4,"反向峰值"],[.6,"再次正向"],[.8,"再次反向"]] as const:[[clip.kind==="nod"?.45:.5,"正向峰值"]] as const;
 return [{time:0,label:"动作起点"},...Array.from({length:clip.repeat},(_,i)=>points.map(([fraction,label])=>({time:clip.duration*(i+fraction),label:`第${i+1}次 · ${label}`}))).flat(),{time:clip.duration*clip.repeat,label:"动作结束"}];
}
/** Map any stage point through the actual native rest -> sampled art affine transform. */
function mapArt(from:CharacterStageArtGeometry,to:CharacterStageArtGeometry,p:Point):Point {
 const det=from.xx*from.yy-from.xy*from.yx;if(Math.abs(det)<1e-8)return p;
 const x=p.x-from.originX,y=p.y-from.originY,u=(from.yy*x-from.yx*y)/det,v=(-from.xy*x+from.xx*y)/det;
 return {x:to.originX+to.xx*u+to.yx*v,y:to.originY+to.xy*u+to.yy*v};
}
export function characterPosePivot(g:CharacterStageGeometry,shape:StoryMotionShape):Point {
 if(!g.pose)return {x:g.path.originX,y:g.path.originY};
 if(shape.pivotX!==undefined)return characterStageArtPoint(g.pose,{pivotX:shape.pivotX,pivotY:shape.pivotY!});
 const x=g.rest.width*g.rest.originX/100,y=g.rest.height*g.rest.originY/100;
 return mapArt(g.art,g.pose,{x:g.path.originX+g.path.xx*x+g.path.yx*y,y:g.path.originY+g.path.xy*x+g.path.yy*y});
}
export const characterPoseEditable=(g:CharacterStageGeometry)=>!!g.pose && Number.isFinite(g.progress) && Math.abs(g.progress!)>=.1;
/** Invert the sampled signed amplitude; timing, paths and all unedited dimensions stay authored. */
export function editCharacterPoseShape(g:CharacterStageGeometry,from:StoryMotionShape,mode:CharacterShapeHandle,start:Point,at:Point,options:{snap:boolean;alt:boolean;shift:boolean}):StoryMotionShape {
 if(!characterPoseEditable(g))return from;const p=g.progress!;
 if(mode==="offset"){
  if(from.path)return from;const delta=placementStageDelta(g,{x:at.x-start.x,y:at.y-start.y});if(!delta)return from;
  const fx=from.unit==="stage"?g.path.stageWidth/100:from.unit==="character"?g.path.characterWidth/100:1,fy=from.unit==="stage"?g.path.stageHeight/100:from.unit==="character"?g.path.characterHeight/100:1,limit=(from.unit ?? "px")==="px"?240:100;
  let dx=delta.x/fx/p,dy=delta.y/fy/p;if(options.shift){if(Math.abs(dx)>Math.abs(dy))dy=0;else dx=0;}
  const step=(from.unit ?? "px")==="px"?1:.1,n=(v:number)=>bounded(options.snap && !options.alt?Math.round(v/step)*step:v,-limit,limit,2);
  return {...from,x:n(from.x+dx),y:n(from.y+dy)};
 }
 const center=characterPosePivot(g,from),a=placementStageDelta(g,{x:start.x-center.x,y:start.y-center.y}),b=placementStageDelta(g,{x:at.x-center.x,y:at.y-center.y});if(!a || !b || Math.hypot(a.x,a.y)<1e-6)return from;
 if(mode==="scale"){let scale=1+((1+(from.scale-1)*p)*Math.hypot(b.x,b.y)/Math.hypot(a.x,a.y)-1)/p;if(options.snap && !options.alt)scale=Math.round(scale/.01)*.01;return {...from,scale:bounded(scale,.5,1.5,5)};}
 const delta=((Math.atan2(b.y,b.x)-Math.atan2(a.y,a.x))*180/Math.PI+540)%360-180;let rotation=from.rotation+delta/p;if(options.snap && !options.alt)rotation=Math.round(rotation/5)*5;return {...from,rotation:bounded(rotation,-45,45)};
}
/** A local candidate outline only; the picture remains the native sampled frame until release. */
export function characterPoseCandidate(g:CharacterStageGeometry,from:StoryMotionShape,to:StoryMotionShape) {
 if(!g.pose)return g.art;const p=g.progress ?? 0,center=characterPosePivot(g,from),angle=(to.rotation-from.rotation)*p*Math.PI/180,ratio=(1+(to.scale-1)*p)/(1+(from.scale-1)*p),c=Math.cos(angle)*ratio,s=Math.sin(angle)*ratio;
 const fx=from.unit==="stage"?g.path.stageWidth/100:from.unit==="character"?g.path.characterWidth/100:1,fy=from.unit==="stage"?g.path.stageHeight/100:from.unit==="character"?g.path.characterHeight/100:1,dx=from.path?0:(to.x-from.x)*p*fx,dy=from.path?0:(to.y-from.y)*p*fy;
 const rotate=(point:Point)=>{const d=placementStageDelta(g,point);return d?{x:g.path.xx*(d.x*c-d.y*s)+g.path.yx*(d.x*s+d.y*c),y:g.path.xy*(d.x*c-d.y*s)+g.path.yy*(d.x*s+d.y*c)}:point;};
 const origin=rotate({x:g.pose.originX-center.x,y:g.pose.originY-center.y}),x=rotate({x:g.pose.xx,y:g.pose.xy}),y=rotate({x:g.pose.yx,y:g.pose.yy});
 return {originX:center.x+origin.x+g.path.xx*dx+g.path.yx*dy,originY:center.y+origin.y+g.path.xy*dx+g.path.yy*dy,xx:x.x,xy:x.y,yx:y.x,yy:y.y};
}
