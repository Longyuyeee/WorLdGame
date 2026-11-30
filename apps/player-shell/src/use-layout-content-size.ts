import {useLayoutEffect,useRef,type RefObject} from 'react';
export type LayoutContentSizeReport=(id:string,width:number,height:number,naturalWidth?:number)=>void;

/** Measure a noninteractive clone in the same style context; never change the live button or its identity. */
export function measureLayoutContentSize(element:HTMLElement,width:number,measureWidth=false):{height:number;naturalWidth?:number}|undefined {
 const content=element.firstElementChild;if(!(content instanceof HTMLElement)||!element.parentElement||width<=0)return;
 const clone=element.cloneNode(true) as HTMLElement,copy=clone.firstElementChild as HTMLElement;
 clone.removeAttribute('data-layout-component');clone.removeAttribute('data-layout-motion');clone.setAttribute('data-layout-measuring','true');clone.setAttribute('aria-hidden','true');clone.inert=true;
 for(const node of [clone,...clone.querySelectorAll<HTMLElement>('*')]){node.removeAttribute('id');node.removeAttribute('data-layout-component');node.removeAttribute('data-layout-container');node.style.setProperty('animation','none','important');node.style.setProperty('transition','none','important');}
 clone.querySelectorAll('audio,video,iframe,script').forEach(node=>node.remove());
 const computed=getComputedStyle(content);
 for(const property of ['font-family','font-size','font-weight','font-style','line-height','letter-spacing','word-spacing','white-space','overflow-wrap','word-break','text-transform','text-indent','box-sizing','padding-top','padding-right','padding-bottom','padding-left','border-top-width','border-right-width','border-bottom-width','border-left-width','border-style'])copy.style.setProperty(property,computed.getPropertyValue(property),'important');
 for(const node of [clone,copy]){node.style.setProperty('height','auto','important');node.style.setProperty('min-height','0','important');node.style.setProperty('max-height','none','important');node.style.setProperty('overflow','visible','important');node.style.setProperty('transform','none','important');}
 copy.style.setProperty('display','block','important');copy.style.setProperty('-webkit-line-clamp','unset','important');
 Object.assign(clone.style,{position:'absolute',left:'0',top:'0',width:width+'px',minWidth:'0',maxWidth:'none',visibility:'hidden',pointerEvents:'none'});
 try{element.parentElement.appendChild(clone);let height=Math.ceil(Math.max(clone.getBoundingClientRect().height,clone.offsetHeight,copy.scrollHeight));if(height<=0)return;
  if(element.dataset.layoutTextOverflow==='ellipsis'&&element.dataset.layoutTextWrap!=='nowrap'&&!element.hasAttribute('data-layout-excerpt')){
   const lines=Number(element.dataset.layoutTextLines);if(Number.isInteger(lines)&&lines>=1&&lines<=20){copy.style.setProperty('display','-webkit-box','important');copy.style.setProperty('-webkit-box-orient','vertical','important');copy.style.setProperty('-webkit-line-clamp',String(lines),'important');copy.style.setProperty('overflow','hidden','important');const clamped=Math.ceil(Math.max(clone.getBoundingClientRect().height,clone.offsetHeight));if(clamped>0)height=Math.min(height,clamped);}
  }
  let naturalWidth:number|undefined;if(measureWidth){for(const node of [clone,copy]){node.style.setProperty('width','max-content','important');node.style.setProperty('max-width','none','important');}copy.style.setProperty('display','block','important');copy.style.setProperty('-webkit-line-clamp','unset','important');copy.style.setProperty('white-space','pre','important');naturalWidth=Math.min(20000,Math.ceil(Math.max(clone.getBoundingClientRect().width,clone.offsetWidth,copy.scrollWidth)));}return {height:Math.min(20000,height),...(naturalWidth!==undefined?{naturalWidth}:{})};}finally{clone.remove();}
}

export function measureLayoutContentHeight(element:HTMLElement,width:number):number|undefined{return measureLayoutContentSize(element,width)?.height;}

/** Text, states, loaded fonts and allocated width can all alter intrinsic height. Updates are frame-batched. */
export function useLayoutContentSize(root:RefObject<HTMLDivElement|null>,enabled:boolean,id:string,width:number,onMeasure:LayoutContentSizeReport|undefined,measureWidth=false){
 const scheduleRef=useRef<(()=>void)|null>(null);
 useLayoutEffect(()=>{
  const element=root.current;if(!enabled||!element||!onMeasure)return;
  let frame=0,alive=true,lastWidth=0;const doc=element.ownerDocument;
  // offsetWidth rounds up/down to an integer; that can remove an entire wrapped line.
  const measure=()=>{frame=0;if(!alive||!element.isConnected)return;const value=measureLayoutContentSize(element,width,measureWidth);if(value)onMeasure(id,width,value.height,value.naturalWidth);};
  const schedule=()=>{if(alive&&!frame)frame=requestAnimationFrame(measure);};scheduleRef.current=schedule;
  const resize=typeof ResizeObserver==='undefined'?null:new ResizeObserver(()=>{const next=element.offsetWidth;if(Math.abs(next-lastWidth)>.5){lastWidth=next;schedule();}}),mutation=typeof MutationObserver==='undefined'?null:new MutationObserver(schedule);
  resize?.observe(element);mutation?.observe(element,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['style','class','data-layout-preview-state','data-layout-selected']});
  element.addEventListener('load',schedule,true);element.addEventListener('pointerenter',schedule);element.addEventListener('pointerleave',schedule);element.addEventListener('focusin',schedule);element.addEventListener('focusout',schedule);
  doc.fonts?.addEventListener('loadingdone',schedule);void doc.fonts?.ready.then(schedule);schedule();
  return()=>{alive=false;scheduleRef.current=null;cancelAnimationFrame(frame);resize?.disconnect();mutation?.disconnect();element.removeEventListener('load',schedule,true);element.removeEventListener('pointerenter',schedule);element.removeEventListener('pointerleave',schedule);element.removeEventListener('focusin',schedule);element.removeEventListener('focusout',schedule);doc.fonts?.removeEventListener('loadingdone',schedule);};
 },[enabled,id,width,onMeasure,measureWidth]);
 useLayoutEffect(()=>{scheduleRef.current?.();});
}
