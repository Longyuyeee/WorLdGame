import type { CanonicalProject, JsonObject } from "@world-studio/project-domain";
import type { PreviewCharacterGeometry } from "./preview-media-runtime";
import type { CharacterStageGeometry } from "./use-character-stage-geometry";
import { characterStageArtPoint } from "./character-stage-path";

export type CharacterPlacement = PreviewCharacterGeometry;
export type PlacementMode = "position" | "scale" | "rotation" | "anchor";
export interface CharacterPlacementPreset { readonly name:string; readonly geometry:CharacterPlacement }
export const DEFAULT_CHARACTER_PLACEMENT:CharacterPlacement={x:50,y:100,scale:1,rotation:0,anchorX:.5,anchorY:1};
export const PLACEMENT_FIELDS=["x","y","scale","rotation","anchorX","anchorY"] as const;
export const PLACEMENT_LIMITS={x:[0,100],y:[0,100],scale:[.1,4],rotation:[-360,360],anchorX:[0,1],anchorY:[0,1]} as const;
export function validCharacterPlacement(value:unknown):value is CharacterPlacement {
  if(!value || typeof value !== "object" || Array.isArray(value) || Object.keys(value).sort().join() !== [...PLACEMENT_FIELDS].sort().join())return false;
  return PLACEMENT_FIELDS.every(key=>{const n=(value as CharacterPlacement)[key],[min,max]=PLACEMENT_LIMITS[key];return typeof n === "number" && Number.isFinite(n) && n>=min && n<=max;});
}
export const placementNumber=(value:number,min:number,max:number,precision=2)=>Number(Math.max(min,Math.min(max,value)).toFixed(precision));
export function placementStageDelta(g:CharacterStageGeometry,point:{x:number;y:number}) {
  const p=g.path,det=p.xx*p.yy-p.xy*p.yx;
  return Math.abs(det)<1e-8?null:{x:(point.x*p.yy-point.y*p.yx)/det,y:(point.y*p.xx-point.x*p.xy)/det};
}
/** CSS anchor translation precedes scale/rotation. Compensate in unscaled art pixels. */
export function placementAnchor(value:CharacterPlacement,anchorX:number,anchorY:number,g:CharacterStageGeometry,keepPicture:boolean):CharacterPlacement {
  anchorX=Number(anchorX.toFixed(4));anchorY=Number(anchorY.toFixed(4));
  const x=value.x+(keepPicture?(anchorX-value.anchorX)*g.rest.width/g.path.stageWidth*100:0),y=value.y+(keepPicture?(anchorY-value.anchorY)*g.rest.height/g.path.stageHeight*100:0);
  // Refuse compensation beyond the supported stage rather than silently moving the picture.
  if(x<0 || x>100 || y<0 || y>100)return value;
  return {...value,x:Number(x.toFixed(4)),y:Number(y.toFixed(4)),anchorX,anchorY};
}
/** Project a pending placement without writing to the Player during a pointer gesture. */
export function placementArt(g:CharacterStageGeometry,from:CharacterPlacement,to:CharacterPlacement) {
  const p=g.path,a=g.art,delta=placementStageDelta(g,{x:a.xx,y:a.xy}),deltaY=placementStageDelta(g,{x:a.yx,y:a.yy});
  if(!delta || !deltaY)return a;
  const angle=(to.rotation-from.rotation)*Math.PI/180,ratio=to.scale/from.scale,c=Math.cos(angle)*ratio,s=Math.sin(angle)*ratio;
  const project=(x:number,y:number)=>({x:p.xx*x+p.yx*y,y:p.xy*x+p.yy*y});
  const vx=project(delta.x*c-delta.y*s,delta.x*s+delta.y*c),vy=project(deltaY.x*c-deltaY.y*s,deltaY.x*s+deltaY.y*c);
  const shift=project((to.x-from.x)*p.stageWidth/100-(to.anchorX-from.anchorX)*g.rest.width,(to.y-from.y)*p.stageHeight/100-(to.anchorY-from.anchorY)*g.rest.height);
  return {originX:a.originX+shift.x+(a.xx-vx.x)*g.rest.originX+(a.yx-vy.x)*g.rest.originY,originY:a.originY+shift.y+(a.xy-vx.y)*g.rest.originX+(a.yy-vy.y)*g.rest.originY,xx:vx.x,xy:vx.y,yx:vy.x,yy:vy.y};
}
export const placementPivot=(g:CharacterStageGeometry)=>characterStageArtPoint(g.art,{pivotX:g.rest.originX,pivotY:g.rest.originY});
function validPreset(value:unknown):value is CharacterPlacementPreset {if(!value || typeof value !== "object" || Array.isArray(value))return false;const p=value as CharacterPlacementPreset;return Object.keys(p).sort().join() === "geometry,name" && typeof p.name === "string" && p.name.trim() === p.name && p.name.length>0 && p.name.length<=60 && validCharacterPlacement(p.geometry);}
export function readCharacterPlacements(project:CanonicalProject):readonly CharacterPlacementPreset[] {
  const values=project.ui.preservedFields?.characterPlacements ?? [];
  if(!Array.isArray(values) || values.length>24 || !values.every(validPreset) || new Set(values.map(v=>v.name)).size !== values.length)throw Error("人物站位方案库无效，请修复后再保存方案；当前站位仍可编辑。");return values;
}
export function writeCharacterPlacements(project:CanonicalProject,values:readonly CharacterPlacementPreset[]):CanonicalProject {
  if(values.length>24 || !values.every(validPreset) || new Set(values.map(v=>v.name)).size !== values.length)throw Error("最多保存24个有效且名称不同的站位方案。");
  return {...project,ui:{...project.ui,preservedFields:{...project.ui.preservedFields,characterPlacements:JSON.parse(JSON.stringify(values)) as JsonObject[]}}};
}
