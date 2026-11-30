import {isConversationStyle,type ConversationStyle} from './web-custom-conversations';
import type {JsonObject} from './types';
import type {WebCustomPage} from './web-custom-pages';
import type {WebCustomListItem} from './web-custom-page-lists';
import type {WebPageLayout} from './web-player-layout';
import {resolveWebLayoutText} from './web-layout-text-binding';
import type {WebLayoutVariableValues} from './web-layout-component-conditions';
import {isCustomListFieldId,formatCustomField,type CustomListField} from './web-custom-list-fields';
import {customRichPlainText} from './web-custom-rich-content';
import {contactActionComponent,customItemFieldValues} from './web-custom-contacts';
import {inventoryActionComponent,isInventoryActionId} from './web-custom-inventory';

export interface CustomItemOrigin {readonly pageId:string;readonly listId:string;readonly itemId:string;}
export interface CustomItemContext {readonly origin?:CustomItemOrigin;readonly item:WebCustomListItem;readonly categoryName:string;readonly listName:string;readonly fields?:readonly CustomListField[];}
export interface CustomDetailFieldBinding extends JsonObject {readonly fieldId:string;readonly componentId:string;readonly showLabel:boolean;readonly emptyText:string;}
export interface WebCustomPageDetailBindings extends JsonObject {readonly conversationEntry?:string;readonly conversation?:{readonly componentId:string;readonly style:ConversationStyle;readonly mobileStyle?:ConversationStyle};readonly actions?:readonly {readonly actionId:string;readonly componentId:string}[];readonly actionFeedback?:string;readonly title:string;readonly body:string;readonly image:string;readonly category:string;readonly fields?:readonly CustomDetailFieldBinding[];}
export function isCustomPageDetailBindings(value:unknown,layout:WebPageLayout):value is WebCustomPageDetailBindings {
  if(!value||typeof value!=='object'||Array.isArray(value))return false;
  const v=value as WebCustomPageDetailBindings;if(Object.keys(v).sort().join(',')!==['title','body','image','category',...(Object.hasOwn(v,'conversation')?['conversation']:[]),...(Object.hasOwn(v,'conversationEntry')?['conversationEntry']:[]),...(Object.hasOwn(v,'fields')?['fields']:[]),...(Object.hasOwn(v,'actions')?['actions']:[]),...(Object.hasOwn(v,'actionFeedback')?['actionFeedback']:[])].sort().join(','))return false;
  const pairs=Object.entries(v).filter(([key])=>!['fields','actions','actionFeedback','conversation','conversationEntry'].includes(key)),ids=pairs.map(([,id])=>id).filter(Boolean);
  if(v.conversationEntry!==undefined){if(typeof v.conversationEntry!=='string'||!layout.components.some(c=>c.id===v.conversationEntry&&c.kind==='button'))return false;ids.push(v.conversationEntry);}
  if(v.conversation!==undefined){if(!v.conversation||typeof v.conversation!=='object'||Object.keys(v.conversation).sort().join(',')!==['componentId','style',...(Object.hasOwn(v.conversation,'mobileStyle')?['mobileStyle']:[])].sort().join(',')||Object.hasOwn(v.conversation,'mobileStyle')&&!isConversationStyle(v.conversation.mobileStyle)||!isConversationStyle(v.conversation.style)||!layout.components.some(c=>c.id===v.conversation!.componentId&&c.kind==='text'))return false;ids.push(v.conversation.componentId);}
  if(v.actionFeedback!==undefined){if(typeof v.actionFeedback!=='string'||!layout.components.some(c=>c.id===v.actionFeedback&&c.kind==='text'))return false;ids.push(v.actionFeedback);}
  if(v.actions!==undefined){if(!Array.isArray(v.actions)||v.actions.length>4||new Set(v.actions.map(a=>a?.actionId)).size!==v.actions.length||!v.actions.every(a=>!!a&&typeof a==='object'&&Object.keys(a).sort().join(',')==='actionId,componentId'&&isInventoryActionId(a.actionId)&&typeof a.componentId==='string'&&layout.components.some(c=>c.id===a.componentId&&c.kind==='button')))return false;ids.push(...v.actions.map(a=>a.componentId));}
  if(v.fields!==undefined){if(!Array.isArray(v.fields)||v.fields.length>8||new Set(v.fields.map(f=>f?.fieldId)).size!==v.fields.length||!v.fields.every(f=>!!f&&typeof f==='object'&&Object.keys(f).sort().join(',')==='componentId,emptyText,fieldId,showLabel'&&isCustomListFieldId(f.fieldId)&&typeof f.componentId==='string'&&layout.components.some(c=>c.id===f.componentId&&c.kind==='text')&&typeof f.showLabel==='boolean'&&typeof f.emptyText==='string'&&f.emptyText.length<=160))return false;ids.push(...v.fields.map(f=>f.componentId));}
  return new Set(ids).size===ids.length&&pairs.every(([field,id])=>typeof id==='string'&&(id===''||layout.components.some(c=>c?.id===id&&c.kind===(field==='image'?'image':'text'))));
}
export function pruneCustomPageDetailBindings(bindings:WebCustomPageDetailBindings,layout:WebPageLayout):WebCustomPageDetailBindings {const retained=(id:string,kind:string)=>layout.components.some(c=>c.id===id&&c.kind===kind)?id:'';const next={...bindings,title:retained(bindings.title,'text'),body:retained(bindings.body,'text'),category:retained(bindings.category,'text'),image:retained(bindings.image,'image'),...(bindings.fields?{fields:bindings.fields.filter(f=>!!retained(f.componentId,'text'))}:{}),...(bindings.actions?{actions:bindings.actions.filter(a=>!!retained(a.componentId,'button'))}:{})};if(next.actionFeedback&&!retained(next.actionFeedback,'text'))delete next.actionFeedback;if(next.conversationEntry&&!retained(next.conversationEntry,'button'))delete next.conversationEntry;if(next.conversation&&!retained(next.conversation.componentId,'text'))delete next.conversation;return next;}
export function resolveCustomItemOrigin(pages:readonly WebCustomPage[],origin:CustomItemOrigin|undefined):CustomItemContext|undefined {
  if(!origin)return undefined;
  const page=pages.find(p=>p.id===origin.pageId),list=page?.lists?.find(l=>l.id===origin.listId),item=list?.items.find(i=>i.button.id===origin.itemId);
  return item&&list?{origin:{...origin},item,listName:list.name,categoryName:list.discovery?.categories.find(c=>c.id===item.categoryId)?.name??'未分类',...(list.fields?{fields:list.fields.definitions}:{})}:undefined;
}
/** Render-only binding: the authored layout and the source item remain independent. */
export function bindCustomPageDetail(page:WebCustomPage,context:CustomItemContext|undefined,values:WebLayoutVariableValues,feedback?:string):WebPageLayout {
  const fields=page.detailBindings;
  if(!fields||!context)return page.layout;
  return {...page.layout,components:page.layout.components.flatMap(component=>{
    if(component.id===fields.conversationEntry&&!context.item.conversation)return [];
    const actionBinding=fields.actions?.find(a=>a.componentId===component.id);if(actionBinding){const contactAction=context.item.contact?.actions.find(a=>a.id===actionBinding.actionId);if(contactAction)return [contactActionComponent(context.item,contactAction,component,values)];const action=context.item.inventory?.actions.find(a=>a.id===actionBinding.actionId);return action?[inventoryActionComponent(context.item,action,component)]:[];}
    if(component.id===fields.actionFeedback){const {textBinding:_,...rest}=component;return [{...rest,text:feedback??component.text}];}
    const binding=fields.fields?.find(f=>f.componentId===component.id);
    if(binding){const field=context.fields?.find(f=>f.id===binding.fieldId);if(!field)return [];const text=formatCustomField(field,customItemFieldValues(context.item,values),binding.emptyText,{variables:values,sources:context.item.fieldSources});if(!text)return [];const {textBinding:_binding,...rest}=component;return [{...rest,text:binding.showLabel?`${field.label}：${text}`:text}];}
    if(component.id===fields.image){const {imageStates:_states,...rest}=component,assetId=context.item.contact?.identity?context.item.assetId:context.item.assetId||component.assetId;return assetId?[{...rest,assetId}]:[];}
    const text=component.id===fields.title?resolveWebLayoutText(context.item.button,values):component.id===fields.body?context.item.detailContent?customRichPlainText(context.item.detailContent):context.item.detailText||context.item.description:component.id===fields.category?context.categoryName:undefined;
    if(text===undefined)return component;
    const {textBinding:_binding,...rest}=component;return {...rest,text:text||'暂无内容。'};
  })};
}
