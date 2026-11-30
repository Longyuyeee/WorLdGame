import {createBlobDigest,inspectUntrustedMedia} from '@world-studio/project-persistence';
import {mediaInspectionToJson} from './media-inspection-client';
import {expect,it,vi} from 'vitest';
import {createProjectTemplate,exportProjectBinaryZip,importProjectBinaryZip} from '@world-studio/project-domain';
import {jointBundleFixture} from './joint-performance-bundle.fixture';
import {exportJointPerformanceBundle,readJointPerformanceBundle,importJointBundleResources} from './joint-performance-bundle';
import {readJointPerformanceFile,jointImportDependencies} from './joint-performance-file';
it('round-trips the complete linked page graph with verified image/font bytes and deduplicated blob members',async()=>{
 const f=jointBundleFixture(),bytes=await exportJointPerformanceBundle(f.file,f.project,f.reader),bundle=await readJointPerformanceBundle(bytes);expect(bundle.file).toEqual(f.file);expect(bundle.assets).toHaveLength(3);expect(bundle.blobs.size).toBe(2);expect(bundle.blobs).toEqual(f.blobs);
 const assets=vi.fn(async(_file:File,_kind:string)=> 'new_image'),fonts=vi.fn(async(_file:File)=> 'new_font'),mapped=vi.fn(),target=createProjectTemplate('空白目标','018f08d8-71a1-7bc2-a627-2f4a843ee771');
 const result=await importJointBundleResources(bundle,f.file.resources,target,{},null,assets,fonts,mapped);expect(result.added).toBe(3);expect(assets).toHaveBeenCalledTimes(2);expect(fonts).toHaveBeenCalledOnce();expect(assets.mock.calls[0]![0]).toBeInstanceOf(File);expect(mapped).toHaveBeenCalledTimes(3);
});
it('prunes unused page dependencies, preserves explicit mappings and reuses verified bytes without importing',async()=>{
 const f=jointBundleFixture(),bundle=await readJointPerformanceBundle(await exportJointPerformanceBundle(f.file,f.project,f.reader)),required=jointImportDependencies(f.file,{...f.mapping,components:Object.fromEntries(f.file.components.map(c=>[c.id,'$skip'])),events:{}}).resources,asset=vi.fn(async()=> 'new_asset'),font=vi.fn(async(_file:File)=> 'new_font'),mapped=vi.fn();
 const reused=await importJointBundleResources(bundle,required,f.project,{},f.reader,asset,font,mapped);expect(reused.added).toBe(0);expect(reused.reused).toBe(2);expect(asset).not.toHaveBeenCalled();expect(font).not.toHaveBeenCalled();expect(mapped.mock.calls.some(c=>c[0]==='image:source_picture')).toBe(false);
 await importJointBundleResources(bundle,f.file.resources,f.target,f.mapping.assets,null,asset,font,mapped);expect(asset).not.toHaveBeenCalled();expect(font).not.toHaveBeenCalled();
});
it('rejects corrupt/missing/undeclared media and stops queued imports while retaining completed mappings',async()=>{
 const f=jointBundleFixture(),bytes=await exportJointPerformanceBundle(f.file,f.project,f.reader),files=importProjectBinaryZip(bytes),path=Object.keys(files).find(p=>p.startsWith('blobs/'))!;
 await expect(readJointPerformanceBundle(exportProjectBinaryZip({...files,[path]:new Uint8Array([1])}))).rejects.toThrow('缺失或损坏');const { [path]:_blob,...missing}=files;await expect(readJointPerformanceBundle(exportProjectBinaryZip(missing))).rejects.toThrow('缺失或损坏');await expect(readJointPerformanceBundle(exportProjectBinaryZip({...files,'extra.txt':new Uint8Array([1])}))).rejects.toThrow('未声明');await expect(exportJointPerformanceBundle(f.file,f.project,null)).rejects.toThrow('缺失或损坏');
 const bundle=await readJointPerformanceBundle(bytes),abort=new AbortController(),mapped=vi.fn(()=>abort.abort()),assets=vi.fn(async()=> 'new_asset'),fonts=vi.fn(async(_file:File)=> 'new_font');await expect(importJointBundleResources(bundle,f.file.resources,f.target,{},null,assets,fonts,mapped,abort.signal)).rejects.toThrow();expect(mapped).toHaveBeenCalledOnce();expect(assets.mock.calls.length+fonts.mock.calls.length).toBe(1);
});

it('carries a silent PCM audio resource through the same verified package and ordinary audio import callback without playback',async()=>{
 const f=jointBundleFixture(),wave=new Uint8Array(204),view=new DataView(wave.buffer),text=(s:string,at:number)=>wave.set(new TextEncoder().encode(s),at);text('RIFF',0);view.setUint32(4,196,true);text('WAVEfmt ',8);view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,8000,true);view.setUint32(28,16000,true);view.setUint16(32,2,true);view.setUint16(34,16,true);text('data',36);view.setUint32(40,160,true);
 const digest=createBlobDigest(wave),ref={key:'audio:quiet',id:'quiet',role:'audio' as const,label:'静音片段',optional:false},file=readJointPerformanceFile(JSON.stringify({...f.file,stage:{...f.file.stage,cues:[...f.file.stage.cues,{id:'quiet_audio',command:'audio',at:0,parameters:{action:'play',asset:'quiet',bus:'ambient',volume:'0.4',fade:'0ms'}}]},resources:[...f.file.resources,ref]})),project={...f.project,assets:{...f.project.assets,assets:[...f.project.assets.assets,{assetId:'quiet',displayName:'静音片段',kind:'audio',source:{digest,byteLength:wave.byteLength,mimeType:'audio/wav'},assetIndexMetadata:{inspection:mediaInspectionToJson(inspectUntrustedMedia(wave,'audio/wav','audio'))}}]}},reader={read:async(id:typeof digest)=>id===digest?wave:f.reader.read(id)},bundle=await readJointPerformanceBundle(await exportJointPerformanceBundle(file,project,reader)),importer=vi.fn(async(_file:File,_kind:string)=>'target_quiet');
 await importJointBundleResources(bundle,[ref],f.target,{},null,importer,undefined,vi.fn());expect(bundle.blobs.get(digest)).toEqual(wave);expect(importer.mock.calls[0]![0].type).toBe('audio/wav');expect(importer.mock.calls[0]![1]).toBe('audio');
});
