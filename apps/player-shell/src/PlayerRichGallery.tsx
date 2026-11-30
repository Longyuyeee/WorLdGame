import {createPortal} from 'react-dom';
import {useEffect,useLayoutEffect,useRef,useState,type CSSProperties} from 'react';
import type {CustomRichGalleryBlock,CustomRichGalleryImage} from '@world-studio/project-domain';
import type {PlayerMediaAssetSourceV1} from './player-presentation-adapter';
import {capturePlayerReturn,focusVisiblePlayerReturn} from './PlayerLayoutExcerpt';
import {cycleHistoryPanelFocus as cyclePanelFocus} from './history-panel-focus';

function GalleryPhoto({photo,source,height,radius,onOpen,index}:{photo:CustomRichGalleryImage;source:PlayerMediaAssetSourceV1|undefined;height:number;radius:number;onOpen?:((button:HTMLButtonElement)=>void)|undefined;index:number}) {
 const [failed,setFailed]=useState(''),available=!!source&&source.url!==failed,label=photo.alt||photo.caption||`图片${index+1}`;
 const picture=available?<img src={source.url} alt={label} loading='lazy' onError={()=>setFailed(source.url)} style={{height,objectFit:photo.fit,objectPosition:`${photo.focusX}% ${photo.focusY}%`,borderRadius:radius}}/>:<span className='custom-rich-image-empty' role='img' aria-label={label}>{photo.assetId?'图片暂不可用':'待选择图片'}</span>;
 return onOpen?<button type='button' className='custom-rich-gallery-open' aria-label={`放大图片：${label}`} disabled={!available} onClick={e=>onOpen(e.currentTarget)}>{picture}<span aria-hidden='true'>⤢</span></button>:picture;
}
function GalleryViewer({block,index,media,onIndex,onClose,trigger}:{block:CustomRichGalleryBlock;index:number;media:readonly PlayerMediaAssetSourceV1[];onIndex:(index:number)=>void;onClose:()=>void;trigger:HTMLButtonElement|null}) {
 const dialog=useRef<HTMLDialogElement>(null),[zoom,setZoom]=useState(1),[failed,setFailed]=useState(''),photo=block.images[index]!,source=media.find(m=>m.assetId===photo.assetId),label=photo.alt||photo.caption||`图片${index+1}`;
 const closed=useRef(false);
 const returnPoint=useRef<{host:HTMLElement;restoreScroll:()=>void}|null>(null);
 useLayoutEffect(()=>{
  const panel=dialog.current;
  if(trigger){
   const host=trigger.closest<HTMLElement>('dialog, main.player-shell')??trigger.ownerDocument.body;
   returnPoint.current={host,restoreScroll:capturePlayerReturn(trigger,host).restoreScroll};
  }
  panel?.showModal();
  return()=>{if(panel?.open)panel.close();};
 },[]);
 const close=()=>{
  if(closed.current)return;
  closed.current=true;
  if(dialog.current?.open)dialog.current.close();
  const position=returnPoint.current;
  if(position){
   const {host,restoreScroll}=position;
   restoreScroll();
   const strip=trigger?.closest<HTMLElement>('[data-gallery-layout="strip"][tabindex]');
   if(!focusVisiblePlayerReturn(trigger,host,restoreScroll)&&!focusVisiblePlayerReturn(strip,host,restoreScroll)){
    focusVisiblePlayerReturn(host.querySelector<HTMLElement>('.player-layout-excerpt-fulltext, .player-rich-content[tabindex]'),host,restoreScroll);
   }
  }
  onClose();
 };
 useEffect(()=>{setZoom(1);setFailed('');},[photo.id]);
 const step=(delta:number)=>{const next=index+delta;if(!block.loop&&(next<0||next>=block.images.length))return;onIndex((next+block.images.length)%block.images.length);};
 return createPortal(<dialog ref={dialog} className='player-rich-lightbox' aria-label='图片放大查看' onClose={e=>{if(e.target===e.currentTarget&&!e.currentTarget.open)close();}} onCancel={e=>{e.preventDefault();e.stopPropagation();close();}} onKeyDown={e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();close();return;}if(e.key==='Tab'&&cyclePanelFocus(e.currentTarget,e.shiftKey))e.preventDefault();if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();e.stopPropagation();step(e.key==='ArrowLeft'?-1:1);}}}><header><span role='status' aria-live='polite'>图片 {index+1} / {block.images.length}</span><button type='button' onClick={close}>关闭图片查看</button></header><div className='player-rich-lightbox-toolbar'><button type='button' disabled={!block.loop&&index===0||block.images.length<2} onClick={()=>step(-1)}>上一张图片</button><button type='button' disabled={!block.loop&&index===block.images.length-1||block.images.length<2} onClick={()=>step(1)}>下一张图片</button><button type='button' disabled={zoom<=1} onClick={()=>setZoom(Math.max(1,zoom-.5))}>缩小图片</button><span>{Math.round(zoom*100)}%</span><button type='button' disabled={zoom>=3||!source||source.url===failed} onClick={()=>setZoom(Math.min(3,zoom+.5))}>放大图片</button><button type='button' disabled={zoom===1} onClick={()=>setZoom(1)}>适合窗口</button></div><div className='player-rich-lightbox-stage' tabIndex={0} aria-label='放大图片滚动区域'><div style={{width:`${zoom*100}%`,height:`${zoom*100}%`}}>{source&&source.url!==failed?<img src={source.url} alt={label} onError={()=>setFailed(source.url)}/>:<span className='custom-rich-image-empty' role='img' aria-label={label}>图片暂不可用</span>}</div></div>{block.showCaptions&&photo.caption&&<p className='player-rich-lightbox-caption'>{photo.caption}</p>}<small>方向键切换图片，Esc关闭；放大后可滚动查看细节。</small></dialog>,trigger?.closest('.player-layout-excerpt-dialog')??trigger?.ownerDocument.body??document.body);
}
export function PlayerRichGallery({block,media,compact}:{block:CustomRichGalleryBlock;media:readonly PlayerMediaAssetSourceV1[];compact:boolean}) {
 const [opened,setOpened]=useState(''),trigger=useRef<HTMLButtonElement|null>(null),index=block.images.findIndex(p=>p.id===opened),layout=compact?block.mobileLayout:block.layout,columns=compact?block.mobileColumns:block.columns;
 return <section className='custom-rich-gallery' data-rich-block={block.id} aria-label={block.caption||'正文图片组'} style={{width:`${block.width}%`,marginBottom:block.gap}}>{block.caption&&<p className='custom-rich-gallery-caption'>{block.caption}</p>}<div className='custom-rich-gallery-items' data-gallery-layout={layout} tabIndex={layout==='strip'?0:undefined} aria-label={layout==='strip'?'横向图片组，可左右滚动':undefined} onKeyDown={e=>{if(layout!=='strip'||e.target!==e.currentTarget||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();e.stopPropagation();const el=e.currentTarget;el.scrollLeft=e.key==='Home'?0:e.key==='End'?el.scrollWidth:el.scrollLeft+(e.key==='ArrowLeft'?-1:1)*(el.clientWidth+block.imageGap);}} style={{'--gallery-columns':columns,'--gallery-gap':`${block.imageGap}px`,gap:block.imageGap} as CSSProperties}>{block.images.map((photo,i)=><figure key={photo.id} data-gallery-photo={photo.id}><GalleryPhoto photo={photo} index={i} source={media.find(m=>m.assetId===photo.assetId)} height={compact?block.mobileHeight:block.height} radius={block.radius} onOpen={block.zoom?button=>{trigger.current=button;setOpened(photo.id);}:undefined}/>{block.showCaptions&&photo.caption&&<figcaption>{photo.caption}</figcaption>}</figure>)}</div>{layout==='strip'&&<small className='custom-rich-gallery-hint'>左右滑动或方向键查看 · {block.images.length}张</small>}{block.zoom&&index>=0&&<GalleryViewer block={block} index={index} media={media} trigger={trigger.current} onIndex={next=>setOpened(block.images[next]!.id)} onClose={()=>setOpened('')}/>}</section>;
}
