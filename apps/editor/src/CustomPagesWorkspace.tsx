import type {WebLayoutViewportSize} from "@world-studio/project-domain";
import {ReadingEventDialog} from './ReadingEventDialog';
import type {WebReadingEventSource} from '@world-studio/project-domain';
import {selectedConversationProject} from './conversation-set-edit';
import {ConversationSetDialog} from './ConversationSetDialog';
import {ContactBehaviorDialog} from './ContactBehaviorDialog';
import {ContactBatchDialog} from './ContactBatchDialog';
import {contactIdentityPreviewProject} from './contact-identity-preview';
import {ConversationBatchDialog} from './ConversationBatchDialog';
import {ConversationStyleSettings} from './ConversationStyleSettings';
import {ConversationStartDialog} from './ConversationStartDialog';
import {conversationPageFor} from './custom-conversation-edit';
import {ContactsStartDialog} from './ContactsStartDialog';
import {InventoryStartDialog} from './InventoryStartDialog';
import {ensureInventoryDetailSlots} from './custom-inventory-edit';
import {CustomDetailLayoutStudio} from './CustomDetailLayoutStudio';
import {CustomCompositionBundleTools} from './CustomCompositionBundleTools';
import type {CommitSkinImport} from './PlayerSkinBundleTools';
import {CustomListCompositionDialog} from './CustomListCompositionDialog';
import {pruneCustomPageDetailBindings} from '@world-studio/project-domain';
import {CustomPageDetailBindingsDialog} from './CustomPageDetailSettings';
import {createWebCustomDetailPage,type CustomItemOrigin,type WebCustomPageList} from '@world-studio/project-domain';
import {CustomPageListSettings} from './CustomPageListSettings';
import {createWebCustomPageList,customListCanvasComponent} from '@world-studio/project-domain';
import {useCallback,useEffect,useMemo,useRef,useState,type Dispatch,type ReactNode,type SetStateAction} from 'react';
import {resolveContactIdentity,webLayoutVariableValues,createWebCustomPage,copyWebCustomPage,nextWebCustomPageId,webCustomPageLinks,defaultWebPageLayout,defaultWebPlayerLayout,nextWebLayoutComponentId,WEB_CUSTOM_PAGE_LIMIT,WEB_LAYOUT_COMPONENT_LIMIT,applyWebPlayerAppearance,type CanonicalProject,type VariableDocument,type WebCustomPage,type WebCustomPageStart,type WebPlayerAppearance,type WebPlayerSkin,type WebLayoutSurface,type WebLayoutVisualState} from '@world-studio/project-domain';
import type {AppearanceLocation} from './appearance-navigation';
import type {AssetLibraryReader} from './asset-library-card';
import type {LayoutDevice} from './player-layout-edit';
import type {LayoutMotionPreview,LayoutRect} from '@world-studio/player-shell/layout';
import {PlayerLayoutSettings,type LayoutPresetRequest} from './PlayerLayoutSettings';
import type {PageObjectRequest} from './page-object-workbench';
import {ButtonLookBatchDialog} from './ButtonLookBatchDialog';
import {buttonTargetTakeKey,customButtonBatchTargets} from './button-look-batch';
import type {LayoutPresetHistory} from './LayoutPresetTakeDialog';
import {PlayerSkinPreview} from './player-skin-preview';
import {CustomPageCreateDialog,CustomPageSettingsDialog} from './CustomPageDialogs';
import {CustomPageBorrowDialog} from './CustomPageBorrowDialog';
import {WorkspaceDialog} from './WorkspaceDialog';
import {StudioIcon} from './studio-icon';
import './styles/custom-pages-workspace.css';

type Appearance=WebPlayerAppearance&{skin:WebPlayerSkin};
const linkDetail=(list:WebCustomPageList,pageId:string):WebCustomPageList=>({...list,items:list.items.map(item=>({...item,button:{...item.button,navigation:{kind:'page',pageId},...(item.button.interaction?{interaction:{...item.button.interaction,then:'action' as const}}:{})}}))});
export function CustomPagesWorkspace({project,value,onChange,onAdoptComposition,onImportComposition,importBlocked,onTransferBlockingChange,reader,onOpenAssets,onEditEntry,onPreview,libraryBlocked,openRequest,onOpenRequestConsumed,location,onPageIdentity,savedSelections,onSelectionsChange,presetHistory,styleImport}:{styleImport?:((pageId:string)=>ReactNode)|undefined;presetHistory?:LayoutPresetHistory|undefined;onImportComposition?:CommitSkinImport|undefined;importBlocked?:boolean;onTransferBlockingChange:(blocked:boolean)=>void;onPreview?:(()=>void)|undefined;libraryBlocked?:boolean;openRequest?:number|undefined;onOpenRequestConsumed?:(()=>void)|undefined;location?:AppearanceLocation|undefined;onPageIdentity?:(id:string|undefined)=>void;savedSelections?:Record<string,string>;onSelectionsChange?:Dispatch<SetStateAction<Record<string,string>>>;project:CanonicalProject;value:Appearance;onChange:(v:Appearance,reportAdoption?:boolean)=>void;onAdoptComposition:(v:Appearance,variables:VariableDocument)=>void;reader:AssetLibraryReader|null;onOpenAssets?:(()=>void)|undefined;onEditEntry:(surface:WebLayoutSurface,id:string)=>void}){
 const [responseSource,setResponseSource]=useState<WebReadingEventSource|undefined>();
 const [detailStudio,setDetailStudio]=useState(false),[detailStudioFromList,setDetailStudioFromList]=useState(false);
 const [identityPreview,setIdentityPreview]=useState<{origin:CustomItemOrigin;stateId:string}|undefined>();
 const [contactPreviewItem,setContactPreviewItem]=useState<string|undefined>();
 const [conversationPreviewItem,setConversationPreviewItem]=useState<string|undefined>();
 const [conversationSetOrigin,setConversationSetOrigin]=useState<CustomItemOrigin|undefined>();
 const [behaviorOrigin,setBehaviorOrigin]=useState<CustomItemOrigin|undefined>();
 const [batchContactOrigin,setBatchContactOrigin]=useState<CustomItemOrigin|undefined>();
 const [batchConversationOrigin,setBatchConversationOrigin]=useState<CustomItemOrigin|undefined>();
 const [conversationOrigin,setConversationOrigin]=useState<CustomItemOrigin|undefined>();
 const [contactsOpen,setContactsOpen]=useState(false);
 const [inventoryOpen,setInventoryOpen]=useState(false);
 const [compositionOpen,setCompositionOpen]=useState(false);
 const [pageBorrowOpen, setPageBorrowOpen] = useState(false);
 const pageBorrowEntry = useRef<HTMLButtonElement>(null);
 const [detailOrigin,setDetailOrigin]=useState<CustomItemOrigin|undefined>(),[returnOrigin,setReturnOrigin]=useState<CustomItemOrigin|undefined>();
 const [canvasEditing,setCanvasEditing]=useState(false);
 const [objectWorkbenchRequest,setObjectWorkbenchRequest]=useState<PageObjectRequest>();
 const [mode,setMode]=useState<'components'|'lists'>('components'),[listSelection,setListSelection]=useState(''),[rowPreview,setRowPreview]=useState<{componentId:string;state:WebLayoutVisualState;customListId?:string}|undefined>();
 const layout=value.skin.layout??defaultWebPlayerLayout(),pages=layout.pages??[],[picked,setPicked]=useState(pages[0]?.id??''),[message,setMessage]=useState(''),[pageDialog,setPageDialog]=useState<'create'|'settings'|'library'|'bindings'>(),[device,setDevice]=useState<LayoutDevice>('desktop'),[localSelections,setLocalSelections]=useState<Record<string,string>>({}),[batch,setBatch]=useState<readonly string[]|undefined>(),[state,setState]=useState<WebLayoutVisualState>('normal'),[area,setArea]=useState<LayoutRect|null>(null),[motion,setMotion]=useState<LayoutMotionPreview|undefined>(),[exit,setExit]=useState<number|undefined>(),[emphasis,setEmphasis]=useState<number|undefined>(),[trigger,setTrigger]=useState(false);
 const selections=savedSelections??localSelections,setSelections=onSelectionsChange??setLocalSelections;
 const current=pages.find(p=>p.id===picked)??pages[0],selected=current?(selections[current.id]??current.layout.components[0]?.id??'primary'):'primary';
 const borrowSources = pages.filter(page => page.id !== current?.id);
 useEffect(()=>setObjectWorkbenchRequest(undefined),[current?.id,mode]);
 useEffect(()=>onPageIdentity?.(current?.id),[onPageIdentity,current?.id]);
 const changePages=(rows:readonly WebCustomPage[],containerPresets?:WebPlayerSkin['containerPresets'],reportAdoption?:boolean)=>{
  const next={...value,skin:{...value.skin,layout:{...layout,pages:rows},...(containerPresets?{containerPresets}:{})}};
  if(reportAdoption)onChange(next,true);
  else onChange(next);
 };
 const patch=(change:Partial<Pick<WebCustomPage,'name'|'background'|'backgroundAssetId'|'headerMode'|'layout'|'lists'|'detailBindings'>>,containerPresets?:WebPlayerSkin['containerPresets'],reportAdoption?:boolean)=>{if(current)changePages(pages.map(p=>p.id===current.id?(()=>{const next={...p,...change};if(change.layout&&next.detailBindings)next.detailBindings=pruneCustomPageDetailBindings(next.detailBindings,change.layout);if(Object.hasOwn(change,'detailBindings')&&!change.detailBindings)delete next.detailBindings;return next;})():p),containerPresets,reportAdoption);},select=(id:string)=>{setSelections(s=>({...s,[current!.id]:id}));setState('normal');setMotion(undefined);setBatch(undefined);};
 const update=(id:string)=>{setDetailOrigin(undefined);setPicked(id);setPageDialog(undefined);inspector.current?.scrollTo?.({top:0});setBatch(undefined);setMotion(undefined);setExit(undefined);setEmphasis(undefined);setTrigger(false);setRowPreview(undefined);setMode('components');setMessage('');};
 const root=useRef<HTMLElement>(null),inspector=useRef<HTMLDivElement>(null),compositionEntry=useRef<HTMLButtonElement>(null),newPageEntry=useRef<HTMLButtonElement>(null);
 const closeCompositions=()=>{setCompositionOpen(false);requestAnimationFrame(()=>compositionEntry.current?.focus({preventScroll:true}));};
 useEffect(()=>{if(location?.page==='custom'&&location.listCompositionId)setCompositionOpen(true);},[location]);
 useEffect(()=>{if(detailOrigin&&!pages.some(p=>p.id===picked))setDetailOrigin(undefined);},[picked,pages,detailOrigin]);
 useEffect(()=>{if(location?.page!=='custom'||!location.customPageId)return;setDetailOrigin(undefined);setReturnOrigin(undefined);setPicked(location.customPageId);setPageDialog(location.focusLabel==='自定义页面背景图片'?'settings':undefined);if(location.listId){setMode('lists');setListSelection(location.listId);}else setMode('components');setBatch(undefined);if(location.componentId)setSelections(s=>({...s,[location.customPageId!]:location.componentId!}));setState(location.componentStyleState??'normal');},[location]);
 useEffect(()=>{if(location?.page!=='custom'||location.customPageId!==current?.id)return;const frame=requestAnimationFrame(()=>{const field=[...(root.current?.querySelectorAll<HTMLElement>('[aria-label]')??[])].find(el=>el.getAttribute('aria-label')===location.focusLabel);if(!field)return;for(let parent=field.parentElement;parent&&parent!==root.current;parent=parent.parentElement)if(parent instanceof HTMLDetailsElement)parent.open=true;field.scrollIntoView?.({block:'center'});field.focus({preventScroll:true});});return()=>cancelAnimationFrame(frame);},[location,current?.id,selected]);
 const lists=current?.lists??[],activeList=lists.find(row=>row.id===listSelection)??lists[0];
 const conversationPreviewSource=mode==='lists'?activeList?.items.find(i=>i.button.id===conversationPreviewItem):undefined,conversationPreviewPage=conversationPreviewSource?.conversation?conversationPageFor(pages,conversationPreviewSource):undefined,liveConversationOrigin=current&&activeList&&conversationPreviewSource&&conversationPreviewPage?{pageId:current.id,listId:activeList.id,itemId:conversationPreviewSource.button.id}:undefined;
 const contactPreviewSource=mode==='lists'?activeList?.items.find(i=>i.button.id===contactPreviewItem):undefined,contactPreviewPage=contactPreviewSource?.button.navigation?.kind==='page'?pages.find(p=>p.id===contactPreviewSource.button.navigation!.pageId&&p.detailBindings):undefined,livePreviewPage=conversationPreviewPage??contactPreviewPage,livePreviewSource=conversationPreviewSource??contactPreviewSource,livePreviewOrigin=liveConversationOrigin??(current&&activeList&&contactPreviewSource&&contactPreviewPage?{pageId:current.id,listId:activeList.id,itemId:contactPreviewSource.button.id}:undefined);
 useEffect(()=>setCanvasEditing(false),[current?.id,mode]);
 const canvasPage=current?(mode==='lists'?{...current.layout,components:lists.map(customListCanvasComponent)}:current.layout):null;
 const changeCanvas=(next:NonNullable<typeof canvasPage>)=>{if(mode==='lists')patch({lists:lists.map(list=>{const box=next.components.find(c=>c.id===list.id);return box?{...list,desktop:box.desktop,mobile:box.mobile}:list;})});else patch({layout:next});};
 const createListPage=()=>{try{const id=nextWebCustomPageId(pages);if(!id)throw Error(`最多创建${WEB_CUSTOM_PAGE_LIMIT}个自定义页面。`);let label='我的线索册',i=2;while(pages.some(p=>p.name===label))label='我的线索册'+i++;const source=createWebCustomPage(id,label,'info'),list=createWebCustomPageList('layout_list_1');changePages([...pages,{...source,layout:{...source.layout,components:source.layout.components.slice(0,1)},lists:[list]}]);update(id);setMode('lists');setListSelection(list.id);}catch(e){setMessage((e as Error).message);}};
 const copyList=(listId:string,targetId:string)=>{const source=lists.find(l=>l.id===listId),target=pages.find(p=>p.id===targetId);if(!source||!target)return '来源列表或目标页面已移除。';const targets=target.lists??[];if(targets.length>=4)return '目标页面已有4个列表，请先整理。';const used=new Set([...targets.map(l=>l.id),...target.layout.components.map(c=>c.id)]),id=Array.from({length:30},(_,i)=>'layout_list_'+(i+1)).find(id=>!used.has(id))!;const copy={...structuredClone(source),id,name:source.name.slice(0,54)+' · 副本'};changePages(pages.map(p=>p.id===targetId?{...p,lists:[...(p.lists??[]),copy]}:p));setMessage(`已复制到“${target.name}”；副本可独立编辑，变量和详情链接继续使用原目标。`);};
 const createDetail=(listId:string,itemId:string)=>{if(!current)return;const id=nextWebCustomPageId(pages);if(!id){setMessage(`最多创建${WEB_CUSTOM_PAGE_LIMIT}个自定义页面。`);return;}let name='资料详情',i=2;while(pages.some(p=>p.name===name))name='资料详情'+i++;const list=lists.find(l=>l.id===listId),detail=createWebCustomDetailPage(id,name,list?.fields?.definitions??[]);changePages([...pages.map(p=>p.id===current.id?{...p,lists:lists.map(l=>l.id===listId?linkDetail(l,id):l)}:p),detail]);update(id);if(list?.items[0])setDetailOrigin({pageId:current.id,listId,itemId:list.items.some(i=>i.button.id===itemId)?itemId:list.items[0].button.id});setMessage('共用详情页已创建并连接本列表。每条资料显示各自的标题、正文、分类与配图，可继续编辑模板外观。');};
 const previewDetail=(listId:string,itemId:string)=>{const item=lists.find(l=>l.id===listId)?.items.find(i=>i.button.id===itemId),nav=item?.button.navigation;if(current&&nav?.kind==='page'){const origin={pageId:current.id,listId,itemId};update(nav.pageId);setDetailOrigin(origin);}};
 const openDetailStudio=(listId:string,itemId:string)=>{previewDetail(listId,itemId);setDetailStudioFromList(true);setDetailStudio(true);};
 const closeDetailStudio=()=>{setDetailStudio(false);if(detailStudioFromList&&detailOrigin){const origin=detailOrigin;update(origin.pageId);setMode('lists');setListSelection(origin.listId);setReturnOrigin(origin);}};
 const [previewViewport,setPreviewViewport]=useState<WebLayoutViewportSize>();
 const [layoutPresetRequest,setLayoutPresetRequest]=useState<LayoutPresetRequest>();
 const [buttonBatchIds,setButtonBatchIds]=useState<readonly string[]>();
 const buttonTargets = current ? customButtonBatchTargets(current) : [];
 const buttonKeys = buttonBatchIds ? buttonTargets.filter(row=>row.target==='customButton' && buttonBatchIds.includes(row.componentId)).map(buttonTargetTakeKey) : [];
 const activeButton = buttonTargets.find(row=>row.target==='customButton' && row.componentId===selected);
 const reportArea=useCallback((next:LayoutRect|null)=>setArea(old=>JSON.stringify(old)===JSON.stringify(next)?old:next),[]);
 const {actualPreview,error}=useMemo(()=>{
  try{return {actualPreview:applyWebPlayerAppearance(project,value),error:''};}
  catch(e){return {actualPreview:null,error:(e as Error).message};}
 },[project,value]);
 let defaultConversationPreview=actualPreview;if(actualPreview&&liveConversationOrigin&&conversationPreviewSource?.conversationSet){try{defaultConversationPreview=selectedConversationProject(actualPreview,value,liveConversationOrigin,conversationPreviewSource,'$base',true);}catch{}}
 const identityPreviewMatches=identityPreview&&livePreviewOrigin&&identityPreview.origin.pageId===livePreviewOrigin.pageId&&identityPreview.origin.listId===livePreviewOrigin.listId&&identityPreview.origin.itemId===livePreviewOrigin.itemId,identityCandidate=actualPreview&&identityPreviewMatches?contactIdentityPreviewProject(actualPreview,identityPreview.origin,identityPreview.stateId):null,preview=identityCandidate?.project??defaultConversationPreview;
 useEffect(()=>{if(identityPreview&&(!identityPreviewMatches||!identityCandidate))setIdentityPreview(undefined);},[!!identityPreviewMatches,!!identityCandidate]);
 const incoming=current?webCustomPageLinks(layout,current.id).filter(row=>row.pageId!==current.id):[],entries=current?(['title','reading','menu'] as const).flatMap(surface=>(layout[surface]?.components??[]).filter(c=>c.navigation?.kind==='page'&&c.navigation.pageId===current.id).map(c=>({surface,component:c}))):[];
 const closePageDialog=()=>{setPageBorrowOpen(false);setPageDialog(undefined);};
 const make=(name:string,start:WebCustomPageStart)=>{
  const id=nextWebCustomPageId(pages);
  if(!id)return;
  changePages([...pages,createWebCustomPage(id,name,start)]);
  update(id);
  setMessage('页面已加入外观草稿，应用外观后随工程保存。');
 };
 const copyCurrent=()=>{
  if(!current)return;
  try{
   const copy=copyWebCustomPage(pages,current.id);
   changePages([...pages,copy]);
   update(copy.id);
   setMessage('页面已复制，可以独立修改。');
  }catch(e){setMessage((e as Error).message);closePageDialog();}
 };
 const deleteCurrent=()=>{
  if(!current||incoming.length)return;
  const rows=pages.filter(p=>p.id!==current.id);
  changePages(rows);
  update(rows[0]?.id??'');
  setMessage('页面已从外观草稿移除，可通过外观撤销恢复。');
  if(!rows.length)requestAnimationFrame(()=>newPageEntry.current?.focus({preventScroll:true}));
 };
 const addEntry=(surface:'title'|'reading'|'menu')=>{
  if(!current)return;
  const page=layout[surface]??defaultWebPageLayout(surface),id=nextWebLayoutComponentId(page.components);
  if(!id)return `这个入口页面已有${WEB_LAYOUT_COMPONENT_LIMIT}个组件，请先整理组件。`;
  const component={
   id,kind:'button' as const,name:current.name.slice(0,58)+'入口',text:current.name.slice(0,48),assetId:'',fit:'contain' as const,
   action:surface==='title'?'preferences' as const:'menu' as const,navigation:{kind:'page' as const,pageId:current.id},
   desktop:{anchor:'bottom-right' as const,x:0,y:0,width:24,height:12},mobile:null,
  };
  onChange({...value,skin:{...value.skin,layout:{...layout,[surface]:{...page,enabled:true,components:[...page.components,component]}}}});
  setMessage('入口已加入外观草稿。');
 };
 return <section ref={root} className='custom-pages-workspace' data-has-page={!!current} aria-label='自定义页面工作台'>
  <div className='custom-pages-toolbar'>
   <label>页面<select aria-label='正在编辑的自定义页面' disabled={!current} value={current?.id??''} onChange={e=>update(e.target.value)}>
    {!current&&<option value=''>还没有自定义页面</option>}
    {pages.map(p=><option key={p.id} value={p.id}>{p.name||'未命名页面'}</option>)}
   </select></label>
   <small>{pages.length} / {WEB_CUSTOM_PAGE_LIMIT} 页</small>
   <div className='custom-pages-toolbar-actions'>
    {current&&onPreview&&<button className='custom-page-preview-entry' type='button' aria-haspopup='dialog' onClick={onPreview}>预览页面</button>}
    {current&&<button type='button' aria-haspopup='dialog' onClick={()=>setPageDialog('settings')}>页面设置</button>}
    <button ref={compositionEntry} type='button' aria-haspopup='dialog' onClick={()=>setPageDialog('library')}>模板与复用</button>
    <button ref={newPageEntry} type='button' data-custom-page-primary aria-haspopup='dialog' disabled={pages.length>=WEB_CUSTOM_PAGE_LIMIT} onClick={()=>setPageDialog('create')}>＋ 新建页面</button>
   </div>
  </div>
  {pageDialog==='create'&&<CustomPageCreateDialog pages={pages} onClose={closePageDialog} onCreate={make} onCreateList={createListPage}
   onInventory={()=>{closePageDialog();setInventoryOpen(true);}} onContacts={()=>{closePageDialog();setContactsOpen(true);}}/>}
  {pageDialog==='settings'&&current&&<CustomPageSettingsDialog key={current.id} page={current} pages={pages} project={project}
   entries={entries} incomingNames={incoming.map(row=>row.component.name||row.component.text)}
   blocked={!!error} initialFocusLabel={location?.customPageId===current.id&&location.focusLabel==='自定义页面背景图片'?location.focusLabel:'自定义页面名称'} onClose={closePageDialog} onSave={change=>{patch(change);closePageDialog();setMessage('页面设置已加入外观草稿。');}}
   onCopy={copyCurrent} onDelete={deleteCurrent} onAddEntry={addEntry} onEditEntry={(surface,id)=>{closePageDialog();onEditEntry(surface,id);}}/>}
  {pageDialog==='library'&&<WorkspaceDialog title='模板与复用' className='custom-page-dialog custom-page-library-dialog' onClose={closePageDialog} blocked={!!libraryBlocked}>
   <div className='custom-page-form'>
     {current && <button ref={pageBorrowEntry} type='button' aria-haspopup='dialog' disabled={!borrowSources.length || !actualPreview}
      title={!borrowSources.length ? '新建或复制另一个页面后即可取用。' : undefined} onClick={() => setPageBorrowOpen(true)}>从本作品取用页面布局</button>}
    <button type='button' aria-haspopup='dialog' onClick={()=>{closePageDialog();setCompositionOpen(true);}}>资料组合模板 · {value.skin.listCompositions?.length??0}</button>
    {current&&styleImport?.(current.id)}
    <CustomCompositionBundleTools project={project} value={value} reader={reader} blocked={!!importBlocked} onCommit={onImportComposition}
     onBlockingChange={onTransferBlockingChange}
     onAdopted={(rootId,listId)=>{update(rootId);setMode('lists');setListSelection(listId);}}/>
   </div>
    {pageBorrowOpen && current && actualPreview && borrowSources[0] && <CustomPageBorrowDialog project={actualPreview} value={value}
      target={current} sources={[borrowSources[0], ...borrowSources.slice(1)]} reader={reader} initialDevice={device} selectedComponentId={selected}
      onClose={() => { setPageBorrowOpen(false); requestAnimationFrame(() => pageBorrowEntry.current?.focus({ preventScroll: true })); }}
      onApply={next => {
        changePages(pages.map(page => page.id === next.id ? next : page), undefined, true);
        closePageDialog(); setMessage('页面取用已加入外观草稿，可一次撤销。');
        requestAnimationFrame(() => compositionEntry.current?.focus({ preventScroll: true }));
      }}/>}
  </WorkspaceDialog>}
  {pageDialog==='bindings'&&current&&<CustomPageDetailBindingsDialog key={current.id} page={current}
   availableFields={[...new Map(pages.flatMap(p=>(p.lists??[]).flatMap(list=>(list.fields?.definitions??[]).map(field=>[field.id,{field,listName:list.name}] as const)))).values()]}
   onClose={closePageDialog} onApply={next=>{changePages(pages.map(p=>p.id===next.id?next:p));closePageDialog();setMessage('内容绑定已加入外观草稿。');}}/>}
  <div ref={inspector} className='skin-inspector custom-pages-inspector'>
   {responseSource&&<ReadingEventDialog project={applyWebPlayerAppearance(project,value)} skin={value.skin} initialEvent={responseSource} returnLabel='返回来源互动编辑' reader={reader} onClose={()=>setResponseSource(undefined)} onApply={plan=>{onAdoptComposition({...value,skin:plan.skin},plan.variables);setMessage('来源绑定与演出响应已采用到外观草稿；原互动和回复编辑保留。应用外观后保存工程。');}}/>}
   {current&&<>
   <nav className='custom-pages-mode' aria-label='自定义页面内容类型'>
    <button type='button' aria-pressed={mode==='components'} onClick={()=>{if(mode!=='components')inspector.current?.scrollTo?.({top:0});setMode('components');setRowPreview(undefined);}}>页面组件</button>
    <button type='button' aria-pressed={mode==='lists'} onClick={()=>{if(mode!=='lists')inspector.current?.scrollTo?.({top:0});setMode('lists');}}>列表与数据 · {lists.length}</button>
   </nav>
   {mode==='components'&&<div className='custom-page-component-actions'>
    <button type='button' aria-haspopup='dialog' onClick={()=>setPageDialog('bindings')}>绑定列表条目内容</button>
    {current.detailBindings?.body&&<button type='button' aria-haspopup='dialog' onClick={()=>{setDetailStudioFromList(false);setDetailStudio(true);}}>详情排版与正文空间</button>}
   </div>}
   {detailOrigin&&<p role='status'>正在使用来源条目预览详情。<button type='button' onClick={()=>{const origin=detailOrigin;update(origin.pageId);setMode('lists');setListSelection(origin.listId);setReturnOrigin(origin);}}>返回来源列表</button></p>}
   {current.detailBindings?.conversation&&<ConversationStyleSettings key={'chat-style:'+current.id} project={actualPreview??project} pageId={current.id} origin={detailOrigin} reader={reader} value={{style:current.detailBindings.conversation.style,...(current.detailBindings.conversation.mobileStyle?{mobileStyle:current.detailBindings.conversation.mobileStyle}:{})}} library={value.skin.conversationStyles??[]} onLibrary={conversationStyles=>onChange({...value,skin:{...value.skin,conversationStyles}})} onChange={appearance=>{const {style:_style,mobileStyle:_mobile,...rest}=current.detailBindings!.conversation!;patch({detailBindings:{...current.detailBindings!,conversation:{...rest,...appearance}}});}}/>}
   {mode==='components'?<PlayerLayoutSettings objectWorkbench={{request:objectWorkbenchRequest,onHandled:()=>setObjectWorkbenchRequest(undefined)}} onTakeButtonStyles={actualPreview ? setButtonBatchIds : undefined} presetHistory={presetHistory} presetRequest={layoutPresetRequest} onPresetRequestHandled={()=>setLayoutPresetRequest(undefined)} previewViewport={previewViewport} onImportComponent={onImportComposition} importBlocked={!!importBlocked} canvasEditing={canvasEditing} onCanvasEditingChange={setCanvasEditing} boundActionIds={current.detailBindings?.actions?.map(a=>a.componentId)??[]} requestedStyleState={location?.customPageId===current.id&&location.componentId===selected?location.componentStyleState:undefined} requestedContent={location?.customPageId===current.id&&location.componentId===selected&&location.focusLabel==='组件图片'} customPage customPageId={current.id} onRespondToButton={id=>setResponseSource({kind:'button',pageId:current.id,componentId:id})} onTransferBlockingChange={onTransferBlockingChange} key={current.id} project={project} previewContext={preview} value={{...defaultWebPlayerLayout(),menu:current.layout}} surface='menu' containerPresets={value.skin.containerPresets??[]} onChange={(next,containerPresets,reportAdoption)=>patch({layout:next.menu!},containerPresets,reportAdoption)} selection={selected} setSelection={select} device={device} setDevice={setDevice} batchSelection={batch} onBatchSelection={ids=>{setBatch(ids);if(ids?.length)setSelections(s=>({...s,[current.id]:ids.at(-1)!}));}} layoutArea={area??undefined} visualState={state} onVisualStateChange={setState} onPreviewMotion={setMotion} onPreviewExit={enabled=>setExit(enabled?(exit??0)+1:undefined)} onPreviewEmphasis={mode=>{setTrigger(mode==='triggers');setEmphasis(mode==='effect'?(emphasis??0)+1:undefined);}} emphasisPreviewMode={trigger?'triggers':emphasis!==undefined?'effect':'normal'} componentGroups={value.skin.componentGroups??[]} onComponentGroupsChange={componentGroups=>onChange({...value,skin:{...value.skin,componentGroups}})} templates={value.skin.componentTemplates??[]} onTemplatesChange={componentTemplates=>onChange({...value,skin:{...value.skin,componentTemplates}})} motionPresets={value.skin.motionPresets??[]} onMotionPresetsChange={motionPresets=>onChange({...value,skin:{...value.skin,motionPresets}})} interactionPresets={value.skin.interactionPresets??[]} onInteractionPresetsChange={interactionPresets=>onChange({...value,skin:{...value.skin,interactionPresets}})} reader={reader} onOpenAssets={onOpenAssets}/>:<CustomPageListSettings onRespond={setResponseSource} identityPreview={identityPreview?.origin.pageId===current.id&&identityPreview.origin.listId===activeList?.id?{itemId:identityPreview.origin.itemId,stateId:identityPreview.stateId}:undefined} onIdentityPreview={(itemId,stateId)=>setIdentityPreview(stateId&&activeList?{origin:{pageId:current.id,listId:activeList.id,itemId},stateId}:undefined)} onContactContext={setContactPreviewItem} onConversationContext={setConversationPreviewItem} onConversationSet={(listId,itemId)=>setConversationSetOrigin({pageId:current.id,listId,itemId})} onContactBehaviors={(listId,itemId)=>setBehaviorOrigin({pageId:current.id,listId,itemId})} onBatchContacts={(listId,itemId)=>setBatchContactOrigin({pageId:current.id,listId,itemId})} onBatchConversations={(listId,itemId)=>setBatchConversationOrigin({pageId:current.id,listId,itemId})} onConversationGraphApply={(listId,itemId,conversation,created,conversationFragments,events)=>{const next={...value,skin:{...value.skin,conversationFragments,...(events!==undefined?{readingEvents:events}:{}),layout:{...layout,pages:pages.map(p=>p.id===current.id?{...p,lists:lists.map(l=>l.id===listId?{...l,items:l.items.map(i=>i.button.id===itemId?{...i,conversation}:i)}:l)}:p)}}};if(created.length)onAdoptComposition(next,{...project.variables,variables:[...project.variables.variables,...created]});else onChange(next);setMessage('会话分支、片段和新变量已一起采用，可一次外观撤销。');}} conversationMotions={value.skin.conversationMotions??[]} onConversationMotionApply={(listId,itemId,conversation,conversationMotions)=>{onChange({...value,skin:{...value.skin,conversationMotions,layout:{...layout,pages:pages.map(p=>p.id===current.id?{...p,lists:lists.map(l=>l.id===listId?{...l,items:l.items.map(i=>i.button.id===itemId?{...i,conversation}:i)}:l)}:p)}}});setMessage('会话演出与预设已一起采用，可一次外观撤销；应用外观后保存工程。');}} conversationStyles={value.skin.conversationStyles??[]} onConversationStyles={conversationStyles=>onChange({...value,skin:{...value.skin,conversationStyles}})} pageId={current.id} conversationFragments={value.skin.conversationFragments??[]} onConversationFragments={conversationFragments=>onChange({...value,skin:{...value.skin,conversationFragments}})} onAdoptConversation={(listId,itemId,conversation,created)=>{const next=pages.map(p=>p.id===current.id?{...p,lists:lists.map(l=>l.id===listId?{...l,items:l.items.map(i=>i.button.id===itemId?{...i,conversation}:i)}:l)}:p);onAdoptComposition({...value,skin:{...value.skin,layout:{...layout,pages:next}}},{...project.variables,variables:[...project.variables.variables,...created]});setMessage('会话内容和新变量已一起采用，可用一次外观撤销；应用外观后保存工程。');}} onCreateConversation={(listId,itemId)=>{if(current)setConversationOrigin({pageId:current.id,listId,itemId});}} onPreviewConversation={(listId,itemId)=>{const item=lists.find(l=>l.id===listId)?.items.find(i=>i.button.id===itemId),page=item?conversationPageFor(pages,item):undefined;if(!page||!current){setMessage('会话页入口缺失，请先检查共用资料页的发消息按钮。');return;}const origin={pageId:current.id,listId,itemId};update(page.id);setDetailOrigin(origin);}} onPlaceContactActions={(listId,itemId)=>{try{const item=lists.find(l=>l.id===listId)?.items.find(i=>i.button.id===itemId),id=item?.button.navigation?.kind==='page'?item.button.navigation.pageId:'';const page=pages.find(p=>p.id===id);if(!page||!item?.contact)throw Error('先在“点击与已读”连接共用资料页。');const next=ensureInventoryDetailSlots(page,item.contact.actions.map(a=>a.id),'联系人');changePages(pages.map(p=>p.id===id?next:p));setMessage('互动按钮与反馈已放入共用资料，已有组件保留。');}catch(e){setMessage((e as Error).message);}}} onPlaceInventoryActions={(listId,itemId)=>{try{const item=lists.find(l=>l.id===listId)?.items.find(i=>i.button.id===itemId),id=item?.button.navigation?.kind==='page'?item.button.navigation.pageId:'';const page=pages.find(p=>p.id===id);if(!page||!item?.inventory)throw Error('先在“点击与已读”连接共用详情页。');const next=ensureInventoryDetailSlots(page,item.inventory.actions.map(a=>a.id));changePages(pages.map(p=>p.id===id?next:p));setMessage('操作按钮与反馈已放入共用详情，已有组件保留。可预览使用，再进入页面组件设计外观。');}catch(e){setMessage((e as Error).message);}}} onDesignDetail={openDetailStudio} richFragments={value.skin.richFragments??[]} onRichFragments={richFragments=>onChange({...value,skin:{...value.skin,richFragments}})} reader={reader} onOpenAssets={onOpenAssets} key={current.id} stylePresets={value.skin.listStyles??[]} onStylePresets={listStyles=>onChange({...value,skin:{...value.skin,listStyles}})} detailPages={pages.filter(p=>p.id!==current.id&&!!p.detailBindings)} onUseDetail={(listId,pageId)=>{patch({lists:lists.map(list=>list.id===listId?linkDetail(list,pageId):list)});setMessage('本列表全部条目已连接所选详情模板；可逐条调整例外，也可撤销。');}} onCreateDetail={createDetail} onPreviewDetail={previewDetail} pages={pages} onCopy={copyList} project={actualPreview??project} lists={lists} componentIds={current.layout.components.map(c=>c.id)} selection={activeList?.id??''} onSelect={setListSelection} onChange={lists=>patch({lists})} device={device} onDevice={setDevice} onPreviewState={(componentId,state)=>setRowPreview({componentId,state,...(activeList?{customListId:activeList.id}:{})})} requestedItemId={returnOrigin?.pageId===current.id&&returnOrigin.listId===activeList?.id?returnOrigin.itemId:location?.listId===activeList?.id?location?.listItemId:undefined} requestedFocusLabel={location?.listId===activeList?.id?location?.focusLabel:undefined}/>}
  </>}{error&&<p role='alert'>{!current?.name.trim()?'请填写当前页面名称。':pages.some(p=>p.id!==current?.id&&p.name===current?.name)?'页面名称已被使用，请换一个名称。':error}</p>}{message&&<p role='status'>{message}</p>}
 </div>{current?<PlayerSkinPreview appearanceWorkspace viewportComparison onViewportChange={setPreviewViewport} previewNotice={identityCandidate?<p role='status'>只试看“{identityCandidate.label}”的外观，未验证条件；认识与会话解锁仍按测试值。<button type='button' onClick={()=>setIdentityPreview(undefined)}>返回实际条件</button></p>:undefined} openRequest={openRequest??0} onOpenRequestConsumed={onOpenRequestConsumed} project={preview} componentState={mode==='lists'?rowPreview:undefined} reader={reader} surface='menu' fixedSurface customPageId={livePreviewPage?.id??current.id} customListItem={livePreviewOrigin??detailOrigin} previewLabel={livePreviewPage?`${resolveContactIdentity(livePreviewSource!,project,webLayoutVariableValues(project.variables.variables)).button.text} · ${conversationPreviewPage?'会话':'联系人资料'}`:current.name} setSurface={()=>{}} fitHeight layoutEditor={preview&&!livePreviewPage?{objectWorkbench:mode==='components'?{onOpen:(destination,trigger)=>setObjectWorkbenchRequest({destination,trigger})}:undefined,editing:canvasEditing,onEditingChange:setCanvasEditing,surface:'menu',customPageId:current.id,page:canvasPage!,selection:mode==='lists'?activeList?.id??'primary':selected,onSelect:mode==='lists'?setListSelection:select,onTakeButtonStyles:mode==="components" && actualPreview ? setButtonBatchIds : undefined,onTakePreset:mode==='components'?(target,trigger)=>setLayoutPresetRequest({target,trigger,surface:'menu',customPageId:current.id}):undefined,device,onDevice:setDevice,onChange:changeCanvas,batchSelection:mode==='lists'?undefined:batch,onBatchSelection:mode==='lists'?undefined:setBatch,onArea:reportArea,visualState:state,exitPreview:exit,emphasisPreview:emphasis,triggerTest:trigger,motionPreview:motion}:undefined}/>:<section className='custom-page-empty-preview'>
  <StudioIcon name='appearance'/><h3>创建你的第一个页面</h3><p>为人物档案、线索册或手机界面添加一个游戏内页面。</p>
 </section>}{actualPreview && !!buttonKeys.length && <ButtonLookBatchDialog project={project} appearance={value} reader={reader}
   context={{targets:buttonTargets,initialKeys:buttonKeys,activeKey:activeButton ? buttonTargetTakeKey(activeButton) : undefined}}
   initialState={state} initialViewport={previewViewport} transfer={onImportComposition ? {project,commit:onImportComposition,blocked:importBlocked} : undefined} onClose={()=>setButtonBatchIds(undefined)}
   onApply={skin=>{onChange({...value,skin},true);setButtonBatchIds(undefined);}} />}
  {conversationSetOrigin&&<ConversationSetDialog project={project} value={value} origin={conversationSetOrigin} reader={reader} onClose={()=>setConversationSetOrigin(undefined)} onApply={plan=>{onAdoptComposition(plan.appearance,plan.variables);setConversationSetOrigin(undefined);setMessage('多套会话、触发方式、独立进度、样式与演出已一起采用，可一次外观撤销；应用外观后保存工程。');}}/>}{behaviorOrigin&&<ContactBehaviorDialog project={project} value={value} origin={behaviorOrigin} reader={reader} onClose={()=>setBehaviorOrigin(undefined)} onApply={plan=>{onAdoptComposition(plan.appearance,plan.variables);setBehaviorOrigin(undefined);setMessage('关系事件、状态、解锁、互动按钮及新变量已一起采用，可一次外观撤销；应用外观后保存工程。');}}/>}{batchContactOrigin&&<ContactBatchDialog project={project} value={value} origin={batchContactOrigin} reader={reader} onClose={()=>setBatchContactOrigin(undefined)} onApply={next=>{onChange(next);setBatchContactOrigin(undefined);setMessage('联系人资料、双端取景、关系和预设已一起采用，可一次外观撤销；应用外观后保存工程。');}}/>}{batchConversationOrigin&&<ConversationBatchDialog project={project} value={value} origin={batchConversationOrigin} reader={reader} onClose={()=>setBatchConversationOrigin(undefined)} onApply={plan=>{onAdoptComposition(plan.appearance,plan.variables);setBatchConversationOrigin(undefined);setMessage(`已一次采用${plan.changedCount}位联系人的会话配置，新变量与内容一起加入草稿；可一次外观撤销。`);}}/>}{conversationOrigin&&<ConversationStartDialog project={project} value={value} origin={conversationOrigin} reader={reader} onClose={()=>setConversationOrigin(undefined)} onAdopt={plan=>{onAdoptComposition(plan.appearance,plan.variables);setConversationOrigin(undefined);setMessage('会话、进度变量及资料入口已一起加入草稿，可一次外观撤销。继续编辑消息和回复，应用外观后保存工程。');}}/>}{contactsOpen&&<ContactsStartDialog project={project} value={value} reader={reader} onClose={()=>setContactsOpen(false)} onAdopt={plan=>{onAdoptComposition(plan.appearance,plan.variables);setContactsOpen(false);update(plan.rootPageId);setMode('lists');setListSelection(plan.listId);setMessage('联系人、共用资料和六个变量已一起加入草稿，可一次外观撤销。继续编辑关系与互动，应用后保存工程。');}}/>}{inventoryOpen&&<InventoryStartDialog project={project} value={value} reader={reader} onClose={()=>setInventoryOpen(false)} onAdopt={plan=>{onAdoptComposition(plan.appearance,plan.variables);setInventoryOpen(false);update(plan.rootPageId);setMode('lists');setListSelection(plan.listId);setMessage('背包、共用详情和四个变量已一起加入草稿，可一次外观撤销。继续编辑道具与操作，应用外观后保存工程。');}}/>}
  {compositionOpen&&<CustomListCompositionDialog project={project} value={value} reader={reader} pageId={current?.id} listId={activeList?.id} requestedId={location?.listCompositionId} onLibrary={listCompositions=>onChange({...value,skin:{...value.skin,listCompositions}})} onAdopt={(plan,created)=>{onAdoptComposition({...value,skin:{...value.skin,layout:plan.layout}},{...project.variables,variables:[...project.variables.variables,...created]});update(plan.rootPageId);setMode('lists');setListSelection(plan.listId);closeCompositions();setMessage('整份资料组合已加入草稿，新变量与页面一起采用。可继续独立编辑；一次外观撤销可恢复。');}} onClose={closeCompositions}/>}{detailStudio&&current?.detailBindings?.body&&preview&&<CustomDetailLayoutStudio key={current.id} project={preview} page={current} origin={detailOrigin} reader={reader} returnToContent={detailStudioFromList} onClose={closeDetailStudio} onApply={next=>{changePages(pages.map(p=>p.id===next.id?next:p));closeDetailStudio();setMessage('详情排版已一次采用，可用一次外观撤销恢复。');}}/>}</section>;
}
