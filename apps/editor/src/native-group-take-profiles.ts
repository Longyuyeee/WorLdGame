import {
 WEB_NATIVE_GROUP_TAKE_PROFILE_LIMIT,isWebPlayerScreens,type WebNativeGroupTakeProfile,type WebNativeObjectDescriptor,
 type WebNativeObjectGroup,type WebNativeRegionSurface,type WebPlayerScreens,
} from '@world-studio/project-domain';
import {nativeNavigationAncestors} from './layout-object-navigation';
import {compatibleNativeStyle,type NativeStyleOptions} from './native-object-styles';
import type {NativeGroupFieldExceptions,NativeGroupMapping} from './native-object-groups';

const targetRole=(label:string)=>label.split(/\s*·\s*/u).at(-1)?.trim()||label.trim();

export function saveNativeGroupTakeProfile(
 screens:WebPlayerScreens,group:WebNativeObjectGroup,surface:WebNativeRegionSurface,objects:readonly WebNativeObjectDescriptor[],
 mapping:NativeGroupMapping,active:readonly string[],excluded:NativeGroupFieldExceptions,options:NativeStyleOptions,
):WebPlayerScreens{
 const members=group.members.filter(member=>active.includes(member.key)).map(member=>{
  const target=objects.find(object=>object.id===mapping[member.key]);
  if(!target||!compatibleNativeStyle(member.part,target.part))throw Error('请先为每个启用成员对应兼容对象。');
  return {key:member.key,targetId:target.id,targetRole:targetRole(target.label),
   excluded:member.recipe?.fields.filter(field=>excluded[member.key]?.includes(field))??[]};
 });
 const {content,devices,device,state,replace,protect=false,contentScope='all'}=options;
 const profile:WebNativeGroupTakeProfile={groupId:group.id,surface,members,range:{content,contentScope,devices,device,state,replace,protect}};
 const profiles=screens.nativeGroupTakeProfiles??[];
 const isCurrent=(row:WebNativeGroupTakeProfile)=>row.groupId===group.id&&row.surface===surface;
 const exists=profiles.some(isCurrent);
 if(!exists&&profiles.length>=WEB_NATIVE_GROUP_TAKE_PROFILE_LIMIT)throw Error('常用取用设置已达上限，请先移除一项。');
 const next={...screens,nativeGroupTakeProfiles:exists?profiles.map(row=>isCurrent(row)?profile:row):[...profiles,profile]};
 if(!isWebPlayerScreens(next))throw Error('请启用至少一个成员，并为每个启用成员选择不同的目标。');
 return next;
}

export function removeNativeGroupTakeProfile(screens:WebPlayerScreens,groupId:string,surface:WebNativeRegionSurface):WebPlayerScreens{
 const {nativeGroupTakeProfiles,...rest}=screens;
 const profiles=nativeGroupTakeProfiles?.filter(row=>row.groupId!==groupId||row.surface!==surface)??[];
 return profiles.length?{...rest,nativeGroupTakeProfiles:profiles}:rest;
}

export function pruneNativeGroupTakeProfiles(screens:WebPlayerScreens,previous:WebNativeObjectGroup|undefined,replaced=false):WebPlayerScreens{
 if(!previous||!screens.nativeGroupTakeProfiles)return screens;
 const {nativeGroupTakeProfiles,...rest}=screens;
 const group=screens.objectGroups?.find(row=>row.id===previous.id);
 const profiles=nativeGroupTakeProfiles.filter(row=>row.groupId!==previous.id||!replaced&&group&&row.members.every(saved=>{
  const current=group.members.find(member=>member.key===saved.key);
  return current?.part===previous.members.find(member=>member.key===saved.key)?.part&&!!current;
 }));
 if(profiles.length===nativeGroupTakeProfiles.length)return screens;
 return profiles.length?{...rest,nativeGroupTakeProfiles:profiles}:rest;
}

export function resolveNativeGroupTakeProfile(
 profile:WebNativeGroupTakeProfile,group:WebNativeObjectGroup,surface:WebNativeRegionSurface,
 objects:readonly WebNativeObjectDescriptor[],scope:readonly string[],
){
 const scopeIds=new Set(scope);
 const candidates=objects.filter(object=>scopeIds.has(object.id)
  ||nativeNavigationAncestors(objects,object.id).some(parent=>scopeIds.has(parent.id)));
 const saved=new Map(profile.members.map(member=>[member.key,member]));
 const active=group.members.filter(member=>saved.has(member.key));
 const overrides:Record<string,string>=Object.fromEntries(group.members.map(member=>[member.key,'']));
 const excluded=Object.fromEntries(active.map(member=>[member.key,
  member.recipe?.fields.filter(field=>saved.get(member.key)!.excluded.includes(field))??[],
 ]));
 const samePage=profile.surface===surface;
 const reserved=new Set(samePage?active.flatMap(member=>{
  const row=saved.get(member.key)!;
  return candidates.some(object=>object.id===row.targetId&&compatibleNativeStyle(member.part,object.part))?[row.targetId]:[];
 }):[]);
 const used=new Set<string>();
 const parents=new Map(group.members.map(member=>[member.key,member.parentKey]));
 const depth=(key:string):number=>{const parent=parents.get(key);return parent?1+depth(parent):0;};
 for(const member of [...active].sort((a,b)=>depth(a.key)-depth(b.key))){
  const row=saved.get(member.key)!;
  const parent=member.parentKey&&saved.has(member.parentKey)?overrides[member.parentKey]:undefined;
  if(parent==='')continue;
  const compatible=candidates.filter(object=>!used.has(object.id)
    &&compatibleNativeStyle(member.part,object.part)&&(!parent||object.parentId===parent));
  const same=samePage?compatible.find(object=>object.id===row.targetId):undefined;
  const matches=compatible.filter(object=>targetRole(object.label)===row.targetRole&&!reserved.has(object.id));
  const target=same??(matches.length===1?matches[0]:undefined);
  if(target){overrides[member.key]=target.id;used.add(target.id);}
 }
 return {overrides,excluded,enabled:active.map(member=>member.key)};
}
