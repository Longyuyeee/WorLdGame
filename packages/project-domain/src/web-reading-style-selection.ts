import type { JsonObject } from "./types";
import type { WebReadingObjectTarget, WebReadingObject } from "./web-player-reading-objects";
import type { WebLayoutVisualState } from "./web-layout-component-appearance";
export const WEB_READING_STYLE_PART_LABELS={colors:"文字、背景与边框颜色",font:"字体、字号与对齐",images:"状态图片与九宫格",shape:"圆角、内边距与透明度",stroke:"文字描边",shadow:"文字阴影"} as const;
export type WebReadingStylePart=keyof typeof WEB_READING_STYLE_PART_LABELS;
export interface WebReadingStyleSelection {readonly parts:readonly WebReadingStylePart[];readonly states:readonly WebLayoutVisualState[];}
export const DEFAULT_WEB_READING_STYLE_SELECTION:WebReadingStyleSelection={parts:Object.keys(WEB_READING_STYLE_PART_LABELS) as WebReadingStylePart[],states:["normal","hover","pressed","selected","disabled"]};
const fields={colors:["color","background","borderColor"],font:["font","fontSize","fontWeight","align"],images:["imageAssetId","imageFit","frame"],shape:["radius","padding","borderWidth","opacity"],stroke:[],shadow:[]} as const;
export const webReadingStylePartApplies=(part:WebReadingStylePart,targets:readonly WebReadingObjectTarget[],includeWindowImages=false)=>part === "images"?targets.includes("choice") || includeWindowImages && targets.some(target=>target === "dialogue" || target === "name"):part === "stroke" || part === "shadow"?targets.some(target=>target !== "dialogue"):targets.length>0;
export const webReadingStyleSelectionActive=(selection:WebReadingStyleSelection,targets:readonly WebReadingObjectTarget[],includeWindowImages=false)=>{
 const parts=selection.parts.filter(part=>webReadingStylePartApplies(part,targets,includeWindowImages));
 return parts.some(part=>part === "stroke" || part === "shadow") || parts.length>0 && selection.states.some(state=>state === "normal" || targets.includes("choice"));
};
export function applyWebReadingStyleSelection(current:WebReadingObject,source:WebReadingObject,selection:WebReadingStyleSelection,merge=false):WebReadingObject {
 const next={...structuredClone(current)},appearance:Record<string,JsonObject>={...structuredClone(current.appearance)} as Record<string,JsonObject>;
 const keys=selection.parts.flatMap(part=>fields[part]);
 if(keys.length) { for(const state of selection.states){const values={...appearance[state]},input=source.appearance?.[state];for(const key of keys){if(!merge)delete values[key];if(input && input[key] !== undefined)values[key]=structuredClone(input[key]);}if(Object.keys(values).length)appearance[state]=values;else delete appearance[state];}
 if(Object.keys(appearance).length)next.appearance=appearance;else delete next.appearance; }
 if(selection.parts.some(part=>part === "stroke" || part === "shadow")){const typography={...next.typography};
 for(const part of selection.parts)if(part === "stroke" || part === "shadow"){if(!merge)delete typography[part];if(source.typography?.[part])Object.assign(typography,{[part]:structuredClone(source.typography[part])});}
 if(Object.keys(typography).length)next.typography=typography;else delete next.typography;}
 return next;
}
