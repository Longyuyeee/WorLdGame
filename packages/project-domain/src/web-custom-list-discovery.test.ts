import {expect,it} from 'vitest';
import {defaultCustomListDiscovery,isCustomListDiscovery,queryCustomList,type CustomListQuery} from './web-custom-list-discovery';
import {createWebCustomPageList,isWebCustomPageLists} from './web-custom-page-lists';
import {createWebCustomDetailPage,isWebCustomPages,copyWebCustomPage} from './web-custom-pages';
import {bindCustomPageDetail,resolveCustomItemOrigin} from './web-custom-page-detail';
const request:CustomListQuery={query:'',category:'all',state:'all',sort:'manual'};
const settings={...defaultCustomListDiscovery(),categories:[{id:'category_1',name:'车站'}]};
const source=createWebCustomPageList('layout_list_1');
const list={...source,discovery:settings,items:source.items.map((item,i)=>({...item,categoryId:i?'':'category_1',detailText:'详情'+i,readVariableId:i?'':'seen'}))};
it('preserves legacy data and strictly validates categories, item references and bounded detail text',()=>{
 expect(isWebCustomPageLists([source])).toBe(true);expect(isWebCustomPageLists([list])).toBe(true);
 for(const patch of [{categories:[null]},{categories:[settings.categories[0],settings.categories[0]]},{categories:[{id:'x',name:'车站'}]},{categories:[{id:'category_1',name:' '}]},{script:'execute()'},{sort:'random'}])expect(isCustomListDiscovery({...settings,...patch})).toBe(false);
 for(const patch of [{categoryId:'category_missing'},{detailText:'a'.repeat(4001)},{detailText:null}])expect(isWebCustomPageLists([{...list,items:[{...list.items[0],...patch}]}])).toBe(false);
 expect(isCustomListDiscovery({...settings,categories:Array.from({length:13},(_,i)=>({id:`category_${i}`,name:`分类${i}`}))})).toBe(false);
});
it('combines normalized tokens, categories, read and lock filters after visibility and device rules',()=>{
 const condition={match:'all' as const,rules:[{variableId:'unlock',operator:'eq' as const,value:true}]};
 const rows={...list,items:[{...list.items[0]!,description:'ABC 信封'}, {...list.items[1]!,button:{...list.items[1]!.button,conditions:{enabled:condition}}},{...list.items[0]!,button:{...list.items[0]!.button,id:'layout_hidden',conditions:{visible:condition}}}]};
 expect(queryCustomList(rows,{seen:false,unlock:false},false,{...request,query:'ａｂｃ 车站',category:'category_1',state:'unread'}).items.map(i=>i.button.id)).toEqual(['layout_item_1']);
 expect(queryCustomList(rows,{seen:true,unlock:false},false,{...request,state:'unread'}).items).toHaveLength(0);
 expect(queryCustomList(rows,{seen:true,unlock:false},false,{...request,state:'read'}).items).toHaveLength(1);
 expect(queryCustomList(rows,{unlock:false},false,{...request,state:'locked'}).items.map(i=>i.button.id)).toEqual(['layout_item_2']);
 expect(queryCustomList({...rows,showLocked:false},{unlock:false},false,request).total).toBe(1);
 expect(queryCustomList({...rows,items:[{...rows.items[0]!,button:{...rows.items[0]!.button,visibility:'desktop'}}]},{},true,request).total).toBe(0);
 expect(queryCustomList(source,{},false,{...request,query:'missing'}).items).toHaveLength(2);
});
it('sorts rendered variable titles numerically without mutating author order and supports fixed author sorting',()=>{
 const rows={...list,items:list.items.map((item,i)=>({...item,button:{...item.button,text:i?'资料2':'资料10'}}))},before=JSON.stringify(rows);
 expect(queryCustomList(rows,{seen:false},false,{...request,sort:'title'}).items.map(i=>i.button.text)).toEqual(['资料2','资料10']);
 expect(queryCustomList(rows,{seen:false},false,{...request,sort:'unread-first'}).items[0]!.readVariableId).toBe('seen');
 expect(queryCustomList({...rows,discovery:{...settings,allowSort:false,sort:'title-desc'}},{},false,request).items[0]!.button.text).toBe('资料10');
 const bound={...rows,items:rows.items.map((item,i)=>i===0?{...item,button:{...item.button,textBinding:{type:'string' as const,variableId:'caption',prefix:'',suffix:''}}}:item)};expect(queryCustomList(bound,{caption:'资料1'},false,{...request,sort:'title'}).items[0]!.button.id).toBe('layout_item_1');expect(queryCustomList(bound,{caption:'新版资料'},false,{...request,query:'新版'}).items).toHaveLength(1);expect(JSON.stringify(rows)).toBe(before);
});
it('binds editable shared detail components from selected items without mutating authored templates',()=>{
 const page=createWebCustomDetailPage('page_2'),pages=[{...createWebCustomDetailPage('page_1','来源'),lists:[list]},page],before=JSON.stringify(pages);
 expect(isWebCustomPages(pages)).toBe(true);const context=resolveCustomItemOrigin(pages,{pageId:'page_1',listId:list.id,itemId:'layout_item_1'})!;
 const result=bindCustomPageDetail(page,context,{});expect(result.components.find(c=>c.id===page.detailBindings!.title)!.text).toBe('旧车站的来信');expect(result.components.find(c=>c.id===page.detailBindings!.body)!.text).toBe('详情0');expect(result.components.find(c=>c.id===page.detailBindings!.category)!.text).toBe('车站');
 expect(result.components.some(c=>c.id===page.detailBindings!.image)).toBe(false);expect(bindCustomPageDetail(page,{...context,item:{...context.item,assetId:'portrait'}},{}).components.find(c=>c.id===page.detailBindings!.image)!.assetId).toBe('portrait');expect(bindCustomPageDetail(page,undefined,{})).toBe(page.layout);expect(JSON.stringify(pages)).toBe(before);expect(copyWebCustomPage(pages,page.id).detailBindings).toEqual(page.detailBindings);
 for(const detailBindings of [{...page.detailBindings,title:'missing'},{...page.detailBindings,title:'layout_4'},{...page.detailBindings,title:'layout_2'},{...page.detailBindings,script:'bad'}])expect(isWebCustomPages([{...page,detailBindings}])).toBe(false);
 expect(isWebCustomPages([{...page,layout:{...page.layout,components:[null]}}])).toBe(false);
});
