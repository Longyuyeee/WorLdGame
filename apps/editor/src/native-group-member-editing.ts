import {defaultWebPlayerScreens,isWebNativeObjectGroup,type WebNativeObjectDescriptor,type WebNativeObjectGroup,type WebNativePartAppearance,type WebNativeRegionSurface,type WebPlayerScreens} from '@world-studio/project-domain';
import {applyNativeObjectStyle,captureNativeObjectStyle,compatibleNativeStyle,type NativeStyleOptions} from './native-object-styles';

function memberFields(row:WebNativePartAppearance):WebNativePartAppearance{
 return {...(row.common?{common:row.common}:{}),...(row.mobile?{mobile:row.mobile}:{}),...(row.layout?{layout:row.layout}:{}),...(row.mobileLayout?{mobileLayout:row.mobileLayout}:{}),...(row.content?{content:row.content}:{}),...(row.mobileContent?{mobileContent:row.mobileContent}:{})};
}
/** Reuse the native inspector against local member keys; no page objects are edited here. */
export function nativeGroupEditorScreens(group:WebNativeObjectGroup):WebPlayerScreens{
 return {...defaultWebPlayerScreens(),objects:{[group.surface]:Object.fromEntries(group.members.map(member=>[member.key,{part:member.part,label:member.label,...structuredClone(memberFields(member))}]))}};
}
export function nativeGroupEditorObjects(group:WebNativeObjectGroup,mapping:Readonly<Record<string,string>>,objects:readonly WebNativeObjectDescriptor[]):readonly WebNativeObjectDescriptor[]{
 return group.members.map(member=>{const target=objects.find(row=>row.id===mapping[member.key]);return {id:member.key,part:member.part,label:member.label,...(member.parentKey?{parentId:member.parentKey}:{}),...(target?.orderGroup?{orderGroup:target.orderGroup}:{}),...(target?.nativeText!==undefined?{nativeText:target.nativeText}:{}),...(target?.contentSources?{contentSources:target.contentSources}:{}),...(target?.contentState?{contentState:target.contentState}:{})};});
}
/** Keep even temporarily invalid input local so authors can correct it before saving. */
export function nativeGroupFromEditorScreens(group:WebNativeObjectGroup,screens:WebPlayerScreens):WebNativeObjectGroup{
 return {...group,members:group.members.map(member=>{const {common:_c,mobile:_m,layout:_l,mobileLayout:_ml,content:_t,mobileContent:_mt,...metadata}=member;return {...metadata,...structuredClone(memberFields(screens.objects?.[group.surface]?.[member.key]??{}))};})};
}
export function refreshNativeGroupMember(group:WebNativeObjectGroup,key:string,screens:WebPlayerScreens,surface:WebNativeRegionSurface,source:WebNativeObjectDescriptor,options:NativeStyleOptions):WebNativeObjectGroup{
 const member=group.members.find(row=>row.key===key);if(!member)throw Error('所选成员已不存在。');if(!compatibleNativeStyle(source.part,member.part))throw Error('对应对象与成员类型不兼容。');
 let captured;try{captured=captureNativeObjectStyle(screens,{surface,part:source.part,object:source},'native_member_refresh','对应对象');}catch(error){if(!(error instanceof Error)||!error.message.startsWith('请先调整至少'))throw error;captured={id:'native_member_refresh',name:'对应对象',part:source.part};}
 const next=applyNativeObjectStyle(nativeGroupEditorScreens(group),{surface:group.surface,part:member.part,object:{id:key,part:member.part,label:member.label}},captured,options),result=nativeGroupFromEditorScreens(group,next);
 if(!isWebNativeObjectGroup(result))throw Error('当前成员参数或所属提示无效，请先修正本次输入。');return result;
}
export function restoreNativeGroupMember(group:WebNativeObjectGroup,original:WebNativeObjectGroup,key:string):WebNativeObjectGroup{
 const member=original.members.find(row=>row.key===key);return member?{...group,members:group.members.map(row=>row.key===key?structuredClone(member):row)}:group;
}
