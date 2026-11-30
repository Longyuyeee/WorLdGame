import {isCustomConversationSet,type CustomConversationSet} from './web-conversation-sets';
import {isContactAvatarFrame,type ContactAvatarFrame} from './web-contact-avatar';
import {isCustomConversation,type CustomConversation} from './web-custom-conversations';
import {isCustomContact,type CustomContact} from './web-custom-contacts';
import {isCustomInventoryItem,type CustomInventoryItem} from './web-custom-inventory';
import {isCustomListCardLayout,isCustomListPresentation,type CustomListCardLayout,type CustomListPresentation} from './web-custom-list-presentation';
import {isCustomListDiscovery,type WebCustomListDiscovery} from './web-custom-list-discovery';
import {isCustomListFields,isCustomListFieldValues,isCustomFieldSources,type CustomFieldSource,type CustomListFields,type CustomListFieldValue} from './web-custom-list-fields';
import type {JsonObject} from './types';
import {isCustomRichContent,type CustomRichContent} from './web-custom-rich-content';
import {isWebLayoutBox, isWebLayoutComponent, type WebLayoutBox, type WebLayoutComponent} from './web-player-layout';
import {WEB_LAYOUT_ACTION_LIMIT,type WebLayoutVariableAction} from './web-layout-variable-actions';

export const WEB_CUSTOM_LIST_LIMIT = 4;
export const WEB_CUSTOM_LIST_ITEM_LIMIT = 32;
export interface WebCustomListItem extends JsonObject {
  readonly conversationSet?:CustomConversationSet;
  readonly avatarFrameMobile?:ContactAvatarFrame;
  readonly avatarFrame?:ContactAvatarFrame;
  readonly conversation?:CustomConversation;
  readonly contact?:CustomContact;
  readonly inventory?:CustomInventoryItem;
  readonly detailContent?:CustomRichContent;
  readonly fieldSources?:Readonly<Record<string,CustomFieldSource>>;
  readonly fieldValues?:Readonly<Record<string,CustomListFieldValue>>;
  readonly cardLayout?:CustomListCardLayout;
  readonly categoryId?:string;
  readonly detailText?:string;
  readonly button: WebLayoutComponent;
  readonly description: string;
  readonly assetId: string;
  readonly readVariableId: string;
}
export interface WebCustomPageList extends JsonObject {
  readonly fields?:CustomListFields;
  readonly presentation?:CustomListPresentation;
  readonly discovery?:WebCustomListDiscovery;
  readonly id: string;
  readonly name: string;
  readonly desktop: WebLayoutBox;
  readonly mobile: WebLayoutBox | null;
  readonly columns: number;
  readonly mobileColumns: number;
  readonly gap: number;
  readonly itemHeight: number;
  readonly emptyText: string;
  readonly lockedText: string;
  readonly showLocked: boolean;
  readonly items: readonly WebCustomListItem[];
}
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const keys = (v: Record<string, unknown>, names: readonly string[]) => Object.keys(v).sort().join(',') === [...names].sort().join(',');
const text = (v: unknown, max: number, empty = false): v is string => typeof v === 'string' && (empty || !!v.trim()) && v.length <= max;
const integer = (v: unknown, min: number, max: number) => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
export const customListAssetId = (v: unknown): v is string => typeof v === 'string' && (v === '' || /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/u.test(v));

/** The read flag joins the existing atomic variable group before its navigation. */
export function customListItemComponent(item: WebCustomListItem): WebLayoutComponent {
  if (!item.readVariableId) return item.button;
  const read:WebLayoutVariableAction={variableId:item.readVariableId,operation:'set',value:true};
  const event=item.button.interaction?.event;
  return {...item.button, interaction: {
    then: item.button.interaction?.then ?? 'action',
    operations: [...(item.button.interaction?.operations ?? []),read],
    ...(event?{event:{...event,otherwise:{...event.otherwise,operations:[...event.otherwise.operations,read]}}}:{})
  }};
}
export function isWebCustomPageLists(input: unknown): input is readonly WebCustomPageList[] {
  if (!Array.isArray(input) || input.length > WEB_CUSTOM_LIST_LIMIT || new Set(input.map(v => v?.id)).size !== input.length) return false;
  return input.every(list => {
    if (!object(list) || !keys(list, ['id','name','desktop','mobile','columns','mobileColumns','gap','itemHeight','emptyText','lockedText','showLocked','items',...(Object.hasOwn(list,'fields')?['fields']:[]),...(Object.hasOwn(list,'discovery')?['discovery']:[]),...(Object.hasOwn(list,'presentation')?['presentation']:[])]) ||Object.hasOwn(list,'fields')&&!isCustomListFields(list.fields)||
      Object.hasOwn(list,'presentation')&&!isCustomListPresentation(list.presentation)||Object.hasOwn(list,'discovery')&&!isCustomListDiscovery(list.discovery)||Object.hasOwn(list,'discovery')&&(list.discovery as WebCustomListDiscovery).fieldTools&&!((list.fields as CustomListFields|undefined)?.definitions.some(f=>f.id===(list.discovery as WebCustomListDiscovery).fieldTools!.fieldId))||typeof list.id !== 'string' || !/^layout_list_[A-Za-z0-9_-]{1,36}$/u.test(list.id) || !text(list.name,60) ||
      !isWebLayoutBox(list.desktop) || list.mobile !== null && !isWebLayoutBox(list.mobile) || !integer(list.columns,1,3) || !integer(list.mobileColumns,1,2) ||
      !integer(list.gap,4,32) || !integer(list.itemHeight,72,400) || !text(list.emptyText,120) || !text(list.lockedText,40) || typeof list.showLocked !== 'boolean' ||
      !Array.isArray(list.items) || list.items.length > WEB_CUSTOM_LIST_ITEM_LIMIT || new Set(list.items.map(i => i?.button?.id)).size !== list.items.length) return false;
    return list.items.every(item => object(item) && keys(item, ['button','description','assetId','readVariableId',...(Object.hasOwn(item,'avatarFrame')?['avatarFrame']:[]),...(Object.hasOwn(item,'avatarFrameMobile')?['avatarFrameMobile']:[]),...(Object.hasOwn(item,'conversation')?['conversation']:[]),...(Object.hasOwn(item,'conversationSet')?['conversationSet']:[]),...(Object.hasOwn(item,'contact')?['contact']:[]),...(Object.hasOwn(item,'inventory')?['inventory']:[]),...(Object.hasOwn(item,'fieldSources')?['fieldSources']:[]),...(Object.hasOwn(item,'detailContent')?['detailContent']:[]),...(Object.hasOwn(item,'fieldValues')?['fieldValues']:[]),...(Object.hasOwn(item,'categoryId')?['categoryId']:[]),...(Object.hasOwn(item,'detailText')?['detailText']:[]),...(Object.hasOwn(item,'cardLayout')?['cardLayout']:[])]) && (!Object.hasOwn(item,'avatarFrame')||isContactAvatarFrame(item.avatarFrame))&&(!Object.hasOwn(item,'avatarFrameMobile')||isContactAvatarFrame(item.avatarFrameMobile))&& (!Object.hasOwn(item,'conversationSet')||isCustomConversationSet(item.conversationSet,item.conversation as CustomConversation|undefined))&& (!Object.hasOwn(item,'conversation')||isCustomConversation(item.conversation))&& (!Object.hasOwn(item,'detailContent')||isCustomRichContent(item.detailContent))&& (!Object.hasOwn(item,'fieldValues')||isCustomListFieldValues(item.fieldValues,list.fields as CustomListFields|undefined))&&(!Object.hasOwn(item,'fieldSources')||isCustomFieldSources(item.fieldSources,list.fields as CustomListFields|undefined))&&(!Object.hasOwn(item,'inventory')||isCustomInventoryItem(item.inventory)&&(!item.inventory.quantityFieldId||(list.fields as CustomListFields|undefined)?.definitions.some(f=>f.id===(item.inventory as CustomInventoryItem).quantityFieldId&&f.type==='number')))&&(!Object.hasOwn(item,'contact')||!Object.hasOwn(item,'inventory')&&isCustomContact(item.contact)&&(!item.contact.affinityFieldId||(list.fields as CustomListFields|undefined)?.definitions.some(f=>f.id===(item.contact as CustomContact).affinityFieldId&&f.type==='number'))&&(!item.contact.relationshipFieldId||(list.fields as CustomListFields|undefined)?.definitions.some(f=>f.id===(item.contact as CustomContact).relationshipFieldId&&f.type==='text')))&&isWebLayoutComponent(item.button,'menu') && item.button.kind === 'button' &&
      (!Object.hasOwn(item,'cardLayout')||isCustomListCardLayout(item.cardLayout))&&(!Object.hasOwn(item,'categoryId')||typeof item.categoryId==='string'&&(item.categoryId===''||(list.discovery as WebCustomListDiscovery|undefined)?.categories.some(c=>c.id===item.categoryId)))&&(!Object.hasOwn(item,'detailText')||text(item.detailText,4000,true))&&text(item.description,400,true) && customListAssetId(item.assetId) && typeof item.readVariableId === 'string' && (item.readVariableId === '' || /^[A-Za-z][A-Za-z0-9_-]{0,127}$/u.test(item.readVariableId)) &&
      // Keep one slot for automatic read state. Never truncate authored operations.
      (item.readVariableId === '' || Math.max(item.button.interaction?.operations.length ?? 0,item.button.interaction?.event?.otherwise.operations.length ?? 0) < WEB_LAYOUT_ACTION_LIMIT));
  });
}
export function createWebCustomListItem(id: string, title = '新的线索'): WebCustomListItem {
  return {description:'在这里写条目的摘要，点击后可打开详情。',assetId:'',readVariableId:'',button:{id,kind:'button',name:title,text:title,assetId:'',action:'resume',fit:'contain',desktop:{anchor:'top-left',x:0,y:0,width:100,height:20},mobile:null,
    appearance:{normal:{background:'#ffffff',color:'#29334e',borderColor:'#dce3ee',borderWidth:1,radius:16,padding:16,fontSize:18,align:'left'},hover:{background:'#f0ecff',borderColor:'#9780df'},selected:{background:'#eae3ff',borderColor:'#8466d3'},disabled:{background:'#eef0f5',color:'#70788d'}}}};
}
export function createWebCustomPageList(id: string, name = '线索列表'): WebCustomPageList {
  return {id,name,desktop:{anchor:'bottom-center',x:0,y:-3,width:90,height:70},mobile:null,columns:1,mobileColumns:1,gap:12,itemHeight:112,emptyText:'还没有发现线索。',lockedText:'尚未解锁',showLocked:true,
    items:[createWebCustomListItem('layout_item_1','旧车站的来信'),createWebCustomListItem('layout_item_2','最后一班车')]};
}
/** Geometry adapter used only by the author canvas; never persisted as a page component. */
export function customListCanvasComponent(list: WebCustomPageList): WebLayoutComponent {
  return {id:list.id,name:list.name,kind:'image',text:list.name,assetId:'',action:'resume',fit:'contain',desktop:list.desktop,mobile:list.mobile};
}
