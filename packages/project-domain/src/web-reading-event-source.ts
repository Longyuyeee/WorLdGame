import type {JsonObject} from './types';
import type {WebLayoutVariableValues} from './web-layout-component-conditions';

/** Stable authored identity. Labels and mutable story values are deliberately excluded. */
export type WebReadingEventSource =
 | {readonly kind:'button';readonly pageId:string;readonly componentId:string}
 | {readonly kind:'contact';readonly pageId:string;readonly listId:string;readonly itemId:string;readonly actionId:string}
 | {readonly kind:'inventory';readonly pageId:string;readonly listId:string;readonly itemId:string;readonly actionId:string}
 | {readonly kind:'reply';readonly pageId:string;readonly listId:string;readonly itemId:string;readonly entryId:string;readonly nodeId:string;readonly replyId:string};
export const WEB_READING_EVENT_SOURCE_LABELS = {button:'页面按钮成功',inventory:'道具使用成功',contact:'联系人互动成功',reply:'会话回复成功'} as const;
export interface ReadingEventSignal {
 readonly source:WebReadingEventSource;readonly sequence:number;readonly entryKey:string;readonly before?:WebLayoutVariableValues;
 readonly trace?: {readonly origin:string;readonly originKey?:string;readonly detail?:string;readonly simulated?:boolean};
}
export interface ReadingEventTestRequest extends JsonObject {
 readonly source:WebReadingEventSource;readonly sequence:number;readonly before?:WebLayoutVariableValues;
 readonly origin?:string;readonly destination?:string;
}
export function isWebReadingEventSource(value:unknown):value is WebReadingEventSource {
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const v=value as Record<string,unknown>,fields=v.kind==='button'?['kind','pageId','componentId']:v.kind==='contact'||v.kind==='inventory'?['kind','pageId','listId','itemId','actionId']:v.kind==='reply'?['kind','pageId','listId','itemId','entryId','nodeId','replyId']:[];
 return !!fields.length&&Object.keys(v).sort().join()===fields.sort().join()&&fields.every(k=>typeof v[k]==='string'&&!!v[k].trim()&&v[k]===v[k].trim()&&v[k].length<=128);
}
export function sameReadingEventSource(a:WebReadingEventSource|undefined,b:WebReadingEventSource|undefined){
 return !!a&&!!b&&a.kind===b.kind&&Object.keys(a).every(k=>a[k as keyof typeof a]===b[k as keyof typeof b]);
}
