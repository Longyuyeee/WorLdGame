import {LayoutComponentGroupEditor} from './LayoutComponentGroupEditor';
import {LayoutGroupVersionDialog} from './LayoutGroupVersionDialog';
import {useLayoutEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import {readWebPlayerAppearance,WEB_LAYOUT_ACTION_LABELS,WEB_LAYOUT_COMPONENT_LIMIT,webLayoutActions,webLayoutViewportDevice,webPlayerCoverAssets,type CanonicalProject,type WebLayoutComponent,type WebLayoutComponentGroup,type WebLayoutSurface,type WebPageLayout,type WebLayoutViewportSize} from '@world-studio/project-domain';
import type {AssetLibraryReader} from './asset-library-card';
import {ObjectEditingTaskBar,type ObjectEditingTask} from './ObjectEditingTaskBar';
import {PlayerSkinPreview} from './player-skin-preview';
import {layoutBatchPreviewProject} from './layout-batch-plan';
import {applyLayoutComponentGroup,captureLayoutComponentGroup,emptyLayoutGroupPlan,layoutGroupCopyName,layoutGroupName,nextLayoutGroupId,saveLayoutComponentGroup,LAYOUT_GROUP_SCOPES,type LayoutGroupPlan,type LayoutGroupScope} from './layout-component-groups';
import './styles/native-object-batch.css';
import {LayoutPresetNarrowSwitch,type LayoutPresetPanel} from './LayoutPresetNarrowSwitch';
import './styles/layout-component-groups.css';
import './styles/layout-batch.css';

type Task='save'|'use'|'manage';
const TASKS:readonly ObjectEditingTask<Task>[]=[{id:'save',label:'保存当前选区',icon:'write',description:'一起保存位置、外观、内容、动作和动效。来源组件始终保留。'},{id:'use',label:'取用与比较',icon:'appearance',description:'选择成员，插入新组件或按类别替换已有组件，先静音比较再采用。'},{id:'manage',label:'组合与变体',icon:'folder',description:'修改名称、复制变体或移除库记录，已放入页面的副本保持独立。'}];
const kinds={text:'文字',image:'图片',button:'按钮',meter:'进度条'};
const componentName=(row:{name?:string;text:string})=>row.name??row.text;
const NO_IDS:readonly string[]=[];
export interface LayoutPresetComparisonDraft {
 groupId:string;
 plan:LayoutGroupPlan|undefined;
 undo:LayoutGroupPlan[];
 redo:LayoutGroupPlan[];
 comparison:string;
 device:'desktop'|'mobile';
 viewport:WebLayoutViewportSize|undefined;
 isolate:boolean;
 narrowPanel:LayoutPresetPanel;
}
export interface RelatedLayoutPreset {
 draft?:LayoutPresetComparisonDraft|undefined;
 remember:(draft:LayoutPresetComparisonDraft)=>void;
 selectedInBatch:boolean;
 targets:readonly {id:string;label:string}[];
 onSelectTarget:(id:string)=>void;
 onApplyNext?:((page:WebPageLayout)=>void)|undefined;
}
type PresetPicker = {
 projectIds: ReadonlySet<string>;
 save: (candidate: WebLayoutComponent | undefined) => ReactNode;
 importTools?: ReactNode;
 error: string;
 previewSurface?: 'choice' | undefined;
 issueNavigation?: import('./PlayerLayoutCanvas').LayoutIssueNavigation|undefined;
 related?:RelatedLayoutPreset|undefined;
 recent?: {groupId:string;scopes:readonly LayoutGroupScope[]}|undefined;
 navigation?: {
  previous: {id:string;label:string}|undefined;
  next: {id:string;label:string}|undefined;
  position: string;
  move: (id:string,groupId:string|undefined,scopes:readonly LayoutGroupScope[]|undefined,applied?:WebPageLayout)=>void;
 }|undefined;
 onAdopted: (groupId:string,scopes:readonly LayoutGroupScope[])=>void;
};
export function LayoutComponentGroupDialog({page,surface,customPageId,project,reader,library,initialIds,initialViewport,boundActionIds=NO_IDS,onLibrary,onApply,onApplyAndSelect,onClose,reuseOnly=false,initialMode,initialGroupId,reservedIds=NO_IDS,singleTarget=false,fixedTarget=false,reuseNoun='组合',initialTarget,initialScopes,presetPicker}:{presetPicker?:PresetPicker;singleTarget?:boolean;fixedTarget?:boolean;reuseNoun?:'组合'|'模板'|'页面';initialTarget?:string|undefined;initialScopes?:readonly LayoutGroupScope[]|undefined;reuseOnly?:boolean;initialMode?:'insert'|'replace'|undefined;initialGroupId?:string|undefined;reservedIds?:readonly string[];page:WebPageLayout;surface:WebLayoutSurface;customPageId?:string|undefined;project:CanonicalProject;reader:AssetLibraryReader|null;library:readonly WebLayoutComponentGroup[];initialIds:readonly string[];initialViewport?:WebLayoutViewportSize|undefined;boundActionIds?:readonly string[];onLibrary:(groups:readonly WebLayoutComponentGroup[])=>void;onApply:(page:WebPageLayout,ids:readonly string[])=>void;onApplyAndSelect?:((page:WebPageLayout,ids:readonly string[])=>void)|undefined;onClose:()=>void}){
 const startPlan=(group:WebLayoutComponentGroup,base:WebPageLayout):LayoutGroupPlan=>{const plan=emptyLayoutGroupPlan(group,base),source=group.components[0],target=base.components.find(row=>row.id===initialTarget);return {...plan,mode:singleTarget?'replace':initialMode??'insert',scopes:initialScopes??plan.scopes,...(singleTarget&&source&&target?.kind===source.kind?{mapping:{[source.id]:target.id}}:{})};};
 const related=presetPicker?.related;
 const draft=related?.draft;
 const initialGroup=library.find(row=>row.id===(draft?.groupId??initialGroupId))??library[0];
 const restored=initialGroup?.id===draft?.groupId?draft:undefined;
 const startViewport=restored?.viewport??initialViewport;
 const [previewViewport,setPreviewViewport]=useState(startViewport);
 const [editorOpen,setEditorOpen]=useState(false),editorEntry=useRef<HTMLButtonElement>(null);
 const [versionOpen,setVersionOpen]=useState(false),versionEntry=useRef<HTMLButtonElement>(null);
 const sourceEntry=useRef<HTMLSelectElement>(null),relatedEntry=useRef<HTMLSelectElement>(null);
 const dialog=useRef<HTMLDialogElement>(null),inspector=useRef<HTMLElement>(null),[initialBase]=useState(()=>structuredClone(page)),[task,setTask]=useState<Task>(reuseOnly?'use':library.length?'use':'save'),[selectedId,setSelectedId]=useState(initialGroup?.id??''),[captureIds,setCaptureIds]=useState<readonly string[]>(()=>initialIds.filter(id=>page.components.some(row=>row.id===id))),[name,setName]=useState('我的组件组合'),[variantName,setVariantName]=useState(''),[search,setSearch]=useState(''),[kind,setKind]=useState('all'),[message,setMessage]=useState(''),[comparison,setComparison]=useState(restored?.comparison??'after'),[device,setDevice]=useState<'desktop'|'mobile'>(()=>restored?.device??(related&&startViewport?webLayoutViewportDevice(startViewport.width,startViewport.height,!!customPageId):'desktop')),[previewRequest,setPreviewRequest]=useState(0),[plan,setPlan]=useState<LayoutGroupPlan|undefined>(()=>restored?.plan??(initialGroup?startPlan(initialGroup,page):undefined)),
  [undo,setUndo]=useState<LayoutGroupPlan[]>(restored?.undo??[]),[redo,setRedo]=useState<LayoutGroupPlan[]>(restored?.redo??[]);
 const base=presetPicker?page:initialBase;
 const [isolate,setIsolate]=useState(restored?.isolate??false);
 const [narrowPanel,setNarrowPanel]=useState<LayoutPresetPanel>(restored?.narrowPanel??'parameters');
 const stackIndex=related?.targets.findIndex(row=>row.id===initialTarget)??-1;
 const hiddenAbove=isolate&&stackIndex>0?related?.targets.slice(0,stackIndex).map(row=>row.id):undefined;
 const remember=related?.remember;
 useLayoutEffect(()=>{
  remember?.({groupId:selectedId,plan,undo,redo,comparison,device,viewport:previewViewport,isolate,narrowPanel});
 },[remember,selectedId,plan,undo,redo,comparison,device,previewViewport,isolate,narrowPanel]);
 useLayoutEffect(()=>{
  const panel=dialog.current;
  panel?.showModal();
  if(presetPicker){
   const entry=relatedEntry.current??sourceEntry.current;
   entry?.focus({preventScroll:true});
   if(panel&&panel.ownerDocument.activeElement!==entry){
    panel.querySelector<HTMLButtonElement>('.layout-preset-narrow-switch [aria-pressed="true"]')?.focus({preventScroll:true});
   }
  }
  return ()=>{if(panel?.open)panel.close();};
 },[]);
 const group=library.find(row=>row.id===selectedId),pages=readWebPlayerAppearance(project)?.skin?.layout?.pages??[],actions=webLayoutActions(surface),filtered=base.components.filter(row=>(kind==='all'||row.kind===kind)&&`${row.name??''} ${row.text}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
 const choose=(row:WebLayoutComponentGroup,scopes?:readonly LayoutGroupScope[])=>{
  setSelectedId(row.id);setName(row.name);setVariantName(layoutGroupCopyName(row.name,library));
  const next=startPlan(row,base);
  setPlan(scopes?{...next,scopes}:presetPicker&&plan?{
   ...next, scopes:plan.scopes, device:plan.device, dx:plan.dx, dy:plan.dy,
   replaceMissing:plan.replaceMissing, allowMissingVariables:plan.allowMissingVariables,
  }:next);
  setUndo([]);setRedo([]);setMessage('');
 };
 const edit=(next:LayoutGroupPlan)=>{if(!plan||JSON.stringify(next)===JSON.stringify(plan))return;setUndo(rows=>[...rows.slice(-39),structuredClone(plan)]);setRedo([]);setPlan(next);setMessage('');};
 const computation=useMemo(()=>{if(task!=='use'||!group||!plan)return {result:null,error:''};try{return {result:applyLayoutComponentGroup(base,surface,group,plan,project,boundActionIds,reservedIds),error:''};}catch(error){return {result:null,error:(error as Error).message};}},[base,surface,group,plan,project,boundActionIds,reservedIds,task]),result=computation.result,previewPage=comparison==='before'||task!=='use'?base:result?.page??base;
 const preview=useMemo(()=>{try{return {project:layoutBatchPreviewProject(project,previewPage,surface,customPageId),error:''};}catch(error){return {project:null,error:(error as Error).message};}},[project,previewPage,surface,customPageId]),error=presetPicker?.error||computation.error||preview.error;
 const canApply=task==='use'&&!error&&!!result?.changes.length&&!!preview.project;
 const applyNext=related?.onApplyNext;
 const adopt=(commit:(page:WebPageLayout,ids:readonly string[])=>void)=>{
  if(!canApply||!result)return;
  commit(result.page,result.ids);
  if(group&&plan)presetPicker?.onAdopted(group.id,plan.scopes);
 };
 const presetCandidate=presetPicker&&canApply?result?.page.components.find(row=>row.id===initialTarget):undefined;
 const attempt=(action:()=>void)=>{try{action();}catch(error){setMessage((error as Error).message);}};
 const saveSelection=(update:boolean)=>attempt(()=>{const row=captureLayoutComponentGroup(base,surface,captureIds,update&&group?group.id:nextLayoutGroupId(library),name,boundActionIds);onLibrary(saveLayoutComponentGroup(library,row));choose(row);setTask('use');setMessage('已保存到工程组合库，页面组件保留。选择范围并采用后才写入页面；应用外观并保存工程后保留。');});
 const closeVersion=()=>{
  setVersionOpen(false);
  requestAnimationFrame(()=>versionEntry.current?.focus({preventScroll:true}));
 };
 const scopes=(value:readonly LayoutGroupScope[],change:(next:readonly LayoutGroupScope[])=>void,prefix:string)=><div className='layout-group-scopes'>{Object.entries(LAYOUT_GROUP_SCOPES).map(([id,label])=><label key={id}><input type='checkbox' aria-label={`${prefix}${label}`} checked={value.includes(id as LayoutGroupScope)} onChange={event=>change(event.target.checked?[...value,id as LayoutGroupScope]:value.filter(key=>key!==id))}/>{label}</label>)}</div>;
 const presetTarget=initialTarget?base.components.find(row=>row.id===initialTarget):undefined;
 const recentPreset=presetPicker?.recent;
 const navigation=presetPicker?.navigation;
 const recentGroup=recentPreset&&library.find(row=>row.id===recentPreset.groupId);
 const presetAsset=presetPicker?group?.components[0]?.assetId:undefined;
 const missingPresetAsset=presetAsset&&!webPlayerCoverAssets(project).some(asset=>String(asset.assetId??asset.id)===presetAsset);
 const title=presetPicker&&presetTarget?`为「${componentName(presetTarget)}」取用预设`:reuseOnly?(singleTarget?'从模板局部取用':'从组合变体取用'):'自由组件组合库';
 const sourceLabel=presetPicker?'预设来源':reuseOnly?'可取用来源':'已保存组合';
 const selectOption=(row:WebLayoutComponentGroup)=><option key={row.id} value={row.id}>{row.name}{!presetPicker&&` · ${row.components.length}个`}</option>;
 const sourceSelect=library.length>0&&<label>{sourceLabel}<select ref={sourceEntry} aria-label={presetPicker?sourceLabel:'选择自由组件组合'} value={selectedId} onChange={event=>{const row=library.find(row=>row.id===event.target.value);if(row)choose(row);}}>
  {!presetPicker?<><option value=''>选择组合</option>{library.map(selectOption)}</>:<><option value='' disabled>选择同类预设</option>{['我的工程','内置预设'].map((label,index)=>{
   const rows=library.filter(row=>presetPicker.projectIds.has(row.id)===(index===0));
   return rows.length>0&&<optgroup key={label} label={label}>{rows.map(selectOption)}</optgroup>;
  })}</>}
 </select></label>;
 return <dialog ref={dialog} className='native-object-batch-dialog layout-component-group-dialog' data-preset-selection={!!presetPicker||undefined} data-narrow-panel={narrowPanel} aria-label={title} onCancel={event=>{event.preventDefault();onClose();}}><header><div><h3>{title}</h3><p>{fixedTarget?'比较所选组件在取用前后的画面，再采用到页面草稿。':reuseOnly?'只生成本次组合编辑的独立候选；采用后回到组合草稿，来源和游戏页面保留。':'多选保存，跨页取用，保留各自例外。组合库的保存与页面候选的采用分别进行。'}</p>{related&&<p>正在比较遮挡对象，可随时返回原比较。{related.selectedInBatch?'选区内仍可单独保留此对象原设置。':''}</p>}</div><button type='button' aria-label={presetPicker?'关闭预设取用':reuseOnly?'关闭变体取用候选':'关闭自由组件组合库'} onClick={onClose}>关闭 ×</button></header>
  {presetPicker&&<LayoutPresetNarrowSwitch panel={narrowPanel} onChange={setNarrowPanel}/>}
  {presetPicker&&error&&<p role='alert' className='native-batch-error layout-preset-error'>{error}</p>}
  <div className='native-batch-body'><section ref={inspector} className='native-batch-inspector layout-group-inspector' aria-label='自由组件组合设置'>{!presetPicker&&<ObjectEditingTaskBar tasks={reuseOnly?TASKS.filter(row=>row.id==='use').map(row=>singleTarget?{...row,description:'选择模板，按类别替换已选组件；先静音比较，再明确采用。'}:row):TASKS} value={task} onChange={next=>{setTask(next);setMessage('');inspector.current?.scrollTo?.({top:0});}} label='自由组件组合任务' objectName={group?.name??'保存你的第一组组件'} scope={reuseOnly?`${library.length}个可取用来源`:`${library.length}/24个工程组合`}/>}
   {related&&related.targets.length>1&&<label className='layout-preset-layer-select'>相叠对象 · 由上到下
    <select ref={relatedEntry} aria-label='选择相叠对象' value={initialTarget}
      onChange={event=>related.onSelectTarget(event.currentTarget.value)}>
     {related.targets.map((row,index)=><option key={row.id} value={row.id}>{index+1}. {row.label}</option>)}
    </select>
   </label>}
   {sourceSelect}
   {navigation&&<div className='layout-preset-neighbors' role='group' aria-label='连续取用同类组件'>
    <button type='button' disabled={!navigation.previous} title={navigation.previous?.label} onClick={()=>{if(navigation.previous)navigation.move(navigation.previous.id,group?.id,plan?.scopes);}}>← 上一个同类组件</button>
    <small>{navigation.position}</small>
    <button type='button' disabled={!navigation.next} title={navigation.next?.label} onClick={()=>{if(navigation.next)navigation.move(navigation.next.id,group?.id,plan?.scopes);}}>下一个同类组件 →</button>
   </div>}
   {recentGroup&&recentPreset&&<button type='button' onClick={()=>{choose(recentGroup,recentPreset.scopes);setComparison('after');}}>沿用上次 · {recentGroup.name}</button>}
   {presetPicker?.importTools}{missingPresetAsset&&<p role='alert'>这个预设的图片缺失。可先取用其他类别，再为当前组件选择图片。</p>}{presetPicker?.save(presetCandidate)}
   {!reuseOnly&&group&&<div className='layout-group-row'>
    <button ref={editorEntry} type='button' onClick={()=>setEditorOpen(true)}>编辑库内组合</button>
    {library.length>1&&<button ref={versionEntry} type='button' disabled={!base.components.length} onClick={()=>setVersionOpen(true)}>对照另一套自由组合</button>}
   </div>}
   {task==='save'&&<><label>组合名称<input aria-label='自由组件组合名称' maxLength={60} value={name} onChange={event=>setName(event.target.value)}/></label><label>搜索页面组件<input type='search' aria-label='搜索组合保存组件' value={search} onChange={event=>setSearch(event.target.value)}/></label><label>类型<select aria-label='组合保存组件类型' value={kind} onChange={event=>setKind(event.target.value)}><option value='all'>所有类型</option>{Object.entries(kinds).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label><div className='layout-group-row'><button type='button' onClick={()=>setCaptureIds([...new Set([...captureIds,...filtered.map(row=>row.id)])])}>加入筛选结果</button><button type='button' onClick={()=>setCaptureIds(captureIds.filter(id=>!filtered.some(row=>row.id===id)))}>移除筛选结果</button><button type='button' onClick={()=>setCaptureIds([])}>清空保存选区</button></div><p>已选{captureIds.length}个；筛选不丢失选区。按页面图层顺序保存，相对位置、手机覆盖与隐藏／锁定一并保留。</p><ul className='native-batch-object-list'>{filtered.map(row=><li key={row.id}><label><input type='checkbox' aria-label={'保存自由组合成员：'+componentName(row)} checked={captureIds.includes(row.id)} onChange={event=>setCaptureIds(event.target.checked?[...captureIds,row.id]:captureIds.filter(id=>id!==row.id))}/><span>{componentName(row)}<small>{kinds[row.kind]}{boundActionIds.includes(row.id)?' · 详情动作绑定':''}</small></span></label></li>)}</ul><div className='layout-group-row'><button type='button' disabled={!captureIds.length} onClick={()=>saveSelection(false)}>保存选区为新组件组合</button><button type='button' disabled={!group||!captureIds.length} onClick={()=>saveSelection(true)}>用选区更新所选组件组合</button></div><p>页面引用和变量绑定保留当前作品的对应；详情动作绑定组件请继续在详情工作台复用。库记录与放入页面的副本独立。</p></>}
   {task==='use'&&group&&plan&&<><label hidden={singleTarget}>本次取用方式<select aria-label='自由组合取用方式' value={plan.mode} onChange={event=>edit({...plan,mode:event.target.value as LayoutGroupPlan['mode']})}><option value='insert'>插入为独立的新组件</option><option value='replace'>对应并替换已有组件</option></select></label>{plan.mode==='replace'&&<><p>{fixedTarget?'取用目标为刚才选中的组件。未勾选类别保留原设置。':'同类且名称唯一时建议对应；重名或不确定时请明确选择。同一目标不能同时对应两个成员。未勾选类别保留目标原样。'}</p>{scopes(plan.scopes,value=>edit({...plan,scopes:value}),'组合取用')}<label><input type='checkbox' aria-label='自由组合空字段恢复继承' checked={plan.replaceMissing} onChange={event=>edit({...plan,replaceMissing:event.target.checked})}/>来源未设置的字段在所选类别恢复继承</label></>}<details><summary>位置范围与整体偏移</summary><label>位置作用设备<select aria-label='自由组合位置设备' value={plan.device} onChange={event=>edit({...plan,device:event.target.value as LayoutGroupPlan['device']})}><option value='both'>桌面与手机</option><option value='desktop'>仅桌面</option><option value='mobile'>仅手机</option></select></label><div className='layout-group-row'>{(['dx','dy'] as const).map(key=><label key={key}>{key==='dx'?'横向偏移':'纵向偏移'}<input type='number' step={1} aria-label={`自由组合${key==='dx'?'横向':'纵向'}偏移`} value={Number.isFinite(plan[key])?plan[key]:''} onChange={event=>edit({...plan,[key]:event.target.value===''?NaN:Number(event.target.value)})}/></label>)}</div><p>按各自锚点统一偏移百分比，保留成员间的位置关系。超出位置范围时提示，不会把成员分别挤压；替换时锁定目标的位置保留。插入时完整复制组件，设备范围只限定偏移。</p></details>{!presetPicker&&<p>本次参与{plan.enabled.length}/{group.components.length}个成员；{reuseOnly?'当前'+reuseNoun:'当前页'}{base.components.length}{singleTarget&&reuseNoun==='模板'?'个组件。':`/${WEB_LAYOUT_COMPONENT_LIMIT}个组件。`}</p>}
    {(!presetPicker||group.components[0]?.kind==='button'&&plan.scopes.includes('behavior'))&&<ol className='layout-group-members'>{group.components.map(source=>{const enabled=plan.enabled.includes(source.id),memberScopes=plan.memberScopes[source.id]??plan.scopes,behavior=plan.mode==='insert'||memberScopes.includes('behavior'),navigation=plan.navigation[source.id]??'source';return <li key={source.id}>{!presetPicker&&<label><input type='checkbox' aria-label={'取用自由组合成员：'+componentName(source)} checked={enabled} onChange={event=>edit({...plan,enabled:event.target.checked?[...plan.enabled,source.id]:plan.enabled.filter(id=>id!==source.id)})}/><strong>{componentName(source)}</strong><small>{kinds[source.kind]}</small></label>}{enabled&&<>{plan.mode==='replace'&&!presetPicker&&<>{fixedTarget?<p>取用目标 · {componentName(base.components.find(row=>row.id===initialTarget)??source)}</p>:<label>目标组件<select aria-label={'自由组合目标：'+componentName(source)} value={plan.mapping[source.id]??''} onChange={event=>edit({...plan,mapping:{...plan.mapping,[source.id]:event.target.value}})}><option value=''>选择同类目标</option>{base.components.filter(row=>row.kind===source.kind).map(row=><option key={row.id} value={row.id}>{componentName(row)}{row.locked?' · 位置锁定':''}</option>)}</select></label>}<details><summary>本成员独立范围</summary><label><input type='checkbox' aria-label={'独立取用范围：'+componentName(source)} checked={Object.hasOwn(plan.memberScopes,source.id)} onChange={event=>{const next={...plan.memberScopes};if(event.target.checked)next[source.id]=[...plan.scopes];else delete next[source.id];edit({...plan,memberScopes:next});}}/>不用整组范围，单独选择此成员类别</label>{Object.hasOwn(plan.memberScopes,source.id)&&scopes(memberScopes,value=>edit({...plan,memberScopes:{...plan.memberScopes,[source.id]:value}}),`成员${componentName(source)}取用`)}</details></>}{source.kind==='button'&&behavior&&<details open={!actions.includes(source.action)}><summary>按钮动作与页面去向</summary><label>本页动作<select aria-label={'自由组合动作：'+componentName(source)} value={plan.actions[source.id]??source.action} onChange={event=>edit({...plan,actions:{...plan.actions,[source.id]:event.target.value}})}>{!actions.includes(source.action)&&!plan.actions[source.id]&&<option value={source.action}>来源动作不适用，请选择</option>}{actions.map(action=><option key={action} value={action}>{WEB_LAYOUT_ACTION_LABELS[action]}</option>)}</select></label><label>页面去向<select aria-label={'自由组合去向：'+componentName(source)} value={navigation} onChange={event=>edit({...plan,navigation:{...plan.navigation,[source.id]:event.target.value}})}><option value='source'>保留来源去向{source.navigation?.kind==='page'?' · '+(pages.find(page=>page.id===(source.navigation as {pageId:string}).pageId)?.name??'来源页缺失'):source.navigation?.kind==='back'?' · 返回上一页':''}</option><option value='none'>只执行所选按钮动作</option><option value='back'>返回上一页</option>{pages.map(page=><option key={page.id} value={'page:'+page.id}>打开{page.name}</option>)}</select></label><p>存在页面去向时，点击会先执行页面跳转；选择“只执行所选按钮动作”可清除原去向。</p></details>}</>}</li>;})}</ol>}<details><summary>缺失变量与回退</summary><label><input type='checkbox' aria-label='自由组合允许缺失变量回退' checked={plan.allowMissingVariables} onChange={event=>edit({...plan,allowMissingVariables:event.target.checked})}/>明确保留缺失变量的回退配置</label><p>组合保留当前作品的变量ID；不会自动创建或合并变量。缺失变量的动作无法改变游戏数据，建议先修复变量。</p></details>{!reuseOnly&&<details><summary>将本次候选保存为变体</summary><label>变体名称<input aria-label='自由组合候选变体名称' maxLength={60} value={variantName} placeholder={layoutGroupCopyName(group.name,library)} onChange={event=>setVariantName(event.target.value)}/></label><button type='button' disabled={!!error||!result?.ids.length} onClick={()=>attempt(()=>{if(!result)return;const name=variantName.trim()||layoutGroupCopyName(group.name,library),saved=captureLayoutComponentGroup(result.page,surface,result.ids,nextLayoutGroupId(library),name,boundActionIds);onLibrary(saveLayoutComponentGroup(library,saved));setVariantName('');setMessage('本次候选已另存为工程组合，页面尚未采用。可继续比较，或明确采用到页面。');})}>将本次候选另存组件组合</button></details>}</>}
   {task==='use'&&!group&&<p>{presetPicker?'选择同类预设，或将当前组件保存为第一个模板。':'先保存一个组件选区，再到这里整组或局部取用。'}</p>}
   {task==='manage'&&group&&<><label>组合名称<input aria-label='管理自由组件组合名称' value={name} maxLength={60} onChange={event=>setName(event.target.value)}/></label><button type='button' onClick={()=>attempt(()=>{onLibrary(saveLayoutComponentGroup(library,{...group,name:layoutGroupName(name)}));setMessage('已更新组合名称，页面副本保留。');})}>更新自由组合名称</button><button type='button' onClick={()=>attempt(()=>{const saved={...structuredClone(group),id:nextLayoutGroupId(library),name:layoutGroupCopyName(group.name,library)};onLibrary(saveLayoutComponentGroup(library,saved));choose(saved);setMessage('已复制为独立组合，可从当前选区更新或取用候选继续另存。');})}>复制为独立组件组合</button><button type='button' onClick={()=>{const next=library.filter(row=>row.id!==group.id);onLibrary(next);if(next[0])choose(next[0]);else{setSelectedId('');setPlan(undefined);setTask('save');}setMessage('已移除库记录，已放入页面的组件保留；关闭组合库后可用父历史撤销。');}}>移除所选自由组件组合</button><p>修改库记录不会自动更新已放入页面的副本。可用当前选区更新组合，或对应已有组件后局部取用。</p></>}
   {message&&<p role='status' className='layout-group-notice'>{message}</p>}
  </section><section className='native-batch-preview' aria-label='自由组件组合静音候选'><div className='native-batch-result-summary' role='status'><strong>{task==='save'?`准备保存${captureIds.length}个组件`:result?`${plan?.mode==='insert'?'将加入':'将修改'}${result.changes.length}个组件`:'工程组合库'}</strong><label>比较画面<select aria-label='自由组合比较画面' value={comparison} onChange={event=>setComparison(event.target.value)}><option value='after'>{presetPicker&&group?`候选 · ${group.name}`:'本次取用候选'}</option><option value='before'>进入时的页面</option></select></label>{!presetPicker&&<label>试看设备<select aria-label='自由组合试看设备' value={device} onChange={event=>setDevice(event.target.value as typeof device)}><option value='desktop'>桌面</option><option value='mobile'>手机</option></select></label>}{stackIndex>0&&<label><input type='checkbox' checked={isolate} onChange={event=>setIsolate(event.currentTarget.checked)}/>暂隐上层（仅预览）</label>}<button type='button' onClick={()=>setPreviewRequest(value=>value+1)}>放大预览</button><span>{reuseOnly?`静音真实播放器。采用后只进入本次${reuseNoun}草稿，可整步撤销；来源记录保留。`:'静音真实播放器。采用前页面保留；采用后可在主页面直接拖动、逐项编辑，并一次撤销。'}</span></div>{presetPicker&&comparison==='before'&&canApply&&<p>正在比较原画面，采用时会写入当前预设候选。</p>}{!presetPicker&&error&&<p role='alert' className='native-batch-error'>{error}</p>}<PlayerSkinPreview viewportComparison locateLayoutComponent={presetPicker&&initialTarget?{id:initialTarget,surface,issueNavigation:presetPicker.issueNavigation,hiddenAbove}:undefined} initialViewport={startViewport} onViewportChange={setPreviewViewport} project={preview.project} reader={reader} surface={presetPicker?.previewSurface??surface} customPageId={customPageId} setSurface={()=>{}} previewDevice={device} onPreviewDevice={setDevice} fixedSurface fitHeight hideStateExperiment openRequest={previewRequest}/></section></div>
  <section className='native-batch-review' aria-label='自由组件组合取用明细'><details><summary>查看取用明细 · {result?.changes.length??0}个组件{result?.skipped.length?` · ${result.skipped.length}项保留`:''}</summary>{result&&<div><ul>{result.changes.map(row=><li key={row.id}><strong>{row.label}</strong>：{row.fields.join('、')}</li>)}</ul>{result.skipped.map(row=><p key={row}>{row}</p>)}{!!result.missingVariables.length&&<p>保留回退的变量：{result.missingVariables.join('、')}</p>}</div>}</details></section>
  {versionOpen&&group&&<LayoutGroupVersionDialog page={base} surface={surface} customPageId={customPageId} project={project}
   reader={reader} original={group} sources={library.filter(row=>row.id!==group.id)} initialIds={initialIds} initialViewport={previewViewport}
   onClose={closeVersion} onSave={saved=>{
    onLibrary(saveLayoutComponentGroup(library,saved));closeVersion();
    setMessage('库内组合已局部更新，可继续取用，或在外观工作台整步撤销。');
   }}/>}
  {editorOpen&&group&&<LayoutComponentGroupEditor initialViewport={previewViewport} group={group} library={library} project={project} reader={reader} originPage={base} originSurface={surface} customPageId={customPageId} onSave={saved=>{onLibrary(saveLayoutComponentGroup(library,saved));choose(saved);setEditorOpen(false);setTask('use');setMessage('已保存组合成员，页面尚未改变；可选择范围后明确取用。');requestAnimationFrame(()=>editorEntry.current?.focus({preventScroll:true}));}} onClose={()=>{setEditorOpen(false);requestAnimationFrame(()=>editorEntry.current?.focus({preventScroll:true}));}}/>}
  <footer><div><button type='button' disabled={!undo.length||task!=='use'} onClick={()=>{const previous=undo.at(-1);if(previous&&plan){setRedo([...redo,structuredClone(plan)]);setUndo(undo.slice(0,-1));setPlan(previous);setMessage('');}}}>撤销本次取用参数</button><button type='button' disabled={!redo.length||task!=='use'} onClick={()=>{const next=redo.at(-1);if(next&&plan){setUndo([...undo,structuredClone(plan)]);setRedo(redo.slice(0,-1));setPlan(next);setMessage('');}}}>重做本次取用参数</button></div><div><button type='button' onClick={onClose}>{related?'返回原比较':reuseOnly?'取消本次局部取用':'关闭，保留已保存的库记录'}</button>{onApplyAndSelect&&result&&result.ids.length>1&&<button type='button' disabled={!canApply} onClick={()=>onApplyAndSelect(result.page,result.ids)}>采用并多选成员</button>}
   {navigation?.next&&<button type='button' disabled={!canApply} onClick={()=>{
    if(canApply&&result&&navigation.next)navigation.move(navigation.next.id,group?.id,plan?.scopes,result.page);
   }}>采用并取用下一项</button>}
   {applyNext&&<button type='button' disabled={!canApply} onClick={()=>adopt(applyNext)}>采用并查看下一层</button>}
   <button type='button' className='native-batch-apply' disabled={!canApply} onClick={()=>adopt(onApply)}>{related?'采用并返回原比较':reuseOnly?'采用局部取用到'+reuseNoun+'草稿':'采用组合到页面草稿'}</button></div></footer>
 </dialog>;
}
