import type {JsonObject} from './types';

export interface WebLayoutSizeLimits extends JsonObject {
 readonly minWidth:number|null;readonly maxWidth:number|null;readonly minHeight:number|null;readonly maxHeight:number|null;
}
export type WebLayoutWidthMode='box'|'fill'|'content';
export interface WebLayoutWidthRules {readonly widthMode?:WebLayoutWidthMode;readonly grow?:number;}
export interface WebLayoutTextFlow extends JsonObject {readonly wrap:'wrap'|'nowrap';readonly overflow:'scroll'|'clip'|'ellipsis'|'expand';readonly maxLines:number;}
export interface WebLayoutSizingRules extends WebLayoutSizeLimits,WebLayoutWidthRules {readonly heightMode:'box'|'content';readonly textFlow?:WebLayoutTextFlow;}
export interface WebLayoutSizing extends JsonObject {readonly desktop:WebLayoutSizingRules;readonly mobile:WebLayoutSizingRules|null;}
export const defaultWebLayoutSizeLimits=():WebLayoutSizeLimits=>({minWidth:null,maxWidth:null,minHeight:null,maxHeight:null});
export const defaultWebLayoutSizingRules=():WebLayoutSizingRules=>({...defaultWebLayoutSizeLimits(),heightMode:'box'});
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const keys=(v:Record<string,unknown>,names:string)=>Object.keys(v).sort().join(',')===names.split(',').sort().join(',');
export function isWebLayoutTextFlow(v:unknown,kind:string):v is WebLayoutTextFlow{return ['text','button'].includes(kind)&&object(v)&&keys(v,'wrap,overflow,maxLines')&&(v.wrap==='wrap'||v.wrap==='nowrap')&&(v.overflow==='clip'||v.overflow==='ellipsis'||kind==='text'&&(v.overflow==='scroll'||v.overflow==='expand'))&&typeof v.maxLines==='number'&&Number.isInteger(v.maxLines)&&v.maxLines>=1&&v.maxLines<=20;}
export function validWebLayoutWidthRules(v:Record<string,unknown>,contentAllowed=true):boolean{return (!Object.hasOwn(v,'widthMode')||v.widthMode==='box'||v.widthMode==='fill'||contentAllowed&&v.widthMode==='content')&&(!Object.hasOwn(v,'grow')||typeof v.grow==='number'&&Number.isInteger(v.grow)&&v.grow>=1&&v.grow<=12);}
export const webLayoutWidthMode=(rules:WebLayoutWidthRules):WebLayoutWidthMode=>rules.widthMode??'box';
export function isWebLayoutSizeLimits(v:unknown):v is WebLayoutSizeLimits {
 return object(v)&&keys(v,'minWidth,maxWidth,minHeight,maxHeight')&&validLimits(v);
}
function validLimits(v:Record<string,unknown>){return ['minWidth','maxWidth','minHeight','maxHeight'].every(k=>v[k]===null||typeof v[k]==='number'&&Number.isInteger(v[k])&&v[k]>=24&&v[k]<=2000)&&(['Width','Height'] as const).every(axis=>v['min'+axis]===null||v['max'+axis]===null||(v['min'+axis] as number)<=(v['max'+axis] as number));}
export function isWebLayoutSizing(v:unknown,kind:string):v is WebLayoutSizing {
 const rule=(r:unknown)=>object(r)&&keys(r,'heightMode,minWidth,maxWidth,minHeight,maxHeight'+(Object.hasOwn(r,'widthMode')?',widthMode':'')+(Object.hasOwn(r,'grow')?',grow':'')+(Object.hasOwn(r,'textFlow')?',textFlow':''))&&(!Object.hasOwn(r,'textFlow')||isWebLayoutTextFlow(r.textFlow,kind))&&validLimits(r)&&validWebLayoutWidthRules(r,['text','button'].includes(kind))&&(r.heightMode==='box'||r.heightMode==='content'&&['text','button'].includes(kind))&&(r.maxWidth===null||(r.maxWidth as number)>=(kind==='button'||kind==='meter'?88:24))&&(r.maxHeight===null||(r.maxHeight as number)>=(kind==='button'?44:kind==='meter'?48:24));
 return object(v)&&keys(v,'desktop,mobile')&&rule(v.desktop)&&(v.mobile===null||rule(v.mobile));
}
export function webLayoutSizingRules(component:{readonly sizing?:WebLayoutSizing},compact:boolean):WebLayoutSizingRules{return (compact?component.sizing?.mobile??component.sizing?.desktop:component.sizing?.desktop)??defaultWebLayoutSizingRules();}
/** Native usable minima take priority. Limits apply after stretch/member overrides. */
export function webLayoutConstrainSize(value:number,min:number|null|undefined,max:number|null|undefined,nativeMin=24):number{return Math.max(nativeMin,min??nativeMin,Math.min(max??Infinity,value));}
