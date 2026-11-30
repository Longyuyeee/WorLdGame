import {fireEvent,render,screen,waitFor} from '@testing-library/react';
import {expect,it,vi} from 'vitest';
import {applyWebPlayerAppearance,createProjectTemplate,createWebCustomPage,createWebCustomPageList,createWebCustomDetailPage,createWebCustomListItem,createCustomRichGalleryBlock,createCustomRichGalleryImage,defaultWebLayoutSizingRules,defaultWebPlayerLayout,defaultWebPlayerSkin,DEFAULT_WEB_PLAYER_APPEARANCE} from '@world-studio/project-domain';
import {PlayerShell} from './PlayerShell';
it.each([false,true])('keeps gallery controls isolated and preserves detail scroll and story state (excerpt: %s)',async excerpt=>{
 vi.spyOn(HTMLElement.prototype,'clientWidth','get').mockReturnValue(1000);vi.spyOn(HTMLElement.prototype,'clientHeight','get').mockReturnValue(600);const base=createProjectTemplate('图片组游戏','gallery-native-shell'),root=createWebCustomPage('page_1','资料册'),detail=createWebCustomDetailPage('page_2','资料详情'),detailPage=excerpt?{...detail,layout:{...detail.layout,components:detail.layout.components.map(component=>component.id===detail.detailBindings?.body?{...component,sizing:{desktop:{...defaultWebLayoutSizingRules(),textFlow:{wrap:'wrap' as const,overflow:'expand' as const,maxLines:2}},mobile:null}}:component)}}:detail,list=createWebCustomPageList('layout_list_1'),item=createWebCustomListItem('layout_item_1','调查线索'),gallery={...createCustomRichGalleryBlock('block_gallery'),mobileLayout:'strip' as const,images:[{...createCustomRichGalleryImage('photo_1'),assetId:'pic',alt:'现场照片',caption:'原始说明'}]},asset={assetId:'pic',kind:'cg' as const,source:{digest:'sha256:'+'a'.repeat(64),byteLength:1,mimeType:'image/png'},assetIndexMetadata:{inspection:{status:'pass',width:400,height:200}}},project=applyWebPlayerAppearance({...base,assets:{...base.assets,assets:[asset]}},{...DEFAULT_WEB_PLAYER_APPEARANCE,skin:{...defaultWebPlayerSkin(),layout:{...defaultWebPlayerLayout(),pages:[{...root,lists:[{...list,items:[{...item,detailContent:{version:1,blocks:[gallery]},button:{...item.button,navigation:{kind:'page',pageId:'page_2'}}}]}]},detailPage]}}}),view=render(<PlayerShell project={project} mediaAssets={[{assetId:'pic',url:'data:image/png;base64,x',mimeType:'image/png',displayName:'现场'}]} editorPreview={{autoStart:true,initialCustomPage:'page_1'}}/>),hash=view.container.querySelector('main')!.dataset.runtimeStateHash;
 fireEvent.click(screen.getByRole('button',{name:'调查线索'}));const details=screen.getByRole('dialog',{name:'资料详情'});
 const excerptTrigger=excerpt?screen.getByRole('button',{name:/展开全文/}):null;
 if(excerptTrigger)fireEvent.click(excerptTrigger);
 const body=screen.getByRole('region',{name:excerpt?'全文正文':'详情正文'});body.scrollTop=120;fireEvent.scroll(body);const trigger=screen.getByRole('button',{name:'放大图片：现场照片'});trigger.focus();fireEvent.click(trigger);const viewer=screen.getByRole('dialog',{name:'图片放大查看'});expect(viewer.parentElement).toBe(excerpt?screen.getByRole('dialog',{name:/· 全文/}):document.body);expect(viewer.closest('.player-layout-component')).toBeNull();fireEvent.keyDown(viewer,{key:'Escape'});expect(screen.queryByRole('dialog',{name:'图片放大查看'})).toBeNull();expect(screen.getByRole('dialog',{name:'资料详情'})).toBe(details);await waitFor(()=>expect(trigger).toHaveFocus());expect(body.scrollTop).toBe(120);expect(view.container.querySelector('main')!.dataset.runtimeStateHash).toBe(hash);if(excerptTrigger){
  const originalWidth=window.innerWidth;
  try{
   window.innerWidth=390;fireEvent(window,new Event('resize'));
   const strip=body.querySelector<HTMLElement>('[data-gallery-layout]')!;
   expect(strip).toHaveAttribute('data-gallery-layout','strip');
   strip.scrollLeft=83;fireEvent.scroll(strip);
   expect(trigger).toHaveFocus();expect(body.scrollTop).toBe(120);
   fireEvent.click(trigger);
   const native=screen.getByRole<HTMLDialogElement>('dialog',{name:'图片放大查看'});
   native.close();fireEvent(native,new Event('close'));
   expect(trigger).toHaveFocus();expect(strip.scrollLeft).toBe(83);expect(body.scrollTop).toBe(120);
   fireEvent.click(trigger);
   expect(screen.getByRole('dialog',{name:'图片放大查看'})).toBeVisible();
   fireEvent.click(screen.getByRole('button',{name:'关闭图片查看'}));
   window.innerWidth=1000;fireEvent(window,new Event('resize'));
   expect(strip).toHaveAttribute('data-gallery-layout','grid');
   strip.scrollLeft=0;fireEvent.scroll(strip);
   fireEvent.keyDown(body,{key:'Escape'});
   expect(excerptTrigger).toHaveFocus();
   expect(details).toBeInTheDocument();
   window.innerWidth=390;fireEvent(window,new Event('resize'));
   fireEvent.click(excerptTrigger);
   const reopened=screen.getByRole('region',{name:'全文正文'});
   expect(reopened.scrollTop).toBe(120);
   expect(reopened.querySelector<HTMLElement>('[data-gallery-layout="strip"]')?.scrollLeft).toBe(83);
   fireEvent.click(screen.getByRole('button',{name:'收起全文'}));
  }finally{window.innerWidth=originalWidth;}
 }
 fireEvent.keyDown(details,{key:'Escape'});expect(screen.getByRole('dialog',{name:'资料册'})).toBeInTheDocument();expect(view.container.querySelector('main')!.dataset.runtimeStateHash).toBe(hash);vi.restoreAllMocks();
});
