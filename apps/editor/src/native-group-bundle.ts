import {applyWebPlayerAppearance,defaultWebPlayerScreens,defaultWebPlayerSkin,DEFAULT_WEB_PLAYER_APPEARANCE,exportProjectBinaryZip,importProjectBinaryZip,isWebNativeObjectGroup,mapNativeContent,mergeWebNativeContent,nativeContentValues,ProjectArchiveError,readWebPlayerAppearance,resolveWebNativeContent,webPlayerSkinReferences,type CanonicalProject,type JsonObject,type WebNativeContent,type WebNativeContentScope,type WebNativeContentValue,type WebNativeObjectDescriptor,type WebNativeObjectGroup,type WebNativeRegionSurface} from '@world-studio/project-domain';
import type {AssetLibraryReader} from './asset-library-card';
import {applySkinImportPlan,prepareSkinImport,readSkinBundleFiles,skinBundleAssets,skinBundleFiles,SKIN_BUNDLE_MAX_BYTES,type SkinAssetChoice,type SkinBundle,type SkinImportPlan} from './player-skin-bundle';
import {applyNativeObjectGroup,nativeGroupCandidateProject,saveNativeObjectGroup,type NativeGroupFieldExceptions,type NativeGroupMapping} from './native-object-groups';
import {mergeNativeGroupVersion,nativeGroupVersionMembers,nativeGroupVersionProfileImpact,saveNativeGroupVersion} from './native-group-version';
import type {NativeStyleOptions} from './native-object-styles';
import type {LayoutVariableReference,LayoutVariableType} from './layout-interaction-reuse';

export const NATIVE_GROUP_BUNDLE_MAX_BYTES=SKIN_BUNDLE_MAX_BYTES;
const descriptor='native-group.json';
export interface NativeGroupBundle extends SkinBundle {readonly group:WebNativeObjectGroup;readonly variableReferences:readonly LayoutVariableReference[];}
/** A missing entry needs a decision; @fallback explicitly removes that source binding. */
export type NativeGroupVariableChoices=Readonly<Record<string,string>>;
export interface NativeGroupImportOptions {name:string;sameName:'copy'|'replace';purpose:'library'|'apply';surface:WebNativeRegionSurface;variables:NativeGroupVariableChoices;mapping:NativeGroupMapping;members:readonly string[];take:NativeStyleOptions;excludedFields?:NativeGroupFieldExceptions;}
export interface NativeGroupImportPlan extends SkinImportPlan {readonly contentKind:'native-group';readonly group:WebNativeObjectGroup;readonly surface:WebNativeRegionSurface;readonly purpose:'library'|'apply'|'update';readonly candidateProject:CanonicalProject;readonly mappedMembers:number;readonly changedObjects:number;readonly memberChanges:ReturnType<typeof applyNativeObjectGroup>['members'];}
function portableAppearance(group:WebNativeObjectGroup){if(!isWebNativeObjectGroup(group))throw Error('组合名称、成员关系或参数无效。');const skin=defaultWebPlayerSkin();return {...DEFAULT_WEB_PLAYER_APPEARANCE,skin:{...skin,fonts:{...skin.fonts,body:'sans' as const},screens:{...defaultWebPlayerScreens(),objectGroups:[group]}}};}
export function nativeGroupVariableReferences(group:WebNativeObjectGroup,variables:readonly JsonObject[]=[]):readonly LayoutVariableReference[]{
 const found=new Map<string,LayoutVariableType>();for(const member of group.members)for(const content of [member.content,member.mobileContent])for(const value of nativeContentValues(content))if(value.textBinding){const {variableId:id,type}=value.textBinding;if(found.has(id)&&found.get(id)!==type)throw Error('同一来源变量被绑定为不同类型，请先修正组合。');found.set(id,type);}
 return [...found].map(([id,type])=>({id,type,name:String(variables.find(row=>row.id===id)?.name??id).slice(0,200)||id}));
}
export function nativeGroupBundleAssets(project:CanonicalProject,group:WebNativeObjectGroup){return skinBundleAssets(project,portableAppearance(group));}
export async function exportNativeGroupBundle(project:CanonicalProject,group:WebNativeObjectGroup,reader:AssetLibraryReader|null,publicCredits:string,privateSources=false,signal?:AbortSignal):Promise<Uint8Array>{
 const files=await skinBundleFiles(project,portableAppearance(group),group.name,reader,publicCredits,privateSources,signal),skin=JSON.parse(new TextDecoder().decode(files['skin.json']!));delete files['skin.json'];
 files[descriptor]=new TextEncoder().encode(JSON.stringify({format:'world-native-object-group-bundle',schemaVersion:1,group,variableReferences:nativeGroupVariableReferences(group,project.variables.variables),assets:skin.assets,publicCredits:skin.publicCredits,sources:skin.sources}));
 if(files[descriptor].byteLength>512*1024)throw Error('组合说明最多512 KB，请精简成员或来源记录。');signal?.throwIfAborted();return exportProjectBinaryZip(files);
}
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
export async function readNativeGroupBundle(bytes:Uint8Array,signal?:AbortSignal):Promise<NativeGroupBundle>{
 signal?.throwIfAborted();if(bytes.byteLength>NATIVE_GROUP_BUNDLE_MAX_BYTES)throw Error('组合包最多64 MB素材加512 KB说明。');
 let files:Record<string,Uint8Array>;try{files=importProjectBinaryZip(bytes,{maxEntries:25,maxEntryBytes:32*1024*1024,maxTotalBytes:NATIVE_GROUP_BUNDLE_MAX_BYTES});}catch(error){throw Error(error instanceof ProjectArchiveError&&error.code==='UNSUPPORTED_COMPRESSION'?'请选择本应用导出的 .worldnative.zip，保留原包无需重新压缩。':'内部组合包目录或内容无效。');}
 if(!files[descriptor]||files[descriptor].byteLength>512*1024)throw Error('缺少有效的 native-group.json，请选择内部组合包。');
 let value:unknown;try{value=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(files[descriptor]));}catch{throw Error('内部组合说明不是有效的UTF-8 JSON。');}
 if(!object(value)||Object.keys(value).sort().join(',')!=='assets,format,group,publicCredits,schemaVersion,sources,variableReferences'||value.format!=='world-native-object-group-bundle'||value.schemaVersion!==1||!isWebNativeObjectGroup(value.group)||!Array.isArray(value.assets))throw Error('内部组合包格式、成员关系或参数无效。');
 const group=value.group,inferred=nativeGroupVariableReferences(group),refs=value.variableReferences;
 if(!Array.isArray(refs)||refs.length!==inferred.length||new Set(refs.map(row=>object(row)?row.id:undefined)).size!==refs.length||!refs.every(row=>object(row)&&Object.keys(row).sort().join(',')==='id,name,type'&&typeof row.name==='string'&&!!row.name.trim()&&row.name.length<=200&&inferred.some(ref=>ref.id===row.id&&ref.type===row.type)))throw Error('变量引用说明与组合绑定不一致。');
 const appearance=portableAppearance(group),configuration=JSON.stringify({format:'world-player-skin',schemaVersion:1,name:group.name,appearance,assets:value.assets.map(row=>{const asset=object(row)?row:{},source=object(asset.source)?asset.source:{};return {assetId:asset.assetId,displayName:asset.displayName,digest:source.digest};})});
 delete files[descriptor];if(Object.hasOwn(files,'skin.json'))throw Error('内部组合包包含未声明的皮肤配置。');files['skin.json']=new TextEncoder().encode(JSON.stringify({format:'world-player-skin-bundle',schemaVersion:1,configuration,assets:value.assets,publicCredits:value.publicCredits,sources:value.sources}));
 const bundle=await readSkinBundleFiles(files,signal);return {...bundle,group,variableReferences:refs as LayoutVariableReference[]};
}
export function nativeGroupVariableChoiceError(references:readonly LayoutVariableReference[],variables:readonly JsonObject[],choices:NativeGroupVariableChoices):string{
 const used=new Set<string>();for(const ref of references){const id=choices[ref.id];if(id==='@fallback')continue;const target=variables.find(row=>row.id===id);if(!target||target.type!==ref.type)return `请为“${ref.name}”选择同类型目标变量或明确使用回退文字。`;if(used.has(id!))return '不同来源变量需要分别对应，不能合并到同一个目标变量。';used.add(id!);}return '';
}
function remapVariables(group:WebNativeObjectGroup,choices:NativeGroupVariableChoices):WebNativeObjectGroup{
 return {...group,members:group.members.map(member=>{
  const map=(content:WebNativeContent|undefined,mobile:boolean)=>content?mapNativeContent(content,(value:WebNativeContentValue)=>{
   if(!value.textBinding)return value;const scope:WebNativeContentScope=value===content?'base':Object.entries(content.states??{}).find(([,row])=>row===value)?.[0] as WebNativeContentScope??'base',effective=resolveWebNativeContent(mergeWebNativeContent(member.content,...(mobile?[member.mobileContent]:[])),scope),next={...value},choice=choices[value.textBinding.variableId];
   const field=`${mobile?'mobileContent':'content'}.${scope}.textBinding`;
   const takesBinding=!member.recipe||member.recipe.fields.includes(field)&&!member.recipe.inherit?.includes(field);
   if(choice==='@fallback'){delete next.textBinding;if(takesBinding&&effective.mode==='variable'){next.mode=effective.text?.trim()?'custom':'native';if(effective.text?.trim())next.text=effective.text;}}
   else {next.textBinding={...value.textBinding,variableId:choice!};if(takesBinding&&effective.mode==='variable')next.mode='variable';}return next;
  }):undefined;
  const common=map(member.content,false),mobile=map(member.mobileContent,true);return {...member,...(common?{content:common}:{}),...(mobile?{mobileContent:mobile}:{})};
 })};
}
async function prepareNativeGroupResources(bundle:NativeGroupBundle,project:CanonicalProject,choices:Readonly<Record<string,SkinAssetChoice>>,variables:NativeGroupVariableChoices,reader:AssetLibraryReader|null,signal?:AbortSignal){
 const error=nativeGroupVariableChoiceError(bundle.variableReferences,project.variables.variables,variables);if(error)throw Error(error);
 const resources=await prepareSkinImport(bundle,project,choices,reader,signal);
 const incoming=remapVariables(resources.appearance.skin!.screens!.objectGroups![0]!,variables);
 const scopeFonts=new Set(resources.inputs.filter(row=>row.kind==='font').map(row=>row.assetId));
 const inputs=resources.inputs.map(row=>scopeFonts.has(row.assetId)?{...row,preservedFields:{...row.preservedFields,fontScope:'component'}}:row);
 const assets={...resources.previewProject.assets,assets:resources.previewProject.assets.assets.map((row):JsonObject=>scopeFonts.has(String(row.assetId??row.id))
  ?{...row,assetIndexMetadata:{...(row.assetIndexMetadata as JsonObject),fontScope:'component'}}:row)};
 return {resources:{...resources,inputs},incoming,assets};
}

export async function prepareNativeGroupImport(bundle:NativeGroupBundle,project:CanonicalProject,choices:Readonly<Record<string,SkinAssetChoice>>,reader:AssetLibraryReader|null,objects:readonly WebNativeObjectDescriptor[],options:NativeGroupImportOptions,signal?:AbortSignal):Promise<NativeGroupImportPlan>{
 const {content,appearanceStates,contentScopes}=options.take;
 if ((content==='all'||content==='appearance') && appearanceStates?.length===0 ||
     (content==='all'||content==='content') && contentScopes?.length===0) throw Error('至少勾选一个要取用的状态。');
 const {resources,incoming,assets}=await prepareNativeGroupResources(bundle,project,choices,options.variables,reader,signal);
 const current=readWebPlayerAppearance(project)??DEFAULT_WEB_PLAYER_APPEARANCE,skin=current.skin??{...defaultWebPlayerSkin(current.theme,current.accent),libraryOnly:'native' as const},screens=skin.screens??defaultWebPlayerScreens(),library=screens.objectGroups??[],name=options.name.trim();
 const duplicate=library.find(row=>row.name.toLocaleLowerCase()===name.toLocaleLowerCase());let index=1;while(library.some(row=>row.id==='native_group_'+index))index++;
 if(duplicate&&options.sameName!=='replace')throw Error('已有同名内部组合，请换个名称或明确替换库内组合。');
 const group={...incoming,id:duplicate&&options.sameName==='replace'?duplicate.id:'native_group_'+index,name},stored=saveNativeObjectGroup(screens,group,!!duplicate),members=options.purpose==='apply'?options.members:options.members.filter(key=>!!options.mapping[key]);
 if(options.purpose==='apply'&&!members.length)throw Error('请至少启用一个成员，或选择只存入组合库。');
 const adopted=applyNativeObjectGroup(stored,options.surface,objects,group,options.mapping,members,options.take,options.excludedFields);
 const base={...project,assets},nextSkin={...skin,screens:options.purpose==='apply'?adopted.screens:stored};if(options.purpose==='apply')delete nextSkin.libraryOnly;const appearance={...current,skin:nextSkin},plan={...resources,contentKind:'native-group' as const,baseVariables:JSON.stringify(project.variables),appearance,group,surface:options.surface,purpose:options.purpose,mappedMembers:members.length,changedObjects:adopted.changed,memberChanges:adopted.members};
 const previewProject=applySkinImportPlan(base,plan),{libraryOnly:_only,...previewSkin}=appearance.skin,candidateProject=applyWebPlayerAppearance(previewProject,{...appearance,skin:{...previewSkin,screens:adopted.screens}});signal?.throwIfAborted();return {...plan,previewProject,candidateProject};
}

interface VersionSide {readonly mapping:NativeGroupMapping;readonly members:readonly string[];}
const versionRange:NativeStyleOptions={content:'all',devices:'both',device:'desktop',state:'all',replace:false};

export async function prepareNativeGroupVersion(bundle:NativeGroupBundle,project:CanonicalProject,choices:Readonly<Record<string,SkinAssetChoice>>,
 reader:AssetLibraryReader|null,objects:readonly WebNativeObjectDescriptor[],options:{originalId:string;surface:WebNativeRegionSurface;
 variables:NativeGroupVariableChoices;original:VersionSide;incoming:VersionSide},signal?:AbortSignal){
 const current=readWebPlayerAppearance(project),skin=current?.skin,screens=skin?.screens;
 const original=screens?.objectGroups?.find(group=>group.id===options.originalId);
 if(!current||!skin||!screens||!original)throw Error('请选择要更新的库内配方。');
 const {surface}=options;
 const {mapping,members}=options.original;
 const {mapping:mappingB,members:membersB}=options.incoming;
 const before=applyNativeObjectGroup(screens,surface,objects,original,mapping,members,versionRange);
 const {resources,incoming,assets}=await prepareNativeGroupResources(bundle,project,choices,options.variables,reader,signal);
 const source=applyNativeObjectGroup(screens,surface,objects,incoming,mappingB,membersB,versionRange);
 const review=nativeGroupVersionMembers(original,incoming,mapping,mappingB,members,membersB);
 if(!review.length)throw Error('两版至少要有一对成员对应到同一个目标对象。');
 const stagedProject={...project,assets};
 return {
  original,incoming,review,reader:resources.reader??reader,
  before:{project:nativeGroupCandidateProject(project,before.screens),members:before.members},
  source:{project:nativeGroupCandidateProject(stagedProject,source.screens),members:source.members},
  draft(selected:readonly string[]){
   if(!selected.length||selected.some(id=>!review.some(row=>row.fields.some(field=>field.id===id))))throw Error('请选择要合入的配方字段。');
   const group=mergeNativeGroupVersion(original,review,selected);
   const affected=nativeGroupVersionProfileImpact(screens,group.id,review,selected);
   const stored=saveNativeGroupVersion(screens,group,affected);
   const applied=applyNativeObjectGroup(stored,surface,objects,group,mapping,members,versionRange);
   const previous=new Set(webPlayerSkinReferences(portableAppearance(original).skin));
   const used=new Set(webPlayerSkinReferences(portableAppearance(group).skin).filter(id=>!previous.has(id)));
   const inputs=resources.inputs.filter(row=>used.has(row.assetId));
   const records=resources.records.filter(row=>used.has(row.assetId));
   const kept=new Set([...project.assets.assets.map(row=>String(row.assetId??row.id)),...inputs.map(row=>row.assetId)]);
   const base={...project,assets:{...assets,assets:assets.assets.filter(row=>kept.has(String(row.assetId??row.id)))}};
   const plan={...resources,inputs,records,contentKind:'native-group' as const,baseVariables:JSON.stringify(project.variables),
    appearance:{...current,skin:{...skin,screens:stored}},group,surface,purpose:'update' as const,
    mappedMembers:review.length,changedObjects:applied.changed,memberChanges:applied.members};
   const previewProject=applySkinImportPlan(base,plan);
   const update:NativeGroupImportPlan={...plan,previewProject,candidateProject:nativeGroupCandidateProject(previewProject,applied.screens)};
   return {update,affected};
  },
 };
}

export type NativeGroupVersionCheck=Awaited<ReturnType<typeof prepareNativeGroupVersion>>;
