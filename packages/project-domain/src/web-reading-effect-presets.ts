import type { JsonObject } from "./types";
import { isWebReadingObject, isWebReadingRevealPartStyle, type WebReadingRevealPartStyle, type WebReadingObject } from "./web-player-reading-objects";
import { isWebReadingEmphasis, type WebReadingEmphasisRule } from "./web-reading-text-effects";
import { isWebReadingComposition, type WebReadingComposition } from "./web-reading-compositions";
import { isWebReadingCompositionRecipes, type WebReadingCompositionRecipe } from "./web-reading-composition-recipes";
import { isWebReadingPauseMethods, type WebReadingPauseMethod } from "./web-reading-pause-methods";
import { isWebReadingSegmentMethods, type WebReadingSegmentMethod } from "./web-reading-segment-methods";
import { isWebReadingCurveFragment, type WebReadingCurveFragment } from "./web-reading-curve-fragments";
export const WEB_READING_TEXT_EFFECT_PART_LABELS={typography:"描边与阴影",reveal:"逐字出现与标点",textMotion:"连续文字动效",emphasis:"重点词匹配规则",textEntrance:"正文整段入场"} as const;
export type WebReadingTextEffectPart=keyof typeof WEB_READING_TEXT_EFFECT_PART_LABELS;
export interface WebReadingTextEffect extends JsonObject {readonly typography?:NonNullable<WebReadingObject["typography"]>;readonly reveal?:NonNullable<WebReadingObject["reveal"]>;readonly textMotion?:NonNullable<WebReadingObject["textMotion"]>;readonly emphasis?:NonNullable<WebReadingObject["emphasis"]>;readonly textEntrance?:NonNullable<WebReadingObject["textEntrance"]>;}
export interface WebReadingEmphasisStyle extends JsonObject {readonly bold:boolean;readonly underline:boolean;readonly color?:string;readonly background?:string;readonly motion?:NonNullable<WebReadingEmphasisRule["motion"]>;}
interface TextPreset extends JsonObject {readonly id:string;readonly name:string;readonly kind:"text";readonly value:WebReadingTextEffect;}
interface EmphasisPreset extends JsonObject {readonly id:string;readonly name:string;readonly kind:"emphasis";readonly value:WebReadingEmphasisStyle;}
interface PartPreset extends JsonObject {readonly id:string;readonly name:string;readonly kind:"part";readonly value:WebReadingRevealPartStyle;readonly pauseMethods?:readonly WebReadingPauseMethod[];readonly segmentMethods?:readonly WebReadingSegmentMethod[];}
interface CompositionPreset extends JsonObject {readonly id:string;readonly name:string;readonly kind:"composition";readonly value:WebReadingComposition;readonly recipes?:readonly WebReadingCompositionRecipe[];}
interface CurvePreset extends JsonObject {readonly id:string;readonly name:string;readonly kind:"curve";readonly value:WebReadingCurveFragment;}
export type WebReadingEffectPreset=TextPreset|EmphasisPreset|PartPreset|CompositionPreset|CurvePreset;
export const WEB_READING_EFFECT_PRESET_LIMIT = 128;
const record=(value:unknown):value is Record<string,unknown>=>!!value && typeof value === "object" && !Array.isArray(value);
export function isWebReadingTextEffect(value:unknown):value is WebReadingTextEffect {return record(value) && Object.keys(value).length>0 && Object.keys(value).every(key=>Object.hasOwn(WEB_READING_TEXT_EFFECT_PART_LABELS,key)) && isWebReadingObject(value,"text");}
export function isWebReadingEmphasisStyle(value:unknown):value is WebReadingEmphasisStyle {return record(value) && Object.keys(value).every(key=>["bold","underline","color","background","motion"].includes(key)) && Object.hasOwn(value,"bold") && Object.hasOwn(value,"underline") && isWebReadingEmphasis([{...value,id:"emphasis_validation",phrase:"字",enabled:true,match:"all"}]);}
export function isWebReadingEffectPresets(value:unknown):value is readonly WebReadingEffectPreset[] {
  return Array.isArray(value) && value.length <= WEB_READING_EFFECT_PRESET_LIMIT && new Set(value.map(row => row?.id)).size === value.length && [...value].every(row => {
    if (!record(row) || !["id", "name", "kind", "value"].every(key => Object.hasOwn(row, key))) return false;
    const optional = row.kind === "composition" ? ["recipes"] : row.kind === "part" ? ["pauseMethods", "segmentMethods"] : [];
    return Object.keys(row).every(key => ["id", "name", "kind", "value", ...optional].includes(key))
      && (!Object.hasOwn(row, "recipes") || isWebReadingCompositionRecipes(row.recipes))
      && (!Object.hasOwn(row, "pauseMethods") || isWebReadingPauseMethods(row.pauseMethods)) && (!Object.hasOwn(row, "segmentMethods") || isWebReadingSegmentMethods(row.segmentMethods))
      && typeof row.id === "string" && /^readingfx_[a-zA-Z0-9_-]{1,80}$/u.test(row.id) && typeof row.name === "string" && row.name.trim().length > 0 && row.name.length <= 48
      && (row.kind === "text" ? isWebReadingTextEffect(row.value) : row.kind === "emphasis" ? isWebReadingEmphasisStyle(row.value) : row.kind === "composition" ? isWebReadingComposition(row.value) : row.kind === "curve" ? isWebReadingCurveFragment(row.value) : row.kind === "part" && isWebReadingRevealPartStyle(row.value) && Object.keys(row.value).length > 0);
  });
}
export function captureWebReadingTextEffect(object:WebReadingObject):WebReadingTextEffect {const value:WebReadingTextEffect={};for(const key of Object.keys(WEB_READING_TEXT_EFFECT_PART_LABELS))if(object[key] !== undefined)Object.assign(value,{[key]:structuredClone(object[key])});return value;}
export function captureWebReadingEmphasisStyle(rule:WebReadingEmphasisRule):WebReadingEmphasisStyle {const {id:_id,phrase:_phrase,enabled:_enabled,match:_match,...style}=rule;return structuredClone(style);}
export function applyWebReadingTextEffect(object:WebReadingObject,value:WebReadingTextEffect,parts:readonly WebReadingTextEffectPart[]):WebReadingObject {const next={...object};for(const key of parts){delete next[key];if(Object.hasOwn(value,key))Object.assign(next,{[key]:structuredClone(value[key])});}return next;}
export function applyWebReadingEmphasisStyle(rule:WebReadingEmphasisRule,value:WebReadingEmphasisStyle):WebReadingEmphasisRule {const {bold:_bold,underline:_underline,color:_color,background:_background,motion:_motion,...identity}=rule;return {...identity,...structuredClone(value)};}
