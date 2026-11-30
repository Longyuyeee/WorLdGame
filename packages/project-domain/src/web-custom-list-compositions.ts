import {contactIdentityImageReferences,remapContactIdentityImages} from './web-contact-identity';
import {conversationExperimentComponents} from './web-custom-conversations';
import {contactExperimentComponents} from './web-custom-contacts';
import {inventoryExperimentComponents} from './web-custom-inventory';
import type {JsonObject} from './types';
import {isWebCustomPages,type WebCustomPage} from './web-custom-pages';
import {defaultWebPlayerLayout,type WebLayoutComponent} from './web-player-layout';
import {validWebCustomPageLinks} from './web-custom-pages';
import {webLayoutComponentFontReferences,webLayoutComponentImageReferences,remapWebLayoutComponentResources} from './web-layout-component-resources';
import {customListItemComponent,type WebCustomPageList} from './web-custom-page-lists';
import {customFieldVariableType,formatCustomField} from './web-custom-list-fields';
import {defaultWebLayoutTextBinding} from './web-layout-text-binding';
import {customRichImageReferences,remapCustomRichImages} from './web-custom-rich-content';
import {webLayoutInteractionConditions,webLayoutInteractionOperations} from './web-layout-variable-actions';

export const CUSTOM_LIST_COMPOSITION_LIMIT=8;
export const CUSTOM_LIST_COMPOSITION_PAGE_LIMIT=8;
export interface CustomListCompositionVariable extends JsonObject {readonly id:string;readonly name:string;readonly type:'boolean'|'number'|'string';}
export interface CustomListComposition extends JsonObject {
 readonly id:string;readonly name:string;readonly rootPageId:string;
 readonly pages:readonly WebCustomPage[];readonly variables:readonly CustomListCompositionVariable[];
}
export const customCompositionComponents=(pages:readonly WebCustomPage[]):readonly WebLayoutComponent[]=>pages.flatMap(p=>[...p.layout.components,...(p.lists??[]).flatMap(l=>l.items.map(i=>i.button))]);
/** Ephemeral adapters expose field data and visibility in the existing state experiment. */
export function customListFieldExperimentComponents(list:WebCustomPageList):readonly WebLayoutComponent[] {
 return list.items.flatMap((item,i)=>Object.entries(item.fieldSources??{}).flatMap(([id,source],n)=>{
  const field=list.fields?.definitions.find(f=>f.id===id);if(!field||!source.variableId&&!source.visibleWhen)return [];
  const binding=source.variableId?defaultWebLayoutTextBinding(source.variableId,customFieldVariableType(field)):undefined;
  const textBinding=binding?{...binding,prefix:field.prefix,suffix:field.suffix,...(binding.type==='number'&&field.numberFormat?{format:field.numberFormat.style,digits:field.numberFormat.digits,grouping:field.numberFormat.grouping}:{}),...(binding.type==='boolean'?{trueText:field.trueText,falseText:field.falseText}:{})}:undefined;
  return [{id:`layout_fieldtrial_${i}_${n}`,kind:'text' as const,name:`${item.button.text} · ${field.label}数据源`.slice(0,60),text:formatCustomField(field,item.fieldValues),assetId:'',action:'resume' as const,fit:'contain' as const,desktop:item.button.desktop,mobile:null,...(textBinding?{textBinding}:{}),...(source.visibleWhen?{conditions:{visible:source.visibleWhen}}:{})}];
 }));
}
/** Infer roles from actual typed uses, including automatic read flags. */
export function customCompositionVariableUses(pages:readonly WebCustomPage[]):readonly {id:string;type:CustomListCompositionVariable['type']}[] {
 const found=new Map<string,CustomListCompositionVariable['type']>();
 const add=(id:string,type:CustomListCompositionVariable['type'])=>{if(found.has(id)&&found.get(id)!==type)throw Error(`变量“${id}”被用于不同类型，请先修正。`);found.set(id,type);};
 for(const c of [...customCompositionComponents(pages),...pages.flatMap(p=>(p.lists??[]).flatMap(l=>[...customListFieldExperimentComponents(l),...inventoryExperimentComponents(l),...contactExperimentComponents(l),...l.items.flatMap(conversationExperimentComponents)]))]){
  for(const target of ['visible','enabled','selected'] as const)for(const rule of c.conditions?.[target]?.rules??[])add(rule.variableId,typeof rule.value as CustomListCompositionVariable['type']);
  for(const rule of webLayoutInteractionConditions(c.interaction))add(rule.variableId,typeof rule.value as CustomListCompositionVariable['type']);
  for(const op of webLayoutInteractionOperations(c.interaction))add(op.variableId,op.operation==='toggle'?'boolean':op.operation==='set'?typeof op.value as CustomListCompositionVariable['type']:'number');
  if(c.textBinding)add(c.textBinding.variableId,c.textBinding.type);if(c.meter?.variableId)add(c.meter.variableId,'number');
  for(const state of [...(c.imageStates?.rules??[]),...(c.appearanceStates?.rules??[])])for(const rule of state.when.rules)add(rule.variableId,typeof rule.value as CustomListCompositionVariable['type']);
 }
 for(const p of pages)for(const l of p.lists??[])for(const i of l.items)if(i.readVariableId)add(i.readVariableId,'boolean');
 return [...found].map(([id,type])=>({id,type}));
}
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const keys=(v:Record<string,unknown>,names:readonly string[])=>Object.keys(v).sort().join(',')===[...names].sort().join(',');
export function isCustomListComposition(v:unknown):v is CustomListComposition {
 if(!object(v)||!keys(v,['id','name','rootPageId','pages','variables'])||typeof v.id!=='string'||!/^list_bundle_[A-Za-z0-9_-]{1,36}$/u.test(v.id)||typeof v.name!=='string'||!v.name.trim()||v.name!==v.name.trim()||v.name.length>60||!isWebCustomPages(v.pages)||v.pages.length<1||v.pages.length>CUSTOM_LIST_COMPOSITION_PAGE_LIMIT||v.pages.some(p=>!p.layout.enabled)||!v.pages.some(p=>p.id===v.rootPageId&&p.lists?.length===1)||!validWebCustomPageLinks({...defaultWebPlayerLayout(),pages:v.pages})||!Array.isArray(v.variables)||v.variables.length>64||new Set(v.variables.map(r=>r?.id)).size!==v.variables.length)return false;
 if(!v.variables.every(r=>object(r)&&keys(r,['id','name','type'])&&typeof r.id==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/u.test(r.id)&&typeof r.name==='string'&&!!r.name.trim()&&r.name.length<=200&&['boolean','number','string'].includes(String(r.type))))return false;
 try{const reached=new Set<string>(),queue=[v.rootPageId as string];while(queue.length){const id=queue.shift()!;if(reached.has(id))continue;reached.add(id);const page=v.pages.find(p=>p.id===id)!;for(const c of customCompositionComponents([page]))if(c.navigation?.kind==='page'&&!reached.has(c.navigation.pageId))queue.push(c.navigation.pageId);}if(reached.size!==v.pages.length)return false;const uses=customCompositionVariableUses(v.pages),variables=v.variables;return uses.length===variables.length&&uses.every(use=>variables.some(r=>r.id===use.id&&r.type===use.type));}catch{return false;}
}
export function isCustomListCompositions(v:unknown):v is readonly CustomListComposition[] {
 return Array.isArray(v)&&v.length<=CUSTOM_LIST_COMPOSITION_LIMIT&&v.every(isCustomListComposition)&&new Set(v.map(p=>p.id)).size===v.length&&new Set(v.map(p=>p.name.toLocaleLowerCase())).size===v.length;
}
export function customCompositionImageReferences(pages:readonly WebCustomPage[]):readonly string[] {return [...new Set([...pages.flatMap(p=>[p.backgroundAssetId,...(p.lists??[]).flatMap(l=>l.items.flatMap(i=>[i.assetId,...contactIdentityImageReferences(i),...customRichImageReferences(i.detailContent)]))]),...customCompositionComponents(pages).flatMap(webLayoutComponentImageReferences)].filter(Boolean))];}
export function customCompositionFontReferences(pages:readonly WebCustomPage[]):readonly string[] {return [...new Set(customCompositionComponents(pages).flatMap(webLayoutComponentFontReferences))];}
export function remapCustomCompositionPages(pages:readonly WebCustomPage[],map:(id:string)=>string):readonly WebCustomPage[] {
 return pages.map(p=>({...p,backgroundAssetId:p.backgroundAssetId?map(p.backgroundAssetId):'',layout:{...p.layout,components:p.layout.components.map(c=>remapWebLayoutComponentResources(c,map))},...(p.lists?{lists:p.lists.map(l=>({...l,items:l.items.map(i=>({...i,...(i.detailContent?{detailContent:remapCustomRichImages(i.detailContent,map)}:{}),assetId:i.assetId?map(i.assetId):'',...(i.contact?.identity?{contact:{...i.contact,identity:remapContactIdentityImages(i.contact.identity,map)}}:{}),button:remapWebLayoutComponentResources(i.button,map)}))}))}:{})}));
}
/** Include list read flags and reachable detail rules in the author's temporary state experiment. */
export function customPageExperimentComponents(pages:readonly WebCustomPage[],pageId:string):readonly WebLayoutComponent[] {
 const found=new Set<string>(),queue=[pageId],result:WebLayoutComponent[]=[];
 while(queue.length){const id=queue.shift()!;if(found.has(id))continue;found.add(id);const page=pages.find(p=>p.id===id);if(!page)continue;
  const incoming=page.detailBindings?.conversation?pages.flatMap(p=>(p.lists??[]).flatMap(l=>{const items=l.items.filter(i=>{if(!i.conversation||i.button.navigation?.kind!=='page')return false;const profile=pages.find(source=>source.id===i.button.navigation!.pageId);return profile?.layout.components.some(c=>c.id===profile.detailBindings?.conversationEntry&&c.navigation?.kind==='page'&&c.navigation.pageId===page.id);});return items.length?[{...l,items}]:[];})):page.detailBindings?pages.filter(p=>!found.has(p.id)).flatMap(p=>(p.lists??[]).flatMap(l=>{const items=l.items.filter(i=>i.button.navigation?.kind==='page'&&i.button.navigation.pageId===page.id);return items.length?[{...l,items}]:[];})):[];
  const components=[...page.layout.components,...(page.lists??[]).flatMap(l=>l.items.map(customListItemComponent)),...[...(page.lists??[]),...incoming].flatMap(l=>[...customListFieldExperimentComponents(l),...inventoryExperimentComponents(l),...contactExperimentComponents(l),...l.items.flatMap(conversationExperimentComponents)])];
  result.push(...components.map((c,i)=>({...c,id:`layout_trial_${found.size}_${i}`,name:`${page.name} · ${c.name??c.text}`.slice(0,60)})));
  for(const c of components)if(c.navigation?.kind==='page'&&!found.has(c.navigation.pageId))queue.push(c.navigation.pageId);
 }
 return result;
}
