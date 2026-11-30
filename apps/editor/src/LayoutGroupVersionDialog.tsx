import {useEffect,useMemo,useRef,useState} from 'react';
import {
 webLayoutViewportDevice,WEB_LAYOUT_MOTION_PHASE_LABELS,WEB_LAYOUT_MOTION_PRESETS,
 type CanonicalProject,type WebLayoutComponentGroup,type WebLayoutMotionCue,type WebLayoutMotionPhase,
 type WebLayoutSurface,type WebLayoutViewportSize,type WebLayoutVisualState,type WebPageLayout,
} from '@world-studio/project-domain';
import type {AssetLibraryReader} from './asset-library-card';
import {layoutBatchPreviewProject} from './layout-batch-plan';
import {compareLayoutGroupVersions,layoutVersionName,suggestLayoutVersionMapping,type LayoutVersionField} from './layout-group-version';
import {nativeGroupPreviewFieldValue} from './native-group-changes';
import {LAYOUT_STATE_LABELS} from './LayoutComponentStyleSettings';
import {LayoutPresetNarrowSwitch,type LayoutPresetPanel} from './LayoutPresetNarrowSwitch';
import {PREVIEW_VIEWPORT_PRESETS,PreviewViewportControls,type PreviewViewportId} from './PreviewViewportControls';
import {PlayerSkinPreview} from './player-skin-preview';
import './styles/native-group-bundle.css';
import './styles/native-group-comparison.css';
import './styles/layout-group-version.css';

const labels={all:'全部改动',layout:'布局',appearance:'外观与状态',content:'文字与素材',motion:'动效'};
const sides=['A','B'] as const;
const desktop={width:960,height:620};
export type LayoutGroupVersionMapping=Readonly<Record<'A'|'B',Readonly<Record<string,string>>>>;
const noOverrides:LayoutGroupVersionMapping={A:{},B:{}};
function displayValue(value:unknown,field:LayoutVersionField,project:CanonicalProject):string{
 if(value===null)return field.path[0]==='mobile'?'跟随共用布局':'自动';
 if(value===undefined)return field.category==='motion'?'无动效':'继承或默认';
 const key=field.path.at(-1)!;
 if(field.path[0]==='motion'&&typeof value==='object'){
  const cue=value as WebLayoutMotionCue;
  const presets=WEB_LAYOUT_MOTION_PRESETS[key as WebLayoutMotionPhase] as Readonly<Record<string,string>>;
  return `${presets[cue.preset]} · ${cue.duration} ms${cue.delay?' · 延时 '+cue.delay+' ms':''}${cue.effects?.length?' · '+(cue.effects.length+1)+'个效果':''}`;
 }
 if(key==='assetId'||key==='imageAssetId')return nativeGroupPreviewFieldValue(value,'common.normal.imageAssetId',project);
 if(typeof value==='number'&&['gap','rowGap','paddingTop','paddingRight','paddingBottom','paddingLeft','minColumnWidth'].includes(key))return value+' px';
 const rules=Array.isArray(value)?value:typeof value==='object'&&'rules' in value&&Array.isArray(value.rules)?value.rules:undefined;
 if(rules){
  const names=rules.flatMap(row=>row&&typeof row.name==='string'?[row.name]:[]);
  return names.length?names.join('、'):`${rules.length} 条规则`;
 }
 if(typeof value==='object'&&'width' in value&&'height' in value)return `宽 ${value.width??'自动'} · 高 ${value.height??'自动'}`;
 return nativeGroupPreviewFieldValue(value,'common.normal.'+key,project);
}

export function LayoutGroupVersionDialog({page,surface,customPageId,project,reader,original,sources,initialIds,initialViewport,fromPackage=false,initialMapping,onMappingChange,onSave,onClose}:{
 page:WebPageLayout;surface:WebLayoutSurface;customPageId?:string|undefined;project:CanonicalProject;reader:AssetLibraryReader|null;
 original:WebLayoutComponentGroup;sources:readonly WebLayoutComponentGroup[];initialIds:readonly string[];
 initialViewport?:WebLayoutViewportSize|undefined;fromPackage?:boolean;
 initialMapping?:LayoutGroupVersionMapping|undefined;onMappingChange?:((mapping:LayoutGroupVersionMapping)=>void)|undefined;
 onSave:(group:WebLayoutComponentGroup,signal:AbortSignal)=>void|Promise<void>;onClose:()=>void;
}){
 const dialog=useRef<HTMLDialogElement>(null),reviewEntry=useRef<HTMLDivElement>(null);
 const saveController=useRef<AbortController|null>(null);
 const [saving,setSaving]=useState(false);
 const targets=useMemo(()=>page.components.filter(row=>!initialIds.length||initialIds.includes(row.id)),[page.components,initialIds]);
 const [sourceId,setSourceId]=useState(sources[0]?.id??'');
 const source=sources.find(row=>row.id===sourceId);
 const suggestedA=useMemo(()=>suggestLayoutVersionMapping(targets,original),[targets,original]);
 const suggestedB=useMemo(()=>source?suggestLayoutVersionMapping(targets,source):{},[targets,source]);
 const [overrides,setOverrides]=useState(initialMapping??noOverrides);
 const [review,setReview]=useState(false),[selected,setSelected]=useState<readonly string[]>([]);
 const [filter,setFilter]=useState<keyof typeof labels>('all');
 const [previewMerged,setPreviewMerged]=useState(true),[focused,setFocused]=useState('');
 const [visual,setVisual]=useState<WebLayoutVisualState>('normal');
 const [phase,setPhase]=useState<WebLayoutMotionPhase|''>('');
 const [played,setPlayed]=useState<{serial:number;phase:WebLayoutMotionPhase|''}>({serial:0,phase:''});
 const [panel,setPanel]=useState<LayoutPresetPanel>('parameters'),[pane,setPane]=useState<'A'|'B'>('B');
 const [viewportId,setViewportId]=useState<PreviewViewportId>(initialViewport?'custom':'standard-desktop');
 const [custom,setCustom]=useState(initialViewport);
 const [message,setMessage]=useState('');
 const viewport=(viewportId==='custom'?custom:PREVIEW_VIEWPORT_PRESETS.find(row=>row.id===viewportId))??desktop;
 const device=webLayoutViewportDevice(viewport.width,viewport.height,!!customPageId);
 useEffect(()=>{const current=dialog.current;current?.showModal();return()=>{saveController.current?.abort();if(current?.open)current.close();};},[]);
 const comparison=useMemo(()=>{
  if(!source)return {result:null,error:'请选择来源组合 B。'};
  try{return {result:compareLayoutGroupVersions(page,targets,original,source,{...suggestedA,...overrides.A},{...suggestedB,...overrides.B}),error:''};}
  catch(error){return {result:null,error:(error as Error).message};}
 },[page,targets,original,source,suggestedA,suggestedB,overrides]);
 const {result}=comparison;
 const chosenTarget=result?.targets.find(row=>row.id===focused)??result?.targets[0];
 const previews=useMemo(()=>{
  if(!review||!result)return null;
  try{return {first:layoutBatchPreviewProject(project,result.before,surface,customPageId),
   second:layoutBatchPreviewProject(project,result.source,surface,customPageId),error:''};}
  catch(error){return {first:null,second:null,error:(error as Error).message};}
 },[review,result,project,surface,customPageId]);
 const candidate=useMemo(()=>{
  if(!review||!result||!selected.length)return null;
  try{const next=result.merge(selected);return {group:next.group,project:layoutBatchPreviewProject(project,next.page,surface,customPageId),error:''};}
  catch(error){return {group:null,project:null,error:(error as Error).message};}
 },[review,result,selected,project,surface,customPageId]);
 const updateSelection=(ids:readonly string[],checked:boolean)=>{
  setSelected(current=>checked?[...new Set([...current,...ids])]:current.filter(id=>!ids.includes(id)));
  setPreviewMerged(true);
  setMessage('');
 };
 const resetSelection=()=>{setSelected([]);setMessage('');setPlayed({serial:0,phase:''});};
 const startReview=()=>{
  setReview(true);setPanel('parameters');setMessage('');
  if(!result?.targets.some(row=>row.id===focused))setFocused(result?.rows[0]?.targetId??result?.targets[0]?.id??'');
  requestAnimationFrame(()=>reviewEntry.current?.focus());
 };
 const close=()=>{
  if(saveController.current)saveController.current.abort();
  else onClose();
 };
 const save=async()=>{
  if(!candidate?.group||previews?.error||saveController.current)return;
  const task=new AbortController();
  saveController.current=task;setSaving(true);setMessage('');
  try{await onSave(candidate.group,task.signal);}
  catch(error){setMessage(task.signal.aborted?'已停止保存。':(error as Error).message);}
  finally{saveController.current=null;setSaving(false);}
 };
 const mappingA={...suggestedA,...overrides.A},mappingB={...suggestedB,...overrides.B};
 const visibleRows=result?.rows.map(row=>({...row,visible:row.fields.filter(field=>filter==='all'||field.category===filter)}))
  .filter(row=>row.visible.length)??[];
 const buttonTarget=chosenTarget?.kind==='button';
 const effectivePhase=phase==='hover'||phase==='click'?buttonTarget?phase:'':phase;
 return <dialog ref={dialog} className='layout-group-version-dialog native-group-file-dialog' data-narrow-panel={panel}
  aria-label='自由组件组合版本对照' onCancel={event=>{event.preventDefault();event.stopPropagation();close();}}>
  <header><div><h3>自由组件组合版本对照</h3><p>A · {original.name}　←　B · {source?.name??'选择来源'}</p></div>
   <button type='button' onClick={close}>{saving?'停止保存':fromPackage?'返回素材与变量':'关闭对照'}</button></header>
  <LayoutPresetNarrowSwitch panel={panel} onChange={setPanel}/>
  <div className='native-group-file-body' inert={saving}>
   <section className='native-group-file-settings' aria-label={review?'自由组合合入字段':'自由组合版本对应'}>
    {review?<div ref={reviewEntry} tabIndex={-1} className='layout-version-review'>
     <div className='layout-version-review-tools'>
      <label>查看字段<select aria-label='筛选自由组合改动' value={filter} onChange={event=>setFilter(event.target.value as typeof filter)}>
       {Object.entries(labels).map(([key,label])=><option key={key} value={key}>{label}</option>)}
      </select></label>
      <button type='button' onClick={()=>{setReview(false);setMessage('');}}>调整对象对应</button>
     </div>
     {!visibleRows.length&&<p>{result?.rows.length?'此类别没有差异。':'已对应的成员没有可合入的字段差异。'}</p>}
     {visibleRows.map((row,index)=>{
      const ids=row.visible.map(field=>field.id),all=ids.every(id=>selected.includes(id));
      return <details key={row.id} open={index===0||undefined}><summary>{row.label} · {row.fields.filter(field=>selected.includes(field.id)).length}/{row.fields.length} 项</summary>
       <small>来源 · {row.source}</small>
       <div className='layout-version-row-actions'>
        <button type='button' onClick={()=>updateSelection(ids,!all)}>{all?'清空所示字段':'选择所示字段'}</button>
        {row.targetId&&<button type='button' onClick={()=>{setFocused(row.targetId);setPlayed({serial:0,phase:''});setPanel('preview');}}>定位对象</button>}
       </div>
       <ul>{row.visible.map(field=><li key={field.id}><label><input type='checkbox' checked={selected.includes(field.id)}
        aria-label={`合入 ${row.label} 的${field.label}`} onChange={event=>updateSelection([field.id],event.target.checked)}/>{field.label}</label>
        <small>{displayValue(field.before,field,project)} → {displayValue(field.after,field,project)}</small>
       </li>)}</ul>
      </details>;
     })}
    </div>:<>
     {!fromPackage&&<label>来源组合 B<select aria-label='自由组合版本 B' value={sourceId} onChange={event=>{setSourceId(event.target.value);setOverrides({...overrides,B:{}});resetSelection();}}>
      {sources.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}
     </select></label>}
     <p>为同一页面组件对应 A 和 B。容器及其成员尺寸在两版与页面的容器对应明确时参与对照。</p>
     <ul className='layout-version-mapping'>{targets.map(target=><li key={target.id}><strong>{layoutVersionName(target)}</strong>
      {sides.map(side=>{
       const group=side==='A'?original:source,mapping=side==='A'?mappingA:mappingB;
       return <label key={side}>{side} · {side==='A'?'库内配方':'来源配方'}<select aria-label={side+' 对应组件：'+layoutVersionName(target)}
        value={mapping[target.id]??''} onChange={event=>{
         const next={...overrides,[side]:{...overrides[side],[target.id]:event.target.value}};
         setOverrides(next);onMappingChange?.(next);resetSelection();
        }}>
        <option value=''>跳过此侧成员</option>
        {group?.components.filter(row=>row.kind===target.kind).map(row=><option key={row.id} value={row.id}>{layoutVersionName(row)}</option>)}
       </select></label>;
      })}
     </li>)}</ul>
     {comparison.error&&<p role='alert'>{comparison.error}</p>}
     {!targets.length&&<p>先回到页面加入或选中自由组件。</p>}
     {!!targets.length&&<p>{result?.targets.length??0}/{targets.length} 个页面组件已在两版对应。</p>}
    </>}
   </section>
   <section className='native-group-file-preview' aria-label='自由组合版本静音对照'>
    {!review?<div className='layout-version-preview-empty'>完成对应后，在同一画幅比较两版组合。</div>:<>
     <div className='layout-version-preview-tools'>
      <label>对照对象<select aria-label='自由组合对照对象' value={chosenTarget?.id??''} onChange={event=>{setFocused(event.target.value);setPlayed({serial:0,phase:''});}}>
       {result?.targets.map(row=><option key={row.id} value={row.id}>{layoutVersionName(row)}</option>)}
      </select></label>
      {buttonTarget&&<label>按钮状态<select aria-label='自由组合对照状态' value={visual} onChange={event=>setVisual(event.target.value as WebLayoutVisualState)}>
       {Object.entries(LAYOUT_STATE_LABELS).map(([key,label])=><option key={key} value={key}>{label}</option>)}
      </select></label>}
      <label>播放动效<select aria-label='自由组合对照动效阶段' value={effectivePhase} onChange={event=>{
       setPhase(event.target.value as typeof phase);setPlayed({serial:0,phase:''});
      }}>
       <option value=''>重新播放页面</option>
       {Object.entries(WEB_LAYOUT_MOTION_PHASE_LABELS).filter(([key])=>buttonTarget||key!=='hover'&&key!=='click').map(([key,label])=><option key={key} value={key}>{label}</option>)}
      </select></label>
      <button type='button' onClick={()=>setPlayed(current=>({serial:current.serial+1,phase:effectivePhase}))}>两侧同时播放</button>
      {played.phase&&<button type='button' onClick={()=>setPlayed({serial:0,phase:''})}>结束动效试看</button>}
      {candidate?.project&&<button type='button' onClick={()=>setPreviewMerged(value=>!value)}>{previewMerged?'看来源配方 B':'看局部合入候选'}</button>}
     </div>
     <PreviewViewportControls value={viewportId} size={viewport} device={device} editingDevice={undefined} allowFollow={false} onSelect={setViewportId}
      onApply={next=>{setCustom(next);setViewportId('custom');}} onMatchEditingDevice={()=>{}}/>
     {(candidate?.error||previews?.error)&&<p role='alert'>{candidate?.error||previews?.error}</p>}
     <div className='native-group-comparison' data-narrow-candidate={pane}>
      <div className='native-group-comparison-switch' aria-label='窄屏自由组合对照'>{sides.map(side=><button type='button' key={side}
       aria-pressed={side===pane} onClick={()=>setPane(side)}>看版本 {side}</button>)}</div>
      <div className='native-group-comparison-panes'>{sides.map(side=>{
       const merged=side==='B'&&previewMerged&&!!candidate?.project;
       const view=side==='A'?previews?.first:merged?candidate.project:previews?.second;
       return <section key={side} className='native-group-comparison-pane' data-candidate={side} aria-label={'自由组合版本 '+side}>
        <header><strong>{side} · {side==='A'?'库内配方':merged?'局部合入候选':fromPackage?'导入配方':'来源配方'}</strong></header>
        {view&&<PlayerSkinPreview project={view} reader={reader} surface={surface} customPageId={customPageId} fixedSurface fitHeight hideObjectPicker hideStateExperiment
         setSurface={()=>{}} comparisonViewport={viewport} previewDevice={device}
         replayRequest={played.phase?0:played.serial} locateLayoutComponent={chosenTarget?{id:chosenTarget.id,surface}:undefined}
         componentState={chosenTarget?{componentId:chosenTarget.id,state:buttonTarget?visual:'normal',
          motionPreview:played.phase?{phase:played.phase,serial:played.serial,includeEntranceOffset:true}:undefined}:undefined}/>}
       </section>;
      })}</div>
     </div>
    </>}
   </section>
  </div>
  {message&&<p className='native-group-file-status' role='alert'>{message}</p>}
  <footer><small>{review?`选中 ${selected.length} 项，保存到库内组合 A。${fromPackage?'所选字段引用的素材会随组合写入。':''}`:'选择两版在当前页面上的对应对象。'}</small>
   {!fromPackage&&<button type='button' onClick={close}>{saving?'停止保存':'取消'}</button>}
   {review?<button type='button' data-selection-confirm disabled={saving||!candidate?.group||!!previews?.error} onClick={()=>void save()}>{saving?'正在更新库内组合…':'更新库内组合 A'}</button>
    :<button type='button' data-selection-confirm disabled={!result?.targets.length} onClick={startReview}>对照并选择合入字段</button>}
  </footer>
 </dialog>;
}
