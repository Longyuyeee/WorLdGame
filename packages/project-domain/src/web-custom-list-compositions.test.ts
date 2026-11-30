import {expect,it} from 'vitest';
import {createWebCustomPage,createWebCustomDetailPage} from './web-custom-pages';
import {createWebCustomPageList} from './web-custom-page-lists';
import {customPageExperimentComponents,isCustomListComposition,isCustomListCompositions,remapCustomCompositionPages,customCompositionVariableUses,type CustomListComposition} from './web-custom-list-compositions';
import {defaultWebPlayerSkin,isWebPlayerSkin,webPlayerSkinReferences,remapWebPlayerSkinReferences} from './web-player-skin';
const base=createWebCustomPage('page_1','资料册','info'),detail=createWebCustomDetailPage('page_2'),list=createWebCustomPageList('layout_list_1');
const template:CustomListComposition={id:'list_bundle_1',name:'资料组合',rootPageId:base.id,pages:[{...base,backgroundAssetId:'back',lists:[{...list,items:list.items.map(i=>({...i,assetId:'thumb',readVariableId:'seen',button:{...i.button,navigation:{kind:'page',pageId:detail.id},appearance:{normal:{font:'asset:font'}}}}))}]},detail],variables:[{id:'seen',name:'已读',type:'boolean'}]};
it('validates closed reachable snapshots and exact variable roles, bounds and names',()=>{
 expect(isCustomListComposition(template)).toBe(true);expect(isCustomListCompositions([template])).toBe(true);expect(isWebPlayerSkin({...defaultWebPlayerSkin(),listCompositions:[template]})).toBe(true);
 for(const patch of [{variables:[]},{variables:[{id:'seen',name:'已读',type:'number'}]},{variables:[{...template.variables[0],execute:'x'}]},{pages:[template.pages[0]]},{pages:template.pages.map((p,i)=>i===0?{...p,layout:{...p.layout,enabled:false}}:p)},{pages:[...template.pages,createWebCustomPage('page_3','无关页面')]},{rootPageId:'page_missing'},{execute:'x'}])expect(isCustomListComposition({...template,...patch})).toBe(false);
 expect(isCustomListCompositions([template,template])).toBe(false);expect(isCustomListCompositions(Array.from({length:9},(_,i)=>({...template,id:'list_bundle_'+i,name:'组合'+i})))).toBe(false);expect(isCustomListComposition({...template,pages:[null]})).toBe(false);
});
it('keeps library-only resources alive and maps embedded backgrounds, thumbnails, fonts and detail images',()=>{
 const skin={...defaultWebPlayerSkin(),listCompositions:[template]},refs=webPlayerSkinReferences(skin);expect(refs).toEqual(expect.arrayContaining(['back','thumb','font']));
 const mapped=remapWebPlayerSkinReferences(skin,id=>'mapped_'+id).listCompositions![0]!;expect(mapped.pages[0]!.backgroundAssetId).toBe('mapped_back');expect(mapped.pages[0]!.lists![0]!.items[0]!.assetId).toBe('mapped_thumb');expect(mapped.pages[0]!.lists![0]!.items[0]!.button.appearance!.normal!.font).toBe('asset:mapped_font');expect(mapped.variables).toEqual(template.variables);expect(isCustomListComposition(mapped)).toBe(true);
 expect(remapCustomCompositionPages(template.pages,()=> '')[0]!.lists![0]!.items[0]!.button.appearance!.normal!.font).toBe('sans');expect(template.pages[0]!.backgroundAssetId).toBe('back');
});
it('includes automatic read flags and reachable detail rules in temporary experiments with distinct component keys',()=>{
 const rows=customPageExperimentComponents(template.pages,base.id);expect(rows.some(c=>c.interaction?.operations.some(op=>op.variableId==='seen'))).toBe(true);expect(new Set(rows.map(c=>c.id)).size).toBe(rows.length);expect(rows).toHaveLength(base.layout.components.length+list.items.length+detail.layout.components.length);expect(customCompositionVariableUses(template.pages)).toEqual([{id:'seen',type:'boolean'}]);
});
