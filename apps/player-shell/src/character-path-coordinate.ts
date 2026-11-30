import { storyMotionPathSegments,type StoryMotionExitPath } from "@world-studio/story-core";
/** Sum completed segment deltas and the active cubic. Clamped spans retain endpoint dwells. */
export function characterPathCoordinate(path:StoryMotionExitPath,axis:"x"|"y",progress:string,length:(value:number)=>string):string {
  const parts=storyMotionPathSegments(path);
  return `calc(${parts.map(p=>{
    const raw=parts.length === 1 && p.hold === 0?progress:`clamp(0, ((${progress}) - ${p.start}) / ${p.end-p.start}, 1)`;
    const t=p.easing === "accelerate"?`(${raw} * ${raw})`:p.easing === "decelerate"?`(1 - (1 - ${raw}) * (1 - ${raw}))`:p.easing === "smooth"?`(${raw} * ${raw} * (3 - 2 * ${raw}))`:raw,q=`(1 - ${t})`,from=axis === "x"?p.fromX:p.fromY;
    const a=p[axis === "x"?"control1X":"control1Y"]-from,b=p[axis === "x"?"control2X":"control2Y"]-from,end=p[axis]-from;
    return `(${length(a)} * 3 * ${q} * ${q} * ${t} + ${length(b)} * 3 * ${q} * ${t} * ${t} + ${length(end)} * ${t} * ${t} * ${t})`;
  }).join(" + ")})`;
}
