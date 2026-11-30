import { characterPathCoordinate } from "./character-path-coordinate";
import { storyMotionReactionSteps,storyMotionShape,type StoryMotion,type StoryMotionShape } from "@world-studio/story-core";
import { characterMotionLength } from "./character-motion-space";

/** Signed progress mirrors a curve for sway/shake, returning through the resting pose. */
function coordinate(shape:StoryMotionShape,axis:"x"|"y",progress:string):string {
  const path={x:shape.x,y:shape.y,...(shape.path ?? {control1X:shape.x/3,control1Y:shape.y/3,control2X:shape.x*2/3,control2Y:shape.y*2/3})};
  const at=(value:string)=>characterPathCoordinate(path,axis,value,n=>characterMotionLength(n,shape.unit,axis));
  return `calc(${at(`max(0, ${progress})`)} - ${at(`max(0, -1 * ${progress})`)})`;
}
export function characterClipPathStyle(shape:StoryMotionShape,prefix:string):Record<string,string> {
  if(!shape.path)return {};
  return {[`--${prefix}-x`]:coordinate(shape,"x",`var(--${prefix}-path-progress)`),[`--${prefix}-y`]:coordinate(shape,"y",`var(--${prefix}-path-progress)`)};
}
export function characterReactionHasPaths(motion:StoryMotion):boolean {return storyMotionReactionSteps(motion).some(({clip})=>!!clip.shape?.path);}
export function characterReactionPathStyle(motion:StoryMotion):Record<string,string> {
  if(!(motion.composition?.reactionTail?.length || motion.composition?.reaction?.shape?.envelope || motion.composition?.reaction?.shape?.tracks) || !characterReactionHasPaths(motion))return {};
  const shapes=storyMotionReactionSteps(motion).map(({clip})=>storyMotionShape(clip));
  return Object.fromEntries((["x","y"] as const).map(axis=>[`--story-react-${axis}`,`calc(var(--story-react-free-${axis}, 0px) + ${shapes.map((shape,index)=>coordinate(shape,axis,`var(--story-react-path-${index})`)).join(" + ")})`]));
}
