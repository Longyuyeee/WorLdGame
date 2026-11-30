import {expect,it} from 'vitest';
import {CUSTOM_LIST_CARD_LAYOUTS,applyCustomListStyle,captureCustomListStyle,customListPresentationStart,defaultCustomListPresentation,isCustomListCardStyle,isCustomListPresentation,isCustomListStylePresets} from './web-custom-list-presentation';
import {createWebCustomPageList,isWebCustomPageLists} from './web-custom-page-lists';
import {defaultWebPlayerSkin,isWebPlayerSkin} from './web-player-skin';
it('validates every editable start, device override and legacy list without allowing arbitrary styles',()=>{
 const presentation=defaultCustomListPresentation(),style=presentation.card.desktop;
 for(const layout of Object.keys(CUSTOM_LIST_CARD_LAYOUTS))expect(isCustomListPresentation(customListPresentationStart(layout as typeof style.layout))).toBe(true);
 expect(isWebCustomPageLists([createWebCustomPageList('layout_list_1')])).toBe(true);
 expect(isCustomListPresentation({...presentation,card:{desktop:style,mobile:{...style,layout:'text'}}})).toBe(true);
 for(const patch of [{order:['title','title']},{order:['script']},{imageWidth:NaN},{imageHeight:300},{imageFit:'url(bad)'},{gap:-1},{parts:{...style.parts,title:{...style.parts.title,color:'red'}}},{parts:{...style.parts,title:{...style.parts.title,fontSize:99}}},{script:'alert(1)'}])expect(isCustomListCardStyle({...style,...patch})).toBe(false);
 for(const patch of [{labels:{...presentation.labels,read:''}},{toolbar:{...presentation.toolbar,background:'url(https://bad.test)'}},{card:null}])expect(isCustomListPresentation({...presentation,...patch})).toBe(false);
 const list=createWebCustomPageList('layout_list_1');expect(isWebCustomPageLists([{...list,presentation,itemHeight:400,items:list.items.map(item=>({...item,cardLayout:presentation.card}))}])).toBe(true);expect(isWebCustomPageLists([{...list,itemHeight:401}])).toBe(false);expect(isWebCustomPageLists([{...list,items:[{...list.items[0],cardLayout:{desktop:style,mobile:{...style,order:['unknown']}}}]}])).toBe(false);
});
it('captures independent reusable styles and rejects invalid names, duplicates and library overflow',()=>{
 const original=defaultCustomListPresentation(),before=JSON.stringify(original),presets=captureCustomListStyle([],' 第一套 ',original,260);
 expect(presets[0]!.name).toBe('第一套');expect(presets[0]!.presentation).not.toBe(original);expect(isWebPlayerSkin({...defaultWebPlayerSkin(),listStyles:presets})).toBe(true);
 expect(()=>captureCustomListStyle(presets,'第一套',original,260)).toThrow();expect(()=>captureCustomListStyle(presets,'',original,260)).toThrow();expect(()=>captureCustomListStyle(presets,'无效高度',original,NaN)).toThrow();
 const full=Array.from({length:24},(_,i)=>({...presets[0]!,id:'list_style_'+i,name:'样式'+i}));expect(isCustomListStylePresets(full)).toBe(true);expect(()=>captureCustomListStyle(full,'再加一套',original,260)).toThrow();
 expect(isCustomListStylePresets([{...presets[0],extra:'bad'}])).toBe(false);expect(isWebPlayerSkin({...defaultWebPlayerSkin(),listStyles:[null]})).toBe(false);expect(JSON.stringify(original)).toBe(before);
});
it('reuses only presentation and height, preserves overrides by default, and clears them only when selected',()=>{
 const source=createWebCustomPageList('layout_list_1'),presentation=customListPresentationStart('image-top'),preset=captureCustomListStyle([],'图册',presentation,260)[0]!;
 const list={...source,items:source.items.map(item=>({...item,detailText:'正文',readVariableId:'seen',cardLayout:customListPresentationStart('text').card,button:{...item.button,navigation:{kind:'page' as const,pageId:'page_2'}}}))},before=JSON.stringify(list),result=applyCustomListStyle(list,preset);
 expect(result.presentation).toEqual(presentation);expect(result.presentation).not.toBe(preset.presentation);expect(result.itemHeight).toBe(260);expect(result.items).toBe(list.items);expect(result.desktop).toEqual(list.desktop);expect(result.discovery).toEqual(list.discovery);
 const cleared=applyCustomListStyle(list,preset,true);expect(cleared.items[0]).not.toHaveProperty('cardLayout');expect(cleared.items[0]!.detailText).toBe('正文');expect(cleared.items[0]!.readVariableId).toBe('seen');expect(cleared.items[0]!.button).toEqual(list.items[0]!.button);expect(JSON.stringify(list)).toBe(before);
});
