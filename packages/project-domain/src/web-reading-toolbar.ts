import {isWebLayoutComponentAppearance,type WebLayoutComponentAppearance,type WebLayoutComponentStyle,type WebLayoutVisualState} from './web-layout-component-appearance';
import {isWebLayoutComponentMotion,type WebLayoutMotionCue} from './web-layout-component-motion';
import {validateWebLayoutViewportRules,type WebLayoutViewportRule} from './web-layout-viewport-rules';
import {isWebReadingViewportRules} from './web-reading-viewport';
import type {JsonObject} from './types';

export const WEB_READING_TOOLBAR_TARGETS={shared:'快捷栏共用',menu:'阅读菜单',artwork:'欣赏画面'} as const;
export type WebReadingToolbarTarget=keyof typeof WEB_READING_TOOLBAR_TARGETS;
export const WEB_READING_TOOLBAR_STATES=['normal','hover','pressed','disabled'] as const;
export type WebReadingToolbarState=typeof WEB_READING_TOOLBAR_STATES[number];
export const WEB_READING_TOOLBAR_ICONS={default:'默认图标',none:'无图标',menu:'菜单',picture:'图片',book:'书页',spark:'星光',back:'返回'} as const;
export const WEB_READING_TOOLBAR_FLOWS={wrap:'自动换行',scroll:'横向滑动',column:'竖向排列'} as const;
export type WebReadingToolbarFlow=keyof typeof WEB_READING_TOOLBAR_FLOWS;
export interface WebReadingToolbarContent extends JsonObject {
 readonly label?:string;
 readonly icon?:keyof typeof WEB_READING_TOOLBAR_ICONS;
 readonly iconAssetId?:string;
 readonly display?:'both'|'icon'|'text';
}
export interface WebReadingToolbarFeedback extends JsonObject {
 readonly hover?:WebLayoutMotionCue;
 readonly click?:WebLayoutMotionCue;
}
export interface WebReadingToolbarButton extends JsonObject {
 readonly appearance?:WebLayoutComponentAppearance;
 readonly feedback?:WebReadingToolbarFeedback;
 readonly content?:WebReadingToolbarContent;
}
export type WebReadingToolbarButtons=Readonly<Partial<Record<WebReadingToolbarTarget,WebReadingToolbarButton>>>;
export interface WebReadingToolbarValues extends JsonObject {
 readonly buttons?:WebReadingToolbarButtons;
 readonly rules?:readonly WebLayoutViewportRule[];
}
export interface WebReadingToolbarPreset extends WebReadingToolbarValues {
 readonly id:string;
 readonly name:string;
}
export interface WebReadingToolbar extends WebReadingToolbarValues {
 readonly presets?:readonly WebReadingToolbarPreset[];
}
export const WEB_READING_TOOLBAR_PRESET_LIMIT=12;
export const webReadingToolbarPreviewId=(target:WebReadingToolbarTarget)=>'reading_toolbar:'+target;

const record=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==='object'&&!Array.isArray(value);
export function isWebReadingToolbarRules(value:unknown):value is readonly WebLayoutViewportRule[]{
 return validateWebLayoutViewportRules(value,patch=>Object.keys(patch).every(key=>key.startsWith('toolbar.')||key.startsWith('layout.secondary.')))
  &&value.every(rule=>{
   const {'toolbar.flow':flow,...other}=rule.patch;
   return (!Object.hasOwn(rule.patch,'toolbar.flow')||typeof flow==='string'&&Object.hasOwn(WEB_READING_TOOLBAR_FLOWS,flow))
    &&isWebReadingViewportRules([{...rule,patch:Object.keys(other).length?other:{'toolbar.gap':0}}]);
  });
}
function validContent(value:unknown):boolean{
 return record(value)&&Object.keys(value).length>0&&Object.entries(value).every(([key,field])=>{
  if(typeof field!=='string')return false;
  switch(key){
   case 'label':return !!field.trim()&&field.length<=28&&!/[\u0000-\u001f\u007f]/u.test(field);
   case 'icon':return Object.hasOwn(WEB_READING_TOOLBAR_ICONS,field);
   case 'iconAssetId':return /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/u.test(field);
   case 'display':return ['both','icon','text'].includes(field);
   default:return false;
  }
 });
}
function validValues(value:Record<string,unknown>):boolean{
 if(Object.hasOwn(value,'rules')&&!isWebReadingToolbarRules(value.rules))return false;
 if(!Object.hasOwn(value,'buttons'))return true;
 const buttons=value.buttons;
 return record(buttons)&&Object.keys(buttons).length>0&&Object.entries(buttons).every(([key,button])=>{
  if(!Object.hasOwn(WEB_READING_TOOLBAR_TARGETS,key)||!record(button)||!Object.keys(button).length
   ||Object.keys(button).some(field=>!['appearance','feedback','content'].includes(field)))return false;
  const {appearance,feedback,content}=button;
  return (!Object.hasOwn(button,'appearance')||isWebLayoutComponentAppearance(appearance,true)
   &&Object.keys(appearance).every(state=>WEB_READING_TOOLBAR_STATES.some(allowed=>state===allowed)))
   &&(!Object.hasOwn(button,'content')||key!=='shared'&&validContent(content))
   &&(!Object.hasOwn(button,'feedback')||record(feedback)&&Object.keys(feedback).length>0
    &&Object.keys(feedback).every(key=>key==='hover'||key==='click')&&isWebLayoutComponentMotion(feedback,true));
 });
}
export function isWebReadingToolbar(value:unknown):value is WebReadingToolbar{
 if(!record(value)||!Object.keys(value).length||Object.keys(value).some(key=>!['rules','buttons','presets'].includes(key))||!validValues(value))return false;
 if(!Object.hasOwn(value,'presets'))return true;
 const rows=value.presets;
 if(!Array.isArray(rows)||!rows.length||rows.length>WEB_READING_TOOLBAR_PRESET_LIMIT)return false;
 const ids=new Set<string>(),names=new Set<string>();
 return rows.every(row=>{
  if(!record(row)||typeof row.id!=='string'||!/^toolbar_[a-zA-Z0-9_-]{1,48}$/u.test(row.id)||ids.has(row.id)
   ||typeof row.name!=='string'||!row.name.trim()||row.name.length>48||names.has(row.name.trim().toLocaleLowerCase())
   ||Object.keys(row).some(key=>!['id','name','rules','buttons'].includes(key))
   ||(!Object.hasOwn(row,'rules')&&!Object.hasOwn(row,'buttons'))||!validValues(row))return false;
  ids.add(row.id);names.add(row.name.trim().toLocaleLowerCase());return true;
 });
}

export function resolveWebReadingToolbarButton(buttons:WebReadingToolbarButtons|undefined,target:WebReadingToolbarTarget):WebReadingToolbarButton{
 const shared=buttons?.shared;
 const own=target==='shared'?undefined:buttons?.[target];
 const appearance:WebLayoutComponentAppearance=Object.fromEntries(WEB_READING_TOOLBAR_STATES.flatMap(state=>{
  const base=shared?.appearance?.[state],local=own?.appearance?.[state];
  return base||local?[[state,{...base,...local}]]:[];
 }));
 const feedback={...shared?.feedback,...own?.feedback};
 return {...(Object.keys(appearance).length?{appearance}:{}),...(Object.keys(feedback).length?{feedback}:{}),...(own?.content?{content:own.content}:{})};
}

export function webReadingToolbarFontReferences(toolbar:WebReadingToolbar|undefined,includePresets=true):readonly string[]{
 const values=[toolbar?.buttons,...(includePresets?toolbar?.presets?.map(preset=>preset.buttons)??[]:[])];
 return [...new Set(values.flatMap(buttons=>Object.values(buttons??{}).flatMap(button=>WEB_READING_TOOLBAR_STATES.flatMap(state=>{
  const font=button.appearance?.[state]?.font;
  return typeof font==='string'&&font.startsWith('asset:')?[font.slice(6)]:[];
 }))))];
}

export function webReadingToolbarImageReferences(toolbar:WebReadingToolbar|undefined):readonly string[]{
 const values=[toolbar?.buttons,...(toolbar?.presets?.map(preset=>preset.buttons)??[])];
 return [...new Set(values.flatMap(buttons=>Object.values(buttons??{}).flatMap(button=>[
  button.content?.iconAssetId,...WEB_READING_TOOLBAR_STATES.map(state=>button.appearance?.[state]?.imageAssetId),
 ])).filter((id):id is string=>!!id))];
}

export function remapWebReadingToolbarReferences(toolbar:WebReadingToolbar,map:(id:string)=>string):WebReadingToolbar{
 const remap=(buttons:WebReadingToolbarButtons):WebReadingToolbarButtons=>Object.fromEntries(Object.entries(buttons).flatMap(([target,button])=>{
  const {content,appearance,feedback}=button;
  const {iconAssetId,...text}=content??{};
  const icon=iconAssetId?map(iconAssetId):'';
  const mappedContent={...text,...(icon?{iconAssetId:icon}:iconAssetId&&!text.icon?{icon:'default' as const}:{})};
  const mappedAppearance=appearance?Object.fromEntries(WEB_READING_TOOLBAR_STATES.flatMap<[WebReadingToolbarState,WebLayoutComponentStyle]>(state=>{
   const style=button.appearance?.[state];
   if(!style)return [];
   const usesAsset=style.font?.startsWith('asset:');
   const font=usesAsset?map(style.font!.slice(6)):'';
   return [[state,{...style,...(usesAsset?{font:font?`asset:${font}`:'sans'}:{}),
    ...(style.imageAssetId?{imageAssetId:map(style.imageAssetId)}:{})}]];
  })):undefined;
  const mapped={...(Object.keys(mappedContent).length?{content:mappedContent}:{}),...(mappedAppearance?{appearance:mappedAppearance}:{}),...(feedback?{feedback}:{})};
  return Object.keys(mapped).length?[[target,mapped]]:[];
 }));
 const mapValues=<T extends WebReadingToolbarValues>(value:T):T=>{
  const {buttons,...rest}=value;
  const mapped=buttons?remap(buttons):{};
  return {...rest,...(Object.keys(mapped).length?{buttons:mapped}:{})} as T;
 };
 const {presets,...values}=mapValues(toolbar);
 const mappedPresets=presets?.map(mapValues).filter(preset=>preset.buttons||preset.rules);
 return {...values,...(mappedPresets?.length?{presets:mappedPresets}:{})};
}

export const webReadingToolbarState=(state:WebLayoutVisualState):WebReadingToolbarState=>state==='selected'?'normal':state;
