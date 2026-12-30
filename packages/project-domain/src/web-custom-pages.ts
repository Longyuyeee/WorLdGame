import {isWebLayoutContainers} from './web-layout-containers';
import {isCustomPageDetailBindings,type WebCustomPageDetailBindings} from './web-custom-page-detail';
import {isWebCustomPageLists, type WebCustomPageList} from './web-custom-page-lists';
import {defaultWebPageLayout,isWebLayoutComponent,isWebLayoutBox,WEB_LAYOUT_COMPONENT_LIMIT,type WebPageLayout,type WebLayoutComponent,type WebPlayerLayout} from './web-player-layout';
import type {JsonObject} from './types';
import type {CustomListField} from './web-custom-list-fields';

export const WEB_CUSTOM_PAGE_LIMIT=24;
export type WebCustomPageHeaderMode = 'full' | 'compact' | 'phone' | 'keypad';
export interface WebCustomPage extends JsonObject {readonly detailBindings?:WebCustomPageDetailBindings;readonly lists?:readonly WebCustomPageList[];readonly id:string;readonly name:string;readonly background:string;readonly backgroundAssetId:string;readonly headerMode?:WebCustomPageHeaderMode;readonly layout:WebPageLayout;}
export type WebLayoutNavigation=({readonly kind:'page';readonly pageId:string}|{readonly kind:'back'})&JsonObject;
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const keys=(v:object,names:string[])=>Object.keys(v).sort().join(',')===names.sort().join(',');
export const isWebCustomPageId=(v:unknown):v is string=>typeof v==='string'&&/^page_[A-Za-z0-9_-]{1,48}$/u.test(v);
export function isWebLayoutNavigation(v:unknown):v is WebLayoutNavigation{return object(v)&&(v.kind==='back'&&keys(v,['kind'])||v.kind==='page'&&keys(v,['kind','pageId'])&&isWebCustomPageId(v.pageId));}
export function isWebCustomPages(v:unknown):v is readonly WebCustomPage[]{return Array.isArray(v)&&v.length<=WEB_CUSTOM_PAGE_LIMIT&&new Set(v.map(p=>p?.id)).size===v.length&&new Set(v.map(p=>p?.name)).size===v.length&&v.every(p=>{
 if(!object(p)||!keys(p,['id','name','background','backgroundAssetId','layout',...(Object.hasOwn(p,'headerMode')?['headerMode']:[]),...(Object.hasOwn(p,'lists')?['lists']:[]),...(Object.hasOwn(p,'detailBindings')?['detailBindings']:[])])||!isWebCustomPageId(p.id)||typeof p.name!=='string'||!p.name.trim()||p.name!==p.name.trim()||p.name.length>60||typeof p.background!=='string'||!/^#[a-f0-9]{6}$/iu.test(p.background)||typeof p.backgroundAssetId!=='string'||p.backgroundAssetId!==''&&!/^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/u.test(p.backgroundAssetId))return false;
 if(Object.hasOwn(p,'headerMode')&&p.headerMode!=='full'&&p.headerMode!=='compact'&&p.headerMode!=='phone'&&p.headerMode!=='keypad')return false;
 if(Object.hasOwn(p,'lists')&&!isWebCustomPageLists(p.lists))return false;
 const l=p.layout;if(!object(l)||!keys(l,['enabled','inset','desktop','mobile','components',...(Object.hasOwn(l,'containers')?['containers']:[])])||typeof l.enabled!=='boolean'||!Number.isInteger(l.inset)||Number(l.inset)<12||Number(l.inset)>40||!object(l.desktop)||!keys(l.desktop,['primary','secondary'])||!isWebLayoutBox(l.desktop.primary)||!isWebLayoutBox(l.desktop.secondary)||l.mobile!==null&&(!object(l.mobile)||!keys(l.mobile,['primary','secondary'])||!isWebLayoutBox(l.mobile.primary)||!isWebLayoutBox(l.mobile.secondary)))return false;
 if(Object.hasOwn(p,'detailBindings')&&(!Array.isArray(l.components)||!isCustomPageDetailBindings(p.detailBindings,l as unknown as WebPageLayout)))return false;
 return Array.isArray(l.components)&&!(p.lists as readonly WebCustomPageList[]|undefined)?.some(list=>l.components instanceof Array&&l.components.some(c=>c?.id===list.id))&&l.components.length<=WEB_LAYOUT_COMPONENT_LIMIT&&new Set(l.components.map(c=>c?.id)).size===l.components.length&&l.components.every(c=>isWebLayoutComponent(c,'menu'))&&(!Object.hasOwn(l,'containers')||isWebLayoutContainers(l.containers,l.components as WebLayoutComponent[],isWebLayoutBox));
});}
export function nextWebCustomPageId(pages:readonly WebCustomPage[]):string|null {if(pages.length>=WEB_CUSTOM_PAGE_LIMIT)return null;return Array.from({length:WEB_CUSTOM_PAGE_LIMIT+1},(_,i)=>`page_${i+1}`).find(id=>!pages.some(p=>p.id===id))??null;}
export function webCustomPageLinks(layout:WebPlayerLayout|undefined,pageId:string){if(!layout)return [];return [...(['title','reading','menu','save','history','preferences','credits','ending','additional','gallery','music','replay','endings'] as const).flatMap(surface=>layout[surface]?.components.map(component=>({pageId:surface,component}))??[]),...(layout.pages??[]).flatMap(p=>[...p.layout.components,...(p.lists??[]).flatMap(list=>list.items.map(item=>item.button))].map(component=>({pageId:p.id,component})))].filter(row=>row.component.navigation?.kind==='page'&&row.component.navigation.pageId===pageId);}
export function validWebCustomPageLinks(layout:WebPlayerLayout){const ids=new Set((layout.pages??[]).map(p=>p.id));const components=[...(['title','reading','menu','save','history','preferences','credits','ending','additional','gallery','music','replay','endings'] as const).flatMap(surface=>layout[surface]?.components??[]),...(layout.pages??[]).flatMap(p=>[...p.layout.components,...(p.lists??[]).flatMap(list=>list.items.map(item=>item.button))])];return components.every(c=>!c.navigation||c.navigation.kind==='back'||ids.has(c.navigation.pageId));}
export type WebCustomPageStart='blank'|'info'|'phone'|'hub';
export function createWebCustomPage(id:string,name:string,start:WebCustomPageStart='blank'):WebCustomPage {
 const component=(n:number,kind:WebLayoutComponent['kind'],text:string,y:number,height:number):WebLayoutComponent=>({id:`layout_${n}`,name:kind==='button'?'返回按钮':n===1?'页面标题':'页面内容',kind,text,assetId:'',action:'resume',fit:'contain',desktop:{anchor:y>50?'bottom-center':'top-center',x:0,y:y>50?y-100+height:y,width:84,height},mobile:null,...(kind==='button'?{navigation:{kind:'back' as const}}:{layer:'foreground' as const}),appearance:{normal:{color: '#24324a',background:kind==='button'?'#e8e5ff':'#ffffff',borderColor:'#dce3ee',borderWidth:1,radius:16,padding:n===1||kind==='button'?8:16,fontSize:n===1?24:16}}});
 const layout={...defaultWebPageLayout('menu'),enabled:true,components:start==='blank'?[]:[component(1,'text',name,3,18),component(2,'text',start==='phone'?'今天 18:30\n新消息\n点击编辑这里的内容，换成你的故事。':start==='hub'?'角色资料 · 地点 · 线索\n添加按钮，并选择要打开的页面。':'在这里写下角色资料、世界观或给玩家的一封信。',24,42),component(3,'button','返回上一页',76,12)]};
 const page={id,name,background:start==='phone'?'#eaf1fb':'#f4f3fb',backgroundAssetId:'',layout};if(!isWebCustomPages([page]))throw Error('页面起点无效。');return page;
}
export function copyWebCustomPage(pages:readonly WebCustomPage[],id:string):WebCustomPage {const source=pages.find(p=>p.id===id),nextId=nextWebCustomPageId(pages);if(!source||!nextId)throw Error(`页面不存在或已达到${WEB_CUSTOM_PAGE_LIMIT}页。`);let name=source.name.slice(0,54)+' · 副本',i=2;while(pages.some(p=>p.name===name))name=source.name.slice(0,50)+` · 副本${i++}`;return {...structuredClone(source),id:nextId,name,...(source.lists?{lists:source.lists.map(list=>({...structuredClone(list),items:list.items.map(item=>({...structuredClone(item),button:item.button.navigation?.kind==='page'&&item.button.navigation.pageId===id?{...structuredClone(item.button),navigation:{kind:'page',pageId:nextId}}:structuredClone(item.button)}))}))}:{}),layout:{...structuredClone(source.layout),components:source.layout.components.map(c=>c.navigation?.kind==='page'&&c.navigation.pageId===id?{...structuredClone(c),navigation:{kind:'page',pageId:nextId}}:structuredClone(c))}};}
/** Revisit a page by truncating its trail instead of growing cycles forever. */
export function webCustomPageTrail(trail:readonly string[],navigation:WebLayoutNavigation,pages:readonly WebCustomPage[]):readonly string[]{if(navigation.kind==='back')return trail.slice(0,-1);if(!pages.some(p=>p.id===navigation.pageId&&p.layout.enabled))return trail;const i=trail.indexOf(navigation.pageId);return i>=0?trail.slice(0,i+1):[...trail,navigation.pageId].slice(-WEB_CUSTOM_PAGE_LIMIT);}

/** An ordinary editable page whose chosen components display selected list data. */
export function createWebCustomDetailPage(id:string,name='资料详情',fields:readonly CustomListField[]=[]):WebCustomPage {
 if(fields.length>8)throw Error('一份详情最多绑定8个自定义字段。');
 const page=createWebCustomPage(id,name,'info'),[title,body,back]=page.layout.components;
 return {...page,detailBindings:{title:title!.id,body:body!.id,image:'layout_4',category:'layout_5',...(fields.length?{fields:fields.map((field,i)=>({fieldId:field.id,componentId:`layout_field_${i+1}`,showLabel:true,emptyText:'未填写'}))}:{})},layout:{...page.layout,components:[
  {...title!,text:'所选条目的标题',desktop:{anchor:'top-center',x:0,y:3,width:90,height:18}},
  {...body!,text:'从列表点击条目后，这里显示对应的详情正文。',desktop:{anchor:'top-left',x:5,y:33,width:60,height:fields.length?18:55},mobile:{anchor:'top-center',x:0,y:33,width:90,height:fields.length?18:55}},
  {...back!,desktop:{anchor:'bottom-center',x:0,y:0,width:70,height:10}},
  {id:'layout_4',kind:'image',text:'条目配图',name:'详情配图',assetId:'',action:'resume',fit:'contain',desktop:{anchor:'top-right',x:-5,y:33,width:24,height:45},mobile:null,visibility:'desktop',appearance:{normal:{background:'#ffffff',radius:16,padding:8}}},
  {...title!,id:'layout_5',name:'详情分类',text:'条目所属分类',desktop:{anchor:'top-center',x:0,y:22,width:90,height:8},appearance:{normal:{color:'#77618e',fontSize:14,padding:0}}},
  ...fields.map((field,i):WebLayoutComponent=>({...title!,id:`layout_field_${i+1}`,name:`字段：${field.label}`.slice(0,60),text:`${field.label}：未填写`,desktop:{anchor:'bottom-left',x:5+(i%2)*31,y:-38+Math.floor(i/2)*9,width:29,height:8},mobile:{anchor:i%2?'bottom-right':'bottom-left',x:i%2?-5:5,y:-38+Math.floor(i/2)*9,width:44,height:8},appearance:{normal:{color:'#29334e',background:'#f0edf8',fontSize:14,radius:8,padding:6}}}))
 ]}};
}
