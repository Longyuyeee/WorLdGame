import {snapshotContactIdentitySources,DEFAULT_WEB_PLAYER_APPEARANCE,defaultWebPlayerSkin,readWebPlayerAppearance,isCustomListComposition,isCustomListCompositions,exportProjectBinaryZip,importProjectBinaryZip,ProjectArchiveError,webPlayerSkinReferences,type CanonicalProject,type CustomListComposition,type JsonObject,type WebPlayerAppearance} from '@world-studio/project-domain';
import type {AssetLibraryReader} from './asset-library-card';
import {applySkinImportPlan,skinBundleAssets,skinBundleFiles,readSkinBundleFiles,prepareSkinImport,SKIN_BUNDLE_MAX_BYTES,type SkinBundle,type SkinAssetChoice,type SkinImportPlan} from './player-skin-bundle';
import type {CustomListCompositionPlan} from './custom-list-compositions';

export const COMPOSITION_BUNDLE_MAX_BYTES=SKIN_BUNDLE_MAX_BYTES;
const descriptorPath='composition.json';
export interface CompositionBundle extends SkinBundle {readonly composition:CustomListComposition;}
export interface PreparedCompositionImport {readonly resources:SkinImportPlan;readonly composition:CustomListComposition;}
function portableAppearance(composition:CustomListComposition){if(!isCustomListComposition(composition))throw Error('资料组合参数或关联页面无效。');const skin=defaultWebPlayerSkin();return {...DEFAULT_WEB_PLAYER_APPEARANCE,skin:{...skin,fonts:{...skin.fonts,body:'sans' as const},listCompositions:[composition]}};}
export function compositionBundleAssets(project:CanonicalProject,composition:CustomListComposition){return skinBundleAssets(project,portableAppearance(composition));}
export async function exportCompositionBundle(project:CanonicalProject,composition:CustomListComposition,reader:AssetLibraryReader|null,publicCredits:string,privateSources=false,signal?:AbortSignal):Promise<Uint8Array>{
 composition={...composition,pages:snapshotContactIdentitySources(composition.pages,project)};
 const files=await skinBundleFiles(project,portableAppearance(composition),composition.name,reader,publicCredits,privateSources,signal),skin=JSON.parse(new TextDecoder().decode(files['skin.json']!));
 if(new TextEncoder().encode(skin.configuration).byteLength>256*1024)throw Error('组合配置最多256 KB，请拆分较大的资料组合。');
 delete files['skin.json'];files[descriptorPath]=new TextEncoder().encode(JSON.stringify({format:'world-custom-list-composition-bundle',schemaVersion:1,composition,assets:skin.assets,publicCredits:skin.publicCredits,sources:skin.sources}));
 if(files[descriptorPath].byteLength>512*1024)throw Error('组合说明过大，请精简来源记录。');signal?.throwIfAborted();return exportProjectBinaryZip(files);
}
export async function readCompositionBundle(bytes:Uint8Array,signal?:AbortSignal):Promise<CompositionBundle>{
 signal?.throwIfAborted();if(bytes.byteLength>COMPOSITION_BUNDLE_MAX_BYTES)throw Error('组合包最大64 MB素材加512 KB说明。');
 let files:Record<string,Uint8Array>;try{files=importProjectBinaryZip(bytes,{maxEntries:25,maxEntryBytes:32*1024*1024,maxTotalBytes:COMPOSITION_BUNDLE_MAX_BYTES});}catch(e){throw Error(e instanceof ProjectArchiveError&&e.code==='UNSUPPORTED_COMPRESSION'?'请选择本应用导出的 .worldlist.zip，保留原包无需重新压缩。':'组合包目录或内容校验失败，请选择完整的组合包。');}
 if(!files[descriptorPath]||files[descriptorPath].byteLength>512*1024)throw Error('缺少有效的组合说明 composition.json，请使用资料组合包。');
 let value:any;try{value=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(files[descriptorPath]));}catch{throw Error('组合说明不是有效的UTF-8 JSON。');}
 if(!value||typeof value!=='object'||Object.keys(value).sort().join(',')!=='assets,composition,format,publicCredits,schemaVersion,sources'||value.format!=='world-custom-list-composition-bundle'||value.schemaVersion!==1||!isCustomListComposition(value.composition)||!Array.isArray(value.assets))throw Error('组合包格式、版本或关联内容无效。');
 const appearance=portableAppearance(value.composition),configuration=JSON.stringify({format:'world-player-skin',schemaVersion:1,name:value.composition.name,appearance,assets:value.assets.map((v:any)=>({assetId:v?.assetId,displayName:v?.displayName,digest:v?.source?.digest}))});
 delete files[descriptorPath];if(Object.hasOwn(files,'skin.json'))throw Error('组合包包含未声明的皮肤配置。');
 files['skin.json']=new TextEncoder().encode(JSON.stringify({format:'world-player-skin-bundle',schemaVersion:1,configuration,assets:value.assets,publicCredits:value.publicCredits,sources:value.sources}));
 try{const bundle=await readSkinBundleFiles(files,signal);return {...bundle,composition:value.composition};}catch(e){signal?.throwIfAborted();throw Error((e as Error).message.replaceAll('皮肤','资料组合'));}
}
export function availableComposition(template:CustomListComposition,library:readonly CustomListComposition[]):CustomListComposition{
 let serial=1;while(library.some(v=>v.id===`list_bundle_${serial}`))serial++;
 const base=template.name.slice(0,48),names=new Set(library.map(v=>v.name.toLocaleLowerCase()));let name=template.name,suffix=2;while(names.has(name.toLocaleLowerCase()))name=`${base} · 导入${suffix++}`;
 return {...structuredClone(template),id:`list_bundle_${serial}`,name};
}
export async function prepareCompositionImport(bundle:CompositionBundle,project:CanonicalProject,choices:Readonly<Record<string,SkinAssetChoice>>,reader:AssetLibraryReader|null,signal?:AbortSignal):Promise<PreparedCompositionImport>{
 const resources=await prepareSkinImport(bundle,project,choices,reader,signal),mapped=resources.appearance.skin!.listCompositions![0]!,current=readWebPlayerAppearance(project)??DEFAULT_WEB_PLAYER_APPEARANCE;
 return {resources:{...resources,appearance:current,previewProject:{...resources.previewProject,ui:project.ui}},composition:availableComposition(mapped,current.skin?.listCompositions??[])};
}
export function compositionImportAppearance(current:WebPlayerAppearance,composition:CustomListComposition){const {libraryOnly:_only,...skin}=current.skin??defaultWebPlayerSkin(current.theme,current.accent);return {...current,skin:{...skin,listCompositions:[composition]}};}
/** Commit only resources still required by the adopted range or explicitly retained template. */
export function finalizeCompositionImport(project:CanonicalProject,prepared:PreparedCompositionImport,adoption:CustomListCompositionPlan,createdVariables:readonly JsonObject[],keepTemplate:boolean):SkinImportPlan{
 const current=readWebPlayerAppearance(project)??DEFAULT_WEB_PLAYER_APPEARANCE,{libraryOnly:_only,...skin}=current.skin??defaultWebPlayerSkin(current.theme,current.accent),library=skin.listCompositions??[],listCompositions=keepTemplate?[...library,prepared.composition]:library;
 if(!isCustomListCompositions(listCompositions))throw Error('工程组合库已满或名称变化，请取消保存模板，或重新检查。');
 const appearance={...current,skin:{...skin,listCompositions,layout:adoption.layout}},required=new Set(webPlayerSkinReferences(appearance.skin)),inputs=prepared.resources.inputs.filter(v=>required.has(v.assetId)),inputIds=new Set(inputs.map(v=>v.assetId));
 const assets={...project.assets,assets:[...project.assets.assets,...prepared.resources.previewProject.assets.assets.filter(v=>inputIds.has(String(v.assetId??v.id)))]};
 const plan={...prepared.resources,contentKind:'composition' as const,appearance,inputs,records:prepared.resources.records.filter(v=>required.has(v.assetId)),baseVariables:JSON.stringify(project.variables),createdVariables};
 return {...plan,previewProject:applySkinImportPlan({...project,assets},plan)};
}
