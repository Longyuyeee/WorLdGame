import {fireEvent,render,screen,within} from '@testing-library/react';
import {expect,it} from 'vitest';
import {createCustomRichGalleryBlock,createCustomRichGalleryImage} from '@world-studio/project-domain';
import {PlayerRichContent} from './PlayerRichContent';
const gallery=()=>({...createCustomRichGalleryBlock('block_gallery'),caption:'调查现场',mobileLayout:'strip' as const,mobileHeight:120,images:[{...createCustomRichGalleryImage('photo_a'),assetId:'pic_a',alt:'站台照片',caption:'雨后的站台',focusX:25,focusY:75},{...createCustomRichGalleryImage('photo_b'),assetId:'pic_b',alt:'时钟照片',caption:'23:17的时钟'}]}),media=[{assetId:'pic_a',displayName:'站台',url:'data:image/png;base64,a',mimeType:'image/png'},{assetId:'pic_b',displayName:'时钟',url:'data:image/png;base64,b',mimeType:'image/png'}];
it('renders responsive grid and strip with per-photo crop, opens a focused viewer, navigates, zooms, handles missing images and restores focus',()=>{
 const block=gallery(),{rerender}=render(<PlayerRichContent content={{version:1,blocks:[block]}} media={media}/>);expect(screen.getByRole('img',{name:'站台照片'})).toHaveStyle({height:'220px',objectPosition:'25% 75%'});const trigger=screen.getByRole('button',{name:'放大图片：站台照片'});trigger.focus();fireEvent.click(trigger);let viewer=screen.getByRole('dialog',{name:'图片放大查看'});expect(within(viewer).getByText('雨后的站台')).toBeInTheDocument();expect(within(viewer).getByRole('button',{name:'上一张图片'})).toBeDisabled();fireEvent.click(within(viewer).getByRole('button',{name:'放大图片'}));expect(within(viewer).getByText('150%')).toBeInTheDocument();fireEvent.keyDown(viewer,{key:'ArrowRight'});expect(within(viewer).getByText('23:17的时钟')).toBeInTheDocument();expect(within(viewer).getByText('100%')).toBeInTheDocument();expect(within(viewer).getByRole('button',{name:'下一张图片'})).toBeDisabled();fireEvent.error(within(viewer).getByRole('img',{name:'时钟照片'}));expect(within(viewer).getByText('图片暂不可用')).toBeInTheDocument();fireEvent(viewer,new Event('cancel',{bubbles:true,cancelable:true}));expect(screen.queryByRole('dialog')).toBeNull();expect(trigger).toHaveFocus();rerender(<PlayerRichContent content={{version:1,blocks:[block]}} media={media} compact/>);expect(screen.getByRole('img',{name:'站台照片'})).toHaveStyle({height:'120px'});expect(screen.getByLabelText('横向图片组，可左右滚动')).toHaveAttribute('data-gallery-layout','strip');
});
it('honors caption, zoom and looping choices and prevents unavailable thumbnails from opening',()=>{
 const block={...gallery(),loop:true,showCaptions:false}, {rerender}=render(<PlayerRichContent content={{version:1,blocks:[block]}} media={[media[0]!]}/>);expect(screen.queryByText('雨后的站台')).toBeNull();expect(screen.getByRole('button',{name:'放大图片：时钟照片'})).toBeDisabled();fireEvent.click(screen.getByRole('button',{name:'放大图片：站台照片'}));const viewer=screen.getByRole('dialog',{name:'图片放大查看'});fireEvent.keyDown(viewer,{key:'ArrowLeft'});expect(within(viewer).getByRole('img',{name:'时钟照片'})).toBeInTheDocument();expect(within(viewer).getByRole('button',{name:'上一张图片'})).toBeEnabled();fireEvent.click(within(viewer).getByRole('button',{name:'关闭图片查看'}));rerender(<PlayerRichContent content={{version:1,blocks:[{...block,zoom:false}]}} media={media}/>);expect(screen.queryByRole('button',{name:/放大图片：/})).toBeNull();
});
it('restores both scroll axes and focuses the strip when the original thumbnail becomes unavailable',()=>{
 render(<dialog open aria-label="全文"><PlayerRichContent content={{version:1,blocks:[gallery()]}} media={media} compact/></dialog>);
 const reading=screen.getByRole('region',{name:'详情正文'}),strip=screen.getByLabelText('横向图片组，可左右滚动');
 const thumbnail=screen.getByRole('button',{name:'放大图片：时钟照片'});
 reading.scrollTop=120;strip.scrollLeft=80;
 fireEvent.click(thumbnail);
 const viewer=within(screen.getByRole('dialog',{name:'图片放大查看'}));
 const close=viewer.getByRole('button',{name:'关闭图片查看'});
 close.focus();fireEvent.keyDown(close,{key:'Tab',shiftKey:true});
 expect(viewer.getByLabelText('放大图片滚动区域')).toHaveFocus();
 fireEvent.error(within(thumbnail).getByRole('img'));
 reading.scrollTop=0;strip.scrollLeft=0;
 fireEvent.click(close);
 expect(strip).toHaveFocus();expect(reading.scrollTop).toBe(120);expect(strip.scrollLeft).toBe(80);
});
