import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {webLayoutContainerAncestors} from '@world-studio/project-domain';
import type {WebNativeObjectDescriptor,WebPageLayout,WebLayoutSurface} from '@world-studio/project-domain';
import {layoutObjectEntries,layoutObjectNeighbors,nativeNavigationAncestors,nativeNavigationSelection,type LayoutObjectEntry,type LayoutObjectKind} from './layout-object-navigation';
import {StudioIcon,type StudioIconName} from './studio-icon';
import type {PageObjectRequest} from './page-object-workbench';
import './styles/layout-object-navigation.css';
const kinds:Readonly<Record<LayoutObjectKind,string>>={region:'系统区域',component:'自定义组件',native:'原生内部对象',part:'统一部件默认'};
const icon=(row:LayoutObjectEntry):StudioIconName=>row.kind==='component'?'write':row.kind==='native'?'route':row.kind==='part'?'settings':'appearance';

interface ObjectWorkbenchActions {
 readonly request?: PageObjectRequest | undefined;
 readonly onHandled?: (()=>void) | undefined;
 readonly focusProperties: ()=>void;
 readonly canTakePreset: (id:string)=>boolean;
 readonly takePreset: (id:string,trigger:HTMLButtonElement)=>void;
}

export function LayoutObjectNavigator({page,surface,objects,liveIds,native,custom,selection,onSelect,onNativeBatch,onNativePreset,onNativeCompare,onTitleRegionPreset,onNativeGroup,onComponentBatch,onOpenContainer,batchDisabled=false,workbench}:{page:WebPageLayout;surface:WebLayoutSurface;objects:readonly WebNativeObjectDescriptor[];liveIds:ReadonlySet<string>;native:boolean;custom:boolean;selection:string;onSelect:(id:string)=>void;onNativeBatch?:((ids:readonly string[],focus:string,preset?:boolean)=>void)|undefined;onNativePreset?:((id:string,trigger:HTMLButtonElement)=>void)|undefined;onNativeCompare?:((id:string,trigger:HTMLButtonElement)=>void)|undefined;onTitleRegionPreset?:((region:"primary"|"secondary",trigger:HTMLButtonElement)=>void)|undefined;onNativeGroup?:((ids:readonly string[])=>void)|undefined;onComponentBatch?:((ids:readonly string[])=>void)|undefined;onOpenContainer?:((id:string,trigger:HTMLButtonElement)=>void)|undefined;batchDisabled?:boolean;workbench?:ObjectWorkbenchActions|undefined}){
 const [open,setOpen]=useState(false),entry=useRef<HTMLButtonElement>(null),entries=layoutObjectEntries(page,surface,objects,liveIds,native,custom),current=entries.find(row=>row.id===selection),siblings=layoutObjectNeighbors(entries,objects,selection),index=siblings.findIndex(row=>row.id===selection),ancestors=current?.kind==='native'?nativeNavigationAncestors(objects,selection.slice(14)):[];
 const origin=useRef<HTMLButtonElement>(null);
 const openLayers=(trigger:HTMLButtonElement)=>{origin.current=trigger;setOpen(true);};
 const returnTarget=()=>origin.current?.isConnected?origin.current:entry.current;
 const close=()=>{setOpen(false);requestAnimationFrame(()=>returnTarget()?.focus({preventScroll:true}));};
 const choose=(id:string)=>{onSelect(id);close();};
 const request=workbench?.request,onHandled=workbench?.onHandled;
 useEffect(()=>{
  if(request?.destination!=='layers')return;
  openLayers(request.trigger);
  onHandled?.();
 },[request,onHandled]);
 const takeCurrentPreset=workbench&&current&&workbench.canTakePreset(current.id)?()=>{
  const trigger=returnTarget();if(!trigger)return;
  setOpen(false);
  workbench.takePreset(current.id,trigger);
 }:undefined;
 const raw=current?.kind==='native'?selection.slice(14):'',same=raw?nativeNavigationSelection(objects,raw,'siblings'):[],family=raw?nativeNavigationSelection(objects,raw,'family'):[];
 const region=current?.kind==='region'&&(current.id==='primary'||current.id==='secondary')?current.id:undefined;
 const containers=current?.kind==='component'?webLayoutContainerAncestors(page,selection):[];
 return <section className='layout-object-navigator' aria-label='当前编辑对象'>
  <button type='button' ref={entry} className='layout-object-current' aria-label='选择编辑对象' aria-haspopup='dialog' onClick={event=>openLayers(event.currentTarget)}><StudioIcon name={current?icon(current):'search'}/><span><small>当前编辑对象</small><strong>{current?.label??'选择或添加一个对象'}</strong></span><StudioIcon name='search'/></button>
  {current&&<><div className='layout-object-location'><span>{current.type}</span>{current.hidden&&<span>已隐藏</span>}{current.locked&&<span>位置已锁定</span>}{current.missing&&<span>当前画面未显示</span>}</div>
  {ancestors.length>0&&<nav className='layout-object-breadcrumbs' aria-label='当前对象所属层级'>{ancestors.map(row=><button type='button' key={row.id} onClick={()=>onSelect('native_object:'+row.id)}>{row.label}</button>)}</nav>}
  {containers.length>0&&<nav className='layout-object-breadcrumbs' aria-label='当前组件所属容器'>
   <small>所属容器</small>
   {containers.map(container=>onOpenContainer
    ? <button type='button' key={container.id} disabled={batchDisabled} onClick={event=>onOpenContainer(container.id,event.currentTarget)}>{container.name}</button>
    : <small key={container.id}>{container.name}</small>)}
  </nav>}
  {workbench&&<nav className='layout-workbench-object-actions' aria-label='当前对象操作'>
    <button type='button' onClick={event=>openLayers(event.currentTarget)}>图层定位</button>
    <button type='button' onClick={workbench.focusProperties}>编辑属性</button>
    <button type='button' data-native-layer-preset={raw||undefined} data-title-region-preset={surface==='title'&&!!region||undefined}
      disabled={!workbench.canTakePreset(selection)} onClick={event=>workbench.takePreset(selection,event.currentTarget)}>取用预设</button>
  </nav>}
  {(!workbench||siblings.length>1)&&<div className='layout-object-step'><button type='button' aria-label='选择上一个同组对象' disabled={index<=0} onClick={()=>onSelect(siblings[index-1]!.id)}>← 同组上一项</button><button type='button' aria-label='选择下一个同组对象' disabled={index<0||index>=siblings.length-1} onClick={()=>onSelect(siblings[index+1]!.id)}>同组下一项 →</button></div>}
  {!workbench&&current.kind==='native'&&onNativePreset&&<button type='button' data-native-layer-preset={raw} aria-label={`图层取用原生预设：${current.label}`} disabled={batchDisabled} onClick={event=>onNativePreset(raw,event.currentTarget)}>取用预设</button>}
  {current.kind==='native'&&onNativeCompare&&<button type='button' aria-label={`图层对照原生预设：${current.label}`} disabled={batchDisabled} onClick={event=>onNativeCompare(raw,event.currentTarget)}>对照预设</button>}
  {!workbench&&region&&onTitleRegionPreset&&<button type='button' data-title-region-preset aria-label={`图层取用标题预设：${current.label}`} onClick={event=>onTitleRegionPreset(region,event.currentTarget)}>取用标题预设</button>}
  {current.kind==='native'&&onNativeBatch&&<div className='layout-object-batch-shortcuts'><button type='button' disabled={batchDisabled||same.length<2} onClick={()=>onNativeBatch(same,raw)}>共同编辑同组内容 · {same.length}</button><button type='button' disabled={batchDisabled||family.length<2} onClick={()=>onNativeBatch(family,raw)}>共同编辑整组对象 · {family.length}</button><button type='button' disabled={batchDisabled} onClick={()=>onNativeBatch([raw],raw,true)}>从图层多选取用预设</button><button type='button' disabled={batchDisabled||family.length<2} onClick={()=>onNativeBatch(family,raw,true)}>为整组取用原生预设</button></div>}
  {current.kind==='native'&&onNativeGroup&&<button type='button' disabled={batchDisabled} onClick={()=>onNativeGroup(family)}>保存与取用当前内部组合</button>}
  {current.kind==='component'&&onComponentBatch&&<button type='button' disabled={batchDisabled} onClick={()=>onComponentBatch([current.id])}>从当前组件开始多选</button>}
  {current.missing&&<small>此对象有已保存的配置；当前页面状态或分页未显示它。可继续编辑，切换到对应画面后查看实际效果。</small>}</>}
  {open&&<LayoutObjectPicker entries={entries} selection={selection} onSelect={choose} onClose={close} workbench={!!workbench} onTakePreset={takeCurrentPreset}/>}
 </section>;
}
function LayoutObjectPicker({entries,selection,onSelect,onClose,workbench,onTakePreset}:{entries:readonly LayoutObjectEntry[];selection:string;onSelect:(id:string)=>void;onClose:()=>void;workbench:boolean;onTakePreset:(()=>void)|undefined}){
 const dialog=useRef<HTMLDialogElement>(null),[search,setSearch]=useState(''),[kind,setKind]=useState('all'),[status,setStatus]=useState('all');
 const list=useRef<HTMLDivElement>(null),searchField=useRef<HTMLInputElement>(null);
 const revealCurrent=()=>{
  const scroll=list.current,row=scroll?.querySelector('[data-object-selection][aria-pressed="true"]');
  if(!scroll||!row)return;
  const rect=row.getBoundingClientRect(),bounds=scroll.getBoundingClientRect();
  if(rect.top<bounds.top||rect.bottom>bounds.bottom)scroll.scrollTop+=rect.top-bounds.top-(bounds.height-rect.height)/2;
 };
 useLayoutEffect(()=>{
  const panel=dialog.current;panel?.showModal();
  searchField.current?.focus({preventScroll:true});if(workbench)revealCurrent();
  return()=>{if(panel?.open)panel.close();};
 },[workbench]);
 const query=search.trim().toLocaleLowerCase(),rows=entries.filter(row=>(kind==='all'||row.kind===kind)&&(!query||row.search.includes(query))&&(status==='all'||status==='hidden'&&row.hidden||status==='missing'&&row.missing)),current=entries.find(row=>row.id===selection),currentFiltered=!!current&&!rows.includes(current);
 return <dialog ref={dialog} className='layout-object-picker' aria-label={workbench?'页面图层':'选择页面编辑对象'} onCancel={event=>{event.preventDefault();event.stopPropagation();onClose();}}><header><div><h3>{workbench?'页面图层':'选择编辑对象'}</h3>{!workbench&&<p>搜索名称、所属内容或当前原文；选择只定位对象，不执行游戏操作。</p>}</div><button type='button' aria-label='关闭对象选择' onClick={onClose}>关闭 ×</button></header>
  <div className='layout-object-search'><label>查找对象<input ref={searchField} type='search' aria-label='搜索编辑对象' placeholder='名称、所属卡片或原文…' value={search} onChange={event=>setSearch(event.target.value)} onKeyDown={event=>{
   if(workbench&&event.key==='Enter'&&!event.nativeEvent.isComposing&&rows.length===1){event.preventDefault();event.stopPropagation();onSelect(rows[0]!.id);}
  }}/></label><div><label>对象范围<select aria-label='筛选编辑对象范围' value={kind} onChange={event=>setKind(event.target.value)}><option value='all'>全部对象</option>{Object.entries(kinds).filter(([id])=>entries.some(row=>row.kind===id)).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label><label>显示状态<select aria-label='筛选编辑对象状态' value={status} onChange={event=>setStatus(event.target.value)}><option value='all'>全部状态</option><option value='hidden'>已隐藏对象</option><option value='missing'>当前画面未显示</option></select></label></div></div>
  <div ref={list} className='layout-object-results' aria-live='polite'><small>找到 {rows.length} 个对象</small>{currentFiltered&&<div className='layout-object-current-filtered'>当前选中“{current.label}”不在筛选结果中。<button type='button' onClick={()=>{setSearch('');setKind('all');setStatus('all');requestAnimationFrame(revealCurrent);}}>显示当前选中对象</button></div>}{Object.entries(kinds).map(([id,label])=>{const group=rows.filter(row=>row.kind===id);return group.length>0&&<section key={id} aria-label={label+'选择结果'}><h4>{label} · {group.length}</h4><ul>{group.map(row=><li key={row.id} data-current-layer={row.id===selection||undefined} style={{paddingInlineStart:Math.min(row.path.length,4)*12}}><button type='button' aria-label={'选择编辑对象：'+row.label} data-object-selection={row.id} aria-pressed={row.id===selection} onClick={()=>onSelect(row.id)}><StudioIcon name={icon(row)}/><span><strong>{row.label}</strong><small>{[...row.path,row.type].join(' › ')}</small></span><em>{row.hidden?'已隐藏 ':''}{row.locked?'已锁定 ':''}{row.missing?'未显示':''}</em></button>{row.id===selection&&onTakePreset&&<button type='button' className='layout-layer-quick-preset' onClick={onTakePreset}>取用预设</button>}</li>)}</ul></section>;})}{!rows.length&&<p>没有匹配的对象。可以调整关键词或筛选范围。</p>}</div>
  <footer>{workbench&&current?<small>当前选中 · {current.label}</small>:<button type='button' onClick={()=>{setSearch('');setKind('all');setStatus('all');}}>清除对象筛选</button>}<button type='button' onClick={onClose}>返回当前对象</button></footer>
 </dialog>;
}
