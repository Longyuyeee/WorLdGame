import type {JsonObject} from './types';
import type {WebCustomPageList} from './web-custom-page-lists';
import {isCustomCardCanvas,isCustomCardPartId,resolveCustomCardFieldReferences,type CustomCardCanvas,type CustomCardCanvasPart} from './web-custom-card-canvas';
import type {CustomListField} from './web-custom-list-fields';

export const CUSTOM_LIST_PARTS={title:'标题',description:'摘要',category:'分类',status:'状态'} as const;
export type CustomListPart=keyof typeof CUSTOM_LIST_PARTS;
export const CUSTOM_LIST_CARD_LAYOUTS={'image-left':'左图右文','image-right':'右图左文','image-top':'上图下文','image-background':'图片背景','text':'纯文字'} as const;
export interface CustomListPartStyle extends JsonObject {
 readonly fontSize:number;readonly color:string;readonly background:string;
 readonly weight:'inherit'|'normal'|'bold';readonly lines:number;
}
export interface CustomListCardStyle extends JsonObject {
 readonly canvas?:CustomCardCanvas;
 readonly layout:keyof typeof CUSTOM_LIST_CARD_LAYOUTS;readonly imageWidth:number;readonly imageHeight:number;
 readonly imageRadius:number;readonly imageFit:'cover'|'contain';readonly imageFallback:boolean;readonly overlay:number;
 readonly gap:number;readonly align:'left'|'center'|'right';readonly vertical:'start'|'center'|'end';
 readonly order:readonly CustomListPart[];
 readonly parts:{readonly title:CustomListPartStyle;readonly description:CustomListPartStyle;readonly category:CustomListPartStyle;readonly status:CustomListPartStyle};
}
export interface CustomListCardLayout extends JsonObject {readonly desktop:CustomListCardStyle;readonly mobile:CustomListCardStyle|null;}
export interface CustomListPresentation extends JsonObject {
 readonly expandSummaryOnMobile?:boolean;
 readonly card:CustomListCardLayout;
 readonly labels:{readonly read:string;readonly unread:string;readonly detail:string;readonly select:string;};
 readonly toolbar:{readonly background:string;readonly color:string;readonly border:string;readonly accent:string;readonly radius:number;readonly fontSize:number;};
}
export interface CustomListStylePreset extends JsonObject {readonly id:string;readonly name:string;readonly itemHeight:number;readonly presentation:CustomListPresentation;readonly fragmentParts?:readonly CustomCardCanvasPart[];readonly fragmentDevice?:'desktop'|'mobile';}
export const CUSTOM_LIST_STYLE_LIMIT=24;
export function defaultCustomListCardStyle():CustomListCardStyle {
 const part=(fontSize:number,lines:number,color=''):CustomListPartStyle=>({fontSize,lines,color,background:'',weight:'inherit'});
 return {layout:'image-left',imageWidth:24,imageHeight:100,imageRadius:12,imageFit:'cover',imageFallback:true,overlay:55,gap:12,align:'left',vertical:'center',order:['category','title','description','status'],parts:{title:{...part(0,2),weight:'bold'},description:part(0,2),category:{...part(11,1,'#7042a4'),background:'#eee5ff'},status:part(10,1)}};
}
export function defaultCustomListPresentation():CustomListPresentation {
 return {card:{desktop:defaultCustomListCardStyle(),mobile:null},labels:{read:'已读',unread:'未读',detail:'查看详情 →',select:'点击选择'},toolbar:{background:'#ffffff',color:'#342c48',border:'#cfc6df',accent:'#7042b0',radius:10,fontSize:13}};
}
export function customListPresentationStart(layout:CustomListCardStyle['layout']):CustomListPresentation {
 const base=defaultCustomListPresentation();
 const card:CustomListCardStyle={...base.card.desktop,layout,...(layout==='image-background'?{overlay:65,parts:{...base.card.desktop.parts,title:{...base.card.desktop.parts.title,color:'#ffffff'},description:{...base.card.desktop.parts.description,color:'#eee9ff'},status:{...base.card.desktop.parts.status,color:'#e8dfff'}}}:{}),...(layout==='image-top'?{imageHeight:86,gap:8,vertical:'start' as const}:{}),...(layout==='text'?{gap:8,align:'left' as const}:{} )};
 return {...base,card:{desktop:card,mobile:null}};
}
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const keys=(v:Record<string,unknown>,names:readonly string[])=>Object.keys(v).sort().join(',')===[...names].sort().join(',');
const integer=(v:unknown,min:number,max:number)=>typeof v==='number'&&Number.isInteger(v)&&v>=min&&v<=max;
const color=(v:unknown,empty=false)=>typeof v==='string'&&(empty&&v===''||/^#[a-f0-9]{6}$/iu.test(v));
const label=(v:unknown,max:number)=>typeof v==='string'&&!!v.trim()&&v===v.trim()&&v.length<=max;
export function isCustomListCardStyle(v:unknown):v is CustomListCardStyle {
 if(!object(v)||!keys(v,['layout','imageWidth','imageHeight','imageRadius','imageFit','imageFallback','overlay','gap','align','vertical','order','parts',...(Object.hasOwn(v,'canvas')?['canvas']:[])])||Object.hasOwn(v,'canvas')&&!isCustomCardCanvas(v.canvas))return false;
 return typeof v.layout==='string'&&Object.hasOwn(CUSTOM_LIST_CARD_LAYOUTS,v.layout)&&integer(v.imageWidth,10,65)&&integer(v.imageHeight,32,240)&&integer(v.imageRadius,0,80)&&['cover','contain'].includes(String(v.imageFit))&&typeof v.imageFallback==='boolean'&&integer(v.overlay,0,95)&&integer(v.gap,0,32)&&['left','center','right'].includes(String(v.align))&&['start','center','end'].includes(String(v.vertical))&&
 Array.isArray(v.order)&&v.order.length<=4&&new Set(v.order).size===v.order.length&&v.order.every(key=>typeof key==='string'&&Object.hasOwn(CUSTOM_LIST_PARTS,key))&&object(v.parts)&&keys(v.parts,Object.keys(CUSTOM_LIST_PARTS))&&Object.values(v.parts).every(part=>object(part)&&keys(part,['fontSize','color','background','weight','lines'])&&integer(part.fontSize,0,48)&&color(part.color,true)&&color(part.background,true)&&['inherit','normal','bold'].includes(String(part.weight))&&integer(part.lines,1,6));
}
export function isCustomListCardLayout(v:unknown):v is CustomListCardLayout {return object(v)&&keys(v,['desktop','mobile'])&&isCustomListCardStyle(v.desktop)&&(v.mobile===null||isCustomListCardStyle(v.mobile));}
export function isCustomListPresentation(v:unknown):v is CustomListPresentation {
 if(!object(v)||!keys(v,['card','labels','toolbar',...(Object.hasOwn(v,'expandSummaryOnMobile')?['expandSummaryOnMobile']:[])])||Object.hasOwn(v,'expandSummaryOnMobile')&&typeof v.expandSummaryOnMobile!=='boolean'||!isCustomListCardLayout(v.card)||!object(v.labels)||!keys(v.labels,['read','unread','detail','select'])||!Object.values(v.labels).every(v=>label(v,40))||!object(v.toolbar)||!keys(v.toolbar,['background','color','border','accent','radius','fontSize']))return false;
 const toolbar=v.toolbar;
 return ['background','color','border','accent'].every(k=>color(toolbar[k]))&&integer(toolbar.radius,0,40)&&integer(toolbar.fontSize,10,24);
}
export function isCustomListStylePresets(v:unknown):v is readonly CustomListStylePreset[] {
 if(!Array.isArray(v)||v.length>CUSTOM_LIST_STYLE_LIMIT||new Set(v.map(p=>p?.id)).size!==v.length||new Set(v.map(p=>typeof p?.name==='string'?p.name.toLocaleLowerCase():p?.name)).size!==v.length)return false;
 return v.every(p=>{
  if(!object(p)||!keys(p,['id','name','itemHeight','presentation',...(Object.hasOwn(p,'fragmentParts')?['fragmentParts','fragmentDevice']:[])])||typeof p.id!=='string'||!/^list_style_[A-Za-z0-9_-]{1,36}$/u.test(p.id)||!label(p.name,60)||!integer(p.itemHeight,72,400)||!isCustomListPresentation(p.presentation))return false;
  if(!Object.hasOwn(p,'fragmentParts'))return true;const style=p.fragmentDevice==='mobile'?p.presentation.card.mobile??p.presentation.card.desktop:p.presentation.card.desktop;
  return ['desktop','mobile'].includes(String(p.fragmentDevice))&&Array.isArray(p.fragmentParts)&&p.fragmentParts.length>=1&&p.fragmentParts.length<=14&&new Set(p.fragmentParts).size===p.fragmentParts.length&&style.canvas?.enabled===true&&p.fragmentParts.every(id=>isCustomCardPartId(id)&&style.canvas!.order.includes(id));
 });
}
export function captureCustomListStyle(presets:readonly CustomListStylePreset[],name:string,presentation:CustomListPresentation,itemHeight:number,fields?:readonly CustomListField[]):readonly CustomListStylePreset[] {
 const id=Array.from({length:CUSTOM_LIST_STYLE_LIMIT+1},(_,i)=>`list_style_${i+1}`).find(id=>!presets.some(p=>p.id===id));
 const refresh=(s:CustomListCardStyle):CustomListCardStyle=>!fields||!s.canvas?.fieldParts? s:{...s,canvas:{...s.canvas,fieldParts:s.canvas.fieldParts.map(p=>{const field=fields.find(f=>f.id===p.fieldId);return field?{...p,fieldLabel:field.label,fieldType:field.type}:p;})}},snapshot={...presentation,card:{desktop:refresh(presentation.card.desktop),mobile:presentation.card.mobile?refresh(presentation.card.mobile):null}};
 const next=[...presets,{id:id??'',name:name.trim(),presentation:structuredClone(snapshot),itemHeight}];
 if(!isCustomListStylePresets(next))throw Error('样式名称需唯一且不超过60字，参数需有效；最多保存24套。');
 return next;
}
/** Content, actions, variables, page links and container geometry remain independently authored. */
export function applyCustomListStyle(list:WebCustomPageList,preset:CustomListStylePreset,clearOverrides=false):WebCustomPageList {
 if(!isCustomListStylePresets([preset])||preset.fragmentParts)throw Error('请选择整套列表样式；部件片段请在自由部件画布中局部采用。');
 const copy=structuredClone(preset.presentation),resolve=(style:CustomListCardStyle):CustomListCardStyle=>style.canvas?.fieldParts?.length?{...style,canvas:resolveCustomCardFieldReferences(style.canvas,list.fields?.definitions??[])}:style;
 return {...list,presentation:{...copy,card:{desktop:resolve(copy.card.desktop),mobile:copy.card.mobile?resolve(copy.card.mobile):null}},itemHeight:preset.itemHeight,items:clearOverrides?list.items.map(item=>{const {cardLayout:_layout,...rest}=item;return rest;}):list.items};
}
