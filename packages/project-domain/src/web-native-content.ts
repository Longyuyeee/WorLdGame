import type {JsonObject} from './types';
import type {WebNativePart,WebNativeRegionSurface,WebPlayerScreens} from './web-player-screens';
import {isWebLayoutTextBinding,resolveWebLayoutText,type WebLayoutTextBinding} from './web-layout-text-binding';
import type {WebLayoutVariableValues} from './web-layout-component-conditions';

export const WEB_NATIVE_CONTENT_STATES={save:'保存',confirm:'确认覆盖',load:'读取',busy:'处理中'} as const;
export type WebNativeContentState=keyof typeof WEB_NATIVE_CONTENT_STATES;
export type WebNativeContentScope='base'|WebNativeContentState;
export interface WebNativeContentValue extends JsonObject {
 readonly mode?:'native'|'custom'|'variable';readonly text?:string;readonly prefix?:string;readonly suffix?:string;readonly textBinding?:WebLayoutTextBinding;
 readonly iconAssetId?:string;readonly iconPlacement?:'before'|'after';readonly iconSize?:number;readonly iconGap?:number;readonly iconOnly?:boolean;
}
export interface WebNativeContent extends WebNativeContentValue {readonly states?:Readonly<Partial<Record<WebNativeContentState,WebNativeContentValue>>>;}
export const WEB_NATIVE_CONTENT_NUMBERS={iconSize:{label:'图标大小',min:8,max:96,fallback:20,unit:'px'},iconGap:{label:'图文间隔',min:0,max:40,fallback:6,unit:'px'}} as const;
export const WEB_NATIVE_CONTENT_LABELS={mode:'文字来源',text:'自定义文字',prefix:'文字前缀',suffix:'文字后缀',iconAssetId:'图标',iconPlacement:'图标位置',iconSize:'图标大小',iconGap:'图文间隔',iconOnly:'仅显示图标'} as const;
export type WebNativeContentField=keyof typeof WEB_NATIVE_CONTENT_LABELS;
export const webNativeContentEditable=(part:string)=>['text','button','return'].includes(part);
function contentValue(value:unknown):value is WebNativeContentValue {
 return !!value&&typeof value==='object'&&!Array.isArray(value)&&Object.entries(value).every(([key,field])=>{
  if(key==='mode')return field==='native'||field==='custom'||field==='variable';if(key==='textBinding')return isWebLayoutTextBinding(field);if(key==='iconPlacement')return field==='before'||field==='after';if(key==='iconOnly')return typeof field==='boolean';
  if(key==='text'||key==='prefix'||key==='suffix')return typeof field==='string'&&field.length<=(key==='text'?200:80);
  if(key==='iconAssetId')return typeof field==='string'&&(field===''||/^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/u.test(field));
  if(!Object.hasOwn(WEB_NATIVE_CONTENT_NUMBERS,key))return false;const range=WEB_NATIVE_CONTENT_NUMBERS[key as keyof typeof WEB_NATIVE_CONTENT_NUMBERS];return typeof field==='number'&&Number.isInteger(field)&&field>=range.min&&field<=range.max;
 });
}
export function isWebNativeContent(value:unknown):value is WebNativeContent {
 if(!value||typeof value!=='object'||Array.isArray(value))return false;const {states,...base}=value as Record<string,unknown>;
 return contentValue(base)&&(!Object.hasOwn(value,'states')||!!states&&typeof states==='object'&&!Array.isArray(states)&&Object.entries(states).every(([state,row])=>Object.hasOwn(WEB_NATIVE_CONTENT_STATES,state)&&contentValue(row)));
}
export function nativeContentBase(content:WebNativeContent|undefined):WebNativeContentValue {const {states:_states,...base}=content??{};return base;}
/** State fields merge independently; phone state values override common state fields. */
export function mergeWebNativeContent(...layers:readonly (WebNativeContent|undefined)[]):WebNativeContent {
 let base:WebNativeContentValue={};const states:Partial<Record<WebNativeContentState,WebNativeContentValue>>={};
 for(const row of layers){if(!row)continue;base={...base,...nativeContentBase(row)};for(const [state,value] of Object.entries(row.states??{}))states[state as WebNativeContentState]={...states[state as WebNativeContentState],...value};}
 return {...base,...(Object.keys(states).length?{states}:{})};
}
export function resolveWebNativeContent(content:WebNativeContent,scope:WebNativeContentScope='base'):WebNativeContentValue {return {...nativeContentBase(content),...(scope==='base'?{}:content.states?.[scope])};}
export function replaceWebNativeContentScope(content:WebNativeContent|undefined,scope:WebNativeContentScope,value:WebNativeContentValue|undefined):WebNativeContent|undefined {
 const row=content??{};if(scope==='base'){const next={...value,...(row.states?{states:row.states}:{})};return Object.keys(next).length?next:undefined;}
 const states={...row.states};if(value&&Object.keys(value).length)states[scope]=value;else delete states[scope];const next={...nativeContentBase(row),...(Object.keys(states).length?{states}:{})};return Object.keys(next).length?next:undefined;
}
export function nativeContentValues(content:WebNativeContent|undefined):readonly WebNativeContentValue[]{return content?[nativeContentBase(content),...Object.values(content.states??{})]:[];}
export function mapNativeContent(content:WebNativeContent,map:(value:WebNativeContentValue)=>WebNativeContentValue):WebNativeContent {return {...map(nativeContentBase(content)),...(content.states?{states:Object.fromEntries(Object.entries(content.states).map(([state,value])=>[state,map(value)]))}:{})};}
/** Missing/type-changed variables fall back to author text, then the actual native node. */
export function resolveNativeContentText(content:WebNativeContentValue,original:string,values:WebLayoutVariableValues={}):{text:string;usesNative:boolean}{
 const fallback=content.text?.trim()?content.text:original;
 if(content.mode==='variable'){
  const binding=content.textBinding,value=binding&&Object.hasOwn(values,binding.variableId)?values[binding.variableId]:undefined,valid=!!binding&&typeof value===binding.type&&(typeof value!=='number'||Number.isFinite(value));
  return {text:resolveWebLayoutText({text:fallback,...(binding?{textBinding:binding}:{})},values),usesNative:!valid&&!content.text?.trim()};
 }
 const custom=content.mode==='custom'&&!!content.text?.trim();return {text:custom?content.text!:original,usesNative:!custom};
}
/** Mobile overrides each authored field; an explicit empty prefix/icon suppresses common content. */
export function webNativePartContent(screens:WebPlayerScreens,surface:WebNativeRegionSurface,part:WebNativePart,id?:string,mobile=false):WebNativeContent {
 const group=screens.parts?.[surface]?.[part],row=id?screens.objects?.[surface]?.[id]:undefined;
 return mergeWebNativeContent(group?.content,row?.content,...(mobile?[group?.mobileContent,row?.mobileContent]:[]));
}
