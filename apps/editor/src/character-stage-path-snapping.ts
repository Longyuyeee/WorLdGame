import { storyMotionPathSegments, type StoryMotionExitPath, type StoryMotionShape } from "@world-studio/story-language";
import { exitPathPosition, type ExitPathPoint } from "./character-exit-path";
import { characterPathStagePoint, type CharacterStagePathGeometry } from "./character-stage-path";

export interface CharacterPathSnapSettings { readonly grid:number; readonly align:boolean }
export interface CharacterPathSnapGuide { readonly axis:"x"|"y"; readonly value:number; readonly source:"grid"|"point"|"lock" }
/** Use display-pixel tolerance, so zoom, art units and exit strength feel consistent. */
export function snapCharacterStagePath(g:CharacterStagePathGeometry,unit:StoryMotionShape["unit"],strength:number,path:StoryMotionExitPath,index:number,point:ExitPathPoint,value:{x:number;y:number},settings:CharacterPathSnapSettings,modifiers:{alt:boolean;shift:boolean}) {
  const selected=storyMotionPathSegments(path)[index]!,original=exitPathPosition(selected,point),zero=characterPathStagePoint(g,unit,strength,{x:0,y:0}),xUnit=characterPathStagePoint(g,unit,strength,{x:1,y:0}),yUnit=characterPathStagePoint(g,unit,strength,{x:0,y:1});
  const lengths={x:Math.hypot(xUnit.x-zero.x,xUnit.y-zero.y),y:Math.hypot(yUnit.x-zero.x,yUnit.y-zero.y)},next={...value},guides:CharacterPathSnapGuide[]=[];
  const locked=modifiers.shift?(Math.abs((value.x-original.x)*lengths.x)>=Math.abs((value.y-original.y)*lengths.y)?"y":"x"):null;
  const parts=storyMotionPathSegments(path),candidates=[{x:0,y:0},...parts.filter((_,i)=>point !== "end" || i !== index).map(p=>({x:p.x,y:p.y})),...(["control1","control2"] as const).filter(p=>p !== point).map(p=>exitPathPosition(selected,p))];
  for(const axis of ["x","y"] as const){
    if(axis === locked){next[axis]=original[axis];guides.push({axis,value:original[axis],source:"lock"});continue;}
    if(modifiers.alt)continue;
    const choices:{value:number;source:"grid"|"point"}[]=[];
    if(settings.align)choices.push(...candidates.map(p=>({value:p[axis],source:"point" as const})));
    if(settings.grid>0)choices.push({value:Number((Math.round(value[axis]/settings.grid)*settings.grid).toFixed(2)),source:"grid"});
    const limit=(unit ?? "px") === "px"?240:100;
    const nearest=choices.filter(c=>Number.isFinite(c.value) && Math.abs(c.value)<=limit && Math.abs(c.value-value[axis])*lengths[axis]<=7).sort((a,b)=>Math.abs(a.value-value[axis])-Math.abs(b.value-value[axis]))[0];
    if(nearest){next[axis]=nearest.value;guides.push({axis,value:nearest.value,source:nearest.source});}
  }
  return {point:next,guides};
}
