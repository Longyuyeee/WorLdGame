import type { StoryMotionShape } from "@world-studio/story-language";
import {characterPathStagePoint,characterPathStageValue,characterStageArtPoint} from "./character-stage-path";
import {placementStageDelta} from "./character-placement";
import type {CharacterStageGeometry} from "./use-character-stage-geometry";

export type CharacterShapeHandle="offset"|"rotation"|"scale";
type Point={x:number;y:number};
const number=(n:number,min:number,max:number,precision=2)=>Number(Math.max(min,Math.min(max,n)).toFixed(precision));
export function characterShapePivot(g:CharacterStageGeometry,shape:StoryMotionShape):Point {
  return shape.pivotX === undefined?{x:g.path.originX,y:g.path.originY}:characterStageArtPoint(g.art,{pivotX:shape.pivotX,pivotY:shape.pivotY!});
}
/** A single phase's peak footprint; camera and fixed art geometry stay in their own axes. */
export function characterShapeArt(g:CharacterStageGeometry,shape:StoryMotionShape) {
  const pivot=characterShapePivot(g,shape),offset=characterPathStagePoint(g.path,shape.unit,1,shape),angle=shape.rotation*Math.PI/180,c=Math.cos(angle)*shape.scale,s=Math.sin(angle)*shape.scale;
  const rotate=(point:Point)=>{const d=placementStageDelta(g,point);return d?{x:g.path.xx*(d.x*c-d.y*s)+g.path.yx*(d.x*s+d.y*c),y:g.path.xy*(d.x*c-d.y*s)+g.path.yy*(d.x*s+d.y*c)}:point;};
  const origin=rotate({x:g.art.originX-pivot.x,y:g.art.originY-pivot.y}),x=rotate({x:g.art.xx,y:g.art.xy}),y=rotate({x:g.art.yx,y:g.art.yy});
  return {originX:pivot.x+origin.x+offset.x-g.path.originX,originY:pivot.y+origin.y+offset.y-g.path.originY,xx:x.x,xy:x.y,yx:y.x,yy:y.y};
}
export function editCharacterStageShape(g:CharacterStageGeometry,from:StoryMotionShape,mode:CharacterShapeHandle,start:Point,at:Point,options:{snap:boolean;alt:boolean;shift:boolean}):StoryMotionShape {
  if(mode === "offset"){
    if(from.path)return from;
    const origin=characterPathStagePoint(g.path,from.unit,1,from),value=characterPathStageValue(g.path,from.unit,1,{x:origin.x+at.x-start.x,y:origin.y+at.y-start.y});if(!value)return from;
    let locked:"x"|"y"|undefined;
    if(options.shift){locked=Math.abs(value.x-from.x)>Math.abs(value.y-from.y)?"y":"x";value[locked]=from[locked];}
    if(options.snap && !options.alt){const step=(from.unit ?? "px") === "px"?1:.1;for(const axis of ["x","y"] as const)if(axis!==locked)value[axis]=Number((Math.round(value[axis]/step)*step).toFixed(2));}
    return {...from,...value};
  }
  const pivot=characterShapePivot(g,from),offset=characterPathStagePoint(g.path,from.unit,1,from),center={x:pivot.x+offset.x-g.path.originX,y:pivot.y+offset.y-g.path.originY};
  const a=placementStageDelta(g,{x:start.x-center.x,y:start.y-center.y}),b=placementStageDelta(g,{x:at.x-center.x,y:at.y-center.y});if(!a || !b)return from;
  if(mode === "scale"){const length=Math.hypot(a.x,a.y);if(length<1e-6)return from;let scale=number(from.scale*Math.hypot(b.x,b.y)/length,.5,1.5,5);if(options.snap && !options.alt)scale=number(Math.round(scale/.01)*.01,.5,1.5,5);return {...from,scale};}
  let rotation=number(from.rotation+((Math.atan2(b.y,b.x)-Math.atan2(a.y,a.x))*180/Math.PI+540)%360-180,-45,45,3);
  if(options.snap && !options.alt)rotation=number(Math.round(rotation/5)*5,-45,45,3);
  return {...from,rotation};
}
