import type { StoryMotionShape } from "@world-studio/story-language";

export interface CharacterStagePathGeometry {
  readonly originX: number; readonly originY: number;
  readonly xx: number; readonly xy: number; readonly yx: number; readonly yy: number;
  readonly stageWidth: number; readonly stageHeight: number;
  readonly characterWidth: number; readonly characterHeight: number;
}
export interface CharacterStageArtGeometry {
  readonly originX: number; readonly originY: number;
  /** Display pixels per one percent of the unrotated art box. */
  readonly xx: number; readonly xy: number; readonly yx: number; readonly yy: number;
}
export function characterStageArtPoint(g:CharacterStageArtGeometry,pivot:{pivotX:number;pivotY:number}) {
  return {x:g.originX+g.xx*pivot.pivotX+g.yx*pivot.pivotY,y:g.originY+g.xy*pivot.pivotX+g.yy*pivot.pivotY};
}
export function characterStageArtValue(g:CharacterStageArtGeometry,point:{x:number;y:number}) {
  const determinant=g.xx*g.yy-g.xy*g.yx;
  if(!Number.isFinite(determinant) || Math.abs(determinant)<.000001)return null;
  const x=point.x-g.originX,y=point.y-g.originY,clamp=(value:number)=>Number(Math.max(0,Math.min(100,value)).toFixed(2));
  return {pivotX:clamp((g.yy*x-g.yx*y)/determinant),pivotY:clamp((-g.xy*x+g.xx*y)/determinant)};
}
const factors = (g: CharacterStagePathGeometry, unit: StoryMotionShape["unit"], strength: number) => [
  (unit === "stage" ? g.stageWidth / 100 : unit === "character" ? g.characterWidth / 100 : 1) * strength,
  (unit === "stage" ? g.stageHeight / 100 : unit === "character" ? g.characterHeight / 100 : 1) * strength
] as const;
export function characterPathStagePoint(g: CharacterStagePathGeometry, unit: StoryMotionShape["unit"], strength: number, point: { x: number; y: number }) {
  const [x, y] = factors(g, unit, strength);
  return { x: g.originX + g.xx * point.x * x + g.yx * point.y * y, y: g.originY + g.xy * point.x * x + g.yy * point.y * y };
}
export function characterPathStageValue(g: CharacterStagePathGeometry, unit: StoryMotionShape["unit"], strength: number, point: { x: number; y: number }) {
  const [fx, fy] = factors(g, unit, strength), determinant = g.xx * g.yy - g.xy * g.yx;
  if (!Number.isFinite(determinant) || Math.abs(determinant) < .000001 || !(fx > 0) || !(fy > 0)) return null;
  const x = point.x - g.originX, y = point.y - g.originY, limit = !unit || unit === "px" ? 240 : 100;
  const clamp = (v: number) => Number(Math.max(-limit, Math.min(limit, v)).toFixed(2));
  return { x: clamp((g.yy * x - g.yx * y) / determinant / fx), y: clamp((-g.xy * x + g.xx * y) / determinant / fy) };
}
