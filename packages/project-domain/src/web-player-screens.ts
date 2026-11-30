import type { JsonObject } from "./types";
import {isWebNativeContent,webNativeContentEditable,mapNativeContent,nativeContentBase,nativeContentValues,WEB_NATIVE_CONTENT_LABELS,WEB_NATIVE_CONTENT_STATES,type WebNativeContent,type WebNativeContentScope,type WebNativeContentState} from './web-native-content';
import {isWebLayoutComponentAppearance,type WebLayoutComponentAppearance,type WebLayoutComponentStyle,type WebLayoutVisualState} from './web-layout-component-appearance';

export const WEB_PLAYER_SCREEN_LABELS = { menu: "阅读菜单", save: "存读档", history: "剧情历史", preferences: "玩家设置", additional: "附加内容", credits: "制作名单", ending: "结局画面" } as const;
export type WebPlayerScreenId = keyof typeof WEB_PLAYER_SCREEN_LABELS;
export const WEB_NATIVE_REGION_SURFACES=['menu','save','history','preferences','additional','credits','ending','gallery','music','replay','endings'] as const;
export type WebNativeRegionSurface=typeof WEB_NATIVE_REGION_SURFACES[number];
export interface WebNativeRegions extends JsonObject {readonly primary?:WebLayoutComponentStyle;readonly secondary?:WebLayoutComponentStyle;readonly mobile?:{readonly primary?:WebLayoutComponentStyle;readonly secondary?:WebLayoutComponentStyle};}
export interface WebPlayerScreenPanel extends JsonObject {
  readonly width: number;
  readonly radius: number;
  readonly padding: number;
  readonly opacity: number;
  readonly fontSize: number;
  readonly placement: "center" | "right";
  readonly motion: "none" | "fade" | "rise";
}
export const WEB_NATIVE_PART_LABELS={button:'功能按钮',return:'标题与返回按钮',card:'内容卡片与设置分组',input:'输入框与选择框',text:'标题与正文'} as const;
export type WebNativePart=keyof typeof WEB_NATIVE_PART_LABELS;
export const WEB_NATIVE_LAYOUT_NUMBERS={
 order:{label:'内容顺序',min:-256,max:256,fallback:0,unit:'序号'},
 width:{label:'宽度',min:12,max:100,fallback:100,unit:'%'},minHeight:{label:'最小高度',min:0,max:800,fallback:0,unit:'px'},gap:{label:'内容间隔',min:0,max:80,fallback:0,unit:'px'},marginBlock:{label:'上下外间距',min:0,max:80,fallback:0,unit:'px'},
 rowGap:{label:'行间隔',min:0,max:80,fallback:0,unit:'px'},columnGap:{label:'列间隔',min:0,max:80,fallback:0,unit:'px'},
 paddingTop:{label:'上内边距',min:0,max:80,fallback:0,unit:'px'},paddingRight:{label:'右内边距',min:0,max:80,fallback:0,unit:'px'},paddingBottom:{label:'下内边距',min:0,max:80,fallback:0,unit:'px'},paddingLeft:{label:'左内边距',min:0,max:80,fallback:0,unit:'px'},
 marginTop:{label:'上外边距',min:-80,max:80,fallback:0,unit:'px'},marginRight:{label:'右外边距',min:-80,max:80,fallback:0,unit:'px'},marginBottom:{label:'下外边距',min:-80,max:80,fallback:0,unit:'px'},marginLeft:{label:'左外边距',min:-80,max:80,fallback:0,unit:'px'}
} as const;
export const WEB_NATIVE_LAYOUT_CHOICES={
 visibility:{label:'对象显示',container:false,values:{visible:'显示',hidden:'隐藏并收起空间'}},
 direction:{label:'内部排列',container:true,values:{row:'横向排列',column:'纵向排列','row-reverse':'反向横排','column-reverse':'反向纵排'}},
 flexWrap:{label:'内容换行',container:true,values:{nowrap:'不换行',wrap:'自动换行','wrap-reverse':'反向换行'}},
 alignItems:{label:'内部对齐',container:true,values:{'flex-start':'靠起始端',center:'居中','flex-end':'靠末端',stretch:'拉伸填满'}},
 justifyContent:{label:'内容分布',container:true,values:{'flex-start':'靠起始端',center:'居中','flex-end':'靠末端','space-between':'两端对齐','space-around':'两侧均分','space-evenly':'等距分布'}},
 alignSelf:{label:'在所属对象中的对齐',container:false,values:{auto:'跟随所属对象','flex-start':'靠起始端',center:'居中','flex-end':'靠末端',stretch:'拉伸填满'}},
 textWrap:{label:'文字换行',container:false,values:{wrap:'自动换行',nowrap:'保持单行',preserve:'保留手动换行'}}
} as const;
export type WebNativeLayoutNumberField=keyof typeof WEB_NATIVE_LAYOUT_NUMBERS;
export type WebNativeLayoutChoiceField=keyof typeof WEB_NATIVE_LAYOUT_CHOICES;
export interface WebNativePartLayout extends JsonObject {
 readonly order?:number;readonly visibility?:'visible'|'hidden';
 readonly width?:number;readonly minHeight?:number;readonly gap?:number;readonly marginBlock?:number;readonly rowGap?:number;readonly columnGap?:number;
 readonly paddingTop?:number;readonly paddingRight?:number;readonly paddingBottom?:number;readonly paddingLeft?:number;readonly marginTop?:number;readonly marginRight?:number;readonly marginBottom?:number;readonly marginLeft?:number;
 readonly direction?:'row'|'column'|'row-reverse'|'column-reverse';readonly flexWrap?:'nowrap'|'wrap'|'wrap-reverse';readonly alignItems?:'flex-start'|'center'|'flex-end'|'stretch';readonly justifyContent?:'flex-start'|'center'|'flex-end'|'space-between'|'space-around'|'space-evenly';readonly alignSelf?:'auto'|'flex-start'|'center'|'flex-end'|'stretch';readonly textWrap?:'wrap'|'nowrap'|'preserve';
}
/** Same-layer independent axes win; a more specific shorthand replaces older layer axes. */
export function mergeWebNativeLayouts(...layers:readonly (WebNativePartLayout|undefined)[]):WebNativePartLayout {
 const result:Record<string,unknown>={};for(const layer of layers){if(!layer)continue;if(layer.gap!==undefined){delete result.rowGap;delete result.columnGap;}if(layer.marginBlock!==undefined){delete result.marginTop;delete result.marginBottom;}Object.assign(result,layer);}return result as WebNativePartLayout;
}
export function webNativeLayoutNumber(layout:WebNativePartLayout,field:WebNativeLayoutNumberField,padding=0):number {
 const own=layout[field];if(typeof own==='number')return own;if(field==='rowGap'||field==='columnGap')return layout.gap??0;if(field==='marginTop'||field==='marginBottom')return layout.marginBlock??0;if(field.startsWith('padding'))return padding;return WEB_NATIVE_LAYOUT_NUMBERS[field].fallback;
}
export interface WebNativePartAppearance extends JsonObject {readonly content?:WebNativeContent;readonly mobileContent?:WebNativeContent;readonly layout?:WebNativePartLayout;readonly mobileLayout?:WebNativePartLayout;readonly common?:WebLayoutComponentAppearance;readonly mobile?:WebLayoutComponentAppearance;}
export interface WebNativeObjectAppearance extends WebNativePartAppearance {readonly part:WebNativePart;readonly label:string;}
export interface WebNativeObjectDescriptor {readonly id:string;readonly part:WebNativePart;readonly label:string;readonly parentId?:string|undefined;readonly orderGroup?:string|undefined;readonly defaultOrder?:number|undefined;readonly hidden?:boolean|undefined;readonly nativeText?:string|undefined;readonly contentState?:WebNativeContentState|undefined;readonly contentSources?:Readonly<Partial<Record<WebNativeContentState,string>>>|undefined;}
export interface WebNativeObjectStyle extends WebNativePartAppearance {readonly id:string;readonly name:string;readonly part:WebNativePart;readonly recipe?:{readonly fields:readonly string[]};}
export interface WebNativeGroupMemberRecipe extends JsonObject {
  readonly fields:readonly string[];
  readonly inherit?:readonly string[];
}
export interface WebNativeObjectGroupMember extends WebNativePartAppearance {readonly key:string;readonly label:string;readonly role:string;readonly part:WebNativePart;readonly parentKey?:string;readonly recipe?:WebNativeGroupMemberRecipe;}
export interface WebNativeObjectGroup extends JsonObject {readonly id:string;readonly name:string;readonly surface:WebNativeRegionSurface;readonly members:readonly WebNativeObjectGroupMember[];}
export interface WebNativeGroupTakeProfile extends JsonObject {
  readonly groupId:string;
  readonly surface:WebNativeRegionSurface;
  readonly needsReview?:true;
  readonly members:readonly {readonly key:string;readonly targetId:string;readonly targetRole:string;readonly excluded:readonly string[]}[];
  readonly range:{
    readonly content:'all'|'appearance'|'layout'|'content';
    readonly contentScope:'all'|WebNativeContentScope;
    readonly devices:'both'|'current';
    readonly device:'desktop'|'mobile';
    readonly state:'all'|WebLayoutVisualState;
    readonly replace:boolean;
    readonly protect:boolean;
  };
}
export const WEB_NATIVE_GROUP_TAKE_PROFILE_LIMIT=64;
export type WebNativePresetReference=
 | {readonly kind:'style';readonly id:string}
 | {readonly kind:'group';readonly id:string;readonly memberKey:string};
export const WEB_NATIVE_PRESET_PIN_LIMIT=24;
export const isWebNativeObjectId=(id:unknown):id is string=>typeof id==='string'&&/^[A-Za-z][A-Za-z0-9_:-]{0,191}$/u.test(id);
export interface WebPlayerScreens extends JsonObject {
  readonly nativeObjectCustomization?: {
    readonly defaultLayoutSurfaces: readonly WebNativeRegionSurface[];
    readonly preserveBuiltinPanels: boolean;
  };
  readonly pinnedObjectPresets?:readonly WebNativePresetReference[];
  readonly objectGroups?:readonly WebNativeObjectGroup[];
  readonly nativeGroupTakeProfiles?:readonly WebNativeGroupTakeProfile[];
  readonly objectStyles?:readonly WebNativeObjectStyle[];
  readonly objects?:Readonly<Partial<Record<WebNativeRegionSurface,Readonly<Record<string,WebNativeObjectAppearance>>>>>;
  readonly parts?:Readonly<Partial<Record<WebNativeRegionSurface,Readonly<Partial<Record<WebNativePart,WebNativePartAppearance>>>>>>;
  readonly regions?:Readonly<Partial<Record<WebNativeRegionSurface,WebNativeRegions>>>;
  readonly panels: Readonly<Record<WebPlayerScreenId, WebPlayerScreenPanel>>;
  readonly saveColumns: 1 | 2 | 3;
  readonly ending: { readonly caption: string; readonly note: string; readonly returnLabel: string };
}
export function defaultWebPlayerScreens(): WebPlayerScreens {
  const panel = (width: number, placement: WebPlayerScreenPanel["placement"] = "center"): WebPlayerScreenPanel => ({ width, radius: 20, padding: 24, opacity: 98, fontSize: 14, placement, motion: "none" });
  return {
    panels: { menu: panel(760), save: panel(780), history: panel(460, "right"), preferences: panel(680), additional: panel(1040), credits: panel(760), ending: panel(600) },
    saveColumns: 2,
    ending: { caption: "故事告一段落", note: "已读、画廊、音乐与结局记录会保留。可以查看收藏，或读取存档探索其他选择。", returnLabel: "回到标题" }
  };
}
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const keys = (value: unknown, expected: readonly string[]): value is Record<string, unknown> => object(value) && Object.keys(value).length === expected.length && expected.every(key => Object.hasOwn(value, key));
export function webNativePresetReferenceKey(ref:WebNativePresetReference):string {
  return JSON.stringify(ref.kind==='style'?['style',ref.id]:['group',ref.id,ref.memberKey]);
}
function isWebNativePresetReference(value:unknown):value is WebNativePresetReference {
  return object(value)&&isWebNativeObjectId(value.id)&&(
    value.kind==='style'&&keys(value,['kind','id'])||
    value.kind==='group'&&keys(value,['kind','id','memberKey'])&&isWebNativeObjectId(value.memberKey)
  );
}
function hasWebNativePreset(screens:Pick<WebPlayerScreens,'objectStyles'|'objectGroups'>,ref:WebNativePresetReference):boolean {
  return ref.kind==='style' ? !!screens.objectStyles?.some(row=>row.id===ref.id)
    : !!screens.objectGroups?.some(row=>row.id===ref.id&&row.members.some(member=>member.key===ref.memberKey));
}
export function pruneWebNativePresetPins(screens:WebPlayerScreens,replacedGroup?:string):WebPlayerScreens {
  if(!screens.pinnedObjectPresets)return screens;
  const pins=screens.pinnedObjectPresets.filter(ref=>!(ref.kind==='group'&&ref.id===replacedGroup)&&hasWebNativePreset(screens,ref));
  if(pins.length===screens.pinnedObjectPresets.length)return screens;
  const {pinnedObjectPresets:_old,...rest}=screens;
  return pins.length?{...rest,pinnedObjectPresets:pins}:rest;
}
export function setWebNativePresetPinned(screens:WebPlayerScreens,ref:WebNativePresetReference,pinned:boolean):WebPlayerScreens {
  const key=webNativePresetReferenceKey(ref),current=screens.pinnedObjectPresets??[],rest=current.filter(row=>webNativePresetReferenceKey(row)!==key);
  if(pinned){
    if(rest.length!==current.length)return screens;
    if(!isWebNativePresetReference(ref)||!hasWebNativePreset(screens,ref))throw Error('来源已不在工程库中。');
    if(current.length>=WEB_NATIVE_PRESET_PIN_LIMIT)throw Error('常用预设最多固定24项，请先取消固定一项。');
    return {...screens,pinnedObjectPresets:[...current,ref]};
  }
  if(rest.length===current.length)return screens;
  const {pinnedObjectPresets:_old,...other}=screens;
  return rest.length?{...other,pinnedObjectPresets:rest}:other;
}
const number = (value: unknown, min: number, max: number) => typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
const layout=(v:unknown)=>object(v)&&Object.entries(v).every(([key,value])=>{if(Object.hasOwn(WEB_NATIVE_LAYOUT_NUMBERS,key)){const range=WEB_NATIVE_LAYOUT_NUMBERS[key as WebNativeLayoutNumberField];return number(value,range.min,range.max)&&Number.isInteger(value);}return Object.hasOwn(WEB_NATIVE_LAYOUT_CHOICES,key)&&typeof value==='string'&&Object.hasOwn(WEB_NATIVE_LAYOUT_CHOICES[key as WebNativeLayoutChoiceField].values,value);});
const deviceStyles=(row:Record<string,unknown>,part:string)=>['common','mobile'].every(device=>!Object.hasOwn(row,device)||object(row[device])&&Object.entries(row[device]).every(([state,style])=>['normal','hover','selected','pressed','disabled'].includes(state)&&isWebLayoutComponentAppearance({normal:style},part!=='text')))&&['layout','mobileLayout'].every(key=>!Object.hasOwn(row,key)||layout(row[key]))&&['content','mobileContent'].every(key=>!Object.hasOwn(row,key)||webNativeContentEditable(part)&&isWebNativeContent(row[key]));

export function webNativeStyleFieldValues(row: WebNativePartAppearance | undefined): Readonly<Record<string, unknown>> {
  if (!row) return {};
  const values: Record<string, unknown> = {};
  const add = (prefix: string, fields: unknown) => {
    if (object(fields)) for (const [field, value] of Object.entries(fields)) values[`${prefix}.${field}`] = value;
  };
  for (const area of ['common','mobile'] as const) for (const [state, fields] of Object.entries(row[area] ?? {})) add(`${area}.${state}`, fields);
  for (const area of ['layout','mobileLayout'] as const) add(area, row[area]);
  for (const area of ['content','mobileContent'] as const) {
    add(`${area}.base`, nativeContentBase(row[area]));
    for (const [state, fields] of Object.entries(row[area]?.states ?? {})) add(`${area}.${state}`, fields);
  }
  return values;
}

const nativeRecipeAppearanceFields=['color','background','borderColor','fontSize','fontWeight','align','radius','padding','borderWidth','opacity','font'] as const;
const nativeRecipeImageFields=['imageAssetId','imageFit','frame'] as const;
const nativeRecipeAppearanceStates=['hover','pressed','selected','disabled'] as const;

export function webNativeRecipeFieldKeys(part:WebNativePart,area:'common'|'mobile'|'layout'|'mobileLayout'|'content'|'mobileContent',scope:string):readonly string[] {
  if(area==='layout'||area==='mobileLayout')return [...Object.keys(WEB_NATIVE_LAYOUT_NUMBERS),...Object.keys(WEB_NATIVE_LAYOUT_CHOICES)].map(field=>`${area}.${field}`);
  if(area==='content'||area==='mobileContent')return webNativeContentEditable(part)&&(scope==='base'||Object.hasOwn(WEB_NATIVE_CONTENT_STATES,scope))
    ?[...Object.keys(WEB_NATIVE_CONTENT_LABELS),'textBinding'].map(field=>`${area}.${scope}.${field}`):[];
  if(scope!=='normal'&&(part==='text'||!nativeRecipeAppearanceStates.some(state=>state===scope)))return [];
  return [...nativeRecipeAppearanceFields,...(part==='text'?[]:nativeRecipeImageFields)].map(field=>`${area}.${scope}.${field}`);
}

function isNativeRecipeField(key: unknown, part: string): key is string {
  if (typeof key !== 'string') return false;
  const path = key.split('.'), [area, scope, field] = path;
  if (!scope || path.some(segment => !segment)) return false;
  if (area === 'layout' || area === 'mobileLayout') return path.length === 2 && (Object.hasOwn(WEB_NATIVE_LAYOUT_NUMBERS,scope) || Object.hasOwn(WEB_NATIVE_LAYOUT_CHOICES,scope));
  if (path.length !== 3 || !field) return false;
  if (area === 'content' || area === 'mobileContent') return webNativeContentEditable(part) && (scope === 'base' || Object.hasOwn(WEB_NATIVE_CONTENT_STATES,scope)) && (field === 'textBinding' || Object.hasOwn(WEB_NATIVE_CONTENT_LABELS,field));
  return (area === 'common' || area === 'mobile') && (scope === 'normal' || part !== 'text' && nativeRecipeAppearanceStates.some(state=>state===scope))
    && (nativeRecipeAppearanceFields.some(key=>key===field) || part !== 'text' && nativeRecipeImageFields.some(key=>key===field));
}

function isNativeRecipeFieldList(value:unknown,part:string):value is readonly string[] {
  return Array.isArray(value)&&value.length<=320&&new Set(value).size===value.length&&value.every(key=>isNativeRecipeField(key,part));
}

function isNativeGroupMemberRecipe(value:unknown,part:string):value is WebNativeGroupMemberRecipe {
  if(!object(value)||Object.keys(value).some(key=>key!=='fields'&&key!=='inherit')||!isNativeRecipeFieldList(value.fields,part))return false;
  if(!Object.hasOwn(value,'inherit'))return true;
  const fields=new Set(value.fields);
  return isNativeRecipeFieldList(value.inherit,part)&&value.inherit.every(key=>fields.has(key));
}

export function isWebNativeObjectStyle(row: unknown): row is WebNativeObjectStyle {
  if (!object(row) || !isWebNativeObjectId(row.id) || typeof row.name !== 'string' || !row.name.trim() || row.name.length > 80 || !Object.hasOwn(WEB_NATIVE_PART_LABELS,String(row.part)) ||
    Object.keys(row).some(key => !['id','name','part','common','mobile','layout','mobileLayout','content','mobileContent','recipe'].includes(key)) ||
    !deviceStyles(row,String(row.part)) || row.part === 'text' && ['common','mobile'].some(area => object(row[area]) && Object.keys(row[area]).some(state => state !== 'normal'))) return false;
  if (!Object.hasOwn(row,'recipe')) return true;
  const recipe = row.recipe;
  if (!keys(recipe,['fields']) || !isNativeRecipeFieldList(recipe.fields,String(row.part)) || !recipe.fields.length) return false;
  const fields = new Set(recipe.fields);
  return Object.keys(webNativeStyleFieldValues(row as unknown as WebNativePartAppearance)).every(key => fields.has(key));
}
export function isWebNativeObjectGroup(value:unknown):value is WebNativeObjectGroup {
 if(!keys(value,['id','name','surface','members'])||!isWebNativeObjectId(value.id)||typeof value.name!=='string'||!value.name.trim()||value.name.length>80||!WEB_NATIVE_REGION_SURFACES.includes(value.surface as WebNativeRegionSurface)||!Array.isArray(value.members)||!value.members.length||value.members.length>64)return false;
 const members=value.members;
 if(members.some(row=>!object(row)||!isWebNativeObjectId(row.key)||typeof row.label!=='string'||!row.label.trim()||row.label.length>80||typeof row.role!=='string'||!row.role.trim()||row.role.length>80||!Object.hasOwn(WEB_NATIVE_PART_LABELS,String(row.part))||Object.keys(row).some(key=>!['key','label','role','part','parentKey','common','mobile','layout','mobileLayout','content','mobileContent','recipe'].includes(key))||!deviceStyles(row,String(row.part))||row.part==='text'&&['common','mobile'].some(key=>object(row[key])&&Object.keys(row[key]).some(state=>state!=='normal'))||Object.hasOwn(row,'parentKey')&&!isWebNativeObjectId(row.parentKey)||Object.hasOwn(row,'recipe')&&!isNativeGroupMemberRecipe(row.recipe,String(row.part))))return false;
 const map=new Map(members.map(row=>[row.key,row]));if(map.size!==members.length)return false;
 for(const row of members){const seen=new Set([row.key]);let parent=row.parentKey;while(parent){if(!map.has(parent)||seen.has(parent))return false;seen.add(parent);parent=map.get(parent)!.parentKey;}}
 return true;
}
function isWebNativeGroupTakeProfile(value:unknown,groups:readonly WebNativeObjectGroup[]):value is WebNativeGroupTakeProfile {
 if(!object(value)||!keys(value,['groupId','surface','members','range',...(Object.hasOwn(value,'needsReview')?['needsReview']:[])])
   ||Object.hasOwn(value,'needsReview')&&value.needsReview!==true
   ||!WEB_NATIVE_REGION_SURFACES.includes(value.surface as WebNativeRegionSurface))return false;
 const group=groups.find(row=>row.id===value.groupId),members=value.members,range=value.range;
 if(!group||!Array.isArray(members)||!members.length||members.length>group.members.length)return false;
 const memberKeys=new Set<string>(),targetIds=new Set<string>();
 for(const row of members){
  if(!keys(row,['key','targetId','targetRole','excluded'])||!isWebNativeObjectId(row.key)||!isWebNativeObjectId(row.targetId)
    ||typeof row.targetRole!=='string'||!row.targetRole.trim()||row.targetRole.length>80||memberKeys.has(row.key)||targetIds.has(row.targetId))return false;
  const member=group.members.find(member=>member.key===row.key);
  if(!member||!isNativeRecipeFieldList(row.excluded,member.part))return false;
  memberKeys.add(row.key);targetIds.add(row.targetId);
 }
 return keys(range,['content','contentScope','devices','device','state','replace','protect'])
   &&['all','appearance','layout','content'].includes(String(range.content))
   &&(range.contentScope==='all'||range.contentScope==='base'||Object.hasOwn(WEB_NATIVE_CONTENT_STATES,String(range.contentScope)))
   &&(range.devices==='both'||range.devices==='current')&&(range.device==='desktop'||range.device==='mobile')
   &&(range.state==='all'||nativeRecipeAppearanceStates.some(state=>state===range.state))
   &&typeof range.replace==='boolean'&&typeof range.protect==='boolean';
}
export function isWebPlayerScreens(value: unknown): value is WebPlayerScreens {
  const optional = ["objectGroups", "nativeGroupTakeProfiles", "objectStyles", "pinnedObjectPresets", "regions", "parts", "objects", "nativeObjectCustomization"];
  if (!object(value) || !keys(value, ["panels", "saveColumns", "ending", ...optional.filter(key=>Object.hasOwn(value,key))]) || !keys(value.panels, Object.keys(WEB_PLAYER_SCREEN_LABELS)) || typeof value.saveColumns !== "number" || ![1, 2, 3].includes(value.saveColumns)) return false;
  if (Object.hasOwn(value, "nativeObjectCustomization")) {
    const customization = value.nativeObjectCustomization;
    if (!keys(customization, ["defaultLayoutSurfaces", "preserveBuiltinPanels"]) || typeof customization.preserveBuiltinPanels !== "boolean") return false;
    const surfaces = customization.defaultLayoutSurfaces;
    if (!Array.isArray(surfaces) || new Set(surfaces).size !== surfaces.length ||
      !surfaces.every(surface=>WEB_NATIVE_REGION_SURFACES.includes(surface))) return false;
  }
  const pair=(v:unknown)=>object(v)&&Object.entries(v).every(([k,s])=>['primary','secondary'].includes(k)&&isWebLayoutComponentAppearance({normal:s},false));
  if(Object.hasOwn(value,'regions')&&(!object(value.regions)||Object.entries(value.regions).some(([surface,row])=>!WEB_NATIVE_REGION_SURFACES.includes(surface as WebNativeRegionSurface)||!object(row)||!pair(Object.fromEntries(Object.entries(row).filter(([k])=>k!=='mobile')))||Object.hasOwn(row,'mobile')&&!pair(row.mobile))))return false;
  if(Object.hasOwn(value,'objectGroups')&&(!Array.isArray(value.objectGroups)||value.objectGroups.length>32||new Set(value.objectGroups.map(row=>object(row)?row.id:undefined)).size!==value.objectGroups.length||value.objectGroups.some(row=>!isWebNativeObjectGroup(row))))return false;
  if(Object.hasOwn(value,'nativeGroupTakeProfiles')){
    const profiles=value.nativeGroupTakeProfiles,groups=(value.objectGroups??[]) as readonly WebNativeObjectGroup[];
    if(!Array.isArray(profiles)||profiles.length>WEB_NATIVE_GROUP_TAKE_PROFILE_LIMIT
      ||!profiles.every(profile=>isWebNativeGroupTakeProfile(profile,groups))
      ||new Set(profiles.map(profile=>JSON.stringify([profile.groupId,profile.surface]))).size!==profiles.length)return false;
  }
  if(Object.hasOwn(value,'objectStyles')&&(!Array.isArray(value.objectStyles)||value.objectStyles.length>64||new Set(value.objectStyles.map(row=>object(row)?row.id:undefined)).size!==value.objectStyles.length||value.objectStyles.some(row=>!isWebNativeObjectStyle(row))))return false;
  if(Object.hasOwn(value,'pinnedObjectPresets')){
    const pins=value.pinnedObjectPresets;
    if(!Array.isArray(pins)||pins.length>WEB_NATIVE_PRESET_PIN_LIMIT||!pins.every(isWebNativePresetReference)||
      new Set(pins.map(webNativePresetReferenceKey)).size!==pins.length||!pins.every(ref=>hasWebNativePreset(value as unknown as WebPlayerScreens,ref)))return false;
  }
  if(Object.hasOwn(value,'parts')&&(!object(value.parts)||Object.entries(value.parts).some(([surface,parts])=>!WEB_NATIVE_REGION_SURFACES.includes(surface as WebNativeRegionSurface)||!object(parts)||Object.entries(parts).some(([part,row])=>!Object.hasOwn(WEB_NATIVE_PART_LABELS,part)||!object(row)||Object.keys(row).some(k=>!['common','mobile','layout','mobileLayout','content','mobileContent'].includes(k))||!deviceStyles(row,part)))))return false;
  if(Object.hasOwn(value,'objects')&&(!object(value.objects)||Object.entries(value.objects).some(([surface,rows])=>!WEB_NATIVE_REGION_SURFACES.includes(surface as WebNativeRegionSurface)||!object(rows)||Object.keys(rows).length>256||Object.entries(rows).some(([id,row])=>!isWebNativeObjectId(id)||!object(row)||!Object.hasOwn(WEB_NATIVE_PART_LABELS,String(row.part))||typeof row.label!=='string'||!row.label.trim()||row.label.length>80||Object.keys(row).some(k=>!['part','label','common','mobile','layout','mobileLayout','content','mobileContent'].includes(k))||!deviceStyles(row,String(row.part))||row.part==='text'&&['common','mobile'].some(d=>object(row[d])&&Object.keys(row[d]).some(k=>k!=='normal'))))))return false;
  if (!Object.values(value.panels).every(panel => keys(panel, ["width", "radius", "padding", "opacity", "fontSize", "placement", "motion"]) && number(panel.width, 320, 1200) && number(panel.radius, 0, 40) && number(panel.padding, 12, 40) && number(panel.opacity, 55, 100) && number(panel.fontSize, 12, 24) && typeof panel.placement === "string" && ["center", "right"].includes(panel.placement) && typeof panel.motion === "string" && ["none", "fade", "rise"].includes(panel.motion))) return false;
  const ending = value.ending;
  return keys(ending, ["caption", "note", "returnLabel"]) && typeof ending.caption === "string" && ending.caption.trim().length > 0 && ending.caption.length <= 50 && typeof ending.note === "string" && ending.note.length <= 300 && typeof ending.returnLabel === "string" && ending.returnLabel.trim().length > 0 && ending.returnLabel.length <= 24;
}
export function webNativeRegionStyle(screens:WebPlayerScreens|undefined,surface:WebNativeRegionSurface,region:'primary'|'secondary',mobile=false):WebLayoutComponentStyle {const row=screens?.regions?.[surface];return {...row?.[region],...(mobile?row?.mobile?.[region]:{})};}
function nativeAppearances(screens:WebPlayerScreens|undefined,includeLibrary=true):readonly WebNativePartAppearance[]{return [...(includeLibrary?screens?.objectGroups?.flatMap(group=>group.members)??[]:[]),...(includeLibrary?screens?.objectStyles??[]:[]),...Object.values(screens?.parts??{}).flatMap(p=>Object.values(p??{})),...Object.values(screens?.objects??{}).flatMap(p=>Object.values(p??{}))].filter((r):r is WebNativePartAppearance=>!!r);}
export function webNativeObjectAppearance(screens:WebPlayerScreens,surface:WebNativeRegionSurface,id:string,mobile=false):WebLayoutComponentAppearance {
 const row=screens.objects?.[surface]?.[id];if(!row)return {};const group=screens.parts?.[surface]?.[row.part],states=row.part==='text'?['normal'] as const:['normal','selected','hover','pressed','disabled'] as const;
 return Object.fromEntries(states.map(state=>[state,{...group?.common?.normal,...row.common?.normal,...(mobile?{...group?.mobile?.normal,...row.mobile?.normal}:{}),...(state==='normal'?{}:{...group?.common?.[state],...row.common?.[state],...(mobile?{...group?.mobile?.[state],...row.mobile?.[state]}:{})})}]));
}
export function webScreenRegionFontReferences(screens:WebPlayerScreens|undefined,includeLibrary=true):readonly string[]{return [...new Set([...nativeAppearances(screens,includeLibrary).flatMap(d=>[d.common,d.mobile].flatMap(a=>Object.values(a??{}) as WebLayoutComponentStyle[])),...Object.values(screens?.regions??{}).flatMap(r=>[r?.primary,r?.secondary,r?.mobile?.primary,r?.mobile?.secondary])].flatMap(s=>s?.font?.startsWith('asset:')?[s.font.slice(6)]:[]))];}
export function remapWebScreenRegionFonts(screens:WebPlayerScreens,map:(id:string)=>string):WebPlayerScreens {
 const style=(s:WebLayoutComponentStyle):WebLayoutComponentStyle=>{const font=s.font?.startsWith('asset:')?map(s.font.slice(6)):undefined;return {...s,...(font!==undefined?{font:font?`asset:${font}` as const:'inherit' as const}:{}),...(s.imageAssetId?{imageAssetId:map(s.imageAssetId)}:{})};};
 const appearance=(a:WebLayoutComponentAppearance)=>Object.fromEntries(Object.entries(a).map(([state,s])=>[state,style(s as WebLayoutComponentStyle)]));
 const devices=<T extends WebNativePartAppearance>(r:T):T=>({...r,...(r.common?{common:appearance(r.common)}:{}),...(r.mobile?{mobile:appearance(r.mobile)}:{}),...(r.content?{content:mapNativeContent(r.content,c=>({...c,...(c.iconAssetId?{iconAssetId:map(c.iconAssetId)}:{})}))}:{}),...(r.mobileContent?{mobileContent:mapNativeContent(r.mobileContent,c=>({...c,...(c.iconAssetId?{iconAssetId:map(c.iconAssetId)}:{})}))}:{})});
 return {...screens,...(screens.objectGroups?{objectGroups:screens.objectGroups.map(group=>({...group,members:group.members.map(devices)}))}:{}),...(screens.objectStyles?{objectStyles:screens.objectStyles.map(devices)}:{}),...(screens.objects?{objects:Object.fromEntries(Object.entries(screens.objects).map(([surface,rows])=>[surface,Object.fromEntries(Object.entries(rows!).map(([id,row])=>[id,devices(row)]))]))}:{}),...(screens.parts?{parts:Object.fromEntries(Object.entries(screens.parts).map(([surface,parts])=>[surface,Object.fromEntries(Object.entries(parts!).map(([part,row])=>[part,devices(row!)]))]))}:{}),...(screens.regions?{regions:Object.fromEntries(Object.entries(screens.regions).map(([surface,r])=>[surface,{...(r!.primary?{primary:style(r!.primary)}:{}),...(r!.secondary?{secondary:style(r!.secondary)}:{}),...(r!.mobile?{mobile:Object.fromEntries(Object.entries(r!.mobile).map(([k,s])=>[k,style(s!)]))}:{})}]))}:{})};
}

export function webScreenImageReferences(screens:WebPlayerScreens|undefined):readonly string[]{return [...new Set(nativeAppearances(screens).flatMap(d=>[...([d.content,d.mobileContent].flatMap(c=>nativeContentValues(c).flatMap(value=>value.iconAssetId?[value.iconAssetId]:[]))),...[d.common,d.mobile].flatMap(a=>(Object.values(a??{}) as WebLayoutComponentStyle[]).flatMap(s=>s.imageAssetId?[s.imageAssetId]:[]))]))];}
export function webNativePartLayout(screens:WebPlayerScreens,surface:WebNativeRegionSurface,part:WebNativePart,id?:string,mobile=false):WebNativePartLayout {const group=screens.parts?.[surface]?.[part],row=id?screens.objects?.[surface]?.[id]:undefined;return mergeWebNativeLayouts(group?.layout,row?.layout,...(mobile?[group?.mobileLayout,row?.mobileLayout]:[]));}
export function webScreenImageFrames(screens:WebPlayerScreens|undefined){
 const rows: {label:string;row:WebNativePartAppearance}[]=[...screens?.objectGroups?.flatMap(group=>group.members.map(row=>({label:`组合：${group.name} · ${row.label}`,row})))??[],...screens?.objectStyles?.map(row=>({label:`样式：${row.name}`,row}))??[],...Object.values(screens?.parts??{}).flatMap(parts=>Object.entries(parts??{}).map(([part,row])=>({label:WEB_NATIVE_PART_LABELS[part as WebNativePart],row:row!}))),...Object.entries(screens?.objects??{}).flatMap(([surface,objects])=>Object.entries(objects??{}).map(([id,row])=>({label:row.label,row:{common:webNativeObjectAppearance(screens!,surface as WebNativeRegionSurface,id),mobile:webNativeObjectAppearance(screens!,surface as WebNativeRegionSurface,id,true)}})))];
 return rows.flatMap(({label,row})=>[false,true].flatMap(mobile=>(['normal','selected','hover','pressed','disabled'] as const).flatMap(state=>{const style={...row.common?.normal,...(mobile?row.mobile?.normal:{}),...row.common?.[state],...(mobile?row.mobile?.[state]:{})};return style.imageAssetId&&style.frame?.enabled?[{label,assetId:style.imageAssetId,frame:style.frame}]:[];})));
}
