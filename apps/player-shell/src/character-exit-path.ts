import { characterPathCoordinate } from "./character-path-coordinate";
import type { StoryMotionExit } from "@world-studio/story-core";
import { characterMotionLength,characterPivotStyle } from "./character-motion-space";

/** One eased CSS progress drives both axes, opacity and optional shrink. No sampled timers. */
export function characterExitSpaceStyle(exit:StoryMotionExit):Record<string,string|number> {
  const length=(value:number,axis:"x"|"y")=>characterMotionLength(value*exit.strength,exit.unit,axis);
  const result:Record<string,string|number>={"--story-exit-distance-x":length((exit.direction === "left"?-1:exit.direction === "right"?1:0)*exit.distance,"x"),"--story-exit-distance-y":length((exit.direction === "up"?-1:exit.direction === "down"?1:0)*exit.distance,"y"),"--story-exit-target-scale":exit.path && exit.kind !== "shrink-out"?1:exit.scale,...characterPivotStyle({x:0,y:0,rotation:0,scale:1,...(exit.pivotX === undefined?{}:{pivotX:exit.pivotX,pivotY:exit.pivotY!})},"story-exit")};
  if(exit.path){
    result["--story-exit-x"]=characterPathCoordinate(exit.path,"x","var(--story-exit-progress)",n=>length(n,"x"));
    result["--story-exit-y"]=characterPathCoordinate(exit.path,"y","var(--story-exit-progress)",n=>length(n,"y"));
  }
  return result;
}
