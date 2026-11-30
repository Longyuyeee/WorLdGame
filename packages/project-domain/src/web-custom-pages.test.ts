import {expect,it} from 'vitest';
import {createProjectTemplate} from './project-lifecycle';
import {createWebCustomPage,copyWebCustomPage,isWebCustomPages,nextWebCustomPageId,webCustomPageTrail,webCustomPageLinks,WEB_CUSTOM_PAGE_LIMIT} from './web-custom-pages';
import {defaultWebPlayerLayout,isWebPlayerLayout} from './web-player-layout';
import {defaultWebPlayerSkin,webPlayerSkinImageReferences,remapWebPlayerSkinReferences} from './web-player-skin';
import {applyWebPlayerAppearance,readWebPlayerAppearance,DEFAULT_WEB_PLAYER_APPEARANCE} from './web-player-appearance';
const page=()=>createWebCustomPage('page_1','角色资料','info');
it('round-trips compact navigation and rejects unknown header modes',()=>{
 const p={...page(),headerMode:'compact' as const}, source=createProjectTemplate('线索','compact-page');
 const appearance={...DEFAULT_WEB_PLAYER_APPEARANCE,skin:{...defaultWebPlayerSkin(),layout:{...defaultWebPlayerLayout(),pages:[p]}}};
 const saved=applyWebPlayerAppearance(source,appearance);
 expect(readWebPlayerAppearance(JSON.parse(JSON.stringify(saved)))?.skin?.layout?.pages).toEqual([p]);
 expect(isWebCustomPages([{...p,headerMode:'hidden'}])).toBe(false);
 expect(copyWebCustomPage([p],p.id).headerMode).toBe('compact');
});
it('creates each editable start and validates legacy layouts, stable identities and strict schema',()=>{
 for(const start of ['blank','info','phone','hub'] as const){const p=createWebCustomPage('page_1','我的页面',start);expect(isWebCustomPages([p])).toBe(true);expect(isWebPlayerLayout({...defaultWebPlayerLayout(),pages:[p]})).toBe(true);}expect(isWebPlayerLayout(defaultWebPlayerLayout())).toBe(true);expect(nextWebCustomPageId([page()])).toBe('page_2');for(const changed of [{...page(),id:'../a'},{...page(),name:' '},{...page(),name:' x '},{...page(),background:'red'},{...page(),script:'alert(1)'}])expect(isWebCustomPages([changed])).toBe(false);expect(isWebCustomPages([page(),page()])).toBe(false);const pages=Array.from({length:WEB_CUSTOM_PAGE_LIMIT},(_,i)=>createWebCustomPage('page_'+i,'页面'+i));expect(isWebCustomPages(pages)).toBe(true);expect(nextWebCustomPageId(pages)).toBeNull();expect(isWebCustomPages([...pages,createWebCustomPage('page_extra','额外页面')])).toBe(false);
});
it('validates navigation references without accepting null components or unknown executable fields',()=>{
 const p=page(),button=p.layout.components[2]!,layout={...defaultWebPlayerLayout(),pages:[p],reading:{...defaultWebPlayerLayout().reading,enabled:true,components:[{...button,action:'menu' as const,navigation:{kind:'page' as const,pageId:p.id}}]}};expect(isWebPlayerLayout(layout)).toBe(true);expect(webCustomPageLinks(layout,p.id)).toHaveLength(1);expect(isWebPlayerLayout({...layout,pages:[]})).toBe(false);expect(isWebPlayerLayout({...layout,reading:{...layout.reading,components:[null]}})).toBe(false);expect(isWebPlayerLayout({...layout,reading:{...layout.reading,components:[{...button,navigation:{kind:'page',pageId:p.id,code:'x'}}]}})).toBe(false);expect(isWebCustomPages([{...p,layout:{...p.layout,components:[{...p.layout.components[0],navigation:{kind:'back'}}]}}])).toBe(false);
});
it('duplicates an authored page independently and remaps only its self navigation',()=>{
 const p=page(),withLink={...p,layout:{...p.layout,components:p.layout.components.map((c,i)=>i===2?{...c,navigation:{kind:'page' as const,pageId:p.id}}:c)}};const copy=copyWebCustomPage([withLink],p.id);expect(copy.id).toBe('page_2');expect(copy.name).toBe('角色资料 · 副本');expect(copy.layout.components[2]!.navigation).toEqual({kind:'page',pageId:'page_2'});expect(withLink.layout.components[2]!.navigation).toEqual({kind:'page',pageId:'page_1'});expect(copy.layout.components[0]).not.toBe(withLink.layout.components[0]);expect(isWebCustomPages([withLink,copy])).toBe(true);
});
it('reuses earlier pages in a navigation trail, ignores missing targets and returns to the origin',()=>{
 const pages=[page(),createWebCustomPage('page_2','手机','phone'),createWebCustomPage('page_3','线索','hub')];let trail:readonly string[]=[];for(const id of ['page_1','page_2','page_3'])trail=webCustomPageTrail(trail,{kind:'page',pageId:id},pages);expect(trail).toEqual(['page_1','page_2','page_3']);expect(webCustomPageTrail(trail,{kind:'page',pageId:'page_1'},pages)).toEqual(['page_1']);expect(webCustomPageTrail(trail,{kind:'page',pageId:'page_missing'},pages)).toBe(trail);expect(webCustomPageTrail(trail,{kind:'back'},pages)).toEqual(['page_1','page_2']);expect(webCustomPageTrail(['page_1'],{kind:'back'},pages)).toEqual([]);
});
it('retains custom page component/background resources during mapping and preserves project story on save/reopen',()=>{
 const p=page(),withImage={...p,backgroundAssetId:'bg',layout:{...p.layout,components:[...p.layout.components,{...p.layout.components[0]!,id:'layout_image',kind:'image' as const,assetId:'portrait',appearance:{normal:{}}}]}};const skin={...defaultWebPlayerSkin(),layout:{...defaultWebPlayerLayout(),pages:[withImage]}};expect(webPlayerSkinImageReferences(skin)).toEqual(expect.arrayContaining(['bg','portrait']));const mapped=remapWebPlayerSkinReferences(skin,id=>'copy_'+id);expect(mapped.layout!.pages![0]!.backgroundAssetId).toBe('copy_bg');expect(mapped.layout!.pages![0]!.layout.components.at(-1)!.assetId).toBe('copy_portrait');const source=createProjectTemplate('自定义页','018f08d8-71a1-7bc2-a627-2f4a843ee150'),saved=applyWebPlayerAppearance(source,{...DEFAULT_WEB_PLAYER_APPEARANCE,skin:{...defaultWebPlayerSkin(),layout:{...defaultWebPlayerLayout(),pages:[p]}}});expect(readWebPlayerAppearance(JSON.parse(JSON.stringify(saved)))!.skin!.layout!.pages).toEqual([p]);expect(saved.scripts).toBe(source.scripts);
});
