import { isWebLayoutKeyframeFragments,WEB_LAYOUT_MOTION_KEYFRAME_TRACKS,WEB_LAYOUT_MOTION_RECIPES,WEB_LAYOUT_MOTION_PHASE_RECIPES,webLayoutMotionRecipeData,type WebLayoutMotionRecipe,type WebLayoutMotionRecipeId,type WebLayoutMotionRecipeOptions,type WebLayoutMotionRecipeTrack,type WebLayoutKeyframeFragment,type WebLayoutMotionCustom,type WebLayoutMotionKeyframeTrack } from "@world-studio/project-domain";
import { applyLayoutMotionRecipeBoundaries } from "./layout-motion-recipe-boundaries";
import { applyLayoutKeyframeBundle } from "./layout-keyframe-bundles";
export const LAYOUT_MOTION_RECIPES=WEB_LAYOUT_MOTION_RECIPES;
export type LayoutMotionRecipeId=WebLayoutMotionRecipeId;
export type LayoutMotionRecipeTrack=WebLayoutMotionRecipeTrack;
export type LayoutMotionRecipeOptions=WebLayoutMotionRecipeOptions;
export const layoutMotionRecipeMetadata=(id:LayoutMotionRecipeId,options:LayoutMotionRecipeOptions,window:{from:number;to:number}):WebLayoutMotionRecipe=>({version:Object.hasOwn(options,"boundaries")?2:1,id,options,window});
export function defaultLayoutMotionRecipe(id:LayoutMotionRecipeId):LayoutMotionRecipeOptions{return {...(Object.hasOwn(WEB_LAYOUT_MOTION_PHASE_RECIPES,id)?{boundaries:"recipe" as const,path:"once" as const}:{}),easing:"ease-in-out",reverse:false,tracks:Object.fromEntries(WEB_LAYOUT_MOTION_KEYFRAME_TRACKS.map(k=>[k,{enabled:LAYOUT_MOTION_RECIPES[id].amounts[k]!==0,amount:LAYOUT_MOTION_RECIPES[id].amounts[k],center:50,parts:["time","value","easing"]}])) as unknown as LayoutMotionRecipeOptions["tracks"]};}
export function makeLayoutMotionRecipe(id:LayoutMotionRecipeId,options:LayoutMotionRecipeOptions,locked:readonly WebLayoutMotionKeyframeTrack[]=[]):WebLayoutKeyframeFragment{
 const generated=webLayoutMotionRecipeData(layoutMotionRecipeMetadata(id,options,{from:0,to:100})).tracks;
 if(!Array.isArray(locked) || new Set(locked).size!==locked.length || Array.from(locked).some(k=>!WEB_LAYOUT_MOTION_KEYFRAME_TRACKS.includes(k)))throw Error("请选择有效的锁定属性。");
 const rows=WEB_LAYOUT_MOTION_KEYFRAME_TRACKS.filter(k=>generated[k] && !locked.includes(k)).map(track=>({track,range:generated[track]!}));
 if(!rows.length)throw Error("请启用至少一条未锁定的属性。");const first=rows[0]!,fragment:WebLayoutKeyframeFragment={id:"keyframes_recipe",name:LAYOUT_MOTION_RECIPES[id].name,track:first.track,range:first.range,...(rows.length>1?{tracks:Object.fromEntries(rows.slice(1).map(r=>[r.track,r.range]))}:{})};
 if(!isWebLayoutKeyframeFragments([fragment]))throw Error("协调起点的幅度或关键帧参数无效，整次未应用。");return fragment;
}
export function applyLayoutMotionRecipe(custom:WebLayoutMotionCustom,id:LayoutMotionRecipeId,options:LayoutMotionRecipeOptions,window:{from:number;to:number},locked:readonly WebLayoutMotionKeyframeTrack[]=[]){
 if(!Number.isFinite(window.from) || !Number.isFinite(window.to) || window.from<0 || window.to>100 || window.to-window.from<.1-1e-9)throw Error("配方应用窗口须在0–100%内，结束至少比开始晚0.1%。");
 const fragment=makeLayoutMotionRecipe(id,options,locked),keys=WEB_LAYOUT_MOTION_KEYFRAME_TRACKS.filter(k=>options.tracks[k].enabled && !locked.includes(k));
 const recipe=layoutMotionRecipeMetadata(id,options,window),data=webLayoutMotionRecipeData(recipe),applied=options.boundaries==="recipe"?applyLayoutMotionRecipeBoundaries(custom,recipe,data.tracks,data.baselines,keys):applyLayoutKeyframeBundle(custom,fragment,{sourceFrom:0,sourceTo:100,targetFrom:window.from,targetTo:window.to,values:"relative",strength:100,reverse:false,tracks:Object.fromEntries(keys.map(k=>[k,options.tracks[k].parts]))});
 return {custom:options.path==="once" && applied.path!=="once"?{...applied,path:"once" as const}:applied,fragment,tracks:keys};
}

/** Save intent independently of temporary target locks. The source snapshot includes every enabled channel. */
export function captureLayoutMotionRecipe(id:LayoutMotionRecipeId,options:LayoutMotionRecipeOptions,window:{from:number;to:number},name:string):WebLayoutKeyframeFragment {
 const recipe:WebLayoutMotionRecipe=structuredClone(layoutMotionRecipeMetadata(id,options,window)),fragment={...makeLayoutMotionRecipe(id,options),name:name.trim(),recipe};
 if(!isWebLayoutKeyframeFragments([fragment]))throw Error("配方名称、参数或应用窗口无效，原片段库保持。");return fragment;
}

/** Canonical project serialization may reorder object keys and selected parts have set semantics. */
export function layoutMotionRecipeKey(recipe:WebLayoutMotionRecipe){return JSON.stringify([recipe.version,recipe.id,recipe.window.from,recipe.window.to,recipe.options.easing,recipe.options.reverse,...(recipe.version===2?[recipe.options.boundaries,recipe.options.path]:[]),...WEB_LAYOUT_MOTION_KEYFRAME_TRACKS.map(k=>{const t=recipe.options.tracks[k];return [t.enabled,t.amount,t.center,[...t.parts].sort()];})]);}
