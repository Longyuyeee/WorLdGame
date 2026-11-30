import {useEffect,useState} from 'react';
import {
 readWebPlayerAppearance,webLayoutViewportDevice,WEB_NATIVE_CONTENT_STATES,
 type CanonicalProject,type WebLayoutVisualState,type WebNativeContentState,type WebNativeObjectDescriptor,type WebNativeRegionSurface,
} from '@world-studio/project-domain';
import type {AssetLibraryReader} from './asset-library-card';
import {LAYOUT_STATE_LABELS} from './LayoutComponentStyleSettings';
import type {AppearanceFlowSample} from "@world-studio/player-shell";
import {PlayerSkinPreview} from './player-skin-preview';
import {PREVIEW_VIEWPORT_PRESETS,PreviewViewportControls,type PreviewViewportId,type PreviewViewportSize} from './PreviewViewportControls';
import {nativeGroupPreviewFieldValue} from './native-group-changes';
import type {NativeBatchChange} from './native-object-batch';
import type {NativePresetView} from './native-object-reuse';
import './styles/native-group-comparison.css';

export interface NativeComparisonCandidate {
 name:string;
 project:CanonicalProject|null;
 fields:NativeBatchChange['fields'];
 error?:string;
 summary?:string;
}

export function NativeGroupComparisonPreview({original,first,second,reader,surface,target,selectionIds,focusRequest=0,device,onDevice,initialViewport,initialVisualState='normal',initialContentState,onViewChange,appearanceSample}:{
 original:CanonicalProject;first:NativeComparisonCandidate;second:NativeComparisonCandidate;reader:AssetLibraryReader|null;
 surface:WebNativeRegionSurface;target?:WebNativeObjectDescriptor|undefined;device:'desktop'|'mobile';onDevice:(device:'desktop'|'mobile')=>void;
 appearanceSample?:AppearanceFlowSample|undefined;
 selectionIds?:readonly string[]|undefined;focusRequest?:number;
 initialViewport?:PreviewViewportSize|undefined;initialVisualState?:WebLayoutVisualState;initialContentState?:WebNativeContentState|'live'|undefined;
 onViewChange?:((view:NativePresetView)=>void)|undefined;
}){
 const [selectedPane,setSelectedPane]=useState<'A'|'B'>('A'),[baseline,setBaseline]=useState(false),[replay,setReplay]=useState(0);
 const [visual,setVisual]=useState(initialVisualState),[semantic,setSemantic]=useState<WebNativeContentState|'live'>(initialContentState??'live');
 const [viewportId,setViewportId]=useState<PreviewViewportId>(initialViewport?'custom':'follow'),[custom,setCustom]=useState(initialViewport);
 const follow=device==='mobile'?{width:390,height:740}:{width:960,height:620};
 const size=(viewportId==='custom'?custom:PREVIEW_VIEWPORT_PRESETS.find(row=>row.id===viewportId))??follow;
 const ruleDevice=webLayoutViewportDevice(size.width,size.height);
 useEffect(()=>{if(device!==ruleDevice)onDevice(ruleDevice);},[device,ruleDevice,onDevice]);
 const contentStates=(Object.entries(WEB_NATIVE_CONTENT_STATES) as [WebNativeContentState,string][]).filter(([key])=>Object.hasOwn(target?.contentSources??{},key));
 const shownSemantic=contentStates.some(([key])=>key===semantic)?semantic:'live';
 useEffect(()=>onViewChange?.({viewport:{width:size.width,height:size.height},visual,content:shownSemantic}),[onViewChange,size.width,size.height,visual,shownSemantic]);
 const nativeContentPreview=target&&shownSemantic!=='live'?{id:target.id,state:shownSemantic}:undefined;
 const panes=[['A',first],['B',second]] as const;
 return <section className='native-group-comparison' data-narrow-candidate={selectedPane} aria-label='原生组合 A/B 静音对照'>
  <div className='native-group-comparison-controls'>
   <label>对照设备<select aria-label='原生对照设备' value={device} onChange={event=>{onDevice(event.target.value as typeof device);setViewportId('follow');}}>
    <option value='desktop'>桌面</option><option value='mobile'>手机</option>
   </select></label>
   {target&&target.part!=='text'&&<label>试看外观状态<select aria-label='原生对照外观状态' value={visual} onChange={event=>setVisual(event.target.value as WebLayoutVisualState)}>
    {Object.entries(LAYOUT_STATE_LABELS).map(([key,label])=><option value={key} key={key}>{label}</option>)}
   </select></label>}
   {contentStates.length>0&&<label>试看内容状态<select aria-label='原生对照内容状态' value={shownSemantic} onChange={event=>setSemantic(event.target.value as typeof semantic)}>
    <option value='live'>当前页面状态</option>{contentStates.map(([key,label])=><option value={key} key={key}>{label}</option>)}
   </select></label>}
   <button type='button' aria-pressed={baseline} onClick={()=>setBaseline(value=>!value)}>显示两侧原画面</button>
   <button type='button' onClick={()=>setReplay(value=>value+1)}>同时重播</button>
  </div>
  <PreviewViewportControls size={size} value={viewportId} device={ruleDevice} editingDevice={undefined} onSelect={setViewportId}
   onApply={next=>{setCustom(next);setViewportId('custom');}} onMatchEditingDevice={()=>{}}/>
  <div className='native-group-comparison-switch' aria-label='窄屏候选切换'>
   {panes.map(([side])=><button key={side} type='button' aria-pressed={selectedPane===side} onClick={()=>setSelectedPane(side)}>看候选 {side}</button>)}
  </div>
  <div className='native-group-comparison-panes'>
   {panes.map(([side,candidate])=>{
    const project=baseline?original:candidate.project;
    const page=project?readWebPlayerAppearance(project)?.skin?.layout?.[surface]:undefined;
    const selection=target?'native_object:'+target.id:'';
    const state=target?.part==='text'?'normal':visual;
    return <section key={side} className='native-group-comparison-pane' data-candidate={side} aria-label={'原生组合候选 '+side}>
     <header><strong>{side} · {candidate.name}</strong><small>{baseline?'目标原画面':candidate.project?candidate.summary??`${candidate.fields.length} 项参数变化`:'等待对应'}</small></header>
     {project?<PlayerSkinPreview appearanceSample={appearanceSample} project={project} reader={reader} surface={surface} setSurface={()=>{}} previewDevice={ruleDevice}
      comparisonViewport={size} replayRequest={replay} nativeContentPreview={nativeContentPreview}
      layoutEditor={target&&page?{surface,page,selection,device:ruleDevice,selectionOnly:true,onSelect:()=>{},onDevice:()=>{},onChange:()=>{},
       visualState:state,nativeBatch:{selected:selectionIds??[target.id],focused:target.id,onToggle:()=>{},focusRequest,showSelection:true}}:undefined}
      componentState={target&&state!=='normal'?{componentId:selection,state}:undefined} fixedSurface fitHeight hideStateExperiment hideObjectPicker/>
      :<p role={candidate.error?'alert':'status'}>{candidate.error||'选择兼容的组合成员后查看候选。'}</p>}
     {!baseline&&candidate.project&&candidate.fields.length>0&&<details><summary>查看 {side} 的参数变化</summary>
      <ul>{candidate.fields.map(field=><li key={field.key}>{field.label} · {nativeGroupPreviewFieldValue(field.before,field.key,original)} → {nativeGroupPreviewFieldValue(field.after,field.key,candidate.project!)}</li>)}</ul>
     </details>}
    </section>;
   })}
  </div>
 </section>;
}
