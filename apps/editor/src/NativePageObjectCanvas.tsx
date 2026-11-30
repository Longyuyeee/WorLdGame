import {useLayoutEffect,useState,type RefObject} from 'react';
import {isWebNativeObjectId,type WebNativeObjectDescriptor,type WebNativeRegionSurface} from '@world-studio/project-domain';
import {NativeObjectSizeEditor,type NativeObjectHit} from './NativeObjectSizeEditor';
import {readNativeObjectDescriptor} from './native-object-descriptor';
type Hit=NativeObjectHit;
const panelSelector=(surface:WebNativeRegionSurface,allowDefaultLayout:boolean)=>`[data-native-surface="${surface}"]`+(allowDefaultLayout?"":":is([data-panel-layout],[data-native-object-layout])");
function nativePanel(doc:Document|undefined|null,surface:WebNativeRegionSurface,allowDefaultLayout:boolean){
 const panel=doc?.querySelector(panelSelector(surface,allowDefaultLayout));
 return surface==="gallery" ? panel?.querySelector("[data-native-gallery-preview]")??panel : panel;
}
function nativeSelection(doc:Document|undefined|null,surface:WebNativeRegionSurface,selection:string,allowDefaultLayout=false){const id=selection.startsWith('native_object:')?selection.slice(14):'';return isWebNativeObjectId(id)?nativePanel(doc,surface,allowDefaultLayout)?.querySelector<HTMLElement>(`[data-native-object="${id}"]`):null;}
/** Selection geometry is measured from the real responsive player; no native actions are invoked. */
export function NativePageObjectCanvas({frame,host,helpHost,revision,scale,surface,picking,editing=false,highlight=false,allowDefaultLayout=false,device='desktop',sizing,batch,selection,onSelect,onTakePreset,onObjects}:{frame:RefObject<HTMLIFrameElement|null>;host:RefObject<HTMLDivElement|null>;helpHost?:RefObject<HTMLDivElement|null>|undefined;revision:number;scale:number;surface:WebNativeRegionSurface;picking:boolean;editing?:boolean;highlight?:boolean;allowDefaultLayout?:boolean|undefined;device?:'desktop'|'mobile';sizing?:{screens:import('@world-studio/project-domain').WebPlayerScreens;onChange:(screens:import('@world-studio/project-domain').WebPlayerScreens)=>void}|undefined;batch?:{selected:readonly string[];allowed?:readonly string[]|undefined;onToggle:(id:string)=>void;focusRequest:number;showSelection:boolean;focused?:string|undefined}|undefined;selection:string;onSelect:(id:string)=>void;onTakePreset?:((id:string,trigger:HTMLButtonElement)=>void)|undefined;onObjects?:((rows:readonly WebNativeObjectDescriptor[])=>void)|undefined}){
 const [hits,setHits]=useState<Hit[]>([]);

 useLayoutEffect(()=>{
  const doc=frame.current?.contentDocument,view=doc?.defaultView;if(!doc?.body||!view||!scale)return;
  let scheduled=0,disposed=false,last='',located=false;const resize=typeof ResizeObserver==='undefined'?null:new ResizeObserver(()=>schedule());
  const measure=()=>{
   scheduled=0;const panel=nativePanel(doc,surface,allowDefaultLayout);if(!panel){setHits(current=>current.length?[]:current);return;}const entries:WebNativeObjectDescriptor[]=[],rows:Hit[]=[],seen=new Set<string>();
   const target=!located?nativeSelection(doc,surface,selection,allowDefaultLayout):null;if(target&&!target.closest('[hidden]')&&target.getBoundingClientRect().height>0){target.scrollIntoView?.({block:'center',inline:'nearest',behavior:'auto'});located=true;}
   for(const el of panel.querySelectorAll<HTMLElement>('[data-native-object]')){
    if(el.closest('[data-native-surface]')?.getAttribute('data-native-surface')!==surface)continue;
    const descriptor=readNativeObjectDescriptor(el);if(!descriptor||seen.has(descriptor.id))continue;
    const {id,part,label}=descriptor;seen.add(id);entries.push(descriptor);
    const style=view.getComputedStyle(el),rect=el.getBoundingClientRect();if(el.closest('[hidden]')||style.display==='none'||style.visibility==='hidden'||!rect.width||!rect.height)continue;
    let left=Math.max(0,rect.left),top=Math.max(0,rect.top),right=Math.min(view.innerWidth,rect.right),bottom=Math.min(view.innerHeight,rect.bottom);
    for(let parent=el.parentElement;parent;parent=parent.parentElement){const clip=view.getComputedStyle(parent),bounds=parent.getBoundingClientRect();if(/auto|scroll|hidden|clip/u.test(clip.overflowX)){left=Math.max(left,bounds.left);right=Math.min(right,bounds.right);}if(/auto|scroll|hidden|clip/u.test(clip.overflowY)){top=Math.max(top,bounds.top);bottom=Math.min(bottom,bounds.bottom);}}
    const gapSupported=/flex|grid/u.test(style.display)&&el.children.length>1,marginBlock=Number.parseFloat(style.marginBlockStart)||Number.parseFloat(style.marginBlock)||0;
    const boxNumbers=Object.fromEntries(['paddingTop','paddingRight','paddingBottom','paddingLeft','marginTop','marginRight','marginBottom','marginLeft'].map(field=>[field,Number.parseFloat(style.getPropertyValue(field.replace(/[A-Z]/g,letter=>'-'+letter.toLowerCase())))||0]));
    const rowGap=Number.parseFloat(style.rowGap)||Number.parseFloat(style.gap)||0,columnGap=Number.parseFloat(style.columnGap)||Number.parseFloat(style.gap)||0;
    const children=gapSupported?[...el.children].map(child=>child.getBoundingClientRect()).filter(r=>r.width>0&&r.height>0).slice(0,12):[],gapMarkers:NonNullable<Hit['gapMarkers']>[number][]=[];
    let gapAxis:'x'|'y'=style.display.includes('flex')&&style.flexDirection.startsWith('row')?'x':'y';
    if(style.display.includes('grid')&&children.length>1){const a=children[0]!,b=children[1]!;if((a.right<=b.left+1||b.right<=a.left+1)&&Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top))gapAxis='x';}
    const gap=gapAxis==='x'?columnGap:rowGap;
    for(const axis of ['x','y'] as const)for(let i=0;i<children.length;i++)for(let j=i+1;j<children.length;j++){let a=children[i]!,b=children[j]!;if(axis==='x'?a.left>b.left:a.top>b.top)[a,b]=[b,a];const distance=axis==='x'?b.left-a.right:b.top-a.bottom,spacing=axis==='x'?columnGap:rowGap;if(spacing<=0||Math.abs(distance-spacing)>1)continue;const x=Math.max(left,axis==='x'?a.right:Math.max(a.left,b.left)),y=Math.max(top,axis==='x'?Math.max(a.top,b.top):a.bottom),r=Math.min(right,axis==='x'?b.left:Math.min(a.right,b.right)),d=Math.min(bottom,axis==='x'?Math.min(a.bottom,b.bottom):b.top);if(r>x&&d>y)gapMarkers.push({x:x*scale,y:y*scale,width:(r-x)*scale,height:(d-y)*scale,axis});}
    if(right>left&&bottom>top)rows.push({id,part,label,x:left*scale,y:top*scale,width:(right-left)*scale,height:(bottom-top)*scale,renderedWidth:rect.width,renderedHeight:rect.height,rightVisible:Math.abs(right-rect.right)<1,bottomVisible:Math.abs(bottom-rect.bottom)<1,topVisible:Math.abs(top-rect.top)<1,leftVisible:Math.abs(left-rect.left)<1,gapSupported,gap,marginBlock,rowGap,columnGap,...boxNumbers,gapAxis,gapMarkers});resize?.observe(el);
   }
   const key=JSON.stringify(entries);if(key!==last){last=key;onObjects?.(entries);}setHits(current=>JSON.stringify(current)===JSON.stringify(rows)?current:rows);
  };
  const schedule=()=>{if(!disposed&&!scheduled)scheduled=requestAnimationFrame(measure);};
  const mutation=new MutationObserver(schedule);mutation.observe(doc.body,{childList:true,subtree:true,attributes:true,attributeFilter:['style','class','hidden','data-native-object','data-native-surface','data-panel-layout','data-native-object-layout','data-native-original-text','data-native-content-state']});if(host.current)resize?.observe(host.current);doc.addEventListener('scroll',schedule,true);view.addEventListener('resize',schedule);void doc.fonts?.ready.then(schedule);schedule();
  return()=>{disposed=true;cancelAnimationFrame(scheduled);resize?.disconnect();mutation.disconnect();doc.removeEventListener('scroll',schedule,true);view.removeEventListener('resize',schedule);};
 },[frame,host,revision,scale,surface,onObjects,editing,selection,allowDefaultLayout,batch?.focusRequest]);
 const locate=()=>nativeSelection(frame.current?.contentDocument,surface,selection,allowDefaultLayout)?.scrollIntoView?.({block:'center',inline:'nearest',behavior:'auto'});
 const selected=hits.find(hit=>selection==='native_object:'+hit.id);
 if(editing&&selection.startsWith('native_object:')&&sizing)return selected?<NativeObjectSizeEditor key={surface+':'+device+':'+selected.id} onLocate={locate} hit={selected} helpHost={helpHost} frame={frame} revision={revision} scale={scale} surface={surface} device={device} screens={sizing.screens} onChange={sizing.onChange}/>:<p className='native-object-size-unavailable' role='status'>正在定位当前对象；若页面尚未出现该对象，可切换页面或从列表重新选择。<button type='button' disabled={!nativeSelection(frame.current?.contentDocument,surface,selection,allowDefaultLayout)} onClick={locate}>定位当前对象</button></p>;
 if(!picking&&batch?.showSelection)return <div className='native-batch-selection-canvas' role='group' aria-label='批量预览选中对象'>{hits.filter(hit=>batch.selected.includes(hit.id)).map(hit=><div key={hit.id} className='native-batch-selection-outline' data-part={hit.part} data-focused={batch.focused===hit.id||undefined} aria-label={'预览选中：'+hit.label} style={{left:hit.x,top:hit.y,width:hit.width,height:hit.height}}/>)}</div>;
 if(!picking&&highlight&&selected)return <div className='page-object-outline' aria-hidden='true' data-page-object-outline={selection}
   style={{left:selected.x,top:selected.y,width:selected.width,height:selected.height}}/>;
 const pickable=batch?.allowed?hits.filter(hit=>batch.allowed!.includes(hit.id)):hits;
 return picking?<div className='reading-object-canvas' role='group' aria-label='从实际画面选择原生部件'>{pickable.map(hit=><button key={hit.id} type='button' className='reading-object-hit' aria-label={'画面选择原生对象：'+hit.label} aria-pressed={batch?batch.selected.includes(hit.id):selection==='native_object:'+hit.id} style={{left:hit.x,top:hit.y,width:hit.width,height:hit.height,zIndex:hit.part==='card'?1:hit.part==='text'?3:4}} onClick={()=>batch?batch.onToggle(hit.id):onSelect('native_object:'+hit.id)}><span>{hit.label}</span></button>)}{selected&&!batch&&onTakePreset&&<button type='button' className='native-stage-preset' style={{left:selected.x,top:selected.y+Math.max(0,selected.height-28)}} aria-label={`舞台取用原生预设：${selected.label}`} onClick={event=>onTakePreset('native_object:'+selected.id,event.currentTarget)}>预设</button>}{!pickable.length&&<p role='status'>当前区域暂无可点选对象；可从左侧列表选择或切换页面。</p>}</div>:null;
}
