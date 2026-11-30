import type {JsonObject} from './types';

export const WEB_LAYOUT_ARRANGEMENT_KINDS={align:'对齐',distribute:'等距分布',stack:'固定间距排列',grid:'网格排列',move:'整体移动',scale:'整体缩放',size:'统一尺寸'} as const;
export type WebLayoutArrangementKind=keyof typeof WEB_LAYOUT_ARRANGEMENT_KINDS;
export type WebLayoutArrangementDevice='desktop'|'mobile';
export interface WebLayoutArrangementStep extends JsonObject {
 id:string;name:string;enabled:boolean;ids:readonly string[];device:WebLayoutArrangementDevice;kind:WebLayoutArrangementKind;
 reference:'selection'|'stage'|'key';keyId:string;align:'left'|'center'|'right'|'top'|'middle'|'bottom';axis:'horizontal'|'vertical';order:'visual'|'selection'|'layers';
 unit:'percent'|'px';gap:number;rowGap:number;columns:number;cross:'keep'|'start'|'center'|'end';dx:number;dy:number;scale:number;size:boolean;
 pivot:'top-left'|'top-center'|'top-right'|'middle-left'|'middle-center'|'middle-right'|'bottom-left'|'bottom-center'|'bottom-right';width:number|null;height:number|null;boundary:'stop'|'shift';
}
export interface WebLayoutArrangementMember extends JsonObject {readonly id:string;readonly name:string;readonly kind:'text'|'image'|'button'|'meter';}
/** Parameter recipes contain roles, never another page's authored content or actual component IDs. */
export interface WebLayoutArrangementPreset extends JsonObject {readonly schemaVersion:1;readonly id:string;readonly name:string;readonly members:readonly WebLayoutArrangementMember[];readonly steps:readonly WebLayoutArrangementStep[];}
export const WEB_LAYOUT_ARRANGEMENT_LIMIT=32;
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const keys=(v:Record<string,unknown>,expected:string)=>Object.keys(v).sort().join(',')===expected.split(',').sort().join(',');
const text=(v:unknown,max:number)=>typeof v==='string'&&!!v.trim()&&v.length<=max;
const integer=(v:unknown,min:number,max:number)=>typeof v==='number'&&Number.isInteger(v)&&v>=min&&v<=max;
const one=(v:unknown,values:readonly string[])=>typeof v==='string'&&values.includes(v);
export function isWebLayoutArrangementStep(v:unknown):v is WebLayoutArrangementStep {
 if(!object(v)||!keys(v,'id,name,enabled,ids,device,kind,reference,keyId,align,axis,order,unit,gap,rowGap,columns,cross,dx,dy,scale,size,pivot,width,height,boundary'))return false;
 return text(v.id,64)&&text(v.name,60)&&typeof v.enabled==='boolean'&&Array.isArray(v.ids)&&v.ids.length>0&&v.ids.length<=24&&v.ids.every(id=>text(id,64))&&new Set(v.ids).size===v.ids.length&&one(v.device,['desktop','mobile'])&&typeof v.kind==='string'&&Object.hasOwn(WEB_LAYOUT_ARRANGEMENT_KINDS,v.kind)&&one(v.reference,['selection','stage','key'])&&typeof v.keyId==='string'&&v.keyId.length<=64&&one(v.align,['left','center','right','top','middle','bottom'])&&one(v.axis,['horizontal','vertical'])&&one(v.order,['visual','selection','layers'])&&one(v.unit,['percent','px'])&&integer(v.gap,0,v.unit==='percent'?50:2000)&&integer(v.rowGap,0,v.unit==='percent'?50:2000)&&integer(v.columns,1,6)&&one(v.cross,['keep','start','center','end'])&&integer(v.dx,-10000,10000)&&integer(v.dy,-10000,10000)&&integer(v.scale,10,300)&&typeof v.size==='boolean'&&one(v.pivot,['top-left','top-center','top-right','middle-left','middle-center','middle-right','bottom-left','bottom-center','bottom-right'])&&(v.width===null||integer(v.width,12,100))&&(v.height===null||integer(v.height,8,90))&&one(v.boundary,['stop','shift']);
}
export function isWebLayoutArrangementPreset(v:unknown):v is WebLayoutArrangementPreset {
 if(!object(v)||!keys(v,'schemaVersion,id,name,members,steps')||v.schemaVersion!==1||typeof v.id!=='string'||!/^arrangement_[A-Za-z0-9_-]{1,48}$/u.test(v.id)||!text(v.name,60)||!Array.isArray(v.members)||!v.members.length||v.members.length>24||!Array.isArray(v.steps)||!v.steps.length||v.steps.length>24)return false;
 if(!v.members.every(m=>object(m)&&keys(m,'id,name,kind')&&typeof m.id==='string'&&/^slot_[1-9][0-9]?$/u.test(m.id)&&text(m.name,80)&&one(m.kind,['text','image','button','meter']))||new Set(v.members.map(m=>m.id)).size!==v.members.length||!v.steps.every(isWebLayoutArrangementStep)||new Set(v.steps.map(s=>s.id)).size!==v.steps.length)return false;
 const members=new Set(v.members.map(m=>m.id)),used=new Set<string>();
 for(const step of v.steps){for(const id of step.ids){if(!members.has(id))return false;used.add(id);}if(step.keyId){if(!members.has(step.keyId))return false;if(step.reference==='key')used.add(step.keyId);}if(step.reference==='key'&&!step.keyId)return false;}
 return used.size===members.size;
}
export function isWebLayoutArrangementPresets(v:unknown):v is readonly WebLayoutArrangementPreset[]{return Array.isArray(v)&&v.length<=WEB_LAYOUT_ARRANGEMENT_LIMIT&&v.every(isWebLayoutArrangementPreset)&&new Set(v.map(p=>p.id)).size===v.length&&new Set(v.map(p=>p.name.trim().toLocaleLowerCase())).size===v.length;}
