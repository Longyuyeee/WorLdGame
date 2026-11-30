import { WEB_LAYOUT_MOTION_KEYFRAME_TRACKS,WEB_LAYOUT_MOTION_TRACKS,webLayoutMotionTrackPoints,type WebLayoutMotionCustom } from "@world-studio/project-domain";
import { layoutMotionKeyframeRange } from "./layout-motion-keyframes";
import type { LayoutMotionTracksSelection } from "./layout-motion-tracks";

export interface MotionTracksSnapOptions {enabled:boolean;head:boolean;points:boolean;grid:boolean;}
export const DEFAULT_MOTION_TRACKS_SNAP:MotionTracksSnapOptions={enabled:true,head:true,points:true,grid:false};
export interface MotionTracksSnapGuide {at:number;label:string;}
/** CSS-pixel tolerance is converted by the caller. Only legally reachable references can attract a drag. */
export function snapLayoutMotionTracksTime(custom:WebLayoutMotionCustom,selection:LayoutMotionTracksSelection,locked:readonly string[],options:MotionTracksSnapOptions,request:{at:number;anchor:number;min:number;max:number;head:number;tolerance:number}):MotionTracksSnapGuide|null {
 if(!options.enabled || request.at===request.anchor)return null;
 if(!Object.values(request).every(Number.isFinite) || request.tolerance<0 || request.min>request.max)throw Error("时间吸附参照无效。");
 const refs:MotionTracksSnapGuide[]=[];
 if(options.head)refs.push({at:request.head,label:"播放头"});
 if(options.points)for(const track of WEB_LAYOUT_MOTION_KEYFRAME_TRACKS){const moving=locked.includes(track)?[]:selection[track] ?? [];webLayoutMotionTrackPoints(layoutMotionKeyframeRange(custom,track)).forEach((p,i)=>{if(!moving.includes(i))refs.push({at:p.at,label:WEB_LAYOUT_MOTION_TRACKS[track].label});});}
 if(options.grid)for(let at=0;at<=100;at+=10)refs.push({at,label:"10%网格"});
 // Earlier references win exact ties: frozen playhead, authored points, then grid.
 return refs.filter(r=>r.at>=0 && r.at<=100 && r.at>=request.min-1e-9 && r.at<=request.max+1e-9 && Math.abs(r.at-request.at)<=request.tolerance).sort((a,b)=>Math.abs(a.at-request.at)-Math.abs(b.at-request.at))[0] ?? null;
}
