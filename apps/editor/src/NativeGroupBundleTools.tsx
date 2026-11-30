import {useEffect,useMemo,useRef,useState,type RefObject} from 'react';
import {readWebAssetSources,readWebPlayerAppearance,WEB_LAYOUT_SURFACE_LABELS,WEB_NATIVE_CONTENT_STATES,WEB_NATIVE_PART_LABELS,type CanonicalProject,type WebLayoutViewportSize,type WebLayoutVisualState,type WebNativeContentScope,type WebNativeContentState,type WebNativeObjectDescriptor,type WebNativeObjectGroup,type WebNativeRegionSurface} from '@world-studio/project-domain';
import type {AssetLibraryReader} from './asset-library-card';
import type {CommitSkinImport} from './PlayerSkinBundleTools';
import {readAssetFile} from './asset-file-import';
import {defaultSkinChoices,skinAssetCandidates,skinAssetChoiceStatus,type SkinAssetChoice} from './player-skin-bundle';
import {exportNativeGroupBundle,nativeGroupBundleAssets,nativeGroupVariableChoiceError,nativeGroupVariableReferences,NATIVE_GROUP_BUNDLE_MAX_BYTES,prepareNativeGroupImport,prepareNativeGroupVersion,readNativeGroupBundle,type NativeGroupBundle,type NativeGroupImportOptions,type NativeGroupImportPlan,type NativeGroupVersionCheck} from './native-group-bundle';
import {nativeGroupCopyName,nativeGroupPreviewFieldValue} from './native-group-changes';
import {compatibleNativeStyle,type NativeStyleOptions} from './native-object-styles';
import {suggestNativeGroupMapping} from './native-object-groups';
import {nativeGroupMemberSources,type NativePresetView} from './native-object-reuse';
import {LAYOUT_VARIABLE_TYPE_LABELS} from './layout-interaction-reuse';
import {PlayerSkinPreview} from './player-skin-preview';
import {LAYOUT_STATE_LABELS} from './LayoutComponentStyleSettings';
import {NativeGroupMemberFieldTake} from './NativeGroupMemberFields';
import {NativeGroupMappingFields} from './NativeGroupMappingFields';
import {NativeGroupComparisonPreview} from './NativeGroupComparisonPreview';
import {NativeGroupVersionReview} from './NativeGroupVersionReview';
import {LayoutPresetNarrowSwitch,type LayoutPresetPanel} from './LayoutPresetNarrowSwitch';
import './styles/native-group-bundle.css';

export type NativeGroupTakeRange = Pick<NativeStyleOptions,'content'|'devices'|'appearanceStates'|'contentScopes'> & Pick<Partial<NativeStyleOptions>,'device'>;
interface NativeGroupRangeMemory {
 rememberedRange?:NativeGroupTakeRange|undefined;
 onRememberRange?:((range:NativeGroupTakeRange)=>void)|undefined;
}
export function nativeGroupRange({content,devices,device,appearanceStates,contentScopes}:NativeStyleOptions):NativeGroupTakeRange{
 return {content,devices,appearanceStates,contentScopes,...(devices==='current'?{device}:{})};
}
export function suggestedNativeGroupMember(sources:WebNativeObjectGroup['members'],target:WebNativeObjectDescriptor){
 const role=target.label.split(/\s*·\s*/u).at(-1)?.trim();
 const matches=sources.filter(member=>member.role===role);
 return matches.length===1?matches[0]:sources.length===1?sources[0]:undefined;
}
export function nativeGroupTakeHasEmptyStates(take:NativeStyleOptions){
 return (take.content==='appearance'||take.content==='all')&&take.appearanceStates?.length===0
  || (take.content==='content'||take.content==='all')&&take.contentScopes?.length===0;
}

export function useNativeGroupModal(dialog:RefObject<HTMLDialogElement|null>,firstFocusLabel:string){
 useEffect(()=>{
  const panel=dialog.current;
  if(!panel)return;
  panel.showModal();
  const first=panel.querySelector<HTMLElement>(`[aria-label="${firstFocusLabel}"]`);
  let frame=0;
  let lastFocus=first;
  const restoreFocus=()=>{
   cancelAnimationFrame(frame);
   frame=requestAnimationFrame(()=>{
    if(panel.open && document.hasFocus() && !panel.contains(document.activeElement)){
     (lastFocus?.isConnected?lastFocus:first)?.focus({preventScroll:true});
    }
   });
  };
  const rememberFocus=(event:FocusEvent)=>{
   if(event.target instanceof HTMLElement && panel.contains(event.target))lastFocus=event.target;
   else restoreFocus();
  };
  first?.focus({preventScroll:true});
  document.addEventListener('focusin',rememberFocus);
  window.addEventListener('blur',restoreFocus);
  return()=>{
   document.removeEventListener('focusin',rememberFocus);
   window.removeEventListener('blur',restoreFocus);
   cancelAnimationFrame(frame);
  };
 },[dialog,firstFocusLabel]);
}

export function NativeGroupBundleTools({project,groups,reader,objects,surface,initialIds,device,blocked,onCommit,onBlockingChange,onImported,presetTarget,fromSelection=false,initialGroupId,initialViewport,getInitialViewport,rememberedRange,onRememberRange}:{project:CanonicalProject;groups:readonly WebNativeObjectGroup[];reader:AssetLibraryReader|null;objects:readonly WebNativeObjectDescriptor[];surface:WebNativeRegionSurface;initialIds:readonly string[];device:'desktop'|'mobile';blocked:boolean;onCommit:CommitSkinImport|undefined;onBlockingChange?:(value:boolean)=>void;presetTarget?:WebNativeObjectDescriptor|undefined;fromSelection?:boolean;initialGroupId?:string;initialViewport?:WebLayoutViewportSize|undefined;getInitialViewport?:()=>WebLayoutViewportSize|undefined;onImported:(plan:NativeGroupImportPlan)=>void}&NativeGroupRangeMemory){
 const [mode,setMode]=useState<'export'|NativeGroupBundle|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),input=useRef<HTMLInputElement>(null),controller=useRef<AbortController|null>(null),entry=useRef<HTMLButtonElement|null>(null);
 useEffect(()=>{onBlockingChange?.(busy||!!mode);},[busy,mode,onBlockingChange]);useEffect(()=>()=>{controller.current?.abort();onBlockingChange?.(false);},[onBlockingChange]);
 const close=()=>{setMode(null);requestAnimationFrame(()=>entry.current?.isConnected&&entry.current.focus({preventScroll:true}));};
 const importTools=<>
  <div><button ref={entry} type='button' disabled={busy||blocked||!onCommit} onClick={()=>input.current?.click()}>{fromSelection?'从另一作品导入选区配方':presetTarget?'取用另一作品的原生组合包':'导入内部组合包'}</button>
   <input ref={input} hidden aria-label={fromSelection?'选择选区配方包文件':presetTarget?'选择取用的原生组合包':'选择内部组合包文件'} type='file' accept='.worldnative.zip,.zip,application/zip' disabled={busy||blocked||!onCommit} onChange={event=>{
    const file=event.target.files?.[0];event.target.value='';if(!file)return;
    const task=new AbortController();controller.current=task;setBusy(true);setMessage('正在读取内部组合包…');
    void readAssetFile(file,{maxBytes:NATIVE_GROUP_BUNDLE_MAX_BYTES,signal:task.signal}).then(bytes=>readNativeGroupBundle(bytes,task.signal)).then(bundle=>{setMode(bundle);setMessage('');})
     .catch(error=>setMessage(task.signal.aborted?'读取已停止，工程未改变。':(error as Error).message)).finally(()=>{if(controller.current===task)controller.current=null;setBusy(false);});
   }}/></div>
  {blocked&&<small>应用或放弃当前外观修改后，可导入组合包。</small>}
  {message&&<p role='status'>{message}</p>}
  {busy&&<button type='button' onClick={()=>controller.current?.abort()}>停止读取组合包</button>}
 </>;
 const exportEntry=useRef<HTMLButtonElement>(null);
 const exportButton=<button ref={exportEntry} type='button' disabled={!groups.length||busy} onClick={()=>setMode('export')}>{fromSelection?'导出选区配方包':'导出内部组合包'}</button>;
 return <section className='native-group-bundle-tools' aria-label='独立内部组合包'>
  {fromSelection?<div className='native-selection-transfer-actions'>{exportButton}{importTools}</div>:presetTarget?importTools:<details>
   <summary>内部组合包 · 跨作品复用</summary><p>带走组合及所需素材和变量引用，导入时对应到目标作品。</p>
   {exportButton}{importTools}
  </details>}
  {mode==='export'&&<NativeGroupExportDialog project={project} groups={groups} reader={reader} initialGroupId={initialGroupId} onClose={()=>{setMode(null);requestAnimationFrame(()=>exportEntry.current?.focus({preventScroll:true}));}}/>}
  {mode&&mode!=='export'&&onCommit&&<NativeGroupImportDialog bundle={mode} project={project} reader={reader} objects={objects} surface={surface} initialIds={initialIds} device={device} presetTarget={presetTarget} fromSelection={fromSelection} initialGroupId={initialGroupId} initialViewport={getInitialViewport?.()??initialViewport} rememberedRange={rememberedRange} onRememberRange={onRememberRange} onCommit={onCommit} onClose={close} onDone={plan=>{onImported(plan);setMessage(plan.purpose==='update'?`已局部更新「${plan.group.name}」，请保存工程。`:`“${plan.group.name}”已${plan.purpose==='apply'?'存入组合库并取用到当前页':'存入组合库'}，请保存工程。`);close();}}/>}
 </section>;
}
export function NativeGroupExportDialog({project,groups,reader,initialGroupId,onClose}:{project:CanonicalProject;groups:readonly WebNativeObjectGroup[];reader:AssetLibraryReader|null;initialGroupId?:string|undefined;onClose:()=>void}){
 const initialGroup=groups.find(group=>group.id===initialGroupId)??groups[0];
 const dialog=useRef<HTMLDialogElement>(null),controller=useRef<AbortController|null>(null),[id,setId]=useState(initialGroup?.id??''),[name,setName]=useState(initialGroup?.name??''),[credits,setCredits]=useState(''),[privateSources,setPrivateSources]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const selected=groups.find(row=>row.id===id);let assets:ReturnType<typeof nativeGroupBundleAssets>=[],error='';try{if(!selected)throw Error('请选择一个组合。');assets=nativeGroupBundleAssets(project,{...selected,name:name.trim()});nativeGroupVariableReferences(selected);}catch(e){error=(e as Error).message;}
 useEffect(()=>{dialog.current?.showModal();return()=>controller.current?.abort();},[]);
 useEffect(()=>{if(!selected)return;try{const refs=new Set(nativeGroupBundleAssets(project,selected).map(row=>row.assetId));setCredits(readWebAssetSources(project).records.filter(row=>refs.has(row.assetId)).map(row=>row.credit).filter(Boolean).join('\n'));}catch{setCredits('');}},[id,project]);
 return <dialog ref={dialog} className='native-group-file-dialog' aria-label='导出内部组合包' onCancel={event=>{event.preventDefault();event.stopPropagation();busy?controller.current?.abort():onClose();}}><header><h3>把一个完整组合带到另一部作品</h3><p>携带成员、逐字段取用范围、双端显示配置、状态文案、字体和图片；不携带剧情、变量初始值或原生动作。</p></header><div className='native-group-file-export'><fieldset disabled={busy}><label>选择组合<select aria-label='导出哪个内部组合' value={id} onChange={event=>{setId(event.target.value);setName(groups.find(row=>row.id===event.target.value)?.name??'');setMessage('');}}>{groups.map(row=><option key={row.id} value={row.id}>{row.name} · {row.members.length}个成员</option>)}</select></label><label>包内组合名称<input aria-label='内部组合包名称' maxLength={80} value={name} onChange={event=>setName(event.target.value)}/></label><ul>{assets.map(row=><li key={row.assetId}>{row.displayName} · {row.kind==='font'?'字体':'图片'} · {(row.source.byteLength/1024).toFixed(1)} KB</li>)}</ul>{!assets.length&&<p>此组合没有独立素材文件。</p>}<label>公开署名与许可<textarea aria-label='内部组合包公开署名' rows={4} maxLength={12000} value={credits} onChange={event=>setCredits(event.target.value)}/></label><details><summary>附带来源记录</summary><label><input type='checkbox' checked={privateSources} onChange={event=>setPrivateSources(event.target.checked)}/>附带内部来源记录</label><small>默认只携带公开署名；内部依据和审核信息由作者选择是否附带。</small></details></fieldset>{error&&<p role='alert'>{error}</p>}{message&&<p role='status'>{message}</p>}</div><footer><button type='button' onClick={()=>busy?controller.current?.abort():onClose()}>{busy?'停止打包':'关闭组合包导出'}</button><button type='button' disabled={busy||!!error} onClick={()=>{if(!selected)return;const task=new AbortController();controller.current=task;setBusy(true);setMessage('正在核对资源并打包…');void exportNativeGroupBundle(project,{...selected,name:name.trim()},reader,credits,privateSources,task.signal).then(bytes=>{const url=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:'application/zip'})),a=document.createElement('a');a.href=url;a.download=(name.replace(/[<>:"/\\|?*]/gu,'-').trim()||'内部组合')+'.worldnative.zip';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);setMessage('组合包已生成，可在另一部作品导入。');}).catch(e=>setMessage(task.signal.aborted?'打包已停止。':(e as Error).message)).finally(()=>{controller.current=null;setBusy(false);});}}>生成内部组合包</button></footer></dialog>;
}
function nativePackageParameters(member:NativeGroupBundle['group']['members'][number]) {
 const visual=Object.keys({...member.common,...member.mobile}).map(state=>LAYOUT_STATE_LABELS[state as keyof typeof LAYOUT_STATE_LABELS]);
 const content=Object.keys({...member.content?.states,...member.mobileContent?.states}).map(state=>WEB_NATIVE_CONTENT_STATES[state as keyof typeof WEB_NATIVE_CONTENT_STATES]);
 return [
  member.recipe && '指定取用 '+member.recipe.fields.length+' 项',
  (member.layout || member.mobileLayout) && '排版',
  visual.length>0 && `外观（${visual.join('、')}）`,
  (member.content || member.mobileContent) && (content.length?`文字与图标（${content.join('、')}）`:'文字与图标'),
  (member.mobile || member.mobileLayout || member.mobileContent) && '手机覆盖',
 ].filter(Boolean).join(' · ') || '跟随页面设置';
}

const appearanceChoices = Object.entries(LAYOUT_STATE_LABELS) as [WebLayoutVisualState,string][];
const semanticChoices = Object.entries(WEB_NATIVE_CONTENT_STATES) as [WebNativeContentState,string][];
function NativeStateChecklist<T extends string>({label,choices,selection,onChange}:{label:string;choices:readonly (readonly [T,string])[];selection:readonly T[]|undefined;onChange:(next:readonly T[]|undefined)=>void}){
 return <fieldset className='native-group-state-checklist'><legend>{label}</legend>
  <div className='native-group-state-actions'>
   <button type='button' disabled={selection===undefined} onClick={()=>onChange(undefined)}>全选</button>
   <button type='button' disabled={selection?.length===0} onClick={()=>onChange([])}>清空</button>
  </div>
  <div className='native-group-state-options'>
   {choices.map(([key,name])=><label key={key}><input type='checkbox' aria-label={label+'：'+name}
    checked={selection?.includes(key)??true}
    onChange={event=>{
     const next=choices.filter(([id])=>id===key?event.target.checked:selection?.includes(id)??true).map(([id])=>id);
     onChange(next.length===choices.length?undefined:next);
    }}/>{name}</label>)}
  </div>
 </fieldset>;
}

const contentStatesFor=(target?:WebNativeObjectDescriptor)=>semanticChoices.filter(([key])=>Object.hasOwn(target?.contentSources??{},key));

export function NativeGroupTakeFields({take,target,onChange,labelPrefix='导入组合',allowReplace=true}:{
 take:NativeStyleOptions;target?:WebNativeObjectDescriptor|undefined;onChange:(take:NativeStyleOptions)=>void;labelPrefix?:string;allowReplace?:boolean;
}){
 const stateChoices=contentStatesFor(target);
 const contentChoices:readonly (readonly [WebNativeContentScope,string])[]=[['base','通用内容'],...stateChoices];
 return <>
  <label>取用内容<select aria-label={labelPrefix+'取用内容'} value={take.content} onChange={event=>onChange({...take,content:event.target.value as typeof take.content})}>
   <option value='all'>外观、排版与内容</option><option value='appearance'>只取外观</option><option value='layout'>只取排版</option><option value='content'>只取内容</option>
  </select></label>
  {target&&target.part!=='text'&&(take.content==='appearance'||take.content==='all')&&
   <NativeStateChecklist label='外观状态' choices={appearanceChoices} selection={take.appearanceStates} onChange={appearanceStates=>onChange({...take,appearanceStates})}/>}
  {stateChoices.length>0&&(take.content==='content'||take.content==='all')&&
   <NativeStateChecklist label='文字与图标状态' choices={contentChoices} selection={take.contentScopes} onChange={contentScopes=>onChange({...take,contentScopes})}/>}
  {nativeGroupTakeHasEmptyStates(take)&&<p role='status'>至少勾选一个要取用的状态。</p>}
  <label>取用设备<select aria-label={labelPrefix+'取用设备'} value={take.devices} onChange={event=>onChange({...take,devices:event.target.value as typeof take.devices})}>
   <option value='both'>共用与手机一起取用</option><option value='current'>仅当前预览设备</option>
  </select></label>
  <label><input type='checkbox' checked={take.protect??false} onChange={event=>onChange({...take,protect:event.target.checked})}/>保留目标已有独立字段</label>
  {allowReplace&&<label><input type='checkbox' checked={take.replace} onChange={event=>onChange({...take,replace:event.target.checked})}/>整套取用的成员恢复未设置字段的继承</label>}
 </>;
}

export function NativeGroupTakePreview({before,after,take,target,reader,surface,initialViewport,initialVisualState,initialContentState,editingState,onViewChange,onPreviewDevice,busy=false,labelPrefix='组合包'}:{
 before:CanonicalProject;after:CanonicalProject;take:NativeStyleOptions;target?:WebNativeObjectDescriptor|undefined;
 reader:AssetLibraryReader|null;surface:WebNativeRegionSurface;initialViewport?:WebLayoutViewportSize|undefined;
 initialVisualState?:WebLayoutVisualState|undefined;initialContentState?:WebNativeContentState|'live'|undefined;onViewChange?:((view:NativePresetView)=>void)|undefined;
 editingState?:{state:WebLayoutVisualState;contentScope:WebNativeContentScope}|undefined;
 onPreviewDevice:(next:NativeStyleOptions['device'])=>void;busy?:boolean;labelPrefix?:string;
}){
 const [compare,setCompare]=useState('after'),[tryContent,setTryContent]=useState(initialContentState),[tryAppearance,setTryAppearance]=useState(initialVisualState);
 useEffect(()=>{
  if(editingState){
   setTryAppearance(editingState.state);
   setTryContent(editingState.contentScope==='base'?'live':editingState.contentScope);
  }
 },[editingState?.state,editingState?.contentScope]);
 const stateChoices=contentStatesFor(target);
 const usesAppearance=take.content==='appearance'||take.content==='all',usesContent=take.content==='content'||take.content==='all';
 const semanticPreview=tryContent&&(tryContent==='live'||stateChoices.some(([key])=>key===tryContent))?tryContent:stateChoices.find(([key])=>take.contentScopes?.includes(key))?.[0]??'live';
 const visualPreview=tryAppearance ?? take.appearanceStates?.[0] ?? 'normal';
 useEffect(()=>onViewChange?.({visual:visualPreview,content:semanticPreview}),[onViewChange,visualPreview,semanticPreview]);
 const visibleProject=compare==='before'?before:after,page=target?readWebPlayerAppearance(visibleProject)?.skin?.layout?.[surface]:undefined;
 const contentPreview=target && usesContent && semanticPreview!=='live'?{id:target.id,state:semanticPreview}:undefined;
 return <>
  <div className='native-group-preview-controls'><label>比较画面<select aria-label={labelPrefix+'比较画面'} value={compare} disabled={busy} onChange={event=>setCompare(event.target.value)}>
   <option value='after'>{editingState?'本次成员草稿':'取用候选'}</option><option value='before'>当前作品原画面</option>
  </select></label>
  {target&&<div className='native-group-state-preview'>
   {usesAppearance&&target.part!=='text'&&<label>试看外观状态<select aria-label={labelPrefix+'试看外观状态'} disabled={busy} value={visualPreview}
    onChange={event=>setTryAppearance(event.target.value as WebLayoutVisualState)}>{appearanceChoices.map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>}
   {usesContent&&stateChoices.length>0&&<label>试看文字与图标状态<select aria-label={labelPrefix+'试看内容状态'} disabled={busy} value={semanticPreview}
    onChange={event=>setTryContent(event.target.value as typeof semanticPreview)}><option value='live'>当前页面状态</option>{stateChoices.map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>}
  </div>}</div>
  <PlayerSkinPreview initialViewport={initialViewport} viewportComparison={!!target} project={visibleProject} reader={reader} surface={surface} setSurface={()=>{}} previewDevice={take.device}
   onViewportChange={onViewChange?viewport=>onViewChange({viewport}):undefined}
   onPreviewDevice={busy?()=>{}:onPreviewDevice} nativeContentPreview={contentPreview}
   componentState={target&&usesAppearance&&visualPreview!=='normal'?{componentId:'native_object:'+target.id,state:visualPreview}:undefined}
   layoutEditor={target&&page?.enabled?{surface,page,selection:'native_object:'+target.id,device:take.device,visualState:usesAppearance?visualPreview:'normal',selectionOnly:true,onSelect:()=>{},onDevice:()=>{},onChange:()=>{}}:undefined}
   fitHeight fixedSurface hideStateExperiment hideObjectPicker allowStop/>
 </>;
}

export function NativeGroupImportDialog({bundle,project,reader,objects,surface,initialIds,device,presetTarget,fromSelection=false,initialGroupId,initialViewport,rememberedRange,onRememberRange,onCommit,onClose,onDone}:{bundle:NativeGroupBundle;project:CanonicalProject;reader:AssetLibraryReader|null;objects:readonly WebNativeObjectDescriptor[];surface:WebNativeRegionSurface;initialIds:readonly string[];device:'desktop'|'mobile';presetTarget?:WebNativeObjectDescriptor|undefined;fromSelection?:boolean;initialGroupId?:string|undefined;initialViewport?:WebLayoutViewportSize|undefined;onCommit:CommitSkinImport;onClose:()=>void;onDone:(plan:NativeGroupImportPlan)=>void}&NativeGroupRangeMemory){
 const sources=presetTarget?nativeGroupMemberSources(bundle.group,presetTarget):[];
 const dialog=useRef<HTMLDialogElement>(null),controller=useRef<AbortController|null>(null);
 const assetReview=useRef<HTMLDetailsElement>(null),variableReview=useRef<HTMLDetailsElement>(null),memberReview=useRef<HTMLDetailsElement>(null);
 const versionFields=useRef<HTMLDivElement>(null);
 const previewView=useRef<NativePresetView>({viewport:initialViewport});
 const compatibleMembers=bundle.group.members.filter(member=>objects.some(object=>compatibleNativeStyle(member.part,object.part)));
 const [choices,setChoices]=useState(()=>defaultSkinChoices(bundle,project)),[plan,setPlan]=useState<NativeGroupImportPlan|null>(null),[busy,setBusy]=useState(false);
 const [message,setMessage]=useState('先核对组合内容、变量和素材，再检查候选。');
 const [narrowPanel,setNarrowPanel]=useState<LayoutPresetPanel>('parameters'),[focusMember,setFocusMember]=useState('');
 const library=readWebPlayerAppearance(project)?.skin?.screens?.objectGroups??[];
 const scope=initialIds.length?initialIds:objects.map(row=>row.id);
 const [versionMode,setVersionMode]=useState(false);
 const [originalId,setOriginalId]=useState(()=>library.find(group=>group.id===initialGroupId)?.id
  ??library.find(group=>group.name===bundle.group.name)?.id??library[0]?.id??'');
 const original=library.find(group=>group.id===originalId);
 const suggestedA=original?suggestNativeGroupMapping(original,objects,scope):{};
 const suggestedB=suggestNativeGroupMapping(bundle.group,objects,scope);
 type VersionSide={mapping:NativeGroupImportOptions['mapping'];members:readonly string[]};
 const [configuredA,setConfiguredA]=useState<VersionSide>();
 const [configuredB,setConfiguredB]=useState<VersionSide>();
 const sideA=configuredA??{mapping:suggestedA,members:Object.keys(suggestedA)};
 const sideB=configuredB??{mapping:suggestedB,members:Object.keys(suggestedB)};
 const [version,setVersion]=useState<NativeGroupVersionCheck>();
 const [showVersionSetup,setShowVersionSetup]=useState(false);
 const [selectedFields,setSelectedFields]=useState<readonly string[]>([]);
 const [previewMerged,setPreviewMerged]=useState(true);
 const [versionFocus,setVersionFocus]=useState('');
 const [focusRequest,setFocusRequest]=useState(0);
 const selectingVersionFields=!!version&&!showVersionSetup;
 const versionDraft=useMemo(()=>{
  if(!version||!selectedFields.length)return undefined;
  try{return {...version.draft(selectedFields),error:''};}
  catch(error){return {update:null,affected:[],error:(error as Error).message};}
 },[version,selectedFields]);
 const versionTargets=version?objects.filter(object=>[sideA,sideB].some(side=>
  side.members.some(key=>side.mapping[key]===object.id))):[];
 const versionTarget=versionTargets.find(row=>row.id===versionFocus)??versionTargets[0];
 const [options,setOptions]=useState<NativeGroupImportOptions>(()=>{
  const member=presetTarget?suggestedNativeGroupMember(sources,presetTarget):undefined;
  const single=presetTarget && member;
  return {
   name:nativeGroupCopyName(bundle.group,readWebPlayerAppearance(project)?.skin?.screens?.objectGroups??[]),sameName:'copy',
   purpose:single||fromSelection&&compatibleMembers.length?'apply':'library',surface,variables:{},
   mapping:presetTarget?(single?{[member.key]:presetTarget.id}:{}):suggestNativeGroupMapping(bundle.group,objects,initialIds.length?initialIds:objects.map(row=>row.id)),
   members:presetTarget?(member?[member.key]:[]):(fromSelection?compatibleMembers:bundle.group.members).map(row=>row.key),
   take:{content:presetTarget&&!member?.recipe?'appearance':'all',contentScope:'all',devices:'both',device,state:'all',replace:false,protect:false,
    ...(presetTarget && rememberedRange),},
  };
 });
 useNativeGroupModal(dialog,'导入内部组合名称');
 useEffect(()=>()=>controller.current?.abort(),[]);
 const invalidate=()=>{setPlan(null);setVersion(undefined);setSelectedFields([]);setPreviewMerged(true);setMessage('选择已变化，请重新检查候选。');},edit=(patch:Partial<NativeGroupImportOptions>)=>{setOptions(current=>({...current,...patch}));invalidate();},choice=(id:string,value:SkinAssetChoice|undefined)=>{setChoices(current=>{const next={...current};if(value)next[id]=value;else delete next[id];return next;});invalidate();};
 const mappingError=nativeGroupVariableChoiceError(bundle.variableReferences,project.variables.variables,options.variables),duplicates=readWebPlayerAppearance(project)?.skin?.screens?.objectGroups?.some(row=>row.name.toLocaleLowerCase()===options.name.trim().toLocaleLowerCase());
 const missingAssets=bundle.assets.filter(asset=>!choices[asset.assetId]).length;
 const needsSource=!!presetTarget && options.purpose==='apply' && !options.members.length;
 const {take}=options;
 const focusedChange=plan?.memberChanges.find(row=>row.key===focusMember)??plan?.memberChanges.find(row=>row.fields.length)??plan?.memberChanges[0];
 const previewTarget=presetTarget??objects.find(row=>row.id===options.mapping[focusedChange?.key??'']);
 const activeMembers=bundle.group.members.filter(member=>options.members.includes(member.key));
 const activeTargets=activeMembers.map(member=>options.mapping[member.key]).filter(Boolean);
 const missingTargets=activeMembers.length-activeTargets.length;
 const conflictingTargets=new Set(activeTargets).size!==activeTargets.length;
 const targetError=fromSelection&&options.purpose==='apply'
  ?!activeMembers.length?'请启用至少一个成员，或选择只存入组合库。'
   :conflictingTargets?'每个启用的成员需要不同的目标对象。'
   :missingTargets?`还有 ${missingTargets} 个启用成员需要对应目标或跳过。`:''
  :'';
 const showReview=(review:HTMLDetailsElement|null)=>{
  if(!review)return;
  if(version)setShowVersionSetup(true);
  setNarrowPanel('parameters');
  review.open=true;
  requestAnimationFrame(()=>{
   review.querySelector('summary')?.focus({preventScroll:true});
   review.scrollIntoView?.({block:'start'});
  });
 };
 const showVersionFields=()=>{
  setShowVersionSetup(false);
  setNarrowPanel('parameters');
  requestAnimationFrame(()=>versionFields.current?.focus());
 };
 const setExcluded=(key:string,fields:readonly string[])=>edit({excludedFields:{...options.excludedFields,[key]:fields}});
 const missingStates=nativeGroupTakeHasEmptyStates(take);
 const targetsA=sideA.members.map(key=>sideA.mapping[key]);
 const targetsB=sideB.members.map(key=>sideB.mapping[key]);
 const versionMappingError=!original?'请先选择库内配方 A。'
  :[targetsA,targetsB].some(targets=>!targets.length||targets.some(target=>!target))?'两版各需启用至少一个成员，并为启用成员指定目标。'
  :[targetsA,targetsB].some(targets=>new Set(targets).size!==targets.length)?'同一版内，每个启用成员需要不同的目标。'
  :!targetsA.some(target=>targetsB.includes(target))?'请让两版至少有一对成员对应到同一个页面对象。':'';
 const changeDevice=(next:typeof take.device)=>{
  if(next===take.device)return;
  setOptions(current=>({...current,take:{...current.take,device:next}}));
  if(take.devices==='current')invalidate();
 };
 const versionMappingPanel=(group:WebNativeObjectGroup,side:VersionSide,setSide:(side:VersionSide|undefined)=>void,label:string,initialOpen:boolean)=>
  <NativeGroupMappingFields group={group} objects={objects} mapping={side.mapping} active={side.members} excluded={{}}
   summary={label} initialOpen={initialOpen}
   onEnable={members=>{setSide({...side,members});invalidate();}}
   onMap={(key,id)=>{
    const mapping={...side.mapping,[key]:id};
    const parents=new Map(group.members.map(member=>[member.key,member.parentKey]));
    for(const member of group.members){
     let parent=member.parentKey;
     while(parent&&parent!==key)parent=parents.get(parent);
     if(parent===key)mapping[member.key]='';
    }
    setSide({...side,mapping});invalidate();
   }}
   onReset={()=>{setSide(undefined);invalidate();}}/>;
 const run=async(commit:boolean)=>{
  const pending=versionMode?versionDraft?.update:plan;
  if(busy || commit&&!pending)return;
  const task=new AbortController();
  controller.current=task;
  setBusy(true);
  try{
   if(commit && pending){
    setMessage('正在保存组合与所需素材…');
    await onCommit(pending,task.signal);
    if(presetTarget && pending.purpose==='apply')onRememberRange?.(nativeGroupRange(take));
    onDone(pending);
    return;
   }
   if(versionMode){
    setMessage('正在核对资源并准备两版对照…');
    const checked=await prepareNativeGroupVersion(bundle,project,choices,reader,objects,
     {originalId,surface,variables:options.variables,original:sideA,incoming:sideB},task.signal);
    setVersion(checked);
    setVersionFocus(checked.review.find(row=>row.fields.length)?.targetId??checked.review[0]?.targetId??'');
    if(assetReview.current)assetReview.current.open=false;
    if(variableReview.current)variableReview.current.open=false;
    if(memberReview.current)memberReview.current.open=false;
    showVersionFields();
    setMessage(checked.review.some(row=>row.fields.length)?'对照已就绪。勾选要合入 A 的字段。':'已对应的成员没有可合入的字段差异。');
    return;
   }
   setPlan(null);
   setMessage('正在核对资源并准备候选…');
   const next=await prepareNativeGroupImport(bundle,project,choices,reader,objects,options,task.signal);
   setPlan(next);
   setNarrowPanel('preview');
   setMessage(`检查通过：${next.inputs.length}份新增素材，${next.mappedMembers}个已对应成员，${next.changedObjects}个对象有差异。${options.purpose==='library'?'只保存组合库，页面取用仅用于试看。':'将保存组合并取用到当前页。'}`);
  }catch(e){
   setPlan(null);
   setVersion(undefined);
   setSelectedFields([]);
   if(versionMode)setNarrowPanel('parameters');
   setMessage(task.signal.aborted?'操作已停止，未完成的提交不算成功。':(e as Error).message);
  }finally{
   if(controller.current===task)controller.current=null;
   setBusy(false);
  }
 };
 return <dialog ref={dialog} className='native-group-file-dialog' data-narrow-panel={narrowPanel} data-version-import={versionMode||undefined} aria-label='导入内部组合包' onCancel={event=>{event.preventDefault();event.stopPropagation();busy?controller.current?.abort():onClose();}}><header className={fromSelection?'native-selection-import-heading':undefined}><div><h3>{versionMode?'用配方包局部更新库内配方':`带入“${bundle.group.name}”`}</h3><p>{versionMode&&original?`A · ${original.name}　←　B · ${bundle.group.name}`:`${bundle.group.members.length} 个成员 · ${bundle.assets.length} 份素材 · ${bundle.variableReferences.length} 个变量引用 · ${WEB_LAYOUT_SURFACE_LABELS[bundle.group.surface]} → ${WEB_LAYOUT_SURFACE_LABELS[surface]}`}</p></div>
   {fromSelection&&<div className='native-selection-import-review' role='group' aria-label='选区配方导入核对'>
   {!!bundle.assets.length&&<button type='button' disabled={busy} data-pending={missingAssets>0||undefined} onClick={()=>showReview(assetReview.current)}>素材 · {missingAssets?missingAssets+'项待对应':bundle.assets.length+'项已选'}</button>}
   {!!bundle.variableReferences.length&&<button type='button' disabled={busy} data-pending={!!mappingError||undefined} onClick={()=>showReview(variableReview.current)}>变量 · {mappingError?'待确认':bundle.variableReferences.length+'项已确认'}</button>}
   <button type='button' disabled={busy} data-pending={!!(versionMode?versionMappingError:targetError)||undefined} onClick={()=>showReview(memberReview.current)}>{versionMode?'对象 · 两版对应':`对象 · ${activeTargets.length}/${activeMembers.length} 已对应`}</button>
  </div>}
 </header><LayoutPresetNarrowSwitch panel={narrowPanel} onChange={setNarrowPanel}/><div className='native-group-file-body'><fieldset className='native-group-file-settings' disabled={busy}><legend>{selectingVersionFields?'合入范围':'对应与用途'}</legend>
  <div className='native-group-import-setup' hidden={selectingVersionFields}>
  {version&&<button type='button' onClick={showVersionFields}>返回字段选择</button>}
  <label>导入用途<select aria-label='内部组合包导入用途' value={versionMode?'update':options.purpose} onChange={event=>{
   const value=event.target.value;
   setVersionMode(value==='update');
   if(value==='update')invalidate();
   else edit({purpose:value==='apply'?'apply':'library'});
  }}><option value='library'>只存入组合库，稍后取用</option><option value='apply' disabled={presetTarget?!sources.length:fromSelection&&!compatibleMembers.length}>{presetTarget?'存入组合库并取用到所选对象':fromSelection?'存入组合库并取用到当前选区':'存入组合库并取用到当前页'}</option>
  {fromSelection&&!!library.length&&!!compatibleMembers.length&&<option value='update'>局部更新已有配方</option>}</select></label>
  {versionMode?<label>要更新的配方 A<select aria-label='要更新的库内配方' value={originalId} onChange={event=>{
   setOriginalId(event.target.value);setConfiguredA(undefined);invalidate();
  }}>{library.map(group=><option key={group.id} value={group.id}>{group.name}</option>)}</select></label>
  :<><label>存入名称<input aria-label='导入内部组合名称' maxLength={80} value={options.name} onChange={event=>edit({name:event.target.value})}/></label>
  {duplicates&&<label>同名处理<select aria-label='内部组合包同名处理' value={options.sameName} onChange={event=>edit({sameName:event.target.value as 'copy'|'replace'})}><option value='copy'>保留已有组合，请改用新名称</option><option value='replace'>替换库内同名组合，已有页面实例保留</option></select></label>}</>}
  <details className='native-group-package-contents' open={!fromSelection&&bundle.group.members.length<=4}><summary>包内参数 · {bundle.group.members.length}个成员</summary>
   <ul>{bundle.group.members.map(member=><li key={member.key}><strong>{member.label} · {WEB_NATIVE_PART_LABELS[member.part]}</strong><small>{nativePackageParameters(member)}</small></li>)}</ul>
   {presetTarget&&<p>取用目标为「{presetTarget.label}」。{sources.length?'可自行选择取用范围。':'包内没有兼容成员，可先存入组合库。'}</p>}
  </details>
  {presetTarget&&<p>完整组合会存入库，变量和素材也要为其他成员对应。当前页只采用你选中的范围。</p>}
  {!!bundle.variableReferences.length&&<details ref={variableReview} open={!fromSelection}><summary>变量对应 · 逐项确认</summary><p>不会按来源ID直接复用目标变量，不复制初始值。可选择同类型变量或使用回退。只取指定字段时，保留文字来源或原文的选择仍然有效。</p>{bundle.variableReferences.map(ref=><label key={ref.id}>{ref.name} · {LAYOUT_VARIABLE_TYPE_LABELS[ref.type]}<select aria-label={'组合变量对应：'+ref.name} value={options.variables[ref.id]??''} onChange={event=>edit({variables:{...options.variables,[ref.id]:event.target.value}})}><option value=''>请选择目标变量或回退文字</option>{project.variables.variables.filter(row=>row.type===ref.type).map(row=><option key={String(row.id)} value={String(row.id)}>{String(row.name??row.id)}</option>)}<option value='@fallback'>使用回退文字，不绑定目标变量</option></select></label>)}</details>}{mappingError&&<p role='status'>{mappingError}</p>}
  <details ref={assetReview} open={!fromSelection&&!!bundle.assets.length}><summary>图片与字体对应 · {bundle.assets.length}{missingAssets>0&&' · '+missingAssets+'项待对应'}</summary>{bundle.assets.map(asset=>{const selected=choices[asset.assetId],candidates=skinAssetCandidates(project,asset),value=selected?.mode==='existing'?'existing:'+selected.assetId:selected?.mode??'';return <section key={asset.assetId}><strong>{asset.displayName} · {asset.kind==='font'?'字体':'图片'}</strong><small>{skinAssetChoiceStatus(asset,selected,candidates)}</small><label>对应方式<select aria-label={'内部组合素材：'+asset.displayName} value={value} onChange={event=>choice(asset.assetId,event.target.value.startsWith('existing:')?{mode:'existing',assetId:event.target.value.slice(9)}:event.target.value?{mode:event.target.value as 'package'|'fallback'}:undefined)}><option value=''>请选择素材或回退</option>{bundle.blobs.has(asset.source.digest)&&<option value='package'>使用包内文件</option>}{candidates.map(row=><option key={String(row.assetId??row.id)} value={'existing:'+String(row.assetId??row.id)}>已有：{String(row.displayName??row.assetId)}</option>)}{selected?.mode==='file'&&<option value='file'>替代文件：{selected.name}</option>}<option value='fallback'>{asset.kind==='font'?'使用系统黑体':'不使用这张图片'}</option></select></label>{!bundle.blobs.has(asset.source.digest)&&<small>包内文件缺失，请补齐、替换或明确使用回退。</small>}<label>补齐或替代文件<input type='file' aria-label={'替代内部组合素材：'+asset.displayName} accept={asset.kind==='font'?'.woff,.woff2,.ttf,.otf':'.png,.jpg,.jpeg,.webp'} onChange={event=>{const file=event.target.files?.[0];event.target.value='';if(!file)return;const task=new AbortController();controller.current=task;setBusy(true);setPlan(null);void readAssetFile(file,{maxBytes:(asset.kind==='font'?32:8)*1024*1024,signal:task.signal}).then(bytes=>choice(asset.assetId,{mode:'file',bytes,mimeType:file.type||'application/octet-stream',name:file.name})).catch(e=>setMessage((e as Error).message)).finally(()=>{if(controller.current===task)controller.current=null;setBusy(false);});}}/></label></section>;})}{!bundle.assets.length&&<p>此组合没有独立素材文件。</p>}</details>
  {versionMode?<details ref={memberReview} open={!version}><summary>两版成员对应</summary>
   <p>为 A 和 B 指定同一个页面对象，才能对照这对成员的字段。</p>
   {versionMappingError&&<p role='status'>{versionMappingError}</p>}
   {original&&versionMappingPanel(original,sideA,setConfiguredA,'A · 库内配方',false)}
   {versionMappingPanel(bundle.group,sideB,setConfiguredB,'B · 导入配方',true)}
  </details>:<details ref={memberReview} open={!!presetTarget||fromSelection}><summary>成员对应与局部取用</summary>
   {fromSelection?<p>{objects.length?objects.length+' 个目标对象来自当前选区。勾选要采用的成员与字段。':'当前选区没有目标，可以先存入组合库。'}</p>:<p>采用后保留目标对象的身份、游戏动作与父子关系。组合库保存完整成员。</p>}
   {targetError&&<p role='status'>{targetError}</p>}
   {presetTarget&&rememberedRange&&<p>已沿用同类对象上次确认的取用范围，可在本次调整。</p>}
   {presetTarget?<label>来源成员<select aria-label='取用的来源成员' value={options.members[0]??''} onChange={event=>{
    const key=event.target.value;
    const member=sources.find(row=>row.key===key);
    edit({members:key?[key]:[],mapping:key?{[key]:presetTarget.id}:{},...(member?.recipe&&!rememberedRange?{take:{...take,content:'all'}}:{})});
   }}><option value=''>请选择兼容成员</option>{sources.map(member=><option key={member.key} value={member.key}>{member.label}</option>)}</select></label>:<>
   {bundle.group.members.map(member=><section key={member.key}><label><input type='checkbox' aria-label={'导入启用成员：'+member.label} disabled={fromSelection&&!compatibleMembers.includes(member)} checked={options.members.includes(member.key)} onChange={event=>edit({members:event.target.checked?[...options.members,member.key]:options.members.filter(key=>key!==member.key)})}/>{member.label} · {WEB_NATIVE_PART_LABELS[member.part]}</label>{fromSelection&&<small>对应角色 {member.role}{member.parentKey?' · 属于 '+bundle.group.members.find(row=>row.key===member.parentKey)?.label:''}</small>}<select aria-label={'导入成员对应：'+member.label} disabled={fromSelection&&!options.members.includes(member.key)} value={options.mapping[member.key]??''} onChange={event=>edit({mapping:{...options.mapping,[member.key]:event.target.value}})}><option value=''>未对应目标</option>{objects.filter(row=>compatibleNativeStyle(member.part,row.part)).map(row=><option key={row.id} value={row.id}>{row.label}</option>)}</select>
   {options.members.includes(member.key)&&<NativeGroupMemberFieldTake member={member} excluded={options.excludedFields?.[member.key]} onChange={fields=>setExcluded(member.key,fields)}/>}
   </section>)}<button type='button' onClick={()=>edit({mapping:suggestNativeGroupMapping(bundle.group,objects,initialIds.length?initialIds:objects.map(row=>row.id))})}>重新建议导入成员对应</button></>}
   {presetTarget&&activeMembers[0]&&<NativeGroupMemberFieldTake member={activeMembers[0]} excluded={options.excludedFields?.[activeMembers[0].key]} onChange={fields=>setExcluded(activeMembers[0]!.key,fields)}/>}
   <NativeGroupTakeFields take={take} target={presetTarget} onChange={take=>edit({take})} allowReplace={!activeMembers.length||activeMembers.some(member=>!member.recipe)}/>
  </details>}
  <details><summary>随包署名与来源</summary><pre>{bundle.publicCredits||'没有额外公开署名。'}</pre><small>{bundle.records.length}条来源记录，新增记录保留待复核。</small></details>
  </div>
  {selectingVersionFields&&<div className='native-group-import-setup' ref={versionFields} tabIndex={-1}>
   <button type='button' onClick={()=>setShowVersionSetup(true)}>查看导入对应</button>
   <NativeGroupVersionReview members={version.review} selected={selectedFields} project={version.source.project}
   activeCount={sideA.members.length} focused={versionTarget?.id??''} affected={versionDraft?.affected??[]}
   onSelect={ids=>{setSelectedFields(ids);setPreviewMerged(true);}}
   onFocus={id=>{setVersionFocus(id);setFocusRequest(request=>request+1);setNarrowPanel('preview');}}/>
  </div>}
 </fieldset><section className='native-group-file-preview' aria-label='组合包静音候选'>
  {versionMode?version?<>
   <div className='native-group-version-preview-actions'>
    <label>对照对象<select aria-label='导入版对照对象' value={versionTarget?.id??''} onChange={event=>setVersionFocus(event.target.value)}>
     {versionTargets.map(target=><option key={target.id} value={target.id}>{target.label}</option>)}
    </select></label>
    {!!versionDraft?.update&&<button type='button' onClick={()=>setPreviewMerged(value=>!value)}>{previewMerged?'查看导入原版':'查看合入候选'}</button>}
   </div>
   {versionDraft?.error&&<p role='alert'>{versionDraft.error}</p>}
   <NativeGroupComparisonPreview original={project} surface={surface} reader={version.reader} target={versionTarget} focusRequest={focusRequest}
    device={take.device} onDevice={next=>setOptions(current=>({...current,take:{...current.take,device:next}}))}
    initialViewport={previewView.current.viewport} initialVisualState={previewView.current.visual??'normal'} initialContentState={previewView.current.content}
    onViewChange={view=>{previewView.current=view;}}
    first={{name:'库内配方',project:version.before.project,summary:'更新前',
     fields:version.before.members.find(row=>sideA.mapping[row.key]===versionTarget?.id)?.fields??[]}}
    second={previewMerged&&versionDraft?.update?{name:'合入候选',project:versionDraft.update.candidateProject,
     summary:`选中 ${selectedFields.length} 个字段`,fields:versionDraft.update.memberChanges.find(row=>sideA.mapping[row.key]===versionTarget?.id)?.fields??[]}
     :{name:'导入配方',project:version.source.project,summary:'合入前的来源配置',
     fields:version.source.members.find(row=>sideB.mapping[row.key]===versionTarget?.id)?.fields??[]}}/>
  </>:<div className='native-group-preview-pending'><strong>静音对照待检查</strong><p>对应两版成员、素材和变量后，可在同一组选区对照并选择合入字段。</p></div>:plan?<>
   <p>{options.purpose==='library'?'仅试看已对应成员，确认时只存入组合库。':'确认后采用到当前页，范围以已检查的候选为准。'}</p>
   {!!plan.memberChanges.length&&<details className='native-group-package-differences'>
    <summary>核对对象与改动 · {plan.changedObjects} 个对象</summary>
    {!presetTarget&&<label>定位预览对象<select aria-label='组合包预览对象' disabled={busy} value={focusedChange?.key??''} onChange={event=>setFocusMember(event.target.value)}>
     {plan.memberChanges.map(row=><option key={row.key} value={row.key}>{row.target} · {row.fields.length} 项变化</option>)}
    </select></label>}
    {focusedChange&&<><strong>{focusedChange.source} → {focusedChange.target}</strong>
     {focusedChange.fields.length?<ul>{focusedChange.fields.map(field=><li key={field.key}>
      {field.label} · {nativeGroupPreviewFieldValue(field.before,field.key,project)} → {nativeGroupPreviewFieldValue(field.after,field.key,plan.candidateProject)}
     </li>)}</ul>:<small>所选范围与当前对象一致。</small>}</>}
   </details>}
   <NativeGroupTakePreview before={project} after={plan.candidateProject} take={take} target={previewTarget}
    reader={plan.reader??reader} surface={surface} initialViewport={previewView.current.viewport}
    initialVisualState={previewView.current.visual} initialContentState={previewView.current.content}
    onViewChange={view=>{previewView.current={...previewView.current,...view};}} onPreviewDevice={changeDevice} busy={busy}/>
  </>:<div className='native-group-preview-pending'><strong>静音预览待检查</strong><p>核对成员和素材，选择取用范围后检查候选。</p></div>}
 </section></div><p className='native-group-file-status' role='status'>{message}</p><footer>
  {versionMode&&versionDraft?.update&&<small>合入 {selectedFields.length} 个字段 · 新增 {versionDraft.update.inputs.length} 份素材</small>}
  <button type='button' onClick={()=>busy?controller.current?.abort():onClose()}>{busy?'停止当前操作':'取消内部组合导入'}</button>
  {versionMode?<>{!version&&<button type='button' data-selection-confirm disabled={busy||!!mappingError||missingAssets>0||!!versionMappingError} onClick={()=>void run(false)}>检查并对照两版配方</button>}
   {version&&<button type='button' data-selection-confirm disabled={busy||!versionDraft?.update} onClick={()=>void run(true)}>确认局部更新库内配方</button>}</>:<>
   <button type='button' disabled={busy||!!mappingError||missingAssets>0||needsSource||missingStates||!!targetError} onClick={()=>void run(false)}>检查并预览内部组合</button>
   <button type='button' data-selection-confirm={fromSelection||undefined} disabled={busy||!plan} onClick={()=>void run(true)}>确认导入内部组合</button></>}
 </footer></dialog>;
}
