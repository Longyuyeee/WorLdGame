import type {JsonObject} from './types';
import type {WebPlayerSkin} from './web-player-skin';
import {isWebReadingObject,isWebReadingMotionTiming,isWebReadingNativeMotion} from './web-player-reading-objects';
import {resolveWebReadingEnsembleMotion} from './web-reading-ensembles';
import {isWebLayoutComponentStyle,type WebLayoutComponentStyle} from './web-layout-component-appearance';
import {defaultWebPlayerLayout,defaultWebLayoutPair,isWebLayoutBox,WEB_LAYOUT_COMPONENT_LIMIT,type WebLayoutPair,type WebLayoutBox} from './web-player-layout';
import {remapWebReadingRevealFonts,webReadingRevealFontReferences} from './web-reading-part-fonts';
export const WEB_READING_DEVICES=['desktop','mobile'] as const;
export type WebReadingDevice=typeof WEB_READING_DEVICES[number];
export const WEB_READING_DEVICE_PARTS={
 'text:appearance':'正文字体与外观','dialogue:appearance':'对白窗体外观','name:appearance':'姓名字体与外观','indicator:appearance':'继续提示外观',
 'text:reveal':'出字与节奏','text:typography':'描边与阴影','text:emphasis':'重点词规则','text:textMotion':'连续文字动效','text:textEntrance':'正文整段入场',
 'dialogue:entrance':'窗体入场','dialogue:emphasis':'窗体反馈','dialogue:exit':'窗体退出','dialogue:timing':'窗体触发规则',
 'name:entrance':'姓名入场','name:emphasis':'姓名反馈','name:exit':'姓名退出','name:timing':'姓名触发规则',
 'indicator:entrance':'提示入场','indicator:emphasis':'提示反馈','indicator:exit':'提示退出','indicator:timing':'提示触发规则',layout:'阅读布局'
} as const;
export type WebReadingDevicePart=keyof typeof WEB_READING_DEVICE_PARTS;
export const WEB_READING_DEVICE_APPEARANCE_FIELDS=['font','fontSize','fontWeight','color','background','borderColor','radius','padding','borderWidth','opacity','align'] as const;
export type WebReadingDeviceAppearanceField=typeof WEB_READING_DEVICE_APPEARANCE_FIELDS[number];
/** false explicitly follows the shared part, including through a more specific line/speaker layer. */
export type WebReadingDevicePatch=Readonly<Partial<Record<WebReadingDevicePart,JsonObject|readonly JsonObject[]|null|false>>>;
export type WebReadingDevices=Readonly<Partial<Record<WebReadingDevice,WebReadingDevicePatch>>>;
export interface WebReadingDeviceComponent extends JsonObject {readonly box?:WebLayoutBox;readonly visible?:boolean;readonly locked?:boolean;}
export interface WebReadingDeviceLayout extends JsonObject {readonly enabled:boolean;readonly inset:number;readonly primary:WebLayoutPair['primary'];readonly secondary:WebLayoutPair['secondary'];readonly components?:Readonly<Record<string,WebReadingDeviceComponent>>;}
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
export function isWebReadingDevices(value:unknown):value is WebReadingDevices {
 if(!object(value)||!Object.keys(value).length||Object.keys(value).some(k=>!WEB_READING_DEVICES.includes(k as WebReadingDevice))||JSON.stringify(value).length>256000)return false;
 return Object.values(value).every(row=>object(row)&&Object.keys(row).length>0&&Object.entries(row).every(([id,v])=>{
  if(!Object.hasOwn(WEB_READING_DEVICE_PARTS,id))return false;if(v===false||v===null)return true;
  if(id==='layout')return object(v)&&Object.keys(v).sort().join()===(Object.hasOwn(v,'components')?'components,enabled,inset,primary,secondary':'enabled,inset,primary,secondary')&&typeof v.enabled==='boolean'&&Number.isInteger(v.inset)&&Number(v.inset)>=12&&Number(v.inset)<=40&&isWebLayoutBox(v.primary)&&isWebLayoutBox(v.secondary)&&(!Object.hasOwn(v,'components')||object(v.components)&&Object.keys(v.components).length<=WEB_LAYOUT_COMPONENT_LIMIT&&Object.entries(v.components).every(([key,c])=>/^layout_[a-zA-Z0-9_-]{1,48}$/u.test(key)&&object(c)&&Object.keys(c).length>0&&Object.keys(c).every(k=>['box','visible','locked'].includes(k))&&(!Object.hasOwn(c,'box')||isWebLayoutBox(c.box))&&(!Object.hasOwn(c,'visible')||typeof c.visible==='boolean')&&(!Object.hasOwn(c,'locked')||typeof c.locked==='boolean')));
  const [target,field]=id.split(':');if(field==='appearance')return object(v)&&Object.keys(v).length>0&&Object.keys(v).every(k=>WEB_READING_DEVICE_APPEARANCE_FIELDS.includes(k as WebReadingDeviceAppearanceField))&&isWebLayoutComponentStyle(Object.fromEntries(Object.entries(v).filter(([,x])=>x!==null&&x!==false)));
  if(target==='text')return isWebReadingObject({[field!]:v},'text');if(field==='timing')return isWebReadingMotionTiming(v);return isWebReadingNativeMotion({[field!]:v});
 }));
}
/** Sparse appearance properties merge independently; explicit shared markers replace earlier overrides. */
export function mergeWebReadingDevices(base:WebReadingDevices|undefined,patch:WebReadingDevices|undefined):WebReadingDevices|undefined {
 if(!patch)return base;
 const result={...base};
 for(const device of WEB_READING_DEVICES){
  const update=patch[device];
  if(!update)continue;
  const row={...base?.[device]};
  for(const [id,value] of Object.entries(update) as [WebReadingDevicePart,Exclude<WebReadingDevicePatch[WebReadingDevicePart],undefined>][]){
   const old=row[id];
   if(id.endsWith(':appearance')&&object(value)){
    const inherited=old===null?Object.fromEntries(WEB_READING_DEVICE_APPEARANCE_FIELDS.map(key=>[key,null])):object(old)?old:{};
    row[id]={...inherited,...structuredClone(value)};
   }else row[id]=structuredClone(value);
  }
  result[device]=row;
 }
 return result;
}
export function webReadingDeviceLayout(skin:WebPlayerSkin,device:WebReadingDevice,includeComponents=false):WebReadingDeviceLayout {const page=(skin.layout??defaultWebPlayerLayout()).reading,pair=device==='mobile'?page.mobile??defaultWebLayoutPair('reading',true):page.desktop;return {enabled:page.enabled,inset:page.inset,...pair,...(includeComponents&&page.components.length?{components:Object.fromEntries(page.components.map(c=>[c.id,{box:device==='mobile'?c.mobile??c.desktop:c.desktop,visible:!c.hidden&&(!c.visibility||c.visibility==='all'||c.visibility===device),locked:!!c.locked}]))}:{})};}
export function webReadingDevicePartValue(skin:WebPlayerSkin,id:WebReadingDevicePart,device:WebReadingDevice):unknown {
 if(id==='layout')return webReadingDeviceLayout(skin,device,true);const [target,field]=id.split(':'),o=skin.readingObjects?.[target as 'text'];return field==='appearance'?o?.appearance?.normal:target==='text'?o?.[field as 'reveal']:field==='timing'?o?.motionTiming:resolveWebReadingEnsembleMotion(skin,target as 'dialogue')[field as 'entrance'];
}
export function resolveWebReadingDeviceSkin(skin:WebPlayerSkin,device:WebReadingDevice):WebPlayerSkin {
 const row=skin.readingDevices?.[device];if(!row)return skin;let next=skin;const objects={...skin.readingObjects};for(const [id,value] of Object.entries(row)){if(value===false)continue;if(id==='layout'){if(value===null)continue;const layout=next.layout??defaultWebPlayerLayout(),v=value as WebReadingDeviceLayout;next={...next,layout:{...layout,reading:{...layout.reading,enabled:v.enabled,inset:v.inset,[device]:{primary:v.primary,secondary:v.secondary},components:layout.reading.components.map(c=>{const patch=v.components?.[c.id];return patch?{...c,...(patch.box?{[device]:patch.box}:{}),...(patch.locked===undefined?{}:{locked:patch.locked}),...(patch.visible===undefined?{}:{hidden:!patch.visible,visibility:'all' as const})}:c;})}}};continue;}
  const [target,field]=id.split(':'),key=target as 'text',o={...objects[key]};if(field==='appearance'){const {normal:_normal,...states}=o.appearance??{};if(value===null)o.appearance=states;else{const normal:Record<string,unknown>={...o.appearance?.normal};for(const [k,v] of Object.entries(value)){if(v===false)continue;else if(v===null)delete normal[k];else normal[k]=v;}o.appearance={...states,normal:normal as WebLayoutComponentStyle};}}
  else if(target==='text'){if(value===null)delete (o as Record<string,unknown>)[field!];else (o as Record<string,unknown>)[field!]=structuredClone(value);}
  else if(field==='timing'){if(value===null)delete o.motionTiming;else o.motionTiming=value as NonNullable<typeof o.motionTiming>;}
  else{const motion={...resolveWebReadingEnsembleMotion({...skin,readingObjects:objects},target as 'dialogue')};if(value===null)delete (motion as Record<string,unknown>)[field!];else (motion as Record<string,unknown>)[field!]=structuredClone(value);o.motion=motion;}objects[key]=o;
 }return {...next,readingObjects:objects};
}
export function webReadingDeviceFontReferences(devices:WebReadingDevices|undefined):readonly string[]{return [...new Set(Object.values(devices??{}).flatMap(row=>Object.entries(row).flatMap(([id,value])=>{if(id.endsWith(':appearance')&&object(value)&&typeof value.font==='string'&&value.font.startsWith('asset:'))return [value.font.slice(6)];return id==='text:reveal'&&value&&typeof value==='object'?webReadingRevealFontReferences(value as Parameters<typeof webReadingRevealFontReferences>[0]):[];})))];}
export function remapWebReadingDevices(devices:WebReadingDevices,map:(id:string)=>string):WebReadingDevices {return Object.fromEntries(Object.entries(devices).map(([device,row])=>[device,Object.fromEntries(Object.entries(row).map(([id,value])=>{if(id.endsWith(':appearance')&&object(value)&&typeof value.font==='string'&&value.font.startsWith('asset:')){const font=map(value.font.slice(6));return [id,{...value,font:font?`asset:${font}`:'sans'}];}return [id,id==='text:reveal'&&value&&typeof value==='object'?remapWebReadingRevealFonts(value as Parameters<typeof remapWebReadingRevealFonts>[0],map):value];}))]));}
export function selectWebReadingDevices(devices:WebReadingDevices|undefined,keys:readonly string[],phases:readonly string[],text:readonly string[],looks:readonly string[],timing:boolean,layout=true):WebReadingDevices|undefined {
 const result=Object.fromEntries(WEB_READING_DEVICES.flatMap(device=>{const row=Object.fromEntries(Object.entries(devices?.[device]??{}).filter(([id])=>{if(id==='layout')return layout;const [target,part]=id.split(':');return part==='appearance'?looks.includes(target!):target==='text'?text.includes(part!):keys.includes(target!)&&(part==='timing'?timing:phases.includes(part!));}));return Object.keys(row).length?[[device,structuredClone(row)]]:[];}));if(!Object.keys(result).length)return;if(!isWebReadingDevices(result))throw Error('所选设备搭配无效。');return result;
}
