import {exportProjectBinaryZip,importProjectBinaryZip,type CanonicalProject} from '@world-studio/project-domain';
import {browserBlobDigest} from './browser-blob-digest';
import type {AssetLibraryReader} from './asset-library-card';
import {JOINT_FILE_LIMIT,readJointPerformanceFile,jointResourceAssets,type JointPerformanceFile,type JointFileResource} from './joint-performance-file';
import type {PerformanceImportAssetKind} from './performance-preset-file';
export const JOINT_BUNDLE_LIMIT=64*1024*1024+JOINT_FILE_LIMIT+256*1024;
const descriptor='joint.json',blobPath=(digest:string)=>'blobs/'+digest.slice(7);
export interface JointBundleAsset {readonly id:string;readonly name:string;readonly kind:PerformanceImportAssetKind|'font';readonly digest:string;readonly byteLength:number;readonly mimeType:string;}
export interface JointPerformanceBundle {readonly file:JointPerformanceFile;readonly assets:readonly JointBundleAsset[];readonly blobs:ReadonlyMap<string,Uint8Array>;}
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const exact=(v:unknown,keys:readonly string[]):v is Record<string,unknown>=>object(v)&&Object.keys(v).sort().join()===[...keys].sort().join();
const fontMimes=['font/woff','font/woff2','font/ttf','font/otf'],imageMimes=['image/png','image/jpeg','image/webp'],audioMimes=['audio/mpeg','audio/ogg','audio/wav','audio/x-wav','audio/webm','audio/mp4','audio/flac'];
const compatible=(asset:JointBundleAsset,ref:JointFileResource)=>ref.role==='font'?asset.kind==='font':ref.role==='audio'?asset.kind==='audio':ref.role==='character'?asset.kind==='character':ref.role==='background'?asset.kind==='background':['background','character','ui'].includes(asset.kind);
function validateAssets(file:JointPerformanceFile,value:unknown):readonly JointBundleAsset[]{
 if(!Array.isArray(value)||value.length>24||new Set(value.map(v=>v?.id)).size!==value.length)throw Error('完整组合素材清单无效，最多24项。');
 const rows=value.map(v=>{if(!exact(v,['id','name','kind','digest','byteLength','mimeType'])||typeof v.id!=='string'||!/^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/u.test(v.id)||typeof v.name!=='string'||!v.name.trim()||v.name.length>200||!['font','background','character','audio','ui'].includes(String(v.kind))||typeof v.digest!=='string'||!/^sha256:[a-f0-9]{64}$/u.test(v.digest)||typeof v.byteLength!=='number'||!Number.isSafeInteger(v.byteLength)||v.byteLength<=0||v.byteLength>32*1024*1024||typeof v.mimeType!=='string'||!(v.kind==='font'?fontMimes:v.kind==='audio'?audioMimes:imageMimes).includes(v.mimeType))throw Error('完整组合的素材类型、摘要或大小无效。');return v as unknown as JointBundleAsset;});
 const ids=new Set(file.resources.map(r=>r.id));if(rows.length!==ids.size||rows.some(a=>!ids.has(a.id))||file.resources.some(r=>!rows.some(a=>a.id===r.id&&compatible(a,r)))||rows.reduce((n,a)=>n+a.byteLength,0)>64*1024*1024)throw Error('组合包素材与实际用途不一致，或合计超过64MB。');return rows;
}
export async function exportJointPerformanceBundle(file:JointPerformanceFile,project:CanonicalProject,reader:AssetLibraryReader|null,signal?:AbortSignal):Promise<Uint8Array>{
 file=readJointPerformanceFile(JSON.stringify(file));const assets:JointBundleAsset[]=[],files:Record<string,Uint8Array>={};
 for(const id of new Set(file.resources.map(r=>r.id))){const row=project.assets.assets.find(a=>(a.assetId??a.id)===id),source=row?.source;if(!row||!object(source))throw Error('组合引用的素材信息不完整，请先修复素材。');const kind=row.kind==='font'?'font':row.kind==='audio'?'audio':row.kind==='character'?'character':row.kind==='background'||row.kind==='cg'?'background':'ui';assets.push({id,name:String(row.displayName??id).slice(0,200),kind,digest:String(source.digest),byteLength:Number(source.byteLength),mimeType:String(source.mimeType)});}
 validateAssets(file,assets);
 for(const asset of assets){signal?.throwIfAborted();if(files[blobPath(asset.digest)])continue;const bytes=await reader?.read(asset.digest as `sha256:${string}`);if(!bytes||bytes.byteLength!==asset.byteLength||await browserBlobDigest(bytes)!==asset.digest)throw Error(`素材“${asset.name}”缺失或损坏，未生成组合包。`);files[blobPath(asset.digest)]=bytes;}
 files[descriptor]=new TextEncoder().encode(JSON.stringify({format:'world-joint-performance-bundle',schemaVersion:1,file,assets}));signal?.throwIfAborted();return exportProjectBinaryZip(files);
}
export async function readJointPerformanceBundle(bytes:Uint8Array,signal?:AbortSignal):Promise<JointPerformanceBundle>{
 if(bytes.byteLength>JOINT_BUNDLE_LIMIT)throw Error('完整组合包最大64MB素材加组合说明。');signal?.throwIfAborted();let files:Record<string,Uint8Array>;
 try{files=importProjectBinaryZip(bytes,{maxEntries:25,maxEntryBytes:32*1024*1024,maxTotalBytes:JOINT_BUNDLE_LIMIT});}catch{throw Error('组合包目录或内容无效，请选择本软件导出的 .worldjoint.zip 原包。');}
 if(!files[descriptor]||files[descriptor].byteLength>JOINT_FILE_LIMIT+256*1024)throw Error('组合包缺少有效的 joint.json。');let v:unknown;try{v=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(files[descriptor]));}catch{throw Error('组合包说明不是有效的UTF-8 JSON。');}
 if(!exact(v,['format','schemaVersion','file','assets'])||v.format!=='world-joint-performance-bundle'||v.schemaVersion!==1)throw Error('完整组合包格式或版本无效。');
 const file=readJointPerformanceFile(JSON.stringify(v.file)),assets=validateAssets(file,v.assets),blobs=new Map<string,Uint8Array>();
 if(Object.keys(files).some(path=>path!==descriptor&&!assets.some(a=>blobPath(a.digest)===path)))throw Error('组合包包含未声明的文件。');
 for(const asset of assets){signal?.throwIfAborted();const data=files[blobPath(asset.digest)];if(!data||data.byteLength!==asset.byteLength||await browserBlobDigest(data)!==asset.digest)throw Error(`组合包内“${asset.name}”缺失或损坏。`);blobs.set(asset.digest,data);}
 return {file,assets,blobs};
}
const extension=(mime:string)=>({'image/png':'png','image/jpeg':'jpg','image/webp':'webp','font/woff':'woff','font/woff2':'woff2','font/ttf':'ttf','font/otf':'otf','audio/mpeg':'mp3','audio/ogg':'ogg','audio/wav':'wav','audio/x-wav':'wav','audio/webm':'webm','audio/mp4':'m4a','audio/flac':'flac'} as Record<string,string>)[mime]??'bin';
export function jointBundleFile(asset:JointBundleAsset,bundle:JointPerformanceBundle):File{const bytes=bundle.blobs.get(asset.digest);if(!bytes)throw Error('包内素材不存在。');return new File([bytes.slice().buffer as ArrayBuffer],asset.name.replace(/[<>:"/\\|?*]/gu,'-')+'.'+extension(asset.mimeType),{type:asset.mimeType});}
/** Reuse verified project bytes when possible; every newly imported file follows ordinary inspection. */
export async function importJointBundleResources(bundle:JointPerformanceBundle,required:readonly JointFileResource[],project:CanonicalProject,mapping:Readonly<Record<string,string>>,reader:AssetLibraryReader|null,importAsset:((file:File,kind:PerformanceImportAssetKind)=>Promise<string>)|undefined,importFont:((file:File)=>Promise<string>)|undefined,onMapped:(key:string,id:string)=>void,signal?:AbortSignal){
 const imported=new Map<string,string>();let added=0,reused=0;
 for(const reference of required){signal?.throwIfAborted();if(mapping[reference.key]&&jointResourceAssets(project,reference.role).some(a=>(a.assetId??a.id)===mapping[reference.key]))continue;
  const asset=bundle.assets.find(a=>a.id===reference.id);if(!asset||!compatible(asset,reference))throw Error('所需素材未在组合包中声明。');
  const cacheKey=asset.digest+':'+asset.kind;let id=imported.get(cacheKey);
  if(!id){const same=jointResourceAssets(project,reference.role).find(a=>object(a.source)&&a.source.digest===asset.digest);if(same){const bytes=await reader?.read(asset.digest as `sha256:${string}`);if(bytes&&bytes.byteLength===asset.byteLength&&await browserBlobDigest(bytes)===asset.digest){id=String(same.assetId??same.id);reused++;}}
   if(!id){if(asset.kind==='font'){if(!importFont)throw Error('当前入口不支持导入字体，请选择已有字体。');id=await importFont(jointBundleFile(asset,bundle));}else{if(!importAsset)throw Error('当前入口不支持导入素材，请选择已有素材。');id=await importAsset(jointBundleFile(asset,bundle),asset.kind);}added++;}imported.set(cacheKey,id);
  }
  signal?.throwIfAborted();onMapped(reference.key,id);
 }
 return {added,reused};
}
export function downloadJointPerformanceBundle(bytes:Uint8Array,name:string){const url=URL.createObjectURL(new Blob([bytes.slice().buffer as ArrayBuffer],{type:'application/zip'})),link=document.createElement('a');link.href=url;link.download=name.replace(/[<>:"/\\|?*]/gu,'-')+'.worldjoint.zip';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
