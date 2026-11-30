import {isWebReadingToolbar,resolveWebReadingToolbarButton,type WebReadingToolbarButton} from "./web-reading-toolbar";
import {isWebLayoutComponentAppearance,type WebLayoutVisualState} from "./web-layout-component-appearance";
import {remapWebLayoutAppearanceResources,WEB_LAYOUT_VISUAL_STATES} from "./web-layout-component-resources";
import type {JsonObject} from "./types";

export type WebButtonLook = Pick<WebReadingToolbarButton,"appearance"|"feedback">;
export const WEB_SAVE_BUTTON_KINDS={manual:"手动",quick:"快速",auto:"自动",checkpoint:"检查点"} as const;
export const WEB_SAVE_BUTTON_ACTIONS={save:"保存",load:"读取",confirm:"确认覆盖"} as const;
export type WebSaveButtonKind=keyof typeof WEB_SAVE_BUTTON_KINDS;
export type WebSaveButtonAction=keyof typeof WEB_SAVE_BUTTON_ACTIONS;
export interface WebSaveButtonScope {readonly kind:WebSaveButtonKind|"all";readonly action:WebSaveButtonAction|"all";}
export interface WebSaveButtonSample {readonly kind:WebSaveButtonKind;readonly action:WebSaveButtonAction;}
export const WEB_SAVE_BUTTON_DEFAULT_SCOPE:WebSaveButtonScope={kind:"all",action:"all"};
export const webSaveButtonScopeKey=(scope:WebSaveButtonScope)=>`${scope.kind}:${scope.action}` as const;
export function isWebSaveButtonScope(scope:WebSaveButtonScope):boolean {
  const {kind,action}=scope;
  return (kind==="all"||Object.hasOwn(WEB_SAVE_BUTTON_KINDS,kind))&&(action==="all"||Object.hasOwn(WEB_SAVE_BUTTON_ACTIONS,action))
    && (kind!=="auto"&&kind!=="checkpoint"||action==="all"||action==="load")&&(action!=="confirm"||kind==="all"||kind==="manual");
}
export function webSaveButtonSample(scope:WebSaveButtonScope):WebSaveButtonSample {
  const kind=scope.kind==="all"?"manual":scope.kind;
  return {kind,action:scope.action==="all"?kind==="auto"||kind==="checkpoint"?"load":"save":scope.action};
}
export function webSaveButtonKind(slotId:string):WebSaveButtonKind {
  const kind=slotId.split("-",1)[0] as WebSaveButtonKind;
  return Object.hasOwn(WEB_SAVE_BUTTON_KINDS,kind)?kind:"manual";
}
export const WEB_SAVE_BUTTON_SAMPLES:readonly WebSaveButtonSample[]=(Object.keys(WEB_SAVE_BUTTON_KINDS) as WebSaveButtonKind[]).flatMap(kind=>
  (Object.keys(WEB_SAVE_BUTTON_ACTIONS) as WebSaveButtonAction[]).flatMap(action=>isWebSaveButtonScope({kind,action})?[{kind,action}]:[]));
export interface WebButtonLookPreset extends JsonObject {
  readonly id:string;
  readonly name:string;
  readonly look:WebButtonLook;
}
export interface WebButtonTakeState extends JsonObject {
  readonly state: WebLayoutVisualState;
  readonly sourceState: WebLayoutVisualState;
  readonly fields: readonly string[];
}
export interface WebButtonTakeRow extends JsonObject {
  readonly key: string;
  readonly label: string;
  readonly states: readonly WebButtonTakeState[];
  readonly feedback: readonly string[];
}
export interface WebButtonTakeProfile extends JsonObject {
  readonly id: string;
  readonly name: string;
  readonly source: string;
  readonly sourceScope: WebSaveButtonScope & JsonObject;
  readonly rows: readonly WebButtonTakeRow[];
}
export interface WebButtonLooks extends JsonObject {
  readonly titleStart?:WebButtonLook;
  readonly saveAction?:WebButtonLook;
  readonly saveScopes?:Readonly<Partial<Record<ReturnType<typeof webSaveButtonScopeKey>,WebButtonLook>>>;
  readonly presets?:readonly WebButtonLookPreset[];
  readonly favoritePresetIds?:readonly string[];
  readonly takeProfiles?:readonly WebButtonTakeProfile[];
}
export const WEB_BUTTON_LOOK_LIMIT=12;
export const WEB_BUTTON_TAKE_PROFILE_LIMIT=12;
export const WEB_BUTTON_TAKE_FIELDS=["color","background","borderColor","font","fontSize","fontWeight","align","radius","padding","borderWidth","opacity","imageAssetId","imageFit","frame"] as const;
export const webButtonLookPreviewId=(target:"titleStart"|"saveAction")=>"button-look:"+target;
const record=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==="object"&&!Array.isArray(value);
const validLook=(value:unknown)=>isWebReadingToolbar({buttons:{shared:value}});
function validTemplateLook(value: unknown): boolean {
  if (validLook(value)) return true;
  if (!record(value) || !isWebLayoutComponentAppearance(value.appearance, true) || !value.appearance.selected) return false;
  const { selected: _selected, ...appearance } = value.appearance;
  return validLook({ ...value, appearance });
}

const text=(value:unknown,max:number):value is string=>typeof value==="string"&&!!value.trim()&&value.length<=max;
const distinct=(items:readonly unknown[])=>new Set(items).size===items.length;
function isTakeRow(value:unknown):value is WebButtonTakeRow {
  return record(value)&&Object.keys(value).length===4&&text(value.key,2048)&&text(value.label,512)
    && Array.isArray(value.feedback)&&value.feedback.every(phase=>phase==="hover"||phase==="click")&&distinct(value.feedback)
    && Array.isArray(value.states)&&value.states.every(row=>record(row)&&Object.keys(row).length===3
      && WEB_LAYOUT_VISUAL_STATES.some(state=>state===row.state)&&WEB_LAYOUT_VISUAL_STATES.some(state=>state===row.sourceState)
      && Array.isArray(row.fields)&&row.fields.length>0&&row.fields.every(field=>WEB_BUTTON_TAKE_FIELDS.some(valid=>valid===field))&&distinct(row.fields))
    && distinct(value.states.map(row=>row.state));
}
export function isWebButtonTakeProfile(value:unknown):value is WebButtonTakeProfile {
  if(!record(value)||Object.keys(value).length!==5||!text(value.id,128)||!text(value.name,48)||!text(value.source,2048))return false;
  const scope=value.sourceScope;
  return record(scope)&&Object.keys(scope).length===2&&typeof scope.kind==="string"&&typeof scope.action==="string"
    && isWebSaveButtonScope({kind:scope.kind,action:scope.action} as WebSaveButtonScope)
    && Array.isArray(value.rows)&&value.rows.length>0&&value.rows.length<=256&&value.rows.every(isTakeRow)
    && distinct(value.rows.map(row=>row.key));
}
export function isWebButtonTakeProfiles(value:unknown):value is readonly WebButtonTakeProfile[] {
  return Array.isArray(value)&&value.length>0&&value.length<=WEB_BUTTON_TAKE_PROFILE_LIMIT&&value.every(isWebButtonTakeProfile)
    && distinct(value.map(row=>row.id))&&distinct(value.map(row=>row.name.trim().toLowerCase()));
}

export function webSaveButtonLocalLook(looks:WebButtonLooks|undefined,scope:WebSaveButtonScope):WebButtonLook|undefined {
  return scope.kind==="all"&&scope.action==="all"?looks?.saveAction:looks?.saveScopes?.[webSaveButtonScopeKey(scope)];
}
export function resolveWebSaveButtonLook(looks:WebButtonLooks|undefined,scope:WebSaveButtonScope,includeLocal=true):WebButtonLook {
  const layers:WebSaveButtonScope[]=[WEB_SAVE_BUTTON_DEFAULT_SCOPE];
  if(scope.kind!=="all")layers.push({kind:scope.kind,action:"all"});
  if(scope.action!=="all")layers.push({kind:"all",action:scope.action});
  if(scope.kind!=="all"&&scope.action!=="all")layers.push(scope);
  return (includeLocal?layers:layers.slice(0,-1)).reduce<WebButtonLook>((previous,layer)=>{
    const local=webSaveButtonLocalLook(looks,layer);
    return local?resolveWebReadingToolbarButton({shared:previous,menu:local},"menu"):previous;
  },{});
}
export function withWebSaveButtonLook(looks:WebButtonLooks|undefined,scope:WebSaveButtonScope,look:WebButtonLook|undefined):WebButtonLooks {
  const {saveAction,saveScopes,...rest}=looks??{};
  const scoped={...saveScopes};
  if(scope.kind==="all"&&scope.action==="all"){
    return {...rest,...(look?{saveAction:look}:{}),...(saveScopes?{saveScopes}:{})};
  }
  const key=webSaveButtonScopeKey(scope);
  if(look)scoped[key]=look;else delete scoped[key];
  return {...rest,...(saveAction?{saveAction}:{}),...(Object.keys(scoped).length?{saveScopes:scoped}:{})};
}
export function webSavedButtonLookLayers(value:WebButtonLooks|undefined,includePresets=true):readonly WebButtonLook[]{
  return [value?.titleStart,value?.saveAction,...Object.values(value?.saveScopes??{}),
    ...(includePresets?value?.presets?.map(row=>row.look)??[]:[])].filter((row):row is WebButtonLook=>!!row);
}

export function isWebButtonLooks(value:unknown):value is WebButtonLooks {
  if(!record(value)||!Object.keys(value).length||Object.keys(value).some(key=>!["titleStart","saveAction","saveScopes","presets","favoritePresetIds","takeProfiles"].includes(key)))return false;
  if(Object.hasOwn(value,"takeProfiles")&&!isWebButtonTakeProfiles(value.takeProfiles))return false;
  if(["titleStart","saveAction"].some(key=>Object.hasOwn(value,key)&&!validLook(value[key])))return false;
  if(Object.hasOwn(value,"saveScopes")){
    const scopes=value.saveScopes;
    if(!record(scopes)||!Object.keys(scopes).length||Object.entries(scopes).some(([key,look])=>{
      const [kind,action,...rest]=key.split(":");
      return rest.length>0||key==="all:all"||!isWebSaveButtonScope({kind,action} as WebSaveButtonScope)||!validLook(look);
    }))return false;
  }
  if(!Object.hasOwn(value,"presets"))return !Object.hasOwn(value,"favoritePresetIds");
  const rows=value.presets;
  if(!Array.isArray(rows)||!rows.length||rows.length>WEB_BUTTON_LOOK_LIMIT)return false;
  const ids=new Set<string>(),names=new Set<string>();
  if(!rows.every(row=>{
    if(!record(row)||Object.keys(row).length!==3||typeof row.id!=="string"||!/^buttonlook_[a-zA-Z0-9_-]{1,48}$/u.test(row.id)
      ||typeof row.name!=="string"||!row.name.trim()||row.name.length>48||!validTemplateLook(row.look))return false;
    const name=row.name.trim().toLowerCase();
    if(ids.has(row.id)||names.has(name))return false;
    ids.add(row.id);names.add(name);return true;
  }))return false;
  if(!Object.hasOwn(value,"favoritePresetIds"))return true;
  const favorites=value.favoritePresetIds;
  return Array.isArray(favorites)&&favorites.length>0&&new Set(favorites).size===favorites.length
    &&favorites.every(id=>typeof id==="string"&&ids.has(id));
}

export function webButtonLookReferences(value:WebButtonLooks|undefined,includePresets=true) {
  const styles=webSavedButtonLookLayers(value,includePresets).flatMap(look=>WEB_LAYOUT_VISUAL_STATES.map(state=>look.appearance?.[state]));
  return {
    fonts:[...new Set(styles.flatMap(style=>style?.font?.startsWith("asset:")?[style.font.slice(6)]:[]))],
    images:[...new Set(styles.flatMap(style=>style?.imageAssetId?[style.imageAssetId]:[]))],
  };
}

export function remapWebButtonLooks(value:WebButtonLooks,map:(id:string)=>string):WebButtonLooks {
  const remap=(look:WebButtonLook)=>look.appearance?{...look,appearance:remapWebLayoutAppearanceResources(look.appearance,map)}:look;
  return {...(value.titleStart?{titleStart:remap(value.titleStart)}:{}),...(value.saveAction?{saveAction:remap(value.saveAction)}:{}),
    ...(value.saveScopes?{saveScopes:Object.fromEntries(Object.entries(value.saveScopes).map(([key,look])=>[key,remap(look)]))}:{}),
    ...(value.favoritePresetIds?{favoritePresetIds:value.favoritePresetIds}:{}),
    ...(value.takeProfiles?{takeProfiles:value.takeProfiles}:{}),
    ...(value.presets?{presets:value.presets.map(row=>({...row,look:remap(row.look)}))}:{})};
}
