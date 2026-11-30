import {isWebNativeObjectGroup,WEB_NATIVE_CONTENT_STATES,type WebNativeObjectGroup,type WebNativeObjectGroupMember} from '@world-studio/project-domain';
import {applyNativeObjectStyle,compatibleNativeStyle,nativeGroupMemberStyle,type NativeStyleOptions} from './native-object-styles';
import {nativeGroupEditorScreens,nativeGroupFromEditorScreens} from './native-group-member-editing';

const checked=(group:WebNativeObjectGroup)=>{if(!isWebNativeObjectGroup(group))throw Error('请检查组合成员数量、名称与所属关系，再继续组织成员。');return group;};
export function nativeGroupBranch(group:WebNativeObjectGroup,key:string):readonly string[]{
 if(!group.members.some(row=>row.key===key))throw Error('所选成员已不存在。');
 const keys=new Set([key]);for(let i=0;i<group.members.length;i++){const size=keys.size;for(const row of group.members)if(row.parentKey&&keys.has(row.parentKey))keys.add(row.key);if(keys.size===size)break;}return group.members.filter(row=>keys.has(row.key)).map(row=>row.key);
}
/** New keys are always local. Parent hints only survive if their source is included. */
export function insertNativeGroupMembers(group:WebNativeObjectGroup,source:WebNativeObjectGroup,keys:readonly string[],options:{parentKey?:string|undefined;afterKey?:string|undefined;copyLabels?:boolean|undefined;reservedKeys?:readonly string[]|undefined}={}):{group:WebNativeObjectGroup;selection:string}{
 checked(group);checked(source);const selected=[...new Set(keys)].map(key=>source.members.find(row=>row.key===key));
 if(!selected.length||selected.some(row=>!row))throw Error('请选择至少一个有效来源成员。');if(group.members.length+selected.length>64)throw Error('一个组合最多64个成员，请缩小加入范围。');
 if(options.parentKey&&!group.members.some(row=>row.key===options.parentKey))throw Error('所属成员已不存在。');
 if(options.afterKey&&!group.members.some(row=>row.key===options.afterKey))throw Error('插入位置已不存在。');
 const used=new Set([...group.members.map(row=>row.key),...options.reservedKeys??[]]),mapping=new Map<string,string>(),labels=new Set(group.members.map(row=>row.label));
 for(const row of selected as WebNativeObjectGroupMember[]){let index=1;while(used.has('member_'+index))index++;const key='member_'+index;used.add(key);mapping.set(row.key,key);}
 const members=(selected as WebNativeObjectGroupMember[]).map(row=>{const {parentKey,...fields}=structuredClone(row),next={...fields,key:mapping.get(row.key)!};const parent=parentKey&&mapping.get(parentKey)||options.parentKey;if(parent)Object.assign(next,{parentKey:parent});if(options.copyLabels){let n=1,name='';do{const suffix=n===1?' · 副本':` · 副本 ${n}`;name=row.label.slice(0,80-suffix.length)+suffix;n++;}while(labels.has(name));next.label=name;labels.add(name);}return next;});
 const index=options.afterKey?group.members.findIndex(row=>row.key===options.afterKey)+1:group.members.length,rows=[...group.members];rows.splice(index,0,...members);
 return {group:checked({...group,members:rows}),selection:members[0]!.key};
}
export function removeNativeGroupMember(group:WebNativeObjectGroup,key:string,branch:boolean):{group:WebNativeObjectGroup;selection:string}{
 checked(group);const target=group.members.find(row=>row.key===key);if(!target)throw Error('所选成员已不存在。');const removed=new Set(branch?nativeGroupBranch(group,key):[key]);
 if(removed.size===group.members.length)throw Error('组合至少保留一个成员；可先加入新成员，再移除原成员。');
 const members=group.members.filter(row=>!removed.has(row.key)).map(row=>{if(row.parentKey!==key)return row;const {parentKey:_parent,...next}=row;return target.parentKey?{...next,parentKey:target.parentKey}:next;});
 return {group:checked({...group,members}),selection:members[Math.min(group.members.findIndex(row=>row.key===key),members.length-1)]!.key};
}
export function moveNativeGroupMember(group:WebNativeObjectGroup,key:string,direction:-1|1):WebNativeObjectGroup{
 checked(group);const index=group.members.findIndex(row=>row.key===key);if(index<0)throw Error('所选成员已不存在。');const to=index+direction;if(to<0||to>=group.members.length)return group;const members=[...group.members];[members[index],members[to]]=[members[to]!,members[index]!];return {...group,members};
}
/** Replace authored fields while keeping the local identity and child references. */
export function replaceNativeGroupMember(group:WebNativeObjectGroup,key:string,source:WebNativeObjectGroupMember,options:NativeStyleOptions,adoptNames=false):WebNativeObjectGroup{
 checked(group);const target=group.members.find(row=>row.key===key);if(!target)throw Error('所选成员已不存在。');
 if(!compatibleNativeStyle(source.part,target.part))throw Error('请选择同类对象的样式；功能按钮与返回按钮可以互相取用。');
 const {label,role}=source,style=nativeGroupMemberStyle(source);
 let result=group;
 if(style){
  const next=applyNativeObjectStyle(nativeGroupEditorScreens(group),{surface:group.surface,part:target.part,object:{id:key,part:target.part,label:target.label,contentSources:WEB_NATIVE_CONTENT_STATES}},style,options);
  result=nativeGroupFromEditorScreens(group,next);
 }
 if(adoptNames)result={...result,members:result.members.map(row=>row.key===key?{...row,label,role}:row)};return checked(result);
}
