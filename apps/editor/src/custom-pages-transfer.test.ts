import {captureCustomListComposition,planCustomListComposition} from './custom-list-compositions';
import {captureCustomListStyle,customListPresentationStart} from '@world-studio/project-domain';
import {defaultCustomListDiscovery,createWebCustomDetailPage} from '@world-studio/project-domain';
/// <reference types="node" />
import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {applyWebPlayerAppearance,createProjectTemplate,createWebCustomPage,createWebCustomPageList,defaultWebPlayerLayout,defaultWebPlayerSkin,DEFAULT_WEB_PLAYER_APPEARANCE,readWebPlayerAppearance} from '@world-studio/project-domain';
import {createBlobDigest,inspectUntrustedMedia,type BlobDigest} from '@world-studio/project-persistence';
import {mediaInspectionToJson} from './media-inspection-client';
import {defaultSkinChoices,exportSkinBundle,prepareSkinImport,readSkinBundle} from './player-skin-bundle';
import {createFormalWebArtifact} from './formal-web-export';
import {projectAssetUsages} from './project-asset-usages';
import {createStudioSession} from './studio-session';

it('transfers custom pages, fonts, images and navigation to another story and includes them in the formal game',async()=>{
 const base=createProjectTemplate('自己的页面','custom-pages-transfer');
 const png=new Uint8Array(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==','base64'));
 const font=new Uint8Array(readFileSync('assets/skin-demo/letter-demo.woff2'));
 const data=[{assetId:'page_bg',kind:'cg' as const,mimeType:'image/png',bytes:png},{assetId:'page_font',kind:'font' as const,mimeType:'font/woff2',bytes:font}];
 const blobs=new Map(data.map(d=>[createBlobDigest(d.bytes),d.bytes]));
 const project={...base,assets:{...base.assets,assets:data.map(d=>({assetId:d.assetId,kind:d.kind,displayName:d.assetId,source:{digest:createBlobDigest(d.bytes),mimeType:d.mimeType,byteLength:d.bytes.length},assetIndexMetadata:{inspection:mediaInspectionToJson(inspectUntrustedMedia(d.bytes,d.mimeType,d.kind))}}))}};
 const page=createWebCustomPage('page_1','线索','info'),layout=defaultWebPlayerLayout();
 const appearance={...DEFAULT_WEB_PLAYER_APPEARANCE,skin:{...defaultWebPlayerSkin(),layout:{...layout,reading:{...layout.reading,enabled:true,components:[{...page.layout.components[2]!,action:'menu' as const,navigation:{kind:'page' as const,pageId:page.id}}]},pages:[{...page,backgroundAssetId:'page_bg',layout:{...page.layout,components:page.layout.components.map((c,i)=>i===0?{...c,appearance:{normal:{...c.appearance?.normal,font:'asset:page_font' as const}}}:c)}}]}}};
 const source=applyWebPlayerAppearance(project,appearance),reader={read:async(digest:BlobDigest)=>blobs.get(digest)??null};
 const bundle=await readSkinBundle(await exportSkinBundle(source,appearance,'自定义界面',reader,'',false));
 const target=createProjectTemplate('另一部作品','custom-pages-target');
 const imported=await prepareSkinImport(bundle,target,defaultSkinChoices(bundle,target),null);
 const importedPage=imported.appearance.skin!.layout!.pages![0]!;
 expect(imported.inputs).toHaveLength(2);
 expect(importedPage.backgroundAssetId).toBeTruthy();
 expect(importedPage.layout.components[0]!.appearance?.normal?.font).toMatch(/^asset:/u);
 expect(imported.appearance.skin!.layout!.reading.components[0]!.navigation).toEqual({kind:'page',pageId:'page_1'});
 expect(imported.previewProject.scripts).toEqual(target.scripts);
 const fallback=await prepareSkinImport(bundle,target,{page_bg:{mode:'fallback'},page_font:{mode:'fallback'}},null);
 expect(fallback.appearance.skin!.layout!.pages![0]!.backgroundAssetId).toBe('');
 expect(fallback.appearance.skin!.layout!.pages![0]!.layout.components[0]!.appearance?.normal?.font).toBe('sans');
 const artifact=await createFormalWebArtifact(source,reader,{javascript:'',css:''});
 const document=new DOMParser().parseFromString(artifact.html,'text/html'),payload=JSON.parse(document.getElementById('world-project')!.textContent!);
 expect(readWebPlayerAppearance(payload.project)!.skin!.layout).toEqual(appearance.skin.layout);
 expect(payload.mediaAssets.map((a:{assetId:string})=>a.assetId)).toEqual(expect.arrayContaining(['page_bg','page_font']));
 const usages=projectAssetUsages(createStudioSession().project,source);
 expect(usages.find(row=>row.assetId==='page_bg')?.target).toEqual({kind:'appearance',location:{page:'custom',customPageId:'page_1',focusLabel:'自定义页面背景图片'}});
 expect(usages.find(row=>row.assetId==='page_font'&&row.target.kind==='appearance'&&row.target.location.page==='custom')?.target).toMatchObject({kind:'appearance',location:{page:'custom',customPageId:'page_1',componentId:'layout_1',componentStyleState:'normal',focusLabel:'组件字体'}});
});

it('carries list-only thumbnails, row font styles and detail links through a skin package and formal HTML',async()=>{
 const base=createProjectTemplate('列表包','list-transfer'),png=new Uint8Array(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==','base64')),font=new Uint8Array(readFileSync('assets/skin-demo/letter-demo.woff2'));
 const data=[{assetId:'thumb',kind:'cg' as const,mimeType:'image/png',bytes:png},{assetId:'row_font',kind:'font' as const,mimeType:'font/woff2',bytes:font}],blobs=new Map(data.map(d=>[createBlobDigest(d.bytes),d.bytes]));
 const project={...base,assets:{...base.assets,assets:data.map(d=>({assetId:d.assetId,kind:d.kind,source:{digest:createBlobDigest(d.bytes),byteLength:d.bytes.length,mimeType:d.mimeType},assetIndexMetadata:{inspection:mediaInspectionToJson(inspectUntrustedMedia(d.bytes,d.mimeType,d.kind))}}))}},page=createWebCustomPage('page_1','册子'),details=createWebCustomDetailPage('page_2','详情'),list=createWebCustomPageList('layout_list_1');
 const appearance={...DEFAULT_WEB_PLAYER_APPEARANCE,skin:{...defaultWebPlayerSkin(),listStyles:captureCustomListStyle([],'海报卡',customListPresentationStart('image-top'),260),fonts:{body:'sans' as const,title:'sans' as const,name:'sans' as const,ui:'sans' as const},layout:{...defaultWebPlayerLayout(),pages:[{...page,lists:[{...list,presentation:customListPresentationStart('image-top'),itemHeight:260,discovery:{...defaultCustomListDiscovery(),categories:[{id:'category_1',name:'信件'}]},items:list.items.map(item=>({...item,cardLayout:customListPresentationStart('text').card,categoryId:'category_1',detailText:'可复用的独立正文',assetId:'thumb',button:{...item.button,navigation:{kind:'page' as const,pageId:'page_2'},appearance:{normal:{font:'asset:row_font' as const}}}}))}]},details]}}},source=applyWebPlayerAppearance(project,appearance),reader={read:async(d:BlobDigest)=>blobs.get(d)??null};
 const bundle=await readSkinBundle(await exportSkinBundle(source,appearance,'列表组合',reader,'',false)),target=createProjectTemplate('新故事','list-target'),plan=await prepareSkinImport(bundle,target,defaultSkinChoices(bundle,target),null),item=plan.appearance.skin!.layout!.pages![0]!.lists![0]!.items[0]!;
 expect(item.cardLayout!.desktop.layout).toBe('text');expect(plan.appearance.skin!.listStyles).toEqual(appearance.skin.listStyles);expect(plan.appearance.skin!.layout!.pages![0]!.lists![0]!.presentation).toEqual(appearance.skin.layout.pages[0]!.lists![0]!.presentation);expect(item.detailText).toBe('可复用的独立正文');expect(item.categoryId).toBe('category_1');expect(plan.appearance.skin!.layout!.pages![1]!.detailBindings).toEqual(details.detailBindings);expect(plan.appearance.skin!.layout!.pages![0]!.lists![0]!.discovery!.categories[0]!.name).toBe('信件');expect(plan.inputs).toHaveLength(2);expect(item.assetId).toBeTruthy();expect(item.button.appearance?.normal?.font).toMatch(/^asset:/u);expect(item.button.navigation).toEqual({kind:'page',pageId:'page_2'});expect(plan.previewProject.scripts).toEqual(target.scripts);
 const artifact=await createFormalWebArtifact(source,reader,{javascript:'',css:''}),payload=JSON.parse(new DOMParser().parseFromString(artifact.html,'text/html').getElementById('world-project')!.textContent!);expect(readWebPlayerAppearance(payload.project)!.skin!.listStyles).toEqual(appearance.skin.listStyles);expect(readWebPlayerAppearance(payload.project)!.skin!.layout!.pages![0]!.lists).toEqual(appearance.skin.layout.pages[0]!.lists);
 const usages=projectAssetUsages(createStudioSession().project,source);expect(usages.find(row=>row.assetId==='thumb')?.target).toMatchObject({kind:'appearance',location:{page:'custom',customPageId:'page_1',listId:'layout_list_1',listItemId:'layout_item_1',focusLabel:'列表条目图片'}});
});

it('keeps resources owned only by a saved composition and transfers them before static adoption in another story',async()=>{
 const base=createProjectTemplate('组合库资源','composition-assets'),png=new Uint8Array(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==','base64')),font=new Uint8Array(readFileSync('assets/skin-demo/letter-demo.woff2'));
 const data=[{assetId:'thumb',kind:'cg' as const,mimeType:'image/png',bytes:png},{assetId:'font',kind:'font' as const,mimeType:'font/woff2',bytes:font}],blobs=new Map(data.map(d=>[createBlobDigest(d.bytes),d.bytes]));
 const project={...base,assets:{...base.assets,assets:data.map(d=>({assetId:d.assetId,kind:d.kind,source:{digest:createBlobDigest(d.bytes),byteLength:d.bytes.length,mimeType:d.mimeType},assetIndexMetadata:{inspection:mediaInspectionToJson(inspectUntrustedMedia(d.bytes,d.mimeType,d.kind))}}))}},page=createWebCustomPage('page_1','资料册'),detail=createWebCustomDetailPage('page_2','详情'),list=createWebCustomPageList('layout_list_1');
 const pages=[{...page,lists:[{...list,items:list.items.map(item=>({...item,assetId:'thumb',readVariableId:'seen',button:{...item.button,navigation:{kind:'page' as const,pageId:'page_2'},appearance:{normal:{font:'asset:font' as const}}}}))}]},detail];
 const appearance={...DEFAULT_WEB_PLAYER_APPEARANCE,skin:{...defaultWebPlayerSkin(),fonts:{body:'sans' as const,title:'sans' as const,name:'sans' as const,ui:'sans' as const},listCompositions:captureCustomListComposition([],pages,'page_1',list.id,[],'仅库中保留的组合')}},source=applyWebPlayerAppearance(project,appearance),reader={read:async(d:BlobDigest)=>blobs.get(d)??null};
 const bundle=await readSkinBundle(await exportSkinBundle(source,appearance,'组合复用',reader,'',false)),target=createProjectTemplate('另一个故事','composition-assets-target'),imported=await prepareSkinImport(bundle,target,defaultSkinChoices(bundle,target),null);expect(imported.inputs).toHaveLength(2);const template=imported.appearance.skin!.listCompositions![0]!;expect(template.variables).toEqual([{id:'seen',type:'boolean',name:'seen'}]);expect(template.pages[0]!.lists![0]!.items[0]!.assetId).toBeTruthy();
 const plan=planCustomListComposition(defaultWebPlayerLayout(),template,[],{targetPageId:'new',name:'导入后的资料册',variableMode:'static',mapping:{},entry:'reading'}),installed=applyWebPlayerAppearance(imported.previewProject,{...imported.appearance,skin:{...imported.appearance.skin!,layout:plan.layout}});expect(installed.scripts).toEqual(target.scripts);expect(installed.variables).toEqual(target.variables);expect(readWebPlayerAppearance(installed)!.skin!.layout!.pages![0]!.lists![0]!.items[0]!.readVariableId).toBe('');
 const artifact=await createFormalWebArtifact(installed,imported.reader,{javascript:'',css:''}),payload=JSON.parse(new DOMParser().parseFromString(artifact.html,'text/html').getElementById('world-project')!.textContent!);expect(readWebPlayerAppearance(payload.project)!.skin!.listCompositions).toEqual(imported.appearance.skin!.listCompositions);expect(payload.mediaAssets).toHaveLength(2);const usages=projectAssetUsages(createStudioSession().project,source);expect(usages.find(row=>row.key.startsWith('appearance:list-composition:'))?.target).toEqual({kind:'appearance',location:{page:'custom',listCompositionId:'list_bundle_1'}});
});
