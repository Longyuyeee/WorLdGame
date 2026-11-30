import { characterMotionComposition, type StoryMotion, type StoryMotionShape } from "@world-studio/story-core";

const shapes=(m:StoryMotion)=>[m.shape,m.composition?.entrance?.shape,m.composition?.reaction?.shape,m.composition?.exit,...(m.composition?.reactionTail?.map(step=>step.clip.shape) ?? [])];
export const characterMotionHasPivot=(m:StoryMotion|undefined)=>!!m && shapes(m).some(s=>s?.pivotX !== undefined);
export const characterMotionNeedsSpace=(m:StoryMotion|undefined)=>!!m && shapes(m).some(s=>s?.pivotX !== undefined || s?.unit === "stage" || s?.unit === "character");
/** Normalize only the rendering of custom pivots; persisted motion and phase identities stay intact. */
export function characterMotionRender(m:StoryMotion|undefined):StoryMotion|undefined {
  if(!m || !characterMotionHasPivot(m) && ![m.shape,m.composition?.entrance?.shape,m.composition?.reaction?.shape,...(m.composition?.reactionTail?.map(step=>step.clip.shape) ?? [])].some(shape=>shape?.path || shape?.envelope || shape?.tracks || shape?.timing))return m;
  const normalized=characterMotionComposition(m);
  return normalized.composition?normalized:{...normalized,composition:{sequence:"together",idleDelay:0,reactionDelay:0}};
}
export function characterMotionLength(value:number,unit:StoryMotionShape["unit"],axis:"x"|"y"):string {
  const size=axis === "x"?"width":"height";
  return unit === "stage"?`calc(var(--story-stage-${size}, 0px) * ${value/100})`:unit === "character"?`calc(var(--story-art-${size}, 0px) * var(--story-actor-scale, 1) * ${value/100})`:`${value}px`;
}
/** Pivot is in the visible art box, then transformed by the author's fixed stage geometry.
 * The existing image transform origin is bottom-center. Its stage translation belongs in
 * this delta so a custom pivot does not move the resting image or replace its anchor. */
export function characterPivotStyle(shape:StoryMotionShape,prefix:string):Record<string,string> {
  if(shape.pivotX === undefined)return {[`--${prefix}-pivot-x`]:'0px',[`--${prefix}-pivot-y`]:'0px'};
  const x=shape.pivotX/100-.5,y=shape.pivotY!/100-1;
  return {
    [`--${prefix}-pivot-x`]:`calc(var(--story-art-width, 0px) * (-1 * var(--story-anchor-x, .5) + var(--story-actor-scale, 1) * var(--story-actor-cos, 1) * ${x}) - var(--story-art-height, 0px) * var(--story-actor-scale, 1) * var(--story-actor-sin, 0) * ${y})`,
    [`--${prefix}-pivot-y`]:`calc(var(--story-art-width, 0px) * var(--story-actor-scale, 1) * var(--story-actor-sin, 0) * ${x} + var(--story-art-height, 0px) * (-1 * var(--story-anchor-y, 1) + var(--story-actor-scale, 1) * var(--story-actor-cos, 1) * ${y}))`
  };
}
/** Global offsets stay in stage axes. Each phase's rotation and scale has its own pivot. */
export function characterMotionTransform(base:string):string {
  return ["enter","idle","react","exit"].map(role=>`translate(var(--story-${role}-pivot-x, 0px), var(--story-${role}-pivot-y, 0px)) rotate(var(--story-${role}-rotate, 0deg)) scale(var(--story-${role}-scale, 1)) translate(calc(-1 * var(--story-${role}-pivot-x, 0px)), calc(-1 * var(--story-${role}-pivot-y, 0px)))`).join(" ")+` ${base}`;
}
