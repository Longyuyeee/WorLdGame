import {formatCustomField,customFieldValue,customFieldVisible,isCustomListFieldId,type CustomListFieldValue} from './web-custom-list-fields';
import {contactKnown,contactItemVisible,customItemFieldValues} from './web-custom-contacts';
import {inventoryItemVisible} from './web-custom-inventory';
import type {JsonObject} from './types';
import type {WebCustomPageList} from './web-custom-page-lists';
import {resolveWebLayoutConditions,type WebLayoutVariableValues} from './web-layout-component-conditions';
import {resolveWebLayoutText} from './web-layout-text-binding';

export const CUSTOM_LIST_SORTS = {manual:'作者顺序',title:'标题升序','title-desc':'标题降序','unread-first':'未读优先','field-asc':'字段升序','field-desc':'字段降序'} as const;
export type CustomListSort = keyof typeof CUSTOM_LIST_SORTS;
export type CustomListStateFilter = 'all'|'read'|'unread'|'locked';
export interface CustomListCategory extends JsonObject {readonly id:string;readonly name:string;}
export interface WebCustomListDiscovery extends JsonObject {
  readonly fieldTools?:{readonly fieldId:string;readonly filter:boolean;readonly sort:boolean};
  readonly enabled:boolean;
  readonly search:boolean;
  readonly searchPlaceholder:string;
  readonly stateFilter:boolean;
  readonly allowSort:boolean;
  readonly sort:CustomListSort;
  readonly noResultsText:string;
  readonly categories:readonly CustomListCategory[];
}
export interface CustomListQuery {readonly fieldValue?:string;readonly query:string;readonly category:string;readonly state:CustomListStateFilter;readonly sort:CustomListSort;}
export const defaultCustomListDiscovery = ():WebCustomListDiscovery => ({enabled:true,search:true,searchPlaceholder:'搜索标题或摘要',stateFilter:true,allowSort:true,sort:'manual',noResultsText:'没有找到符合条件的资料。',categories:[]});
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const keys=(v:Record<string,unknown>,names:readonly string[])=>Object.keys(v).sort().join(',')===[...names].sort().join(',');
const label=(v:unknown,max:number):v is string=>typeof v==='string'&&!!v.trim()&&v===v.trim()&&v.length<=max;
export const customListCategoryId=(v:unknown):v is string=>typeof v==='string'&&/^category_[A-Za-z0-9_-]{1,36}$/u.test(v);
export function isCustomListDiscovery(v:unknown):v is WebCustomListDiscovery {
  return object(v)&&keys(v,['enabled','search','searchPlaceholder','stateFilter','allowSort','sort','noResultsText','categories',...(Object.hasOwn(v,'fieldTools')?['fieldTools']:[])])&&
    (!Object.hasOwn(v,'fieldTools')||object(v.fieldTools)&&keys(v.fieldTools,['fieldId','filter','sort'])&&isCustomListFieldId(v.fieldTools.fieldId)&&typeof v.fieldTools.filter==='boolean'&&typeof v.fieldTools.sort==='boolean')&&
    ['enabled','search','stateFilter','allowSort'].every(k=>typeof v[k]==='boolean')&&label(v.searchPlaceholder,80)&&label(v.noResultsText,160)&&typeof v.sort==='string'&&Object.hasOwn(CUSTOM_LIST_SORTS,v.sort)&&
    Array.isArray(v.categories)&&v.categories.length<=12&&new Set(v.categories.map(c=>c?.id)).size===v.categories.length&&new Set(v.categories.map(c=>c?.name)).size===v.categories.length&&
    v.categories.every(c=>object(c)&&keys(c,['id','name'])&&customListCategoryId(c.id)&&label(c.name,30));
}
const collator=new Intl.Collator('zh-CN',{numeric:true,sensitivity:'base'});
const normalized=(v:string)=>v.normalize('NFKC').toLowerCase();
export function customListSortOptions(list:WebCustomPageList) {const tools=list.discovery?.fieldTools,field=tools?.sort?list.fields?.definitions.find(f=>f.id===tools.fieldId):undefined;return Object.fromEntries(Object.entries(CUSTOM_LIST_SORTS).filter(([id])=>!id.startsWith('field-')||!!field).map(([id,label])=>[id,id==='field-asc'?`${field!.label}升序`:id==='field-desc'?`${field!.label}降序`:label]));}
/** Visibility and device rules run before search; hidden story content never enters results. */
export function queryCustomList(list:WebCustomPageList,values:WebLayoutVariableValues,compact:boolean,request:CustomListQuery) {
  const available=list.items.filter(item=>!item.button.hidden&&inventoryItemVisible(item,values)&&contactItemVisible(item,values)&&(item.button.visibility!=='desktop'||!compact)&&(item.button.visibility!=='mobile'||compact)&&resolveWebLayoutConditions(item.button.conditions,values).visible&&(list.showLocked||resolveWebLayoutConditions(item.button.conditions,values).enabled&&contactKnown(item,values)));
  const settings=list.discovery,enabled=!!settings?.enabled;
  const tokens=enabled&&settings.search?normalized(request.query).trim().split(/\s+/u).filter(Boolean):[];
  const category=enabled&&(request.category==='_uncategorized'||settings.categories.some(c=>c.id===request.category))?request.category:'all';
  const state=enabled&&settings.stateFilter?request.state:'all';
  const tools=enabled?settings.fieldTools:undefined,field=tools?list.fields?.definitions.find(f=>f.id===tools.fieldId):undefined,fieldValue=tools?.filter&&field?request.fieldValue??'all':'all';
  const filtered=available.filter(item=>{
    if(category!=='all'&&(category==='_uncategorized'?!!item.categoryId:item.categoryId!==category))return false;
    const locked=!resolveWebLayoutConditions(item.button.conditions,values).enabled||!contactKnown(item,values),read=item.readVariableId?values[item.readVariableId]:undefined;
    if(state==='locked'&&!locked||state==='read'&&read!==true||state==='unread'&&read!==false)return false;
    const context={variables:values,sources:item.fieldSources};
    if(field&&fieldValue!=='all'&&(!customFieldVisible(field,context)||JSON.stringify(customFieldValue(field,customItemFieldValues(item,values),context))!==fieldValue))return false;
    const categoryName=settings?.categories.find(c=>c.id===item.categoryId)?.name??'';
    const extra=(list.fields?.definitions??[]).filter(f=>f.searchable).map(f=>formatCustomField(f,customItemFieldValues(item,values),'',context)).join(' ');
    const haystack=normalized(`${resolveWebLayoutText(item.button,values)} ${item.description} ${categoryName} ${extra}`);
    return tokens.every(token=>haystack.includes(token));
  });
  const chosen=enabled?(settings.allowSort?request.sort:settings.sort):'manual',sort=Object.hasOwn(customListSortOptions(list),chosen)?chosen:'manual';
  const items=sort==='manual'?filtered:[...filtered].sort((a,b)=>{
    if(sort==='unread-first'){
      const rank=(item:typeof a)=>item.readVariableId?(values[item.readVariableId]===false?0:values[item.readVariableId]===true?1:2):2;
      return rank(a)-rank(b);
    }
    if(field&&sort.startsWith('field-')){
      const raw=(item:typeof a):CustomListFieldValue=>customFieldVisible(field,{variables:values,sources:item.fieldSources})?customFieldValue(field,customItemFieldValues(item,values),{variables:values,sources:item.fieldSources}):null,av=raw(a),bv=raw(b),empty=(v:CustomListFieldValue)=>v===null||v==='';
      if(empty(av)||empty(bv))return Number(empty(av))-Number(empty(bv));
      const result=typeof av==='number'&&typeof bv==='number'?av-bv:typeof av==='boolean'&&typeof bv==='boolean'?Number(av)-Number(bv):collator.compare(field.type==='choice'?field.options.find(o=>o.id===av)?.label??'':String(av),field.type==='choice'?field.options.find(o=>o.id===bv)?.label??'':String(bv));
      return sort==='field-desc'?-result:result;
    }
    const result=collator.compare(resolveWebLayoutText(a.button,values),resolveWebLayoutText(b.button,values));
    return sort==='title-desc'?-result:result;
  });
  return {items,total:available.length,filtered:tokens.length>0||category!=='all'||state!=='all'||fieldValue!=='all'};
}
/** Options use only visible, permitted items and fields, before the player's current filters. */
export function customListFieldOptions(list:WebCustomPageList,values:WebLayoutVariableValues,compact:boolean) {
 const id=list.discovery?.fieldTools?.fieldId,field=list.fields?.definitions.find(f=>f.id===id);if(!field)return [];
 const options=new Map<string,string>();for(const item of queryCustomList(list,values,compact,{query:'',category:'all',state:'all',sort:'manual'}).items){const context={variables:values,sources:item.fieldSources};if(!customFieldVisible(field,context))continue;const raw=customFieldValue(field,customItemFieldValues(item,values),context),key=JSON.stringify(raw),label=formatCustomField(field,customItemFieldValues(item,values),'未填写',context);if(!options.has(key))options.set(key,label);}
 return [...options].map(([value,label])=>({value,label}));
}
