import {applyWebPlayerAppearance,defaultWebPageLayout,defaultWebPlayerLayout,defaultWebPlayerSkin,DEFAULT_WEB_PLAYER_APPEARANCE,exportProjectBinaryZip,importProjectBinaryZip,isWebLayoutComponentGroup,ProjectArchiveError,readWebPlayerAppearance,webLayoutActions,webPlayerSkinReferences,type CanonicalProject,type JsonObject,type WebLayoutComponent,type WebLayoutComponentGroup,type WebLayoutSurface} from '@world-studio/project-domain';
import type {AssetLibraryReader} from './asset-library-card';
import {applySkinImportPlan,prepareSkinImport,readSkinBundleFiles,skinBundleAssets,skinBundleFiles,SKIN_BUNDLE_MAX_BYTES,type SkinAssetChoice,type SkinBundle,type SkinImportPlan} from './player-skin-bundle';
import {LAYOUT_CONDITION_TARGETS,layoutVariableMappingError,layoutVariableReferences,remapLayoutInteraction,type LayoutVariableReference} from './layout-interaction-reuse';
import {applyLayoutComponentGroup,layoutGroupName,nextLayoutGroupId,saveLayoutComponentGroup,type LayoutGroupPlan,type LayoutGroupResult} from './layout-component-groups';
import {layoutBatchPreviewProject} from './layout-batch-plan';
import {saveLayoutTemplate} from './layout-component-templates';

export const LAYOUT_GROUP_BUNDLE_MAX_BYTES=SKIN_BUNDLE_MAX_BYTES;
const descriptor='component-group.json';
const object=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==='object'&&!Array.isArray(value);
export interface LayoutGroupPageReference {readonly id:string;readonly name:string;}
export interface LayoutGroupBundle extends SkinBundle {readonly group:WebLayoutComponentGroup;readonly variableReferences:readonly LayoutVariableReference[];readonly pageReferences:readonly LayoutGroupPageReference[];}
export interface LayoutGroupImportOptions {
 readonly pageOnly?:boolean;
 readonly name:string;readonly sameName:'copy'|'replace';readonly purpose:'library'|'apply';readonly surface:WebLayoutSurface;readonly customPageId?:string|undefined;
 readonly variables:Readonly<Record<string,string>>;readonly actions:Readonly<Record<string,string>>;readonly navigation:Readonly<Record<string,string>>;readonly placement:LayoutGroupPlan;readonly boundActionIds?:readonly string[]|undefined;
}
export interface LayoutTransferImportPlan extends SkinImportPlan {
 readonly contentKind:'layout-group'|'component';readonly group:WebLayoutComponentGroup;readonly purpose:'library'|'apply';readonly surface:WebLayoutSurface;readonly customPageId?:string|undefined;
 readonly templateId?:string|undefined;readonly templateName?:string|undefined;
 readonly candidateProject:CanonicalProject;readonly placedIds:readonly string[];readonly changes:LayoutGroupResult['changes'];readonly skipped:readonly string[];
}
export interface LayoutGroupImportPlan extends LayoutTransferImportPlan {readonly contentKind:'layout-group';}
export interface LayoutGroupVersionImportPlan extends Omit<LayoutGroupImportPlan,'purpose'> {readonly purpose:'update';}
function groupAppearance(group:WebLayoutComponentGroup){
 if(!isWebLayoutComponentGroup(group))throw Error('组合名称、成员或参数无效。');
 const skin=defaultWebPlayerSkin();return {...DEFAULT_WEB_PLAYER_APPEARANCE,skin:{...skin,fonts:{...skin.fonts,body:'sans' as const},componentGroups:[group]}};
}
export function layoutGroupVariableReferences(group:WebLayoutComponentGroup,variables:readonly JsonObject[]=[]):readonly LayoutVariableReference[]{
 const refs=new Map<string,LayoutVariableReference>();for(const member of group.components)for(const ref of layoutVariableReferences(member,variables)){
  if(refs.has(ref.id)&&refs.get(ref.id)!.type!==ref.type)throw Error('同一来源变量在组合成员中使用了不同类型，请先修正组合。');refs.set(ref.id,ref);
 }return [...refs.values()];
}
export function layoutGroupPageReferences(group:WebLayoutComponentGroup,project?:CanonicalProject):readonly LayoutGroupPageReference[]{
 const pages=project?readWebPlayerAppearance(project)?.skin?.layout?.pages??[]:[];
 return [...new Set(group.components.flatMap(row=>row.navigation?.kind==='page'?[row.navigation.pageId]:[]))].map(id=>({id,name:pages.find(page=>page.id===id)?.name??id}));
}
export function layoutGroupBundleAssets(project:CanonicalProject,group:WebLayoutComponentGroup){return skinBundleAssets(project,groupAppearance(group));}
export async function exportLayoutGroupBundle(project:CanonicalProject,group:WebLayoutComponentGroup,reader:AssetLibraryReader|null,publicCredits:string,privateSources=false,signal?:AbortSignal):Promise<Uint8Array>{
 const files=await skinBundleFiles(project,groupAppearance(group),group.name,reader,publicCredits,privateSources,signal),skin=JSON.parse(new TextDecoder().decode(files['skin.json']!));delete files['skin.json'];
 files[descriptor]=new TextEncoder().encode(JSON.stringify({format:'world-layout-component-group-bundle',schemaVersion:1,group,variableReferences:layoutGroupVariableReferences(group,project.variables.variables),pageReferences:layoutGroupPageReferences(group,project),assets:skin.assets,publicCredits:skin.publicCredits,sources:skin.sources}));
 if(files[descriptor].byteLength>512*1024)throw Error('组合说明最多512 KB，请精简成员或来源记录。');signal?.throwIfAborted();return exportProjectBinaryZip(files);
}
export async function readLayoutGroupBundle(bytes:Uint8Array,signal?:AbortSignal):Promise<LayoutGroupBundle>{
 signal?.throwIfAborted();if(bytes.byteLength>LAYOUT_GROUP_BUNDLE_MAX_BYTES)throw Error('自由组合包最多64 MB素材加512 KB说明。');
 let files:Record<string,Uint8Array>;try{files=importProjectBinaryZip(bytes,{maxEntries:25,maxEntryBytes:32*1024*1024,maxTotalBytes:LAYOUT_GROUP_BUNDLE_MAX_BYTES});}catch(error){throw Error(error instanceof ProjectArchiveError&&error.code==='UNSUPPORTED_COMPRESSION'?'请选择本应用导出的 .worldgroup.zip，保留原包无需重新压缩。':'自由组合包目录或内容无效。');}
 if(!files[descriptor]||files[descriptor].byteLength>512*1024)throw Error('缺少有效的 component-group.json，请选择自由组合包。');
 let value:unknown;try{value=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(files[descriptor]));}catch{throw Error('自由组合说明不是有效的UTF-8 JSON。');}
 if(!object(value)||Object.keys(value).sort().join(',')!=='assets,format,group,pageReferences,publicCredits,schemaVersion,sources,variableReferences'||value.format!=='world-layout-component-group-bundle'||value.schemaVersion!==1||!isWebLayoutComponentGroup(value.group)||!Array.isArray(value.assets))throw Error('自由组合包格式或成员参数无效。');
 const group=value.group,refs=value.variableReferences,inferred=layoutGroupVariableReferences(group),pages=value.pageReferences,pageIds=layoutGroupPageReferences(group);
 if(!Array.isArray(refs)||refs.length!==inferred.length||new Set(refs.map(row=>object(row)?row.id:undefined)).size!==refs.length||!refs.every(row=>object(row)&&Object.keys(row).sort().join(',')==='id,name,type'&&typeof row.name==='string'&&!!row.name.trim()&&row.name.length<=200&&inferred.some(ref=>ref.id===row.id&&ref.type===row.type)))throw Error('变量引用说明与组合内容、条件或动作不一致。');
 if(!Array.isArray(pages)||pages.length!==pageIds.length||new Set(pages.map(row=>object(row)?row.id:undefined)).size!==pages.length||!pages.every(row=>object(row)&&Object.keys(row).sort().join(',')==='id,name'&&typeof row.name==='string'&&!!row.name.trim()&&row.name.length<=200&&pageIds.some(ref=>ref.id===row.id)))throw Error('页面去向说明与组合按钮不一致。');
 const appearance=groupAppearance(group),configuration=JSON.stringify({format:'world-player-skin',schemaVersion:1,name:group.name,appearance,assets:value.assets.map(row=>{const asset=object(row)?row:{},source=object(asset.source)?asset.source:{};return {assetId:asset.assetId,displayName:asset.displayName,digest:source.digest};})});
 delete files[descriptor];if(Object.hasOwn(files,'skin.json'))throw Error('自由组合包包含未声明的皮肤配置。');files['skin.json']=new TextEncoder().encode(JSON.stringify({format:'world-player-skin-bundle',schemaVersion:1,configuration,assets:value.assets,publicCredits:value.publicCredits,sources:value.sources}));
 const bundle=await readSkinBundleFiles(files,signal);return {...bundle,group,variableReferences:refs as LayoutVariableReference[],pageReferences:pages as LayoutGroupPageReference[]};
}
export function layoutGroupVariableChoiceError(refs:readonly LayoutVariableReference[],variables:readonly JsonObject[],choices:Readonly<Record<string,string>>):string{
 return layoutVariableMappingError(refs.filter(ref=>choices[ref.id]!=='@fallback'),variables,choices);
}
/** Explicit fallback drops whole affected condition/state rules, rather than changing their boolean meaning. */
function fallbackMember(member:WebLayoutComponent,choices:Readonly<Record<string,string>>):WebLayoutComponent{
 const next={...structuredClone(member)},fallback=(id:string)=>choices[id]==='@fallback';
 if(next.textBinding&&fallback(next.textBinding.variableId))delete next.textBinding;
 if(next.meter&&fallback(next.meter.variableId))next.meter={...next.meter,variableId:''};
 if(next.conditions){const conditions={...next.conditions};for(const key of LAYOUT_CONDITION_TARGETS)if(conditions[key]?.rules.some(row=>fallback(row.variableId)))delete conditions[key];if(Object.keys(conditions).length)next.conditions=conditions;else delete next.conditions;}
 if(next.interaction?.event){
  if(layoutVariableReferences({interaction:next.interaction}).some(row=>fallback(row.id)))delete next.interaction;
 }else if(next.interaction){const operations=next.interaction.operations.filter(row=>!fallback(row.variableId));if(operations.length)next.interaction={...next.interaction,operations};else delete next.interaction;}
 if(next.imageStates){const rules=next.imageStates.rules.filter(row=>!row.when.rules.some(rule=>fallback(rule.variableId)));if(rules.length)next.imageStates={...next.imageStates,rules};else delete next.imageStates;}
 if(next.appearanceStates){const rules=next.appearanceStates.rules.filter(row=>!row.when.rules.some(rule=>fallback(rule.variableId)));if(rules.length)next.appearanceStates={rules};else delete next.appearanceStates;}
 if(member.conditions&&!next.conditions&&next.motion?.emphasis?.trigger==='condition'){const motion={...next.motion};delete motion.emphasis;if(Object.keys(motion).length)next.motion=motion;else delete next.motion;}
 return next;
}
export function remapLayoutGroupForImport(bundle:LayoutGroupBundle,project:CanonicalProject,options:LayoutGroupImportOptions):WebLayoutComponentGroup{
 const error=layoutGroupVariableChoiceError(bundle.variableReferences,project.variables.variables,options.variables);if(error)throw Error(error);
 const pages=readWebPlayerAppearance(project)?.skin?.layout?.pages??[],allowed=webLayoutActions(options.surface);
 const components=bundle.group.components.map(member=>{
  const local=fallbackMember(member,options.variables),next={...remapLayoutInteraction(local,layoutVariableReferences(local),project.variables.variables,options.variables)};
  if(next.kind==='button'){
   const action=options.actions[next.id];if(!allowed.includes(action as WebLayoutComponent['action']))throw Error(`请为“${next.name??next.text}”选择目标页面支持的按钮动作。`);next.action=action as WebLayoutComponent['action'];
   const navigation=options.navigation[next.id];
   if(navigation==='none')delete next.navigation;else if(navigation==='back')next.navigation={kind:'back'};else if(navigation?.startsWith('page:')&&pages.some(page=>page.id===navigation.slice(5)))next.navigation={kind:'page',pageId:navigation.slice(5)};else throw Error(`请为“${next.name??next.text}”明确选择目标页面、返回或只执行按钮动作。`);
  }else next.action=allowed[0]!;
  return next;
 });
 const group={...bundle.group,surface:options.surface,name:layoutGroupName(options.name),components};if(!isWebLayoutComponentGroup(group))throw Error('对应后的组合参数无效，请检查动作与变量。');return group;
}
function layoutVersionMember(member:WebLayoutComponent):WebLayoutComponent{
 const {conditions:_conditions,interaction:_interaction,navigation:_navigation,...visual}=member;
 return member.meter?{...visual,meter:{...member.meter,variableId:''}}:visual;
}
export function layoutGroupVersionVariableReferences(bundle:LayoutGroupBundle){
 const used=new Set(bundle.group.components.flatMap(member=>layoutVariableReferences(layoutVersionMember(member)).map(ref=>ref.id)));
 return bundle.variableReferences.filter(ref=>used.has(ref.id));
}
async function prepareLayoutGroupResources(bundle:LayoutGroupBundle,group:WebLayoutComponentGroup,project:CanonicalProject,
 choices:Readonly<Record<string,SkinAssetChoice>>,reader:AssetLibraryReader|null,signal?:AbortSignal){
 const resources=await prepareSkinImport({...bundle,appearance:groupAppearance(group)},project,choices,reader,signal);
 const scoped=new Set(resources.inputs.filter(row=>row.kind==='font').map(row=>row.assetId));
 const inputs=resources.inputs.map(row=>scoped.has(row.assetId)?{...row,preservedFields:{...row.preservedFields,fontScope:'component'}}:row);
 const assets={...resources.previewProject.assets,assets:resources.previewProject.assets.assets.map((row):JsonObject=>scoped.has(String(row.assetId??row.id))
  ?{...row,assetIndexMetadata:{...(row.assetIndexMetadata as JsonObject),fontScope:'component'}}:row)};
 return {resources:{...resources,inputs},assets,incoming:resources.appearance.skin!.componentGroups![0]!};
}

function withLayoutTransferReadingSample(project:CanonicalProject,surface:WebLayoutSurface):CanonicalProject{
 if(surface!=='reading'||Object.values(project.scripts).some(script=>script.statements.some(row=>row.kind==='dialogue'||row.kind==='narration')))return project;
 const entry=project.manifest.entrySceneId,script=project.scripts[entry];
 if(!script)return project;
 return {...project,scripts:{...project.scripts,[entry]:{...script,statements:[
  {id:'transfer_preview_line',kind:'narration',textId:'transfer_preview_words',text:'在这里查看导入组件的外观与操作。此句只用于预览。'},
  {id:'transfer_preview_end',kind:'end',endingName:'组件预览完成'},
 ]}}};
}

export async function prepareLayoutGroupVersionImport(bundle:LayoutGroupBundle,project:CanonicalProject,choices:Readonly<Record<string,SkinAssetChoice>>,
 reader:AssetLibraryReader|null,options:Pick<LayoutGroupImportOptions,'surface'|'customPageId'|'variables'>,originalId:string,signal?:AbortSignal){
 const appearance=readWebPlayerAppearance(project),skin=appearance?.skin,library=skin?.componentGroups??[];
 const original=library.find(group=>group.id===originalId);
 if(!appearance||!skin||!original)throw Error('请选择要更新的库内自由组合。');
 const layout=skin.layout;
 const custom=layout?.pages?.find(page=>page.id===options.customPageId);
 if(options.customPageId&&(!custom||options.surface!=='menu'))throw Error('目标自定义页面已变化，请重新选择页面。');
 const page=custom?.layout??layout?.[options.surface];
 if(!page?.components.length)throw Error('请先在页面放入可对应的自由组件。');
 const references=layoutGroupVersionVariableReferences(bundle);
 const error=layoutGroupVariableChoiceError(references,project.variables.variables,options.variables);
 if(error)throw Error(error);
 const components=bundle.group.components.map(member=>{
  const visual=fallbackMember(layoutVersionMember(member),options.variables);
  const mapped=remapLayoutInteraction(visual,layoutVariableReferences(visual),project.variables.variables,options.variables);
  return {...mapped,action:webLayoutActions(options.surface)[0]!};
 });
 const group={...bundle.group,surface:options.surface,components};
 const {resources,assets,incoming}=await prepareLayoutGroupResources(bundle,group,project,choices,reader,signal);
 const staged=withLayoutTransferReadingSample({...project,assets},options.surface);
 return {page,original,incoming,project:staged,reader:resources.reader??reader,
  plan(updated:WebLayoutComponentGroup):LayoutGroupVersionImportPlan{
   if(updated.id!==original.id)throw Error('目标组合已变化，请重新检查。');
   const previous=new Set(webPlayerSkinReferences(groupAppearance(original).skin));
   const used=new Set(webPlayerSkinReferences(groupAppearance(updated).skin).filter(id=>!previous.has(id)));
   const inputs=resources.inputs.filter(row=>used.has(row.assetId)),records=resources.records.filter(row=>used.has(row.assetId));
   const kept=new Set([...project.assets.assets.map(row=>String(row.assetId??row.id)),...inputs.map(row=>row.assetId)]);
   const base={...project,assets:{...assets,assets:assets.assets.filter(row=>kept.has(String(row.assetId??row.id)))}};
   const plan={...resources,inputs,records,contentKind:'layout-group' as const,baseVariables:JSON.stringify(project.variables),
    appearance:{...appearance,skin:{...skin,componentGroups:saveLayoutComponentGroup(library,updated)}},group:updated,
    purpose:'update' as const,surface:options.surface,customPageId:options.customPageId,placedIds:[],changes:[],skipped:[]};
   const previewProject=applySkinImportPlan(base,plan);
   return {...plan,previewProject,candidateProject:previewProject};
  },
 };
}
export type LayoutGroupVersionImport=Awaited<ReturnType<typeof prepareLayoutGroupVersionImport>>;
export async function prepareLayoutGroupImport(bundle:LayoutGroupBundle,project:CanonicalProject,choices:Readonly<Record<string,SkinAssetChoice>>,reader:AssetLibraryReader|null,options:LayoutGroupImportOptions,signal?:AbortSignal):Promise<LayoutGroupImportPlan>{
 const plan=await prepareLayoutBundleImport(bundle,project,choices,reader,options,'group',signal);return {...plan,contentKind:'layout-group'};
}
/** Shared resource, correspondence, placement and preview pipeline for one component or a complete group. */
export async function prepareLayoutBundleImport(bundle:LayoutGroupBundle,project:CanonicalProject,choices:Readonly<Record<string,SkinAssetChoice>>,reader:AssetLibraryReader|null,options:LayoutGroupImportOptions,kind:'group'|'component',signal?:AbortSignal):Promise<LayoutTransferImportPlan>{
 if(options.pageOnly&&(kind!=='group'||options.purpose!=='apply'))throw Error('本次仅可取用到当前页面。');
 const mapped=remapLayoutGroupForImport(bundle,project,options);
 const {resources,assets,incoming}=await prepareLayoutGroupResources(bundle,mapped,project,choices,reader,signal);
 const original=readWebPlayerAppearance(project)??DEFAULT_WEB_PLAYER_APPEARANCE,skin=original.skin??{...defaultWebPlayerSkin(original.theme,original.accent),libraryOnly:'native' as const},library=skin.componentGroups??[];
 if(kind==='component'&&incoming.components.length!==1)throw Error('独立组件包只能包含一个组件。');
 const destination=kind==='group'?library:skin.componentTemplates??[],duplicate=destination.find(row=>row.name.trim().toLocaleLowerCase()===incoming.name.trim().toLocaleLowerCase());if(!options.pageOnly&&duplicate&&options.sameName!=='replace')throw Error(`已有同名${kind==='group'?'自由组合':'组件模板'}，请改名或明确替换库内记录。`);
 const group={...incoming,id:kind==='group'&&duplicate?duplicate.id:nextLayoutGroupId(library)},stored=kind==='component'?saveLayoutTemplate(skin.componentTemplates??[],options.surface,incoming.components[0]!,incoming.name,options.sameName):undefined,groups=kind==='group'&&!options.pageOnly?saveLayoutComponentGroup(library,group):undefined,layout=skin.layout??defaultWebPlayerLayout(),custom=options.customPageId?layout.pages?.find(page=>page.id===options.customPageId):undefined;
 if(options.customPageId&&(!custom||options.surface!=='menu'))throw Error('目标自定义页面已变化，请重新选择页面并导入。');
 const base=custom?.layout??layout[options.surface]??defaultWebPageLayout(options.surface),placement={...options.placement,actions:{},navigation:{},allowMissingVariables:false},adopted=options.purpose==='apply'?applyLayoutComponentGroup(base,options.surface,group,placement,project,options.boundActionIds??[]):undefined;
 if(adopted&&!adopted.changes.length)throw Error('本次没有可采用的成员变化，请调整取用范围或选择只入库。');
 const nextLayout=adopted?custom?{...layout,pages:layout.pages!.map(page=>page.id===custom.id?{...page,layout:adopted.page}:page)}:{...layout,[options.surface]:adopted.page}:layout;
 const nextSkin={...skin,...(groups?{componentGroups:groups}:{}),...(stored?{componentTemplates:stored.library}:{}),...(adopted?{layout:nextLayout}:{})};if(adopted)delete nextSkin.libraryOnly;
 const plan={...resources,contentKind:kind==='group'?'layout-group' as const:'component' as const,baseVariables:JSON.stringify(project.variables),appearance:{...original,skin:nextSkin},group,purpose:options.purpose,surface:options.surface,customPageId:options.customPageId,templateId:stored?.template.id,templateName:stored?.template.name,placedIds:adopted?.ids??[],changes:adopted?.changes??[],skipped:adopted?.skipped??[]};
 const {libraryOnly:_previewOnly,...previewSkin}=nextSkin,previewProject=applySkinImportPlan({...project,assets},plan),previewBase=adopted?previewProject:applyWebPlayerAppearance(previewProject,{...plan.appearance,skin:{...previewSkin,layout:nextLayout}});
 const candidateProject=withLayoutTransferReadingSample(adopted?previewProject:layoutBatchPreviewProject(previewBase,{...defaultWebPageLayout(options.surface),enabled:true,components:group.components,...(group.containers?{containers:group.containers}:{})},options.surface,options.customPageId),options.surface);
 signal?.throwIfAborted();return {...plan,previewProject,candidateProject};
}
