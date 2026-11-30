import {
 isWebNativeObjectGroup,webNativeStyleFieldValues,type WebNativeGroupTakeProfile,type WebNativeObjectGroup,
 type WebNativeObjectGroupMember,type WebPlayerScreens,
} from '@world-studio/project-domain';
import {nativeObjectFieldLabel} from './native-object-batch';
import {saveNativeObjectGroup,type NativeGroupMapping} from './native-object-groups';
import {compatibleNativeStyle,nativeStyleRangeIncludesField,sparseNativeStyle} from './native-object-styles';

type FieldUse={kind:'keep'}|{kind:'inherit'}|{kind:'value';value:unknown};

export interface NativeGroupVersionField {
 id:string;
 key:string;
 label:string;
 before:FieldUse;
 after:FieldUse;
}
export interface NativeGroupVersionMember {
 target:WebNativeObjectGroupMember;
 source:WebNativeObjectGroupMember;
 targetId:string;
 fields:readonly NativeGroupVersionField[];
}

function fieldUse(member:WebNativeObjectGroupMember,values:Readonly<Record<string,unknown>>,key:string):FieldUse{
 if(member.recipe?!member.recipe.fields.includes(key):!Object.hasOwn(values,key))return {kind:'keep'};
 if(member.recipe?.inherit?.includes(key)||values[key]===undefined)return {kind:'inherit'};
 return {kind:'value',value:values[key]};
}

/** Pair the members explicitly mapped to the same page object in the two previews. */
export function nativeGroupVersionMembers(
 original:WebNativeObjectGroup,version:WebNativeObjectGroup,mapping:NativeGroupMapping,mappingB:NativeGroupMapping,
 active:readonly string[],activeB:readonly string[],
):readonly NativeGroupVersionMember[]{
 return original.members.flatMap(target=>{
  const targetId=mapping[target.key];
  if(!targetId||!active.includes(target.key))return [];
  const matches=version.members.filter(member=>activeB.includes(member.key)&&mappingB[member.key]===targetId);
  const source=matches[0];
  if(matches.length!==1||!source||!compatibleNativeStyle(source.part,target.part))return [];
  const before=webNativeStyleFieldValues(target),after=webNativeStyleFieldValues(source);
  const keys=new Set([...(target.recipe?.fields??Object.keys(before)),...(source.recipe?.fields??Object.keys(after))]);
  const fields=[...keys].flatMap(key=>{
   const from=fieldUse(target,before,key),to=fieldUse(source,after,key);
   if(JSON.stringify(from)===JSON.stringify(to))return [];
   return [{id:JSON.stringify([target.key,source.key,key]),key,label:nativeObjectFieldLabel(key),before:from,after:to}];
  });
  return [{target,source,targetId,fields}];
 });
}

export function mergeNativeGroupVersion(
 original:WebNativeObjectGroup,review:readonly NativeGroupVersionMember[],selected:readonly string[],
):WebNativeObjectGroup{
 const chosen=new Set(selected);
 const members=original.members.map(member=>{
  const changes=review.find(row=>row.target.key===member.key)?.fields.filter(field=>chosen.has(field.id));
  if(!changes?.length)return member;
  const values={...webNativeStyleFieldValues(member)};
  const fields=new Set(member.recipe?.fields??Object.keys(values)),inherit=new Set(member.recipe?.inherit??[]);
  const exact=!!member.recipe||changes.some(field=>field.after.kind!=='value');
  for(const {key,after} of changes){
   inherit.delete(key);
   if(after.kind==='keep'){fields.delete(key);continue;}
   fields.add(key);
   if(after.kind==='value')values[key]=after.value;
   else{delete values[key];inherit.add(key);}
  }
  const {key,label,part,role,parentKey}=member;
  return {key,label,part,role,...(parentKey?{parentKey}:{}),...sparseNativeStyle(values),
   ...(exact?{recipe:{fields:[...fields],...(inherit.size?{inherit:[...inherit]}:{})}}:{})};
 });
 const result={...original,members};
 if(!isWebNativeObjectGroup(result))throw Error('所选字段无法合入当前配方，请调整更新范围。');
 return result;
}

export function nativeGroupVersionProfileImpact(
 screens:WebPlayerScreens,groupId:string,review:readonly NativeGroupVersionMember[],selected:readonly string[],
):readonly WebNativeGroupTakeProfile[]{
 const chosen=new Set(selected);
 return (screens.nativeGroupTakeProfiles??[]).filter(profile=>profile.groupId===groupId&&profile.members.some(member=>
  review.some(row=>row.target.key===member.key&&row.fields.some(field=>chosen.has(field.id)
    &&(!row.target.recipe&&field.after.kind!=='value'||!member.excluded.includes(field.key)&&nativeStyleRangeIncludesField(profile.range,field.key)))),
 ));
}

export function saveNativeGroupVersion(screens:WebPlayerScreens,group:WebNativeObjectGroup,affected:readonly WebNativeGroupTakeProfile[]):WebPlayerScreens{
 const profiles=screens.nativeGroupTakeProfiles;
 return saveNativeObjectGroup(profiles&&affected.length?{...screens,nativeGroupTakeProfiles:profiles.map(profile=>
  affected.includes(profile)?{...profile,needsReview:true}:profile)}:screens,group);
}
