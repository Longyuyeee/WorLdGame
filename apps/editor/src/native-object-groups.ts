import {applyWebPlayerAppearance,isWebNativeObjectGroup,isWebPlayerScreens,pruneWebNativePresetPins,readWebPlayerAppearance,type CanonicalProject,type WebNativeObjectGroup,type WebNativeObjectGroupMember,type WebNativeObjectDescriptor,type WebNativeRegionSurface,type WebPlayerScreens} from '@world-studio/project-domain';
import {applyNativeObjectStyle,captureNativeObjectStyle,captureNativeStyleRecipe,compatibleNativeStyle,nativeGroupMemberStyle,type NativeStyleOptions} from './native-object-styles';
import {nativeObjectDifferences,type NativeBatchChange} from './native-object-batch';
import {nativeNavigationAncestors} from './layout-object-navigation';
import {pruneNativeGroupTakeProfiles} from './native-group-take-profiles';
export type NativeGroupMapping=Readonly<Record<string,string>>;
export type NativeGroupFieldExceptions=Readonly<Record<string,readonly string[]>>;
const role=(label:string)=>label.split(/\s*·\s*/u).at(-1)!.trim();

export function nativeGroupCandidateProject(project:CanonicalProject,screens:WebPlayerScreens):CanonicalProject{
 const appearance=readWebPlayerAppearance(project);
 if(!appearance?.skin)throw Error('请先选择一套游戏皮肤。');
 const {libraryOnly:_library,...skin}=appearance.skin;
 return applyWebPlayerAppearance(project,{...appearance,skin:{...skin,screens}});
}


export function captureNativeObjectGroup(screens:WebPlayerScreens,surface:WebNativeRegionSurface,objects:readonly WebNativeObjectDescriptor[],ids:readonly string[],id:string,name:string):WebNativeObjectGroup{
 const selected=[...new Set(ids)].map(id=>objects.find(row=>row.id===id));if(!selected.length||selected.length>64||selected.some(row=>!row))throw Error('请选择1—64个当前可编辑的成员。');
 const rows=(selected as WebNativeObjectDescriptor[]).sort((a,b)=>nativeNavigationAncestors(objects,a.id).length-nativeNavigationAncestors(objects,b.id).length),keys=new Map(rows.map((row,index)=>[row.id,'member_'+(index+1)]));
 const members=rows.map(object=>{
  let fields={};try{const {id:_id,name:_name,part:_part,...value}=captureNativeObjectStyle(screens,{surface,part:object.part,object},'native_group_capture','组合成员');fields=value;}catch(error){if(!(error instanceof Error)||!error.message.startsWith('请先调整至少'))throw error;}
  return {key:keys.get(object.id)!,label:object.label,part:object.part,role:role(object.label),...(object.parentId&&keys.has(object.parentId)?{parentKey:keys.get(object.parentId)!}:{}),...fields};
 });
 const result={id,name:name.trim(),surface,members};if(!isWebNativeObjectGroup(result))throw Error('请检查组合名称、成员关系与参数；名称需要1—80个字符。');return structuredClone(result);
}
export function saveNativeObjectGroup(screens:WebPlayerScreens,group:WebNativeObjectGroup,replaceMembers=false):WebPlayerScreens{
 if(!isWebNativeObjectGroup(group))throw Error('组合内容或成员关系无效。');const groups=screens.objectGroups??[];
 if(groups.some(row=>row.id!==group.id&&row.name===group.name))throw Error('已有同名组合，请换个名称或更新原组合。');
 if(!groups.some(row=>row.id===group.id)&&groups.length>=32)throw Error('本工程已保存32个内部组合，请更新或移除不再使用的组合。');
 const previous=groups.find(row=>row.id===group.id);
 const next=pruneWebNativePresetPins({...screens,objectGroups:previous?groups.map(row=>row.id===group.id?structuredClone(group):row):[...groups,structuredClone(group)]},replaceMembers?group.id:undefined);
 return pruneNativeGroupTakeProfiles(next,previous,replaceMembers);
}
export function nextNativeGroupId(screens:WebPlayerScreens):string{
 let index=1;
 while(screens.objectGroups?.some(row=>row.id==='native_group_'+index))index++;
 return 'native_group_'+index;
}
export function captureNativeSelectionRecipe(surface:WebNativeRegionSurface,objects:readonly WebNativeObjectDescriptor[],changes:readonly NativeBatchChange[],id:string,name:string,roles:Readonly<Record<string,string>>={}):WebNativeObjectGroup{
 const selected=changes.filter(row=>row.fields.length);
 if(!selected.length||selected.length>64)throw Error('请选择1—64个有待保存字段的对象。');
 const pool=selected.map(row=>{
  const object=objects.find(object=>object.id===row.id);
  if(!object)throw Error('取值对象已不存在，请重新打开保存。');
  return {object,change:row};
 }).sort((a,b)=>nativeNavigationAncestors(objects,a.object.id).length-nativeNavigationAncestors(objects,b.object.id).length);
 const keys=new Map(pool.map(({object},index)=>[object.id,'member_'+(index+1)]));
 const members=pool.map(({object,change})=>{
  const values=Object.fromEntries(change.fields.map(field=>[field.key,field.after]));
  const {id:_id,name:_name,part:_part,recipe,...fields}=captureNativeStyleRecipe(object.part,keys.get(object.id)!,object.label,values);
  const inherit=change.fields.filter(field=>field.after===undefined).map(field=>field.key);
  return {key:keys.get(object.id)!,part:object.part,label:object.label,role:(roles[object.id]??role(object.label)).trim(),
   ...(object.parentId&&keys.has(object.parentId)?{parentKey:keys.get(object.parentId)!}:{}),...fields,recipe:{...recipe!,...(inherit.length?{inherit}:{})}};
 });
 const result={id,name:name.trim(),surface,members};
 if(!isWebNativeObjectGroup(result))throw Error('请检查配方名称和对象角色，均需1—80个字符。');
 return structuredClone(result);
}
export function removeNativeObjectGroup(screens:WebPlayerScreens,id:string):WebPlayerScreens{
 const {objectGroups,...rest}=screens,rows=objectGroups?.filter(row=>row.id!==id)??[];
 return pruneNativeGroupTakeProfiles(pruneWebNativePresetPins(rows.length?{...rest,objectGroups:rows}:rest),objectGroups?.find(row=>row.id===id),true);
}
/** Suggest only unique compatible roles in the actual mapped parent. Ambiguity remains an explicit choice. */
export function suggestNativeGroupMapping(group:WebNativeObjectGroup,objects:readonly WebNativeObjectDescriptor[],scope:readonly string[],overrides:NativeGroupMapping={}):NativeGroupMapping{
 // Manual edits must not silently steal another member’s suggested target; show the conflict for review.
 const result:Record<string,string>={...overrides},used=new Set<string>(),pool=objects.filter(row=>scope.includes(row.id));let pending=[...group.members];
 for(let pass=0;pass<group.members.length&&pending.length;pass++){
  const next:WebNativeObjectGroupMember[]=[];
  for(const member of pending){if(Object.hasOwn(overrides,member.key))continue;if(member.parentKey&&!result[member.parentKey]){next.push(member);continue;}
   // Copies can intentionally keep a role. Never guess which duplicate should
   // receive the original target, or fall back to an unrelated remaining field.
   if(group.members.some(other=>other.key!==member.key&&other.parentKey===member.parentKey&&other.role===member.role&&compatibleNativeStyle(other.part,member.part)))continue;
   const candidates=(member.parentKey?objects.filter(row=>row.parentId===result[member.parentKey!]):pool.filter(row=>!row.parentId||!scope.includes(row.parentId))).filter(row=>!used.has(row.id)&&compatibleNativeStyle(member.part,row.part));
   const exact=candidates.filter(row=>role(row.label)===member.role),matches=exact.length?exact:candidates.length===1?candidates:[];
   if(matches.length===1){result[member.key]=matches[0]!.id;used.add(matches[0]!.id);}
  }pending=next;
 }return result;
}
export function applyNativeObjectGroup(screens:WebPlayerScreens,surface:WebNativeRegionSurface,objects:readonly WebNativeObjectDescriptor[],group:WebNativeObjectGroup,mapping:NativeGroupMapping,enabled:readonly string[],options:NativeStyleOptions,exceptions?:NativeGroupFieldExceptions){
 if(!isWebNativeObjectGroup(group))throw Error('组合内容无效，请重新选择。');const rows=group.members.filter(member=>enabled.includes(member.key)),used=new Set<string>();
 for(const member of rows){const target=objects.find(row=>row.id===mapping[member.key]);if(!target)throw Error(`请为“${member.label}”选择目标，或取消取用此成员。`);if(used.has(target.id))throw Error('同一个目标对象不能同时对应两个组合成员。');if(!compatibleNativeStyle(member.part,target.part))throw Error(`“${member.label}”与目标类型不同。`);used.add(target.id);}
 let candidate=screens;const members:{key:string;source:string;target:string;fields:ReturnType<typeof nativeObjectDifferences>}[]=[];
 for(const member of rows){
  const target=objects.find(row=>row.id===mapping[member.key])!,{key,label}=member;
  const before=candidate.objects?.[surface]?.[target.id],destination={surface,part:target.part,object:target};
  const source=nativeGroupMemberStyle(member,exceptions?.[key]);
  if(source)candidate=applyNativeObjectStyle(candidate,destination,source,options);
  members.push({key,source:label,target:target.label,fields:nativeObjectDifferences(before,candidate.objects?.[surface]?.[target.id])});
 }
 if(!isWebPlayerScreens(candidate))throw Error('取用结果包含无效参数，请调整成员与范围。');
 return {screens:candidate,members,changed:members.filter(row=>row.fields.length).length};
}
