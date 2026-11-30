import {exportJointPerformanceBundle,readJointPerformanceBundle,importJointBundleResources,downloadJointPerformanceBundle,JOINT_BUNDLE_LIMIT,type JointPerformanceBundle} from './joint-performance-bundle';
import {makeJointMappingRecipe,readJointMappingRecipe,restoreJointMappingRecipe,downloadJointMappingRecipe,JOINT_MAPPING_LIMIT} from './joint-mapping-recipe';
import {copyJointPageGraph,prepareJointPerformancePlacement,type JointPageDrafts} from './joint-performance-placement';
import {CustomCompositionVariableFields} from './CustomCompositionVariableFields';
import type {CompositionVariableDrafts} from './custom-composition-variables';
import {JointPageMappingFields} from './JointPageMappingFields';
import {useEffect,useId,useMemo,useRef,useState} from 'react';
import {compileProject} from '@world-studio/project-compiler';
import type {CanonicalProject,WebPlayerSkin,WebReadingLineScope,VariableDocument} from '@world-studio/project-domain';
import type {StoryStatement} from '@world-studio/story-core';
import {captureJointReading,jointPerformancePreview,readJointPerformances,type JointPerformancePreset} from './joint-performance';
import {defaultJointStageSelection,downloadJointPerformanceFile,JOINT_FILE_LIMIT,jointFileObjects,jointResourceAssets,jointImportDependencies,jointStageCueSelection,makeJointPerformanceFile,placeJointStage,readJointPerformanceFile,selectJointFileContent,suggestJointFileMapping,type JointFileMapping,type JointPerformanceFile,type JointStageSelection} from './joint-performance-file';
import {readingEventSources} from './reading-event-source-edit';
import {performanceTargetObjects,PERFORMANCE_AUDIO_BUSES,PERFORMANCE_RESOURCE_LABELS,type PerformanceImportAssetKind} from './performance-preset-file';
import {performanceLabel} from './PerformanceCueFields';
import {performanceHandoffs} from './performance-handoffs';
import {performancePartFieldLabel} from './performance-part-reuse';
import {JointStageParameterFields} from './JointStageParameterFields';
import {JointTransferTimingDialog} from './JointTransferTimingDialog';
import {applyJointStageParameters,jointStageParameterResources,reuseStageSelection,type JointStageParameterPick} from './joint-stage-parameters';
import type {PerformanceArrangement} from './performance-arrangement';
import type {AssetLibraryReader} from './asset-library-card';
import {PlayerSkinPreview} from './player-skin-preview';
import './styles/performance-preset-transfer.css';

function checkJointPreview(project: CanonicalProject) {
 const compiled=compileProject(project);
 if(!compiled.ok)throw Error(compiled.diagnostics.filter(d=>d.severity==='error').map(d=>d.message).slice(0,3).join('；'));
 return project;
}

function JointStageFields({ file, project, selection, onChange }: {
 file: JointPerformanceFile; project: CanonicalProject; selection: JointStageSelection; onChange: (value: JointStageSelection) => void;
}) {
 if (!file.stage.cues.length) return null;
 const selected = new Set(selection.cueIds);
 const mixed=selection.mode==='mixed';
 const appending=selection.mode==='append'||mixed;
 const {whole,parameters}=jointStageCueSelection(selection);
 return <fieldset className='joint-transfer-stage'>
  <legend>取用舞台动作 · {selected.size}/{file.stage.cues.length}</legend>
  <label>舞台采用方式<select aria-label='完整组合舞台采用方式' disabled={!selected.size} value={selection.mode}
    onChange={event=>onChange({...selection,mode:event.target.value as JointStageSelection['mode'],offset:0})}>
   <option value='replace'>用所选动作替换本段舞台</option>
   <option value='append'>追加所选动作，保留本段演出</option>
   <option value='parameters'>只取用参数，保留本段动作</option>
   <option value='mixed'>逐动作选择追加或取用参数</option>
  </select></label>
  {[...file.stage.cues].sort((a,b)=>a.at-b.at).map(cue=>{
   const asset=file.resources.find(resource=>resource.id===cue.parameters.asset);
   const label=performanceLabel(cue,project);
   const partial=parameters.includes(cue.id);
   const customStart=appending&&!partial&&Object.hasOwn(selection.appendTimes??{},cue.id)?selection.appendTimes?.[cue.id]:undefined;
   return <div key={cue.id} className={mixed?'joint-transfer-action':undefined}><label className='performance-transfer-check'>
    <input type='checkbox' aria-label={`完整组合取用动作：${cue.id}`} checked={selected.has(cue.id)} onChange={event=>{
     const cueIds=event.target.checked?[...selection.cueIds,cue.id]:selection.cueIds.filter(id=>id!==cue.id);
     const appendTimes=selection.appendTimes?Object.fromEntries(Object.entries(selection.appendTimes).filter(([id])=>cueIds.includes(id))):undefined;
     const hasAppends=cueIds.some(id=>!mixed||!parameters.includes(id));
     onChange({...selection,cueIds,offset:hasAppends?selection.offset:0,
      ...(selection.parameterCueIds?{parameterCueIds:selection.parameterCueIds.filter(id=>cueIds.includes(id))}:{}),...(appendTimes?{appendTimes}:{})});
    }}/>
    <span>{label}{asset&&!label.endsWith(` · ${asset.label}`)?` · ${asset.label}`:''} · {cue.at} ms{!mixed&&customStart!==undefined&&` → ${customStart} ms`}</span>
   </label>{mixed&&selected.has(cue.id)&&<div className='joint-transfer-action-options'>
    <label>采用方式<select aria-label={`完整组合动作采用方式：${cue.id}`} value={partial?'parameters':'append'} onChange={event=>{
     const ids=selection.parameterCueIds??[];
     const parameterCueIds=event.target.value==='parameters'?[...ids,cue.id]:ids.filter(id=>id!==cue.id);
     const appendTimes={...selection.appendTimes};
     if(event.target.value==='parameters')delete appendTimes[cue.id];
     onChange({...selection,parameterCueIds,appendTimes,offset:parameterCueIds.length===selected.size?0:selection.offset});
    }}><option value='append'>完整追加</option><option value='parameters'>只借参数</option></select></label>
    {!partial&&<label>开始时间（ms）<input aria-label={`完整组合追加开始时间：${cue.id}`} type='number' min={0} max={120000} step={1}
      placeholder={String(cue.at+selection.offset)} value={customStart??''}
      onChange={event=>{
       const appendTimes={...selection.appendTimes};
       if(event.target.value==='')delete appendTimes[cue.id];else appendTimes[cue.id]=event.target.valueAsNumber;
       onChange({...selection,appendTimes});
      }}/></label>}
   </div>}</div>;
  })}
  {!!whole.length && appending && <label>未指定开始时间的动作整体推迟（ms）<input type='number' min={0} max={120000} step={1}
    aria-label='完整组合舞台开始偏移' value={Number.isFinite(selection.offset)?selection.offset:''}
    onChange={event=>onChange({...selection,offset:event.target.valueAsNumber})}/></label>}
  {!selected.size && <small>本段舞台沿用当前设置。阅读和条件响应仍可分别取用。</small>}
  {!!parameters.length && <small>在「对象与响应」选好目标与参数后，可在这里对应所需素材。</small>}
 </fieldset>;
}

export function JointPerformanceTransferDialog({project,skin,stage,scope,statements,lineId,reader,onApply,onClose,onImportAsset,onImportFont}:{project:CanonicalProject;skin:WebPlayerSkin;stage:PerformanceArrangement;scope:WebReadingLineScope;statements:readonly StoryStatement[];lineId:string;reader:AssetLibraryReader|null;onApply:(stage:PerformanceArrangement,skin:WebPlayerSkin,variables?:VariableDocument)=>void;onClose:()=>void;onImportAsset?:((file:File,kind:PerformanceImportAssetKind)=>Promise<string>)|undefined;onImportFont?:((file:File)=>Promise<string>)|undefined}){
 const [bundle,setBundle]=useState<JointPerformanceBundle|null>(null),bundleAbort=useRef<AbortController|null>(null);
 const [variableDrafts,setVariableDrafts]=useState<CompositionVariableDrafts>({}),[pageDrafts,setPageDrafts]=useState<JointPageDrafts>({});
 const dialog=useRef<HTMLDialogElement>(null),alive=useRef(true),request=useRef(0),[task,setTask]=useState<'source'|'assets'|'objects'|'review'>('source'),[name,setName]=useState('我的舞台阅读组合'),[file,setFile]=useState<JointPerformanceFile|null>(null),[mapping,setMapping]=useState<JointFileMapping>({assets:{},slots:{},layers:{},buses:{},components:{},pages:{},variables:{},events:{}}),[eventIds,setEventIds]=useState<readonly string[]>([]),[exportEvents,setExportEvents]=useState<readonly string[]>([]),[error,setError]=useState(''),[note,setNote]=useState(''),[busy,setBusy]=useState(false),[device,setDevice]=useState<'desktop'|'mobile'>('desktop'),[snapshot,setSnapshot]=useState<{key:string;original:CanonicalProject;candidate:CanonicalProject;serial:number}|null>(null);
 useEffect(()=>{alive.current=true;const before=document.activeElement;dialog.current?.showModal();return()=>{alive.current=false;request.current++;bundleAbort.current?.abort();if(before instanceof HTMLElement&&before.isConnected)before.focus({preventScroll:true});};},[]);
 const [stageSelection,setStageSelection]=useState<JointStageSelection>({cueIds:[],mode:'replace',offset:0});
 const [timingOpen,setTimingOpen]=useState(false);
 const [comparison,setComparison]=useState<'original'|'candidate'>('candidate');
 const targetSlotsList=useId();
 const chosen=useMemo(()=>jointStageCueSelection(stageSelection),[stageSelection.mode,stageSelection.cueIds,stageSelection.parameterCueIds]);
 const effective=useMemo(()=>file?selectJointFileContent(file,eventIds,chosen.whole):null,[file,eventIds,chosen.whole]);
 const sources=readingEventSources(skin),library=readJointPerformances(project),objects=effective?jointFileObjects(effective):{slots:[],layers:[],buses:[]};
 const targets=useMemo(()=>performanceTargetObjects(project,statements,lineId,stage),[project,statements,lineId,stage]);
 const {plan,candidate,problem}=useMemo(()=>{
  if(!effective)return {problem:''};
  try{
   const imported=prepareJointPerformancePlacement(effective,mapping,project,skin,scope,variableDrafts,pageDrafts);
   const changed=file&&chosen.parameters.length?applyJointStageParameters(file,chosen.parameters,stageSelection.parameters,stage,mapping,project):undefined;
   const placedStage=placeJointStage(changed?.stage??stage,imported.stage,stageSelection);
   // In append modes the placement keeps all target cues first and the selected source order second.
   const appendedCues=stageSelection.mode==='append'||stageSelection.mode==='mixed' ? placedStage.cues.slice(stage.cues.length) : [];
   const appendSources=new Map(appendedCues.map((cue,index)=>[cue.id,imported.stage.cues[index]!.id]));
   const handoffCount=appendedCues.length?performanceHandoffs(placedStage.cues,new Set(stage.cues.map(cue=>cue.id))).length:0;
   const plan={...imported,stage:placedStage,appendedCues,appendSources,handoffCount,parameterResults:changed?.results??[]};
   const candidate=checkJointPreview(jointPerformancePreview(plan.project,statements,lineId,plan.stage,scope.sceneId,plan.skin));
   return {plan,candidate,problem:''};
  }catch(e){return {problem:(e as Error).message};}
 },[effective,file,mapping,project,skin,scope,variableDrafts,pageDrafts,stage,stageSelection,statements,lineId,chosen.parameters]);
 const previewKey=JSON.stringify([file,mapping,eventIds,stageSelection,variableDrafts,pageDrafts,stage,statements,project.manifest.projectId,project.variables,project.assets,skin]),ready=!!candidate&&!!plan&&!problem&&!busy;
 const act=(fn:()=>void)=>{try{fn();setError('');}catch(e){setError((e as Error).message);}};
 const load=(next:JointPerformanceFile,media:JointPerformanceBundle|null=null)=>{
  setBundle(media);bundleAbort.current?.abort();request.current++;setBusy(false);setFile(next);let initial=suggestJointFileMapping(next,project),pages:JointPageDrafts={},message='组合已读入独立候选；素材编号仅作建议，组件默认创建独立副本，请核对对应。';
  if(media&&next.pages?.length){try{const copy=copyJointPageGraph(next,skin,initial,{});initial=copy.mapping;pages=copy.drafts;message+=' 包内关联页面已安排独立副本，可在对象与响应中改为已有页面或略过。';}catch{message+=' 页面容量不足，先在对象与响应中对应已有页面，再决定本次素材。';}}
  setMapping(initial);setEventIds(next.events.map(e=>e.id));setStageSelection(defaultJointStageSelection(next));setSnapshot(null);setVariableDrafts({});setPageDrafts(pages);setError('');setTask('assets');setNote(message);
 };
 const update=(kind:keyof JointFileMapping,id:string,value:string)=>setMapping(v=>({...v,[kind]:{...v[kind],[id]:value}}));
 const updateParameters=(id:string,value:JointStageParameterPick)=>setStageSelection(previous=>({
  ...previous,parameters:{scope,picks:{...previous.parameters?.picks,[id]:value}},
 }));
 const current=(preset?:JointPerformancePreset)=>makeJointPerformanceFile(preset??{name:name.trim(),stage,reading:captureJointReading(project,skin,scope)},project,skin,preset?.events?.map(e=>e.id)??exportEvents);
 const importFile=(value:File)=>{const zipped=/\.zip$/iu.test(value.name),token=++request.current;if(value.size>(zipped?JOINT_BUNDLE_LIMIT:JOINT_FILE_LIMIT)){setError(zipped?'完整组合包超过大小限制。':'完整组合文件最多2MB。');return;}setBusy(true);const reading=zipped?value.arrayBuffer().then(data=>readJointPerformanceBundle(new Uint8Array(data))).then(media=>{if(alive.current&&request.current===token)load(media.file,media);}):value.text().then(text=>{if(alive.current&&request.current===token)load(readJointPerformanceFile(text));});void reading.catch(e=>{if(alive.current&&request.current===token)setError((e as Error).message);}).finally(()=>{if(alive.current&&request.current===token)setBusy(false);});};
 const exportBundle=()=>{const token=++request.current;setBusy(true);setError('');void exportJointPerformanceBundle(current(),project,reader).then(bytes=>{if(alive.current&&request.current===token){downloadJointPerformanceBundle(bytes,name.trim());setNote('完整组合包已导出，含实际引用的媒体文件和页面正文。');}}).catch(e=>{if(alive.current&&request.current===token)setError((e as Error).message);}).finally(()=>{if(alive.current&&request.current===token)setBusy(false);});};
 const importBundleMedia=()=>{if(!bundle)return;const token=++request.current,controller=new AbortController();bundleAbort.current=controller;setBusy(true);setError('');void importJointBundleResources(bundle,requiredResources,project,mapping.assets,reader,onImportAsset,onImportFont,(key,id)=>{if(alive.current&&request.current===token)update('assets',key,id);},controller.signal).then(({added,reused})=>{if(alive.current&&request.current===token)setNote(`已导入${added}项包内素材，复用${reused}项已核对素材；对应结果仍需静音试看并采用。`);}).catch(e=>{if(alive.current&&request.current===token){if(controller.signal.aborted)setNote('后续素材导入已停止；已经导入的素材及完成的对应保留。');else setError((e as Error).message);}}).finally(()=>{if(alive.current&&request.current===token)setBusy(false);if(bundleAbort.current===controller)bundleAbort.current=null;});};
 const importMapping=(value:File)=>{if(!file)return;if(value.size>JOINT_MAPPING_LIMIT){setError('对应方案最多128KB。');return;}const token=++request.current;setBusy(true);void value.text().then(text=>{if(!alive.current||request.current!==token)return;const next=restoreJointMappingRecipe(readJointMappingRecipe(text,file,project),file,project,skin);setMapping(next.mapping);setVariableDrafts(next.variables);setPageDrafts(next.pages);setEventIds(next.events);setStageSelection(reuseStageSelection(next.stage,scope));setSnapshot(null);setError('');setNote('对应方案已进入独立候选。已有变量初值与页面正文保留，请静音试看后采用。');}).catch(e=>{if(alive.current&&request.current===token)setError((e as Error).message);}).finally(()=>{if(alive.current&&request.current===token)setBusy(false);});};
 const importMedia=(value:File,r:NonNullable<typeof file>['resources'][number])=>{const token=++request.current;setBusy(true);const promise=r.role==='font'?onImportFont!(value):onImportAsset!(value,r.role==='image'?'ui':r.role);void promise.then(id=>{if(alive.current&&request.current===token){update('assets',r.key,id);setNote('素材已导入工程；本次组合对应仍需采用。');}}).catch(e=>{if(alive.current&&request.current===token)setError((e as Error).message);}).finally(()=>{if(alive.current&&request.current===token)setBusy(false);});};
 const required=effective?jointImportDependencies(effective,mapping):{resources:[],variables:[]};
 const parameterResources=useMemo(()=>file&&chosen.parameters.length?jointStageParameterResources(file,chosen.parameters,stageSelection.parameters):[],[file,chosen.parameters,stageSelection.parameters]);
 const requiredResources=[...required.resources,...parameterResources.filter(row=>!required.resources.some(existing=>existing.key===row.key))];
 const appendedCues=plan?.appendedCues??[];
 return <><dialog ref={dialog} className='performance-parts-dialog performance-transfer-dialog joint-transfer-dialog' aria-label='完整组合跨作品复用' onCancel={e=>{e.preventDefault();e.stopPropagation();if(!busy)onClose();}}><header><div><small>舞台 · 阅读 · 双端布局 · 条件响应</small><h2>⇄ 复用完整的一幕</h2><p>选择来源，对应这部作品的素材与对象，静音试看后一次借入共同草稿。</p></div><button type='button' disabled={busy} onClick={onClose}>放弃本次对应并返回</button></header><div className='performance-parts-body'><section className='performance-parts-form'><nav aria-label='完整组合复用步骤'>{([['source','① 来源'],['assets','② 素材'],['objects','③ 对象与响应'],['review','④ 预览与采用']] as const).map(([id,label])=><button type='button' key={id} aria-pressed={task===id} disabled={busy} onClick={()=>setTask(id)}>{label}</button>)}</nav>
 {task==='source'?<><h3>保存自己的组合，或带入另一部作品的组合</h3><label>文件名称<input aria-label='完整组合文件名称' value={name} maxLength={60} onChange={e=>setName(e.target.value)}/></label><details><summary>携带哪些条件响应 · {exportEvents.length}</summary>{(skin.readingEvents??[]).map(e=><label key={e.id}><input type='checkbox' aria-label={`文件携带条件响应：${e.id}`} checked={exportEvents.includes(e.id)} onChange={v=>setExportEvents(v.target.checked?[...exportEvents,e.id]:exportEvents.filter(id=>id!==e.id))}/>{e.name}</label>)}<small>只带明确选择的响应；导入后重新选择互动来源，并限定到目标台词。</small></details><button type='button' disabled={busy} onClick={()=>act(()=>{downloadJointPerformanceFile(current());setNote('完整组合文件已导出，包含参数、组件定义、关联页面正文和依赖清单。媒体文件在目标作品中选择或导入。');})}>导出当前舞台阅读组合文件</button><button type='button' disabled={busy} onClick={()=>{try{exportBundle();}catch(e){setError((e as Error).message);setBusy(false);}}}>导出含媒体的完整组合包</button><button type='button' disabled={busy} onClick={()=>act(()=>load(current()))}>用当前共同草稿开始对应</button><label>已保存的组合<select aria-label='完整组合工程来源' value='' onChange={e=>{const preset=library.find(p=>p.name===e.target.value);if(preset)act(()=>load(current(preset)));}}><option value=''>选择工程组合</option>{library.map(p=><option key={p.name}>{p.name}</option>)}</select></label><label>导入完整组合<input type='file' aria-label='导入完整组合文件' accept='.worldjoint.zip,.worldjoint.json,.json,application/json,application/zip' disabled={busy} onChange={e=>{const value=e.target.files?.[0];e.target.value='';if(value)importFile(value);}}/></label><p>JSON参数文件最多2MB；含媒体的组合包最多64MB素材加说明。读取、切换步骤和放弃对应不改写共同草稿。</p></>:!file?<p>先选择或导入完整组合。</p>:task==='assets'?<><JointStageFields file={file} project={project} selection={stageSelection} onChange={setStageSelection}/><h3>对应图片、字体与声音</h3>{bundle&&<section aria-label='包内媒体导入'><p>组合包携带{bundle.assets.length}项媒体；只补本次取用中尚未对应的素材，已有选择保留。素材按普通导入检查后进入工程，放弃组合不会删除已导入媒体。</p><button type='button' disabled={busy} onClick={importBundleMedia}>导入本次所需包内素材并对应</button>{busy&&bundleAbort.current&&<button type='button' onClick={()=>bundleAbort.current?.abort()}>停止后续素材导入</button>}</section>}{requiredResources.map(r=><fieldset key={r.key}><legend>{r.role==='font'?'字体':PERFORMANCE_RESOURCE_LABELS[r.role]} · {r.label}</legend><label>目标素材<select aria-label={`完整组合素材：${r.key}`} value={mapping.assets[r.key]??''} disabled={busy} onChange={e=>update('assets',r.key,e.target.value)}><option value=''>选择目标作品的素材</option>{jointResourceAssets(project,r.role).map(a=><option key={String(a.assetId??a.id)} value={String(a.assetId??a.id)}>{String(a.displayName??a.assetId??a.id)}</option>)}</select></label>{(r.role==='font'?onImportFont:onImportAsset)&&<label>或直接导入<input type='file' aria-label={`完整组合导入素材：${r.key}`} accept={r.role==='font'?'.ttf,.otf,.woff,.woff2':r.role==='audio'?'audio/*':'image/*'} disabled={busy} onChange={e=>{const value=e.target.files?.[0];e.target.value='';if(value)importMedia(value,r);}}/></label>}</fieldset>)}{!requiredResources.length&&<p>所选内容无需额外素材。</p>}<button type='button' onClick={()=>setTask('objects')}>继续对应对象与响应 →</button></>:task==='objects'?<><h3>明确这部作品里的对象</h3>{chosen.parameters.length>0&&<JointStageParameterFields file={file} cueIds={chosen.parameters} selection={stageSelection} current={stage} project={project} onChange={updateParameters}/>}<details open><summary>人物位置、图层和声音类别</summary>{objects.slots.map(id=><label key={id}>人物位置 · {id}<input aria-label={`完整组合人物位置：${id}`} maxLength={60} value={mapping.slots[id]??''} list={targetSlotsList} onChange={e=>update('slots',id,e.target.value)}/></label>)}{objects.layers.map(id=><label key={id}>图层 · {id}<select aria-label={`完整组合图层：${id}`} value={mapping.layers[id]??''} onChange={e=>update('layers',id,e.target.value)}>{['1','2','3','4'].map(n=><option key={n}>{n}</option>)}</select></label>)}{objects.buses.map(id=><label key={id}>声音类别 · {id}<select aria-label={`完整组合声音类别：${id}`} value={mapping.buses[id]??''} onChange={e=>update('buses',id,e.target.value)}>{Object.entries(PERFORMANCE_AUDIO_BUSES).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>)}<datalist id={targetSlotsList}>{targets.slots.map(row=><option key={row.slot} value={row.slot} label={row.label}/>)}</datalist><small>可选已有位置或填写新位置。同位置的人物、同图层的效果和同类别的声音按开始时间接替。</small></details>
 <details open><summary>阅读组件 · {file.components.length}</summary>{file.components.map(c=><fieldset key={c.id}><legend>{c.name??c.text??c.id}</legend><label>怎样取用<select aria-label={`完整组合阅读组件：${c.id}`} value={mapping.components[c.id]??''} onChange={e=>update('components',c.id,e.target.value)}><option value=''>选择处理方式</option><option value='$copy'>创建独立组件，带上内容、外观和动作</option><option value='$skip'>略过此组件的双端布局</option>{skin.layout?.reading.components.filter(t=>t.kind===c.kind).map(t=><option key={t.id} value={t.id}>对应已有：{t.name??t.text??t.id}（保留目标内容和动作）</option>)}</select></label></fieldset>)}</details>
 <JointPageMappingFields file={file} skin={skin} mapping={mapping} drafts={pageDrafts} onChange={(next,drafts)=>{setMapping(next);setPageDrafts(drafts);}}/>
 <details open><summary>变量 · {required.variables.length}</summary><CustomCompositionVariableFields references={required.variables} variables={project.variables.variables} mapping={mapping.variables} drafts={variableDrafts} onChange={(variables,drafts)=>{setMapping({...mapping,variables});setVariableDrafts(drafts);}}/><small>游戏数值的新增初始值需为安全整数；选择已有变量时保留原初始值。</small></details>
 <details open><summary>条件响应 · {eventIds.length}/{file.events.length}</summary>{file.events.map(e=><fieldset key={e.id}><legend><label><input type='checkbox' aria-label={`完整组合取用响应：${e.id}`} checked={eventIds.includes(e.id)} onChange={v=>setEventIds(v.target.checked?[...eventIds,e.id]:eventIds.filter(id=>id!==e.id))}/>{e.name}</label></legend>{e.event&&eventIds.includes(e.id)&&<label>目标互动／回复 · 来源：{file.sourceLabels[e.id]??e.name}<select aria-label={`完整组合响应来源：${e.id}`} value={mapping.events[e.id]??''} onChange={v=>update('events',e.id,v.target.value)}><option value=''>明确选择目标作品的实际来源</option>{sources.map(row=><option key={JSON.stringify(row.source)} value={JSON.stringify(row.source)}>{row.label}</option>)}</select></label>}</fieldset>)}<small>条件、频率、取消规则和视觉动作一起保留；采用到当前台词，不会静默扩大为全篇响应。</small></details><button type='button' onClick={()=>setTask('review')}>检查候选并静音试看 →</button></>:<><h3>{file.name}</h3><p>{!stageSelection.cueIds.length?"沿用本段舞台。":stageSelection.mode==="mixed"?`本次对应 ${chosen.parameters.length} 个已有动作，追加 ${chosen.whole.length} 个动作。`:stageSelection.mode==="parameters"?"把所选参数套到本段已有动作。":stageSelection.mode==="append"?`保留本段 ${stage.cues.length} 个动作，追加 ${stageSelection.cueIds.length} 个，整体推迟 ${stageSelection.offset} ms。`:`替换本段的 ${stage.cues.length} 个动作。`} 同时采用所选阅读布局和响应。</p><p>{stageSelection.cueIds.length}个来源舞台动作 · {file.components.length}个阅读组件 · {file.pages?.length??0}个来源页面 · {eventIds.length}条条件响应</p>{plan?.notices.map((n,i)=><p key={i}>{n}</p>)}{plan?.parameterResults.map(result=><details className='joint-parameter-diff' key={result.id}>
   <summary>{performanceLabel(result.before,project)} · {result.before.at} ms · {result.reason}</summary>
   <dl>{result.changes.map(change=><div key={change.key}><dt>{performancePartFieldLabel(change.key)}</dt>
    <dd>{change.before??'默认'} → {change.after??'默认'}</dd></div>)}</dl>
  </details>)}{!!appendedCues.length&&<section className='joint-parameter-diff' aria-label='新增舞台动作'>
   <strong>新增舞台动作</strong>
   <button type='button' disabled={busy} onClick={()=>setTimingOpen(true)}>调整取用时间线</button>
   {plan?.handoffCount?<p>有 {plan.handoffCount} 处与其他动作共用目标，可在时间线查看接替顺序。</p>:null}
   <ul>{appendedCues.map(cue=><li key={cue.id}>{performanceLabel(cue,project)} · {cue.at} ms 开始</li>)}</ul>
  </section>}<small>采用只进入本段共同草稿，可一次撤销。最后在原工作台统一应用；之后可以命名保存并再次导出。</small></>}
 {file&&<details><summary>保存与重用这部作品的对应方案</summary><p>记录当前组合到这部作品的素材、对象、变量、页面及响应选择。下次导入同一来源组合时重新读入，先试看再采用；不覆盖已有变量初值或页面正文。</p><button type='button' disabled={!ready} onClick={()=>act(()=>{downloadJointMappingRecipe(makeJointMappingRecipe(file,project,mapping,variableDrafts,pageDrafts,eventIds,stageSelection));setNote('对应方案已导出；用于当前来源组合和目标作品，下次可重新读入。');})}>导出本次对应方案</button><label>读入对应方案<input type='file' aria-label='读入完整组合对应方案' accept='.worldjoint-map.json,.json,application/json' disabled={busy} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)importMapping(f);}}/></label></details>}
 </section>
 <section className='performance-parts-preview'>
  <div className='performance-parts-preview-heading'>
   <strong>🔇 完整组合候选</strong>
   <button type='button' disabled={!ready} onClick={()=>act(()=>{
    if(!candidate)return;
    const original=jointPerformancePreview(project,statements,lineId,stage,scope.sceneId,skin);
    setComparison('candidate');
    setSnapshot({key:previewKey,original,candidate,serial:(snapshot?.serial??0)+1});
   })}>静音试看完整组合</button>
  </div>
  {snapshot?<><div className='joint-transfer-compare' role='group' aria-label='比较整段演出'>
   <button type='button' aria-pressed={comparison==='original'} onClick={()=>setComparison('original')}>当前演出</button>
   <button type='button' aria-pressed={comparison==='candidate'} onClick={()=>setComparison('candidate')}>取用结果</button>
  </div><div className='performance-parts-live'>
   <PlayerSkinPreview key={`${snapshot.serial}:${comparison}`} project={project} storyPreview={snapshot[comparison]}
     respectReadingLineOverrides readingScope={scope} reader={reader} surface='reading' setSurface={()=>{}} fixedSurface fitHeight
     hideStateExperiment resetProgressOnReplay previewDevice={device} onPreviewDevice={setDevice}
     storyPreviewLabel={comparison==='original'?'当前演出':'取用结果'}/>
  </div></>:<div className='performance-parts-empty'><span>⇄</span><h3>把一整幕带进这部作品</h3>
   <p>先完成素材、组件及条件对应，再查看实际播放器结果。</p>
  </div>}
  <p role='status'>{busy?'正在读取或导入…':snapshot?.key===previewKey?'两版使用同一句目标台词，可切换比较。':snapshot?'对应已改变，预览仍显示上一次结果，请重新试看。':note}</p>
  {(error||problem)&&<p role='alert'>{error||problem}</p>}
 </section></div>
 <footer><small>采用后可在整段演出工作台继续调整。</small>
  <button type='button' disabled={!ready} onClick={()=>act(()=>{if(plan){onApply(plan.stage,plan.skin,plan.variables);onClose();}})}>采用完整组合到共同草稿</button>
 </footer></dialog>{timingOpen&&plan&&candidate&&<JointTransferTimingDialog original={stage} arrangement={plan.stage}
  project={project} sources={plan.appendSources} preview={{scope,reader,device,onDeviceChange:setDevice,prepare:draft=>({
   original:jointPerformancePreview(project,statements,lineId,stage,scope.sceneId,skin),
   before:candidate,
   draft:draft===plan.stage?candidate:checkJointPreview(jointPerformancePreview(plan.project,statements,lineId,draft,scope.sceneId,plan.skin)),
  })}} onClose={()=>setTimingOpen(false)} onApply={times=>{
   setStageSelection(current=>({...current,appendTimes:{...current.appendTimes,...times}}));
   setTimingOpen(false);
   setNote('已更新取用候选的动作起点，可静音试看。');
  }}/>}</>;
}
