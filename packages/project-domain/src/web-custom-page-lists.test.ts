import {expect,it} from 'vitest';
import {createWebCustomPageList,createWebCustomListItem,isWebCustomPageLists,customListItemComponent} from './web-custom-page-lists';
import {createWebCustomPage,copyWebCustomPage,webCustomPageLinks} from './web-custom-pages';
import {defaultWebPlayerLayout,isWebPlayerLayout} from './web-player-layout';
import {defaultWebPlayerSkin,webPlayerSkinReferences,remapWebPlayerSkinReferences} from './web-player-skin';
import {applyWebLayoutVariableActions} from './web-layout-variable-actions';

it('validates bounded stable lists and rejects malformed layouts, duplicate rows and unknown executable fields',()=>{
  const list=createWebCustomPageList('layout_list_1');expect(isWebCustomPageLists([list])).toBe(true);
  for(const patch of [{columns:4},{mobileColumns:3},{gap:NaN},{desktop:{...list.desktop,y:99}},{name:''},{script:'alert(1)'},{items:[null]},{items:[list.items[0],list.items[0]]},{items:Array.from({length:33},(_,i)=>createWebCustomListItem('layout_item_'+i))}])expect(isWebCustomPageLists([{...list,...patch}])).toBe(false);
  expect(isWebCustomPageLists(Array.from({length:5},(_,i)=>({...list,id:'layout_list_'+i})))).toBe(false);
});
it('validates row navigation, protects incoming details, and remaps self links in a cloned list page',()=>{
  const page=createWebCustomPage('page_1','线索册'),list=createWebCustomPageList('layout_list_1'),item=list.items[0]!;
  const source={...page,lists:[{...list,items:[{...item,button:{...item.button,navigation:{kind:'page' as const,pageId:'page_1'}}}]}]},layout={...defaultWebPlayerLayout(),pages:[source]};
  expect(isWebPlayerLayout(layout)).toBe(true);expect(webCustomPageLinks(layout,'page_1')).toHaveLength(1);
  const copy=copyWebCustomPage([source],'page_1');expect(copy.lists![0]!.items[0]!.button.navigation).toEqual({kind:'page',pageId:'page_2'});expect(source.lists[0]!.items[0]!.button.navigation.pageId).toBe('page_1');
  expect(isWebPlayerLayout({...layout,pages:[{...source,lists:[{...list,items:[{...item,button:{...item.button,navigation:{kind:'page',pageId:'page_missing'}}}]}]}]})).toBe(false);
  expect(isWebPlayerLayout({...layout,pages:[{...source,layout:{...page.layout,components:[{...list.items[0]!.button,id:list.id}]}}]})).toBe(false);
});
it('marks a read flag in the same atomic group and keeps every operation, with a reserved slot',()=>{
  const item={...createWebCustomListItem('layout_item_1'),readVariableId:'seen',button:{...createWebCustomListItem('layout_item_1').button,interaction:{then:'action' as const,operations:[{variableId:'score',operation:'add' as const,value:1}]}}};
  const button=customListItemComponent(item),result=applyWebLayoutVariableActions(button.interaction!,[{id:'score',type:'number',defaultValue:0},{id:'seen',type:'boolean',defaultValue:false}],{score:0,seen:false});
  expect(result.ok&&result.values).toEqual({score:1,seen:true});expect(button.interaction!.then).toBe('action');expect(item.button.interaction.operations).toHaveLength(1);
  expect(applyWebLayoutVariableActions(button.interaction!,[{id:'score',type:'string',defaultValue:''},{id:'seen',type:'boolean',defaultValue:false}],{score:'',seen:false}).ok).toBe(false);
  expect(isWebCustomPageLists([{...createWebCustomPageList('layout_list_1'),items:[{...item,button:{...item.button,interaction:{...item.button.interaction,operations:Array(8).fill(item.button.interaction.operations[0])}}}]}])).toBe(false);
});
it('finds and maps list-only thumbnails and fonts while preserving data and row identities',()=>{
  const page=createWebCustomPage('page_1','角色册'),list=createWebCustomPageList('layout_list_1'),item=list.items[0]!;
  const skin={...defaultWebPlayerSkin(),layout:{...defaultWebPlayerLayout(),pages:[{...page,lists:[{...list,items:[{...item,assetId:'portrait',button:{...item.button,appearance:{normal:{font:'asset:font' as const}}}}]}]}]}};
  expect(webPlayerSkinReferences(skin)).toEqual(expect.arrayContaining(['portrait','font']));
  const mapped=remapWebPlayerSkinReferences(skin,id=>'mapped_'+id),row=mapped.layout!.pages![0]!.lists![0]!.items[0]!;
  expect(row.assetId).toBe('mapped_portrait');expect(row.button.appearance?.normal?.font).toBe('asset:mapped_font');expect(row.button.id).toBe(item.button.id);expect(row.description).toBe(item.description);
});
