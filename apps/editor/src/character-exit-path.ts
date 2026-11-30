import type { StoryMotionExit,StoryMotionExitPath } from "@world-studio/story-language";
export const EXIT_PATH_POINTS=["end","control1","control2"] as const;
export type ExitPathPoint=typeof EXIT_PATH_POINTS[number];
export function exitPathPosition(path:StoryMotionExitPath,point:ExitPathPoint):{x:number;y:number} {return point === "end"?{x:path.x,y:path.y}:point === "control1"?{x:path.control1X,y:path.control1Y}:{x:path.control2X,y:path.control2Y};}
export function editExitPathPoint(path:StoryMotionExitPath,point:ExitPathPoint,x:number,y:number):StoryMotionExitPath {return point === "end"?{...path,x,y}:point === "control1"?{...path,control1X:x,control1Y:y}:{...path,control2X:x,control2Y:y};}
const round=(v:number)=>Number(v.toFixed(2));
export function createCharacterExitPath(exit:StoryMotionExit,kind:"line"|"up"|"down"|"s"):StoryMotionExitPath {
  const x=exit.path?.x ?? ((exit.direction === "left"?-1:exit.direction === "right"?1:0)*exit.distance),y=exit.path?.y ?? ((exit.direction === "up"?-1:exit.direction === "down"?1:0)*exit.distance);
  return createCharacterPath({x,y},exit.unit,kind);
}
export function createCharacterPath({x,y}:{x:number;y:number},unit:StoryMotionExit["unit"],kind:"line"|"up"|"down"|"s",start={x:0,y:0}):StoryMotionExitPath {
  const relative=(unit ?? "px") !== "px",limit=relative?100:240;
  const bend=kind === "line"?0:Math.max(Math.abs(x-start.x),Math.abs(y-start.y),relative?6:24)*.5,clamp=(v:number)=>round(Math.max(-limit,Math.min(limit,v)));
  return {x,y,control1X:clamp(start.x+(x-start.x)/3),control1Y:clamp(start.y+(y-start.y)/3+(kind === "down"?bend:-bend)),control2X:clamp(start.x+(x-start.x)*2/3),control2Y:clamp(start.y+(y-start.y)*2/3+(kind === "down" || kind === "s"?bend:-bend))};
}
