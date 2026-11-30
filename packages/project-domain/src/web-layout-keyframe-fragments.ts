import type { JsonObject } from "./types";
import { isWebLayoutMotionCustom,WEB_LAYOUT_MOTION_KEYFRAME_TRACKS,type WebLayoutMotionKeyframeTrack,type WebLayoutMotionRange } from "./web-layout-motion-custom";
import { isWebLayoutMotionRecipe,webLayoutMotionRecipeTracks,type WebLayoutMotionRecipe } from "./web-layout-motion-recipes";
export const WEB_LAYOUT_KEYFRAME_FRAGMENT_LIMIT=32;
/** Only the selected points; the first and last are normalized to the fragment's 0–100% boundaries. */
export interface WebLayoutKeyframeFragment extends JsonObject {readonly id:string;readonly name:string;readonly track:WebLayoutMotionKeyframeTrack;readonly range:WebLayoutMotionRange;/** Additional synchronized attributes, in the same normalized time window. */readonly recipe?:WebLayoutMotionRecipe;readonly tracks?:{readonly [K in WebLayoutMotionKeyframeTrack]?:WebLayoutMotionRange};}
export function isWebLayoutKeyframeFragments(value:unknown):value is readonly WebLayoutKeyframeFragment[]{
 return Array.isArray(value) && value.length<=WEB_LAYOUT_KEYFRAME_FRAGMENT_LIMIT && Array.from(value).every(row=>row && typeof row==="object" && !Array.isArray(row) && Object.keys(row).sort().join(",")===["id","name","range","track",...(Object.hasOwn(row,"tracks")?["tracks"]:[]),...(Object.hasOwn(row,"recipe")?["recipe"]:[])].sort().join(",") && typeof row.id==="string" && /^keyframes_[A-Za-z0-9_-]{1,48}$/u.test(row.id) && typeof row.name==="string" && row.name.trim().length>0 && row.name.length<=60 && WEB_LAYOUT_MOTION_KEYFRAME_TRACKS.includes(row.track) && isWebLayoutMotionCustom({path:"once",tracks:{[row.track]:row.range}}) && (!Object.hasOwn(row,"tracks") || row.tracks && typeof row.tracks==="object" && !Array.isArray(row.tracks) && Object.keys(row.tracks).length>0 && Object.keys(row.tracks).every(k=>k!==row.track && WEB_LAYOUT_MOTION_KEYFRAME_TRACKS.includes(k as WebLayoutMotionKeyframeTrack)) && isWebLayoutMotionCustom({path:"once",tracks:row.tracks})) && (!Object.hasOwn(row,"recipe") || recipeMatches(row))) && new Set(value.map(row=>row.id)).size===value.length && new Set(value.map(row=>row.name.trim().toLocaleLowerCase())).size===value.length;
}

/** A parameter recipe and its snapshot must describe the same source. Manual curves are saved separately. */
function recipeMatches(row:WebLayoutKeyframeFragment):boolean {
 if(!isWebLayoutMotionRecipe(row.recipe))return false;
 try{const expected=webLayoutMotionRecipeTracks(row.recipe),actual={[row.track]:row.range,...row.tracks};
  return Object.keys(expected).sort().join(",")===Object.keys(actual).sort().join(",") && Object.entries(expected).every(([k,r])=>{const a=actual[k as WebLayoutMotionKeyframeTrack]!;return a.from===r.from && a.to===r.to && a.via?.length===r.via?.length && a.via!.every((p,i)=>p.at===r.via![i]!.at && p.value===r.via![i]!.value) && a.easings?.length===r.easings?.length && a.easings!.every((e,i)=>e===r.easings![i]);});
 }catch{return false;}
}
