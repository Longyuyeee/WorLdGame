import {expect,it} from 'vitest';
import {createCustomRichBlock,customRichRun,customRichPlainText,formatCustomRichRuns,replaceCustomRichText,isCustomRichContent,type CustomRichTextBlock} from './web-custom-rich-content';
import {createWebCustomPageList,isWebCustomPageLists} from './web-custom-page-lists';
import {createWebCustomPage,createWebCustomDetailPage} from './web-custom-pages';
import {customCompositionImageReferences,remapCustomCompositionPages} from './web-custom-list-compositions';
import {defaultWebPlayerSkin,webPlayerSkinImageReferences,remapWebPlayerSkinReferences} from './web-player-skin';
import {defaultWebPlayerLayout} from './web-player-layout';
import {bindCustomPageDetail,resolveCustomItemOrigin} from './web-custom-page-detail';
const paragraph=()=>({...createCustomRichBlock('block_text'),runs:[customRichRun('夜车经过旧站，广播仍在继续。')]} as CustomRichTextBlock);
it('validates typed rich blocks strictly and bounds text, formatting, identities and responsive images',()=>{
 const valid={version:1,blocks:[paragraph(),createCustomRichBlock('block_image','image')]};expect(isCustomRichContent(valid)).toBe(true);
 for(const bad of [{...valid,html:'<script>'},{...valid,blocks:[...valid.blocks,valid.blocks[0]]},{...valid,blocks:[{...paragraph(),fontSize:8}]},{...valid,blocks:[{...paragraph(),runs:[{...customRichRun('x'),color:'url(x)'}]}]},{...valid,blocks:[{...createCustomRichBlock('block_img','image'),mobileHeight:600}]},{...valid,blocks:Array.from({length:21},(_,i)=>createCustomRichBlock('block_'+i))},{...valid,blocks:[{...paragraph(),runs:[customRichRun('x'.repeat(4001))]}]},{...valid,blocks:Array.from({length:5},(_,i)=>({...paragraph(),id:'block_'+i,runs:[customRichRun('x'.repeat(4000))]}))}])expect(isCustomRichContent(bad)).toBe(false);
 const list=createWebCustomPageList('layout_list_1');expect(isWebCustomPageLists([{...list,items:[{...list.items[0],detailContent:valid}]}])).toBe(true);expect(isWebCustomPageLists([{...list,items:[{...list.items[0],detailContent:{version:2,blocks:[]}}]}])).toBe(false);
});
it('formats only a selected range and preserves surrounding formats through insertion, replacement, removal and plain extraction',()=>{
 const initial=[customRichRun('深夜广播室')],formatted=formatCustomRichRuns(initial,2,4,{bold:true,color:'#7855bc'});expect(formatted.map(r=>[r.text,r.bold])).toEqual([['深夜',false],['广播',true],['室',false]]);
 const inserted=replaceCustomRichText(formatted,'深夜广播响起室');expect(inserted.map(r=>[r.text,r.bold])).toEqual([['深夜',false],['广播',true],['响起室',false]]);
 expect(replaceCustomRichText(formatted,'深夜钟室').map(r=>[r.text,r.bold])).toEqual([['深夜',false],['钟',true],['室',false]]);
 expect(replaceCustomRichText(formatted,'')).toEqual([customRichRun()]);expect(formatCustomRichRuns(formatted,0,5,{bold:false,color:''})).toEqual(initial);
 const empty=formatCustomRichRuns([customRichRun()],0,0,{bold:true,color:'#7855bc'});expect(replaceCustomRichText(empty,'先设置再输入')).toEqual([{...customRichRun('先设置再输入'),bold:true,color:'#7855bc'}]);
 expect(customRichPlainText({version:1,blocks:[{...paragraph(),runs:formatted},{...createCustomRichBlock('block_img','image'),kind:'image',assetId:'pic',caption:'窗外的月台',alt:'站台',width:100,height:200,mobileHeight:null,fit:'contain',radius:0,gap:0}]})).toBe('深夜广播室\n窗外的月台');
});
it('collects and remaps inline pictures in active skin and reusable compositions while preserving text and shared detail context',()=>{
 const root=createWebCustomPage('page_1','档案'),list=createWebCustomPageList('layout_list_1'),content={version:1 as const,blocks:[paragraph(),{...createCustomRichBlock('block_pic','image'),kind:'image' as const,assetId:'evidence_pic',caption:'证物',alt:'车票',width:90,height:200,mobileHeight:120,fit:'cover' as const,radius:10,gap:12}]},pages=[{...root,lists:[{...list,items:[{...list.items[0]!,detailContent:content}]}]},createWebCustomDetailPage('page_2','档案详情')],skin={...defaultWebPlayerSkin(),layout:{...defaultWebPlayerLayout(),pages}};
 expect(customCompositionImageReferences(pages)).toEqual(['evidence_pic']);expect(webPlayerSkinImageReferences(skin)).toContain('evidence_pic');const mapped=remapCustomCompositionPages(pages,v=>'new_'+v),mappedSkin=remapWebPlayerSkinReferences(skin,v=>'new_'+v);expect(mapped[0]!.lists![0]!.items[0]!.detailContent!.blocks[1]).toMatchObject({assetId:'new_evidence_pic',mobileHeight:120});expect(mappedSkin.layout!.pages![0]!.lists![0]!.items[0]!.detailContent).toEqual(mapped[0]!.lists![0]!.items[0]!.detailContent);expect(pages[0]!.lists![0]!.items[0]!.detailContent!.blocks[1]).toMatchObject({assetId:'evidence_pic'});
 const context=resolveCustomItemOrigin(pages,{pageId:'page_1',listId:list.id,itemId:list.items[0]!.button.id});expect(bindCustomPageDetail(pages[1]!,context,{}).components.find(c=>c.id===pages[1]!.detailBindings!.body)!.text).toBe(customRichPlainText(content));expect(bindCustomPageDetail(pages[1]!,undefined,{})).toBe(pages[1]!.layout);
});
