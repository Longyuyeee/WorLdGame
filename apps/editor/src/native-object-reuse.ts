import {webNativePresetReferenceKey,type WebLayoutViewportSize,type WebLayoutVisualState,type WebNativeContentState,type WebNativeObjectDescriptor,type WebNativeObjectGroup,type WebNativePresetReference,type WebPlayerScreens} from '@world-studio/project-domain';
import {compatibleNativeStyle} from './native-object-styles';

export type NativeObjectPresetSource=WebNativePresetReference;
export interface NativePresetView {
 viewport?:WebLayoutViewportSize|undefined;
 visual?:WebLayoutVisualState|undefined;
 content?:WebNativeContentState|'live'|undefined;
}

export function isNativeObjectPresetPinned(screens:WebPlayerScreens,source:NativeObjectPresetSource){
 const key=webNativePresetReferenceKey(source);
 return !!screens.pinnedObjectPresets?.some(row=>webNativePresetReferenceKey(row)===key);
}

export function describeNativeObjectPreset(screens:WebPlayerScreens,target:WebNativeObjectDescriptor,source:NativeObjectPresetSource){
 if(source.kind==='style'){
  const style=screens.objectStyles?.find(row=>row.id===source.id&&compatibleNativeStyle(row.part,target.part));
  return style?{label:style.name,category:style.recipe?'逐字段配方':'命名样式',editable:!!style.recipe}:undefined;
 }
 const group=screens.objectGroups?.find(row=>row.id===source.id);
 const member=group&&nativeGroupMemberSources(group,target).find(row=>row.key===source.memberKey);
 return group&&member?{label:group.name+' · '+member.label,category:'组合成员',editable:true}:undefined;
}

export function nativeGroupMemberSources(group:WebNativeObjectGroup,target:WebNativeObjectDescriptor){
 return group.members.filter(member=>compatibleNativeStyle(member.part,target.part));
}

export function nativeObjectPresetSources(screens:WebPlayerScreens|undefined,target:WebNativeObjectDescriptor){
 const groups=(screens?.objectGroups??[]).flatMap(group=>{
  const members=nativeGroupMemberSources(group,target);
  return members.length?[{group,members}]:[];
 });
 const styles=(screens?.objectStyles??[]).filter(style=>compatibleNativeStyle(style.part,target.part));
 return {groups,styles};
}

export function canCompareNativeObjectPresets(screens:WebPlayerScreens|undefined,target:WebNativeObjectDescriptor){
 const {groups,styles}=nativeObjectPresetSources(screens,target);
 return groups.length+styles.length>=2;
}
