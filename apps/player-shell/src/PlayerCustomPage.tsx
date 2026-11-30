import type {WebReadingEventSource} from '@world-studio/project-domain';
import {ContactAvatarImage} from './ContactAvatarImage';
import {PlayerConversation} from './PlayerConversation';
import {useCustomDetailMetrics,type CustomDetailMetricsBridge} from './use-custom-detail-metrics';
import {PlayerRichContent} from './PlayerRichContent';
import {contactAvatarFrame,resolveContactIdentity,type CanonicalProject,contactActionAvailability,type CustomContactAction,type CustomInventoryAction,inventoryActionAvailability,bindCustomPageDetail,webLayoutViewportDevice,resolveWebLayoutViewport,type WebLayoutViewportSize,type JsonObject,type CustomItemContext} from '@world-studio/project-domain';
import {PlayerCustomList,type CustomListView} from './PlayerCustomList';
import {layoutBoxRect} from './player-layout';
import {useLayoutEffect,useRef,useState,type ReactNode,type CSSProperties} from 'react';
import type {WebCustomPage} from '@world-studio/project-domain';
import type {PlayerMediaAssetSourceV1} from './player-presentation-adapter';
import {PlayerLayoutComponents,type PlayerLayoutComponentsProps} from './PlayerLayout';
import {DeferredAtlasImage} from './DeferredAtlasImage';
import {capturePlayerReturn,focusPlayerReturn,focusVisiblePlayerReturn} from './PlayerLayoutExcerpt';
import {resolveCustomPageLayout,type LayoutRect} from './player-layout';
import './player-custom-page.css';

export function PlayerCustomPage({onPerformanceEvent,project,feedbackResetRevision=0,page,trailDepth,media,onBack,onClose,components,children,preserveAuthorFocus=false,initialItem,metricsBridge,variables=[]}:{onPerformanceEvent?:((source:WebReadingEventSource,detail?:string)=>void)|undefined;project?:CanonicalProject;feedbackResetRevision?:number;variables?:readonly JsonObject[];metricsBridge?:CustomDetailMetricsBridge|undefined;page:WebCustomPage;trailDepth:number;media:readonly PlayerMediaAssetSourceV1[];onBack:()=>void;onClose:()=>void;components:Omit<PlayerLayoutComponentsProps,'rows'|'media'|'scope'>;children?:ReactNode;preserveAuthorFocus?:boolean;initialItem?:CustomItemContext|undefined}){
 const itemContexts=useRef(new Map<string,CustomItemContext>(initialItem?[[page.id,initialItem]]:[]));
 const listViews=useRef(new Map<string,CustomListView>());
 const pageReturns=useRef(new Map<string,{destination:string;componentId:string;position:ReturnType<typeof capturePlayerReturn>}>());
 const previousPage=useRef({id:page.id,depth:trailDepth});
 const dialog=useRef<HTMLDialogElement>(null),canvas=useRef<HTMLDivElement>(null),[area,setArea]=useState<LayoutRect>({left:0,top:0,width:0,height:0}),[viewport,setViewport]=useState<WebLayoutViewportSize|null>(null);
 const compact=!!viewport&&webLayoutViewportDevice(viewport.width,viewport.height,true)==="mobile";
 useLayoutEffect(()=>{const el=dialog.current!;if(!el.open){if(typeof el.showModal==='function'){el.inert=preserveAuthorFocus;el.showModal();el.inert=false;}else el.setAttribute('open','');}return()=>{if(el.open&&typeof el.close==='function')el.close();};},[]);
 useLayoutEffect(()=>{const el=canvas.current!;const measure=()=>{setArea({left:0,top:0,width:el.clientWidth,height:el.clientHeight});const width=window.innerWidth,height=window.innerHeight;setViewport(previous=>previous?.width===width&&previous.height===height?previous:{width,height});};measure();const observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(measure);observer?.observe(el);window.addEventListener('resize',measure);return()=>{observer?.disconnect();window.removeEventListener('resize',measure);};},[page.id,page.layout.inset]);
 useLayoutEffect(()=>{
  const previous=previousPage.current, host=dialog.current;
  previousPage.current={id:page.id,depth:trailDepth};
  if(!host||preserveAuthorFocus)return;
  const back=host.querySelector<HTMLElement>('[data-custom-back]');
  const saved=pageReturns.current.get(page.id);
  pageReturns.current.delete(page.id);
  if(trailDepth>=previous.depth||saved?.destination!==previous.id){focusPlayerReturn(back);return;}
  const frame=requestAnimationFrame(()=>{
   const buttons=Array.from(host.querySelectorAll<HTMLButtonElement>('button[data-layout-page-target]'));
   const trigger=buttons.find(button=>button.dataset.layoutPageTarget===saved.destination
    && button.closest<HTMLElement>('[data-layout-component]')?.dataset.layoutComponent===saved.componentId);
   saved.position.restoreScroll();
   if(!focusVisiblePlayerReturn(trigger,host,saved.position.restoreScroll)&&!saved.position.focusContainer())focusPlayerReturn(back);
  });
  return()=>cancelAnimationFrame(frame);
 },[page.id,trailDepth,preserveAuthorFocus]);
 const values=components.variableValues??{},rawContext=itemContexts.current.get(page.id),context=rawContext&&project?{...rawContext,item:resolveContactIdentity(rawContext.item,project,values)}:rawContext;useCustomDetailMetrics(dialog,page,compact,metricsBridge,context?.item.button.id);
 const contextKey=`${page.id}/${context?.item.button.id??''}`,[feedback,setFeedback]=useState<{key:string;text:string}|null>(null);
 useLayoutEffect(()=>setFeedback(null),[contextKey,feedbackResetRevision]);
 const actions=(context?.item.contact?.actions??context?.item.inventory?.actions??[]).filter(action=>page.detailBindings?.actions?.some(binding=>binding.actionId===action.id));
 const actionFor=(id:string)=>actions.find(a=>a.id===page.detailBindings?.actions?.find(b=>b.componentId===id)?.actionId);
 const availability=(action:CustomContactAction|CustomInventoryAction)=>context?.item.contact?contactActionAvailability(context.item,action,values,variables):inventoryActionAvailability(context!.item,action as CustomInventoryAction,values,variables);
 const statuses=actions.map(availability),blocked=statuses.findIndex(s=>!s.enabled),hint=blocked>=0?`${actions[blocked]!.label}：${statuses[blocked]!.reason}`:undefined;
 const feedbackText=feedback?.key===contextKey?feedback.text:hint;
 const boundLayout=bindCustomPageDetail(page,context,values,feedbackText);
 const detailContent=context?.item.detailContent;
 const renderFullText:PlayerLayoutComponentsProps['renderFullText']=component=>{
  if(!detailContent||component.id!==page.detailBindings?.body||component.id===page.detailBindings.conversation?.componentId||component.id===page.detailBindings.actionFeedback)return;
  return {key:contextKey,content:<PlayerRichContent content={detailContent} media={media} compact={compact} embedded/>};
 };
 const actionEnabled=(component:Parameters<NonNullable<typeof components.variableActionEnabled>>[0])=>{const action=actionFor(component.id);return (!action||!!context&&availability(action).enabled)&&(components.variableActionEnabled?.(component)??false);};
 const emitPageButton=(componentId:string)=>{
  if(page.layout.components.some(button=>button.kind==='button'&&button.id===componentId)
    &&!page.detailBindings?.actions?.some(binding=>binding.componentId===componentId)){
   onPerformanceEvent?.({kind:'button',pageId:page.id,componentId});
  }
 };
 const navigate:NonNullable<typeof components.onNavigate>=(navigation,trigger,source)=>{
  if(navigation.kind==='page'){
   if(rawContext)itemContexts.current.set(navigation.pageId,rawContext);else itemContexts.current.delete(navigation.pageId);
   const host=dialog.current, componentId=trigger.closest<HTMLElement>('[data-layout-component]')?.dataset.layoutComponent;
   if(!preserveAuthorFocus&&host&&componentId&&navigation.pageId!==page.id){
    pageReturns.current.set(page.id,{destination:navigation.pageId,componentId,position:capturePlayerReturn(trigger,host)});
   }
  }
  components.onNavigate?.(navigation,trigger,source);
 };
 const source=media.find(m=>m.assetId===page.backgroundAssetId);
 const layout=resolveCustomPageLayout(viewport?resolveWebLayoutViewport(boundLayout,viewport,compact):boundLayout,area,compact);
 const compactHeader = page.headerMode === 'compact';
 return <dialog ref={dialog} className='player-custom-page' aria-label={page.name} aria-modal='true' data-custom-page={page.id} data-custom-header={compactHeader?'compact':undefined} onCancel={event=>{event.preventDefault();onBack();}} onKeyDown={event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();onBack();}else event.stopPropagation();}} style={{'--custom-page-background':page.background} as CSSProperties}>
  {compactHeader ? <header>
    {trailDepth > 1 && <button type='button' data-custom-back aria-label='返回上一页' title='返回上一页' onClick={onBack}>←</button>}
    <button type='button' data-custom-back={trailDepth <= 1 ? true : undefined} aria-label='关闭页面' title='关闭页面' onClick={onClose}>×</button>
  </header> : <header><button type='button' data-custom-back onClick={onBack}>← 返回上一页</button><h2>{page.name}</h2><button type='button' onClick={onClose}>关闭页面</button></header>}
  <div className='player-custom-page-body' style={{margin:page.layout.inset}} data-custom-page-canvas={page.id} ref={canvas}>
    {source && (source.url || source.atlas?.acquireFallback) && <div className="player-custom-page-background" aria-hidden="true" inert>
      <DeferredAtlasImage src={source.url || undefined} atlas={source.atlas} alt="" />
    </div>}
    <PlayerLayoutComponents {...components} renderFullText={renderFullText} variableActionEnabled={actionEnabled} renderImageContent={component=>{const frame=context?contactAvatarFrame(context.item,values,compact):undefined,source=media.find(m=>m.assetId===component.assetId);return component.id===page.detailBindings?.image&&frame&&source?<ContactAvatarImage src={source.url} alt={component.text} frame={frame}/>:components.renderImageContent?.(component);}} renderTextContent={component=>component.id===page.detailBindings?.conversation?.componentId?<PlayerConversation onPerformanceEvent={onPerformanceEvent} compact={compact} key={`${page.id}:${feedbackResetRevision}`} context={context} style={compact?page.detailBindings.conversation.mobileStyle??page.detailBindings.conversation.style:page.detailBindings.conversation.style} components={components} variables={variables} media={media}/>:component.id===page.detailBindings?.actionFeedback?<p role='status'>{component.text}</p>:component.id===page.detailBindings?.body&&context?.item.detailContent?<PlayerRichContent key={`${page.id}:${context.item.button.id}`} content={context.item.detailContent} media={media} compact={compact}/>:components.renderTextContent?.(component)} scrollableTextId={page.detailBindings?.body} onNavigate={navigate} onDirectButtonAction={component=>emitPageButton(component.id)} onVariableAction={(component,trigger,source)=>{const action=actionFor(component.id);if(action&&(!context||!actionEnabled(component)))return;components.onVariableAction?.(component,trigger,source,()=>{if(action){if(context?.origin)onPerformanceEvent?.({kind:context.item.contact?'contact':'inventory',...context.origin,actionId:action.id});setFeedback({key:contextKey,text:action.successText});return;}if(component.navigation)navigate(component.navigation,trigger,source);else components.onAction(component.action,trigger,source);},action?undefined:()=>emitPageButton(component.id));}} rows={layout?.components} containers={layout?.containers} media={media} scope={`custom:${page.id}`}/>{(page.lists??[]).map(list=><PlayerCustomList key={`${page.id}:${list.id}`} list={project?{...list,items:list.items.map(item=>resolveContactIdentity(item,project,values))}:list} pageId={page.id} rect={layoutBoxRect(compact?list.mobile??list.desktop:list.desktop,area,24,24)} compact={compact} components={{...components,media}} views={listViews} onItemNavigate={(context,navigation,trigger,source)=>{if(navigation.kind==='page')itemContexts.current.set(navigation.pageId,{...context,item:list.items.find(i=>i.button.id===context.item.button.id)??context.item});components.onNavigate?.(navigation,trigger,source);}}/>)}{!page.layout.components.length&&!page.lists?.length&&<p className='player-custom-page-empty'>这个页面还没有内容。</p>}{(context?.item.inventory||context?.item.contact)&&!page.detailBindings?.actionFeedback&&feedbackText&&<p className='player-custom-page-status' role='status'>{feedbackText}</p>}{children}</div>
  <div className='player-custom-excerpt-recovery' data-custom-excerpt-recovery/>
 </dialog>;
}
