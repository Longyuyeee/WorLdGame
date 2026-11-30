import {
 applyWebReadingGroup,applyWebReadingGroupFieldEdits,captureWebReadingGroup,defaultWebPlayerSkin,isWebReadingGroupPresets,
 webReadingGroupFieldPart,webReadingGroupFieldValues,WEB_READING_GROUP_PART_LABELS,WEB_READING_TARGETS,
 type WebPlayerSkin,type WebReadingGroupPart,type WebReadingGroupPreset,type WebReadingObjectTarget,
} from '@world-studio/project-domain';
import {readingSelectionFieldChanges,readingSelectionFieldLabel,readingSelectionFieldValue} from './reading-selection-presets';
import {sameLayoutLibraryValue} from './layout-group-editing';

const allParts=Object.keys(WEB_READING_GROUP_PART_LABELS) as WebReadingGroupPart[];
const placementKeys=['placement.enabled','placement.inset','placement.desktop.primary','placement.desktop.secondary',
 'placement.mobile.primary','placement.mobile.secondary'];
const contains=(parent:string,key:string)=>parent===key||key.startsWith(parent+'.');
const inScope=(group:WebReadingGroupPreset,target:WebReadingObjectTarget,part:WebReadingGroupPart)=>
 !group.scope||group.scope.targets.includes(target)&&group.scope.parts.includes(part);

export function previewReadingGroupVersion(skin:WebPlayerSkin,group:WebReadingGroupPreset){
 return applyWebReadingGroup(skin,group,WEB_READING_TARGETS,allParts,group.recipe?.merge??false);
}

function groupSnapshot(group:WebReadingGroupPreset){
 const {scope:_scope,recipe:_recipe,...snapshot}=group;
 return previewReadingGroupVersion(defaultWebPlayerSkin(),snapshot);
}

export function compareReadingGroupVersions(original:WebReadingGroupPreset,source:WebReadingGroupPreset){
 const originalSkin=groupSnapshot(original),sourceSkin=groupSnapshot(source);
 const scopedSource={...source,scope:source.scope??{targets:WEB_READING_TARGETS,parts:allParts}};
 let outsideScope=0,unavailableInheritance=0;
 const rows=WEB_READING_TARGETS.map(target=>{
  const before=webReadingGroupFieldValues(originalSkin,target),raw=webReadingGroupFieldValues(sourceSkin,target);
  // The scoped application brings only B's concrete branch/option entries into A's existing rows.
  const options=webReadingGroupFieldValues(applyWebReadingGroup(originalSkin,scopedSource,[target],['options'],source.recipe?.merge??false),target);
  const keys=source.recipe?.fields[target]??(source.recipe?[]:[
   ...readingSelectionFieldChanges(before,raw,[],[],true).flatMap(field=>field.key==='placement'?[]:[field.key]),
   ...(target==='dialogue'?placementKeys:[]),
  ]);
  const fields=keys.flatMap(key=>{
   const part=webReadingGroupFieldPart(target,key),path=key.split('.');
   if(!part||!inScope(source,target,part))return [];
   const old=readingSelectionFieldValue(before,path);
   const next=readingSelectionFieldValue(part==='options'?options:raw,path);
   const stored=original.recipe
    ?!!original.recipe.fields[target]?.some(field=>contains(field,key))
    :inScope(original,target,part);
   if(stored&&sameLayoutLibraryValue(old,next))return [];
   if(next===undefined&&(part==='options'||source.recipe?.merge||!stored))return [];
   if(!original.recipe&&!inScope(original,target,part)){outsideScope++;return [];}
   if(next===undefined&&original.recipe?.merge){unavailableInheritance++;return [];}
   return [{id:JSON.stringify([target,key]),key,path,part,label:readingSelectionFieldLabel(key),before:old,after:next,stored}];
  });
  return {target,fields};
 }).filter(row=>row.fields.length);
 return {rows,outsideScope,unavailableInheritance,merge(ids:readonly string[]){
  const selected=new Set(ids);
  let skin=originalSkin;
  const fields={...original.recipe?.fields};
  const targets=new Set(original.scope?.targets??[]),parts=new Set(original.scope?.parts??[]);
  for(const row of rows){
   const taken=row.fields.filter(field=>selected.has(field.id));
   if(!taken.length)continue;
   skin=applyWebReadingGroupFieldEdits(skin,row.target,taken);
   if(!original.recipe)continue;
   const keys=new Set(fields[row.target]??[]);
   for(const field of taken){
    if(![...keys].some(key=>contains(key,field.key))){
     for(const key of keys)if(contains(field.key,key))keys.delete(key);
     keys.add(field.key);
    }
    parts.add(field.part);
   }
   fields[row.target]=[...keys];targets.add(row.target);
  }
  const saved=captureWebReadingGroup(skin,original.id,original.name);
  const next={...saved,...(original.recipe?{scope:{targets:[...targets],parts:[...parts]},recipe:{...original.recipe,fields}}:
   original.scope?{scope:original.scope}:{})};
  if(!isWebReadingGroupPresets([next]))throw Error('选中的字段组合不符合阅读参数范围，请调整勾选。');
  return next;
 }};
}
