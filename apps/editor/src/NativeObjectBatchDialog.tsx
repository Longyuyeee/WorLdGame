import {NativeBatchBindingFields} from './NativeBatchBindingFields';
import {NATIVE_CONTENT_PRESETS} from './native-content-presets';
import {WEB_NATIVE_CONTENT_STATES,webNativePresetReferenceKey,type WebNativeContentScope} from '@world-studio/project-domain';
import {NativeBatchContentFields} from './NativeBatchContentFields';
import {useCallback,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {applyWebPlayerAppearance,DEFAULT_WEB_PLAYER_APPEARANCE,readWebPlayerAppearance,WEB_NATIVE_PART_LABELS,webPlayerFontAssets,webNativeContentEditable,type WebLayoutVisualState,type WebLayoutViewportSize,type CanonicalProject,type WebNativeObjectDescriptor,type WebNativeObjectGroup,type WebNativeObjectStyle,type WebNativeRegionSurface,type WebPlayerScreens} from '@world-studio/project-domain';
import type {AppearanceFlowSample} from "@world-studio/player-shell";
import {PlayerSkinPreview} from './player-skin-preview';
import type {AssetLibraryReader} from './asset-library-card';
import {captureNativeStyleRecipe,compatibleNativeStyle,nextNativeStyleId,saveNativeObjectStyle,type NativeStyleOptions} from './native-object-styles';
import {applyNativeObjectBatch,emptyNativeBatchPlan,resolveNativeBatchSource,nativeObjectAncestors,nativeObjectDescendants,NATIVE_BATCH_LAYOUT_FIELDS,NATIVE_BATCH_LAYOUT_CHOICES,NATIVE_BATCH_NUMBER_STYLES,NATIVE_BATCH_TEXT_STYLES,type NativeBatchField,type NativeBatchPlan,type NativeBatchResult} from './native-object-batch';
import {NativeBatchPresetSources} from './NativeBatchPresetSources';
import {describeNativeObjectPreset,type NativeObjectPresetSource,type NativePresetView} from './native-object-reuse';
import {NativeGroupComparisonPreview} from './NativeGroupComparisonPreview';
import {NativePresetSelectionReview} from './NativePresetSelectionReview';
import {NativeSelectionRecipeCapture} from './NativeSelectionRecipeCapture';
import {captureNativeSelectionRecipe,nextNativeGroupId,saveNativeObjectGroup} from './native-object-groups';
import {NativeStyleRecipeCapture,NativeStyleRecipeEditor} from './NativeStyleRecipePanel';
import {LayoutPresetNarrowSwitch,type LayoutPresetPanel} from './LayoutPresetNarrowSwitch';
import './styles/native-object-batch.css';
import './styles/layout-batch.css';

export interface NativeBatchMemberContext {readonly name:string;readonly surface:WebNativeRegionSurface;readonly targetIds:Readonly<Record<string,string>>;readonly previewProject:(screens:WebPlayerScreens)=>CanonicalProject;}
export interface NativePresetContinuation { task: 'style'|'content'; plan: NativeBatchPlan; viewDevice:'desktop'|'mobile' }
export interface NativePresetComparisonSeed {styleId:string;viewport:WebLayoutViewportSize|undefined;take:NativeStyleOptions;trigger:HTMLButtonElement}

const batchSource=(plan:NativeBatchPlan):NativeObjectPresetSource|undefined=>plan.groupMember
  ??(plan.styleId?{kind:'style',id:plan.styleId}:undefined);

interface NativeSelectionTransfer {
  ids:readonly string[];
  objects:readonly WebNativeObjectDescriptor[];
  groupId:string;
  device:'desktop'|'mobile';
  getViewport:()=>WebLayoutViewportSize|undefined;
}

function appearanceWithNativeScreens(project:CanonicalProject,screens:WebPlayerScreens){
  const appearance=readWebPlayerAppearance(project)??DEFAULT_WEB_PLAYER_APPEARANCE;
  if(!appearance.skin)throw Error('当前页面外观尚未准备好，请返回外观草稿后重试。');
  const {libraryOnly:_library,...skin}=appearance.skin;
  return applyWebPlayerAppearance(project,{...appearance,skin:{...skin,screens}});
}

export function NativeObjectBatchDialog({screens,objects,surface,initialId,initialIds,initialDevice,initialSource,initialTask,independentViewport=false,startPicking=false,project,reader,prepareScreens,appearanceSample,onApply,onSaveRecipe,onSaveSelectionRecipe,onTakeSelectionRecipe,onClose,memberContext,presetTarget,presetSelection=false,initialViewport,continuation,onMovePreset,onCompareStyle,importTools,selectionTransferTools,importOpen=false}:{
  appearanceSample?:AppearanceFlowSample|undefined;
  independentViewport?:boolean;
  initialTask?:"appearance"|"style"|undefined;
  prepareScreens?:((screens:WebPlayerScreens)=>WebPlayerScreens)|undefined;
  importTools?:import('react').ReactNode;
  selectionTransferTools?:((selection:NativeSelectionTransfer)=>import('react').ReactNode)|undefined;
  importOpen?:boolean;
  onCompareStyle?:((seed:NativePresetComparisonSeed)=>void)|undefined;
  onSaveRecipe?:(screens:WebPlayerScreens,name:string)=>void;
  onSaveSelectionRecipe?:((screens:WebPlayerScreens,group:WebNativeObjectGroup)=>void)|undefined;
  onTakeSelectionRecipe?:((groupId:string,ids:readonly string[],viewport:WebLayoutViewportSize|undefined,excludeSuggestedIds?:readonly string[])=>void)|undefined;
  presetSelection?:boolean;
  initialSource?:NativeObjectPresetSource|undefined;
  startPicking?:boolean|undefined;
  continuation?: NativePresetContinuation|undefined; onMovePreset?: ((id:string, resume:NativePresetContinuation, applied?:WebPlayerScreens)=>void)|undefined;
  presetTarget?:WebNativeObjectDescriptor|undefined;initialViewport?:WebLayoutViewportSize|undefined;memberContext?:NativeBatchMemberContext|undefined;screens:WebPlayerScreens;objects:readonly WebNativeObjectDescriptor[];surface:WebNativeRegionSurface;initialId?:string|undefined;initialIds?:readonly string[]|undefined;initialDevice:'desktop'|'mobile';project:CanonicalProject;reader:AssetLibraryReader|null;onApply:(screens:WebPlayerScreens)=>void;onClose:()=>void;
}){
  const inspector=useRef<HTMLElement>(null),dialog=useRef<HTMLDialogElement>(null),[previewRequest,setPreviewRequest]=useState(0),[base,setBase]=useState(()=>structuredClone(screens)),[ids,setIds]=useState<readonly string[]>(()=>[...new Set(initialIds??(initialId?[initialId]:[]))].filter(id=>objects.some(row=>row.id===id)).slice(0,256)),[focused,setFocused]=useState(initialId??objects[0]?.id??''),[focusRequest,setFocusRequest]=useState(0),[viewDevice,setViewDevice]=useState(presetTarget?continuation?.viewDevice??initialDevice:initialDevice),[showSelection,setShowSelection]=useState(true);
  const [discovered,setDiscovered]=useState<readonly WebNativeObjectDescriptor[]>([]),reportObjects=useCallback((rows:readonly WebNativeObjectDescriptor[])=>setDiscovered(previous=>JSON.stringify(previous)===JSON.stringify(rows)?previous:rows),[]);
  const available=useMemo(()=>memberContext?objects:[...discovered,...objects.filter(row=>!discovered.some(other=>other.id===row.id))],[discovered,objects,memberContext]);
  const styles = (base.objectStyles??[]).filter(style=>!presetTarget||compatibleNativeStyle(style.part,presetTarget.part));
  const canEditContent = !presetTarget||webNativeContentEditable(presetTarget.part);
  const resume=presetTarget?continuation:undefined;
  const siblings=onMovePreset&&presetTarget?objects.filter(row=>compatibleNativeStyle(presetTarget.part,row.part)):[];
  const index=siblings.findIndex(row=>row.id===presetTarget?.id);
  const previousTarget=index>=0?siblings[index-1]:undefined, nextTarget=index>=0?siblings[index+1]:undefined;
  const heading = presetTarget ? `为「${presetTarget.label}」取用原生预设` : presetSelection ? '为选区取用原生预设' : memberContext ? '共同编辑组合成员' : '批量编辑原生对象';
  const wideTake={device:'both',state:'all',styleContent:'all',styleContentScope:'all',styleReplace:false} as const;
  const sourceStarted=useRef({A:!!initialSource,B:false});
  const [removedIds,setRemovedIds]=useState<readonly string[]>([]);
  const [selectionPreviewState,setSelectionPreviewState]=useState<WebLayoutVisualState>('normal');
  const [selectionContentScope,setSelectionContentScope]=useState<WebNativeContentScope>('base');
  const [task,setTask]=useState<'objects'|'layout'|'appearance'|'style'|'content'>(()=>resume?.task??initialTask??(presetTarget?(styles.length||!canEditContent?'style':'content'):presetSelection&&(ids.length>1||!!initialSource)?'style':'objects')),[search,setSearch]=useState(''),[kind,setKind]=useState('all'),[message,setMessage]=useState(''),[planA,setPlanA]=useState(()=>resume?{...resume.plan,styleId:styles.some(row=>row.id===resume.plan.styleId)?resume.plan.styleId:''}:{
    ...emptyNativeBatchPlan(initialDevice),...(initialSource?wideTake:{}),
    ...(initialSource?.kind==='style'?{styleId:initialSource.id}:initialSource?{groupMember:initialSource}:{}),
  }),[undoA,setUndoA]=useState<NativeBatchPlan[]>([]),[redoA,setRedoA]=useState<NativeBatchPlan[]>([]),[reviewOpen,setReviewOpen]=useState(false),[reviewPage,setReviewPage]=useState(0),[comparison,setComparison]=useState('after');
  const [narrowPanel,setNarrowPanel]=useState<LayoutPresetPanel>(startPicking?'preview':'parameters');
  const [compareOpen,setCompareOpen]=useState(false),[editSide,setEditSide]=useState<'A'|'B'>('A');
  const [autoPick,setAutoPick]=useState(startPicking);
  useLayoutEffect(()=>{if(importOpen)setAutoPick(false);},[importOpen]);
  const [planB,setPlanB]=useState(()=>emptyNativeBatchPlan(initialDevice));
  const [undoB,setUndoB]=useState<NativeBatchPlan[]>([]),[redoB,setRedoB]=useState<NativeBatchPlan[]>([]);
  const editingB=compareOpen&&editSide==='B';
  const plan=editingB?planB:planA,setPlan=editingB?setPlanB:setPlanA;
  const undo=editingB?undoB:undoA,setUndo=editingB?setUndoB:setUndoA;
  const redo=editingB?redoB:redoA,setRedo=editingB?setRedoB:setRedoA;
  const viewViewport=useRef(initialViewport);
  const rememberComparisonView=useCallback(({viewport,visual,content}:NativePresetView)=>{
    if(viewport)viewViewport.current=viewport;
    if(visual)setSelectionPreviewState(visual);
    if(content)setSelectionContentScope(content==='live'?'base':content);
  },[]);
  const [recipeEditing,setRecipeEditing]=useState(false),[recipeDraft,setRecipeDraft]=useState<WebNativeObjectStyle>();
  const [recipePreviewState,setRecipePreviewState]=useState<WebLayoutVisualState>('normal');
  const [selectionCaptureOpen,setSelectionCaptureOpen]=useState(false),[selectionGroupId,setSelectionGroupId]=useState('');
  const selectionCaptureTrigger=useRef<HTMLButtonElement>(null);
  const closeSelectionCapture=()=>{setSelectionCaptureOpen(false);requestAnimationFrame(()=>selectionCaptureTrigger.current?.focus({preventScroll:true}));};
  const previewSurface=memberContext?.surface??surface;
  const actualId=(id:string)=>memberContext?memberContext.targetIds[id]??'':id,localId=(id:string)=>memberContext?objects.find(row=>memberContext.targetIds[row.id]===id)?.id??'':id;
  const chooseActual=(id:string)=>{const local=localId(id);if(local)focus(local);},toggleActual=(id:string)=>{const local=localId(id);if(local&&!presetTarget)toggle(local);};
  useLayoutEffect(()=>{
    const panel=dialog.current;
    panel?.showModal();
    if(presetTarget)inspector.current?.querySelector<HTMLSelectElement>(task==='content'?'[aria-label="批量内容起点"]':'[aria-label="批量命名方案"]')?.focus({preventScroll:true});
    return()=>{if(panel?.open)panel.close();};
  },[]);
  const edit=(next:NativeBatchPlan)=>{if(JSON.stringify(next)===JSON.stringify(plan))return;setUndo(previous=>[...previous.slice(-39),structuredClone(plan)]);setRedo([]);setPlan(next);setMessage('');setReviewPage(0);};
  const presetDefaults=(wide:boolean)=>{
    const first=!sourceStarted.current[editSide];
    sourceStarted.current[editSide]=true;
    return wide&&(!presetSelection||first)?wideTake:{};
  };
  const selectStyle=(styleId:string)=>{
    const {styleExceptions,groupMember:_group,...next}=plan;
    edit({...next,styleId,...(presetSelection&&styleExceptions?{styleExceptions}:{}),...(styleId?presetDefaults(styles.some(row=>row.id===styleId&&row.recipe)):{})});
  };
  const selectMember=(groupMember:NonNullable<NativeBatchPlan['groupMember']>)=>{
    edit({...plan,styleId:'',groupMember,...(groupMember.memberKey?presetDefaults(true):{})});
  };
  const select=(next:readonly string[])=>{
    const unique=[...new Set(next)];
    if(unique.length>256){setMessage('一次最多选择256个对象，请缩小筛选范围。');return false;}
    if(presetSelection)setRemovedIds(current=>[...new Set([...current,...ids.filter(id=>!unique.includes(id))])].filter(id=>!unique.includes(id)));
    setIds(unique);setMessage('');setReviewPage(0);
    return true;
  };
  const toggle=(id:string)=>{
    if(ids.includes(id))select(ids.filter(value=>value!==id));
    else if(select([...ids,id])&&presetSelection)focus(id);
  };
  const focus=(id:string)=>{setFocused(id);setFocusRequest(value=>value+1);};
  const selected=available.filter(row=>ids.includes(row.id));
  const previewFocus=presetSelection&&task==='style'&&!ids.includes(focused)?selected[0]?.id??'':focused;
  const focusObject=available.find(row=>row.id===previewFocus),filtered=available.filter(row=>(kind==='all'||row.part===kind)&&`${row.label} ${nativeObjectAncestors(available,row.id).map(parent=>parent.label).join(' ')}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  const style=base.objectStyles?.find(row=>row.id===plan.styleId);
  const source=batchSource(plan);
  const comparisonSources=useMemo(()=>presetSelection?[
    ...(base.objectStyles??[]).filter(row=>selected.some(object=>compatibleNativeStyle(row.part,object.part))).map(row=>({kind:'style' as const,id:row.id})),
    ...(base.objectGroups??[]).flatMap(group=>group.members.filter(row=>selected.some(object=>compatibleNativeStyle(row.part,object.part)))
      .map(member=>({kind:'group' as const,id:group.id,memberKey:member.key}))),
  ]:[],[presetSelection,base,selected]);
  const toggleComparison=()=>{
    if(compareOpen){setCompareOpen(false);setEditSide('A');setNarrowPanel('parameters');return;}
    if(!source)return;
    const alternate=comparisonSources.find(row=>webNativePresetReferenceKey(row)!==webNativePresetReferenceKey(source));
    if(!alternate)return;
    if(!planB.styleId&&!planB.groupMember?.memberKey){
      const {styleExceptions:_exceptions,groupMember:_member,...next}=planA;
      setPlanB({...next,styleId:alternate.kind==='style'?alternate.id:'',...(alternate.kind==='group'?{groupMember:alternate}:{})});
      sourceStarted.current.B=true;
    }
    setAutoPick(false);setCompareOpen(true);setTask('style');setNarrowPanel('preview');
  };
  const resolved=useMemo(()=>{try{return resolveNativeBatchSource(base,plan);}catch{return undefined;}},[base,plan.groupMember,plan.styleId]);
  const recipeTarget=style&&focusObject&&ids.includes(focusObject.id)&&compatibleNativeStyle(style.part,focusObject.part)
    ?focusObject:selected.find(row=>style&&compatibleNativeStyle(style.part,row.part));
  const computation=useMemo(()=>{
    try{
      if(recipeEditing&&style){
        const draft=recipeDraft??style,previewBase={...base,objectStyles:base.objectStyles?.map(row=>row.id===draft.id?draft:row)??[draft]};
        const previewPlan:NativeBatchPlan={...emptyNativeBatchPlan(initialDevice),styleId:draft.id,device:'both',state:'all',styleContent:'all'};
        return {result:applyNativeObjectBatch(previewBase,surface,available,ids,previewPlan),error:''};
      }
      return {result:applyNativeObjectBatch(base,surface,available,ids,plan),error:''};
    }catch(error){return {result:null,error:(error as Error).message};}
  },[base,surface,available,ids,plan,initialDevice,recipeEditing,recipeDraft,style]),result=computation.result;
  const possible=useMemo(()=>{
    if(!presetSelection||!resolved)return [];
    if(!plan.styleExceptions)return result?.changes??[];
    const {styleExceptions:_exceptions,...all}=plan;
    try{return applyNativeObjectBatch(base,surface,available,ids,all).changes;}
    catch{return [];}
  },[presetSelection,plan,result,base,surface,available,ids,resolved]);
  const previewFor=useCallback((value:WebPlayerScreens)=>{
    try{return {project:memberContext?memberContext.previewProject(value):appearanceWithNativeScreens(project,prepareScreens?.(value)??value),error:''};}
    catch(error){return {project:null,error:(error as Error).message};}
  },[project,memberContext,prepareScreens]);
  const validation=useMemo(()=>result?previewFor(result.screens):{project:null,error:''},[previewFor,result]);
  const original=useMemo(()=>comparison==='before'||compareOpen?previewFor(base):undefined,[comparison,compareOpen,previewFor,base]);
  const inactivePlan=editingB?planA:planB;
  const inactive=useMemo<{result:NativeBatchResult|null;project:CanonicalProject|null;error:string}|undefined>(()=>{
    if(!compareOpen)return undefined;
    try{
      const result=applyNativeObjectBatch(base,surface,available,ids,inactivePlan);
      return {result,...previewFor(result.screens)};
    }catch(error){return {result:null,project:null,error:(error as Error).message};}
  },[compareOpen,base,surface,available,ids,inactivePlan,previewFor]);
  const active={result,project:validation.project,error:computation.error||validation.error};
  const candidateA=editingB?inactive:active,candidateB=editingB?active:inactive;
  const describeCandidate=(plan:NativeBatchPlan,candidate:typeof inactive)=>{
    const ref=batchSource(plan);
    const name=ref?selected.find(row=>describeNativeObjectPreset(base,row,ref)):undefined;
    return {
      name:name&&ref?describeNativeObjectPreset(base,name,ref)!.label:'选择来源',
      project:ref&&(!plan.groupMember||!!plan.groupMember.memberKey)?candidate?.project??null:null,
      fields:candidate?.result?.changes.find(row=>row.id===previewFocus)?.fields??[],
      summary:`${candidate?.result?.changes.length??0} 个对象有变化`,
      error:candidate?.error??'',
    };
  };
  const changedElsewhere=JSON.stringify(screens)!==JSON.stringify(base);
  const error=changedElsewhere?'外观草稿已在其他位置改变，请关闭后重新打开批量编辑。':computation.error||validation.error||original?.error;
  const compatible=resolved?selected.filter(row=>compatibleNativeStyle(resolved.part,row.part)).length:0;
  const canApply=!recipeEditing&&!error&&!!result?.changes.length&&!!validation.project;
  const saveRecipe=(makeRecipe:()=>WebNativeObjectStyle)=>{
    if(changedElsewhere||!onSaveRecipe)return;
    try{
      const recipe=makeRecipe(),saved=saveNativeObjectStyle(base,recipe),next=prepareScreens?.(saved)??saved;
      appearanceWithNativeScreens(project,next);
      onSaveRecipe(next,recipe.name);
    }catch(cause){setMessage((cause as Error).message);}
  };
  const movePreset=(target:WebNativeObjectDescriptor,applied?:WebPlayerScreens)=>{
    const {device,state,protect,styleContent,styleReplace,styleContentScope,contentPreset,contentScope}=plan;
    const editable=webNativeContentEditable(target.part);
    const supports=(scope:string|undefined)=>!scope||scope==='base'||Object.hasOwn(target.contentSources??{},scope);
    const namedScopes=styleContentScope&&styleContentScope!=='all'?[styleContentScope]:[
      ...Object.keys(style?.content?.states??{}),...Object.keys(style?.mobileContent?.states??{}),
    ];
    const carriesStyle=style&&((styleContent==='appearance'||styleContent==='layout')||editable&&namedScopes.every(supports));
    const carriesContent=contentPreset&&editable&&supports(contentScope)&&(contentPreset!=='save-states'||!!target.contentSources?.save);
    onMovePreset?.(target.id,{viewDevice,task:task==='content'&&editable?'content':'style',plan:{
      ...emptyNativeBatchPlan(initialDevice),device,state,protect,styleContent,styleReplace,styleId:carriesStyle?style.id:'',
      ...(carriesStyle&&styleContentScope?{styleContentScope}:{}),...(carriesContent?{contentPreset,...(contentScope?{contentScope}:{})}:{}),
    }},applied);
  };
  const previewProject=comparison==='before'?original?.project??null:validation.project;
  const previewAppearance=previewProject?readWebPlayerAppearance(previewProject):null,page=previewAppearance?.skin?.layout?.[previewSurface],fonts=webPlayerFontAssets(project);
  const valueText=(value:unknown,label=''):string=>{
    if(value===undefined)return '继承';if(typeof value==='object'){if(label.endsWith(' · 变量文字')&&value&&'variableId' in value)return String(project.variables.variables.find(row=>row.id===(value as {variableId:string}).variableId)?.name??'缺失变量');return '已设置';}if(typeof value==='boolean')return value?'是':'否';
    if(typeof value==='string'){
      if(/ · (自定义文字|文字前缀|文字后缀)$/u.test(label))return value||'空文字';
      if(label.endsWith(' · 文字来源'))return ({native:'跟随游戏原文',custom:'使用自定义文字',variable:'使用变量文字'} as Record<string,string>)[value]??value;
      if(label.endsWith(' · 图标位置'))return value==='after'?'图标在后':'图标在前';
      if(label.endsWith(' · 图标'))return value?String(project.assets.assets.find(asset=>String(asset.assetId??asset.id)===value)?.displayName??value):'不使用图标';
      const layout=Object.values(NATIVE_BATCH_LAYOUT_CHOICES).find(meta=>Object.hasOwn(meta.values,value));if(layout)return String((layout.values as Record<string,string>)[value]);
      if(value.startsWith('asset:'))return String(project.assets.assets.find(asset=>String(asset.assetId??asset.id)===value.slice(6))?.displayName??'字体文件');
    }return String(value);
  };
  const field=(section:'layout'|'appearance',key:string,next:NativeBatchField)=>edit({...plan,[section]:{...plan[section],[key]:next}});
  const numericField=(section:'layout'|'appearance',key:string,range:{label:string;min:number;max:number;fallback:number;unit:string})=>{const operation=(plan[section] as Record<string,NativeBatchField>)[key]??{mode:'keep'};return <div className='native-batch-field' key={key}><label>{range.label}<select aria-label={`批量${range.label}策略`} value={operation.mode} onChange={event=>{const mode=event.target.value as NativeBatchField['mode'];field(section,key,{mode,...(mode==='set'?{value:range.fallback}:mode==='offset'?{value:0}:{})});}}><option value='keep'>保持每个对象原样</option><option value='set'>统一设为</option><option value='offset'>按各自原值增减</option><option value='inherit'>恢复此字段继承</option></select></label><div><input type='number' aria-label={`批量${range.label}数值`} min={operation.mode==='offset'?-Math.max(range.max,range.max-range.min):range.min} max={operation.mode==='offset'?Math.max(range.max,range.max-range.min):range.max} step={1} disabled={!['set','offset'].includes(operation.mode)} value={typeof operation.value==='number'&&Number.isFinite(operation.value)?operation.value:''} onChange={event=>field(section,key,{...operation,value:event.target.value===''?NaN:Number(event.target.value)})}/><small>{range.unit}</small></div></div>;};
  const textField=(key:keyof typeof NATIVE_BATCH_TEXT_STYLES)=>{const label=NATIVE_BATCH_TEXT_STYLES[key],operation=plan.appearance[key]??{mode:'keep'},value=String(operation.value??(key==='font'?'inherit':key==='fontWeight'?'normal':key==='align'?'left':'#7155b6'));const change=(value:string)=>field('appearance',key,{mode:'set',value});return <div className='native-batch-field' key={key}><label>{label}<select aria-label={`批量${label}策略`} value={operation.mode} onChange={event=>field('appearance',key,{mode:event.target.value as NativeBatchField['mode'],...(event.target.value==='set'?{value}:{})})}><option value='keep'>保持每个对象原样</option><option value='set'>统一设为</option><option value='inherit'>恢复此字段继承</option></select></label>{key==='font'?<select aria-label='批量字体取值' disabled={operation.mode!=='set'} value={value} onChange={event=>change(event.target.value)}><option value='inherit'>跟随游戏字体</option><option value='sans'>系统黑体</option><option value='serif'>系统宋体</option>{fonts.map(asset=>{const id=String(asset.assetId??asset.id);return <option key={id} value={'asset:'+id}>{String(asset.displayName??id)}</option>;})}</select>:key==='fontWeight'||key==='align'?<select aria-label={`批量${label}取值`} disabled={operation.mode!=='set'} value={value} onChange={event=>change(event.target.value)}>{(key==='fontWeight'?[['normal','常规'],['bold','加粗']]:[['left','左对齐'],['center','居中'],['right','右对齐']]).map(([id,label])=><option value={id} key={id}>{label}</option>)}</select>:<div className='native-batch-color'><input type='color' aria-label={`批量${label}色板`} disabled={operation.mode!=='set'} value={/^#[a-f\d]{6}$/iu.test(value)?value:'#7155b6'} onChange={event=>change(event.target.value)}/><input aria-label={`批量${label}取值`} disabled={operation.mode!=='set'} value={value} onChange={event=>change(event.target.value)} placeholder={key==='color'?'#RRGGBB':'#RRGGBB 或 transparent'}/></div>}</div>;};
  const layoutChoice=(key:keyof typeof NATIVE_BATCH_LAYOUT_CHOICES)=>{const meta=NATIVE_BATCH_LAYOUT_CHOICES[key],operation=plan.layoutChoices[key]??{mode:'keep'},values:Record<string,string>=meta.values,value=String(operation.value??Object.keys(values)[0]);return <div className='native-batch-field' key={key}><label>{meta.label}<select aria-label={`批量${meta.label}策略`} value={operation.mode} onChange={event=>edit({...plan,layoutChoices:{...plan.layoutChoices,[key]:{mode:event.target.value as NativeBatchField['mode'],...(event.target.value==='set'?{value}:{})}}})}><option value='keep'>保持每个对象原样</option><option value='set'>统一设为</option><option value='inherit'>恢复此字段继承</option></select></label><select aria-label={`批量${meta.label}取值`} disabled={operation.mode!=='set'} value={value} onChange={event=>edit({...plan,layoutChoices:{...plan.layoutChoices,[key]:{mode:'set',value:event.target.value}}})}>{Object.entries(values).map(([id,label])=><option value={id} key={id}>{label}</option>)}</select></div>;};
  const scopeFields=<div className='native-batch-scope'><label>修改范围<select aria-label='批量修改设备' value={plan.device} onChange={event=>{const device=event.target.value as NativeBatchPlan['device'];edit({...plan,device});if(!independentViewport&&!compareOpen&&device!=='both')setViewDevice(device);}}><option value='desktop'>共用外观与排版</option><option value='mobile'>仅手机覆盖</option><option value='both'>共用与手机一起修改</option></select></label><label>外观状态<select aria-label='批量修改状态' value={plan.state} onChange={event=>{const state=event.target.value as NativeBatchPlan['state'];edit({...plan,state});if(presetSelection&&!compareOpen&&state!=='all')setSelectionPreviewState(state);}}><option value='normal'>普通状态</option><option value='all'>全部状态</option><option value='hover'>悬停</option><option value='selected'>选中</option><option value='pressed'>按下</option><option value='disabled'>禁用</option></select></label><label><input type='checkbox' aria-label='保护已有独立字段' checked={plan.protect} onChange={event=>edit({...plan,protect:event.target.checked})}/>保护每个设备／状态已单独设置的字段</label></div>;
  const styleScopeFields=<><label>取用内容<select aria-label='批量方案取用内容' disabled={!resolved} value={plan.styleContent} onChange={event=>edit({...plan,styleContent:event.target.value as NativeBatchPlan['styleContent']})}><option value='appearance'>只取用外观与状态</option><option value='layout'>只取用尺寸与间距</option><option value='content'>只取用文字与图标内容</option><option value='all'>外观、排版与内容</option></select></label>{!resolved?.exact&&<label><input type='checkbox' aria-label='批量方案恢复未设置字段继承' disabled={!resolved} checked={plan.styleReplace} onChange={event=>edit({...plan,styleReplace:event.target.checked})}/>方案未设置的字段在所选范围恢复继承</label>}{resolved&&['content','all'].includes(plan.styleContent)&&<label>方案内容范围<select aria-label='批量方案内容范围' value={plan.styleContentScope??'all'} onChange={event=>edit({...plan,styleContentScope:event.target.value as 'all'|WebNativeContentScope})}><option value='all'>通用与全部语义状态</option><option value='base'>只取用通用内容</option>{Object.entries(WEB_NATIVE_CONTENT_STATES).map(([id,label])=><option key={id} value={id}>只取用{label}状态</option>)}</select></label>}</>;
  return <dialog ref={dialog} className='native-object-batch-dialog' data-preset-selection={presetSelection||recipeEditing||undefined} data-comparing={compareOpen||undefined} data-narrow-panel={narrowPanel} aria-label={heading} onCancel={event=>{event.preventDefault();onClose();}}><header><div><h3>{recipeEditing&&style?'编辑原生配方 · '+style.name:heading}</h3><p>{recipeEditing?'调整后先看实际效果，再更新库中的配方或另存变体。':presetTarget?'取用同类命名方案或文字与图标起点，比较后采用到当前对象。换项沿用适用的预设和范围，手填内容按对象编辑。':presetSelection?(compareOpen?'两套候选共享选区、定位和画幅，取用范围和字段保留分别设置。':'从图层或舞台加入对象，选好预设后逐个确认要取用的参数。'):memberContext?`“${memberContext.name}”的本次独立候选；采用后只进入组合草稿，保存组合和取用到页面仍分别确认。`:'选择对象，再指定要改变的字段。其余设置与游戏动作保留；这里只生成独立候选。'}</p></div><div className='native-selection-header-actions'>
    {presetSelection&&task==='style'&&(comparisonSources.length>1||compareOpen)&&<>
      {compareOpen&&<div className='native-group-comparison-edit' role='group' aria-label='设置哪套选区候选'>
        {(['A','B'] as const).map(side=><button key={side} type='button' aria-pressed={editSide===side} onClick={()=>{setEditSide(side);setMessage('');}}>设置 {side}</button>)}
      </div>}
      <button type='button' aria-pressed={compareOpen} disabled={!compareOpen&&!resolved} onClick={toggleComparison}>{compareOpen?'结束选区对照':'对照另一套选区预设'}</button>
    </>}<button type='button' aria-label={presetTarget?'关闭原生预设':memberContext?'关闭组合共同编辑':'关闭原生批量编辑'} onClick={onClose}>关闭 ×</button></div></header>
    {(presetSelection||recipeEditing)&&<LayoutPresetNarrowSwitch panel={narrowPanel} onChange={setNarrowPanel}/>}
    {(presetSelection||recipeEditing)&&(error||message)&&<p role={error?'alert':'status'} className='native-batch-error layout-preset-error'>{error||message}</p>}
    <div className='native-batch-body'><section ref={inspector} className='native-batch-inspector' aria-label='原生批量参数'>{recipeEditing&&style?.recipe?
    <NativeStyleRecipeEditor style={style} current={recipeTarget?base.objects?.[surface]?.[recipeTarget.id]:undefined}
      targetLabel={recipeTarget?.label} valueText={valueText} disabled={changedElsewhere} onDraft={setRecipeDraft}
      onSave={(draft,copy)=>saveRecipe(()=>copy?{...draft,id:nextNativeStyleId(base)}:draft)}
      onCancel={()=>{setRecipeEditing(false);setMessage('');requestAnimationFrame(()=>inspector.current?.querySelector<HTMLButtonElement>('[data-edit-native-recipe]')?.focus());}}/>
    :<>{!presetSelection&&scopeFields}
    {siblings.length>1&&<div className='native-preset-navigation' role='group' aria-label='连续取用原生预设'>
      <button type='button' disabled={!previousTarget} title={previousTarget?.label} onClick={()=>previousTarget&&movePreset(previousTarget)}>← 上一个同类对象</button>
      <small>{index+1} / {siblings.length}</small>
      <button type='button' disabled={!nextTarget} title={nextTarget?.label} onClick={()=>nextTarget&&movePreset(nextTarget)}>下一个同类对象 →</button>
    </div>}
    {importTools}
    {onCompareStyle&&style&&task==='style'&&<button type='button' onClick={event=>onCompareStyle({
      styleId:style.id,viewport:viewViewport.current,trigger:event.currentTarget,
      take:{content:plan.styleContent,devices:plan.device==='both'?'both':'current',device:viewDevice,state:'all',replace:plan.styleReplace,protect:plan.protect,
       ...(plan.state!=='all'?{appearanceStates:[plan.state]}:{}),
       ...(plan.styleContentScope&&plan.styleContentScope!=='all'?{contentScopes:[plan.styleContentScope]}:{})},
    })}>带当前命名方案去对照</button>}
    <nav role='tablist' aria-label='原生批量编辑步骤'>{([['objects','① 选择对象'],['layout','② 尺寸与间距'],['appearance','③ 外观与状态'],['style','④ 命名方案'],['content','⑤ 文字与图标']] as const).filter(([id])=>presetSelection?id==='objects'||id==='style':!presetTarget||id==='style'||id==='content'&&canEditContent).map(([id,label])=><button key={id} type='button' role='tab' aria-selected={task===id} onClick={()=>{setTask(id);if(inspector.current)inspector.current.scrollTop=0;}}>{presetSelection&&id==='style'?'取用预设':presetTarget||presetSelection?label.slice(2):label}</button>)}</nav>
    {task==='objects'&&<section aria-label='选择批量原生对象'><label>搜索对象<input aria-label='搜索批量原生对象' value={search} onChange={event=>setSearch(event.target.value)} placeholder='名称或所属卡片…'/></label><label>对象类型<select aria-label='筛选批量原生对象类型' value={kind} onChange={event=>setKind(event.target.value)}><option value='all'>所有类型</option>{Object.entries(WEB_NATIVE_PART_LABELS).map(([id,label])=><option value={id} key={id}>{label}</option>)}</select></label><div className='native-batch-selection-tools'>{memberContext&&<button type='button' onClick={()=>select(available.map(row=>row.id))}>选择整个组合</button>}<button type='button' onClick={()=>select([...ids,...filtered.map(row=>row.id)])}>加入筛选结果</button><button type='button' onClick={()=>select(ids.filter(id=>!filtered.some(row=>row.id===id)))}>移除筛选结果</button><button type='button' disabled={!ids.length} onClick={()=>select([])}>清空选区</button></div>{focusObject&&<details><summary>从当前对象选择内部内容</summary><strong>{focusObject.label}</strong><button type='button' onClick={()=>select(nativeObjectDescendants(available,focused))}>选择当前对象与内部内容</button><button type='button' onClick={()=>select(nativeObjectDescendants(available,focused).filter(id=>available.find(row=>row.id===id)?.part==='text'))}>只选内部文字</button><button type='button' onClick={()=>select(nativeObjectDescendants(available,focused).filter(id=>['button','return'].includes(available.find(row=>row.id===id)?.part??'')))}>只选内部按钮</button><button type='button' onClick={()=>select(available.filter(row=>row.part===focusObject.part).map(row=>row.id))}>选择本页同类对象</button></details>}<ul className='native-batch-object-list' aria-label='批量原生对象列表'>{filtered.map(row=>{const parents=nativeObjectAncestors(available,row.id);return <li key={row.id} style={{paddingInlineStart:Math.min(parents.length,8)*10}}><label><input type='checkbox' aria-label={(memberContext?'共同选择组合成员：':'批量选择原生对象：')+row.label} checked={ids.includes(row.id)} onChange={()=>toggle(row.id)}/><span>{row.label}{row.hidden?' · 当前隐藏':''}<small>{WEB_NATIVE_PART_LABELS[row.part]}{parents.length?' · 属于'+parents.at(-1)!.label:''}</small></span></label><button type='button' aria-label={'定位对象：'+row.label} onClick={()=>focus(row.id)}>定位</button></li>;})}</ul>{!filtered.length&&<p>当前筛选没有对象；隐藏在筛选之外的选择仍保留。</p>}</section>}
    {task==='layout'&&<section aria-label='批量尺寸与间距'><p>按各自有效原值增减会保留对象之间的差异。行列间隔沿用统一间隔，上下外边距沿用上下外间距；没有配置起点时，宽度按100%，其他数值按0起算。高度仍随内容撑开，状态范围只影响外观。</p>{(['width','minHeight','gap','marginBlock'] as const).map(key=>numericField('layout',key,NATIVE_BATCH_LAYOUT_FIELDS[key]))}<details><summary>内容顺序与显示</summary><p>顺序只作用于同一实际容器，隐藏后仍可从对象列表恢复。不同容器中的对象不会互相交换位置。</p>{numericField('layout','order',NATIVE_BATCH_LAYOUT_FIELDS.order)}{layoutChoice('visibility')}</details><details><summary>内部排列、行列间距与换行</summary><p>行列间隔优先于统一间隔；内容换行用于横排／竖排。当前类型不支持的排列会明确跳过。</p>{(['rowGap','columnGap'] as const).map(key=>numericField('layout',key,NATIVE_BATCH_LAYOUT_FIELDS[key]))}{(Object.keys(NATIVE_BATCH_LAYOUT_CHOICES) as (keyof typeof NATIVE_BATCH_LAYOUT_CHOICES)[]).filter(key=>key!=='visibility').map(layoutChoice)}</details><details><summary>四边留白</summary><p>内边距未设置时按统一内边距起算；外边距允许负值。指定边优先，其他边保持。</p>{(['paddingTop','paddingRight','paddingBottom','paddingLeft','marginTop','marginRight','marginBottom','marginLeft'] as const).map(key=>numericField('layout',key,NATIVE_BATCH_LAYOUT_FIELDS[key]))}</details></section>}
    {task==='appearance'&&<section aria-label='批量外观与状态'><p>只修改指定字段；正文没有按钮状态，会保留不支持的状态外观。图片和九宫格可通过命名方案批量取用。增减按已设置的有效值计算；没有字号设置时按16px，圆角等按0、不透明度按100起算。</p>{textField('color')}{textField('background')}{textField('borderColor')}{textField('font')}{Object.entries(NATIVE_BATCH_NUMBER_STYLES).map(([key,range])=>numericField('appearance',key,range))}{textField('fontWeight')}{textField('align')}</section>}
    {task==='content'&&<><label>内容参数作用状态<select aria-label='批量内容状态' value={plan.contentScope??'base'} onChange={event=>edit({...plan,contentScope:event.target.value as WebNativeContentScope})}><option value='base'>通用内容</option>{Object.entries(WEB_NATIVE_CONTENT_STATES).map(([id,label])=><option value={id} key={id}>{label}</option>)}</select></label><label>先取用内容起点<select aria-label='批量内容起点' value={plan.contentPreset??''} onChange={event=>edit({...plan,contentPreset:event.target.value})}><option value=''>不使用起点</option>{NATIVE_CONTENT_PRESETS.filter(row=>!presetTarget||row.id!=='save-states'||!!focusObject?.contentSources?.save).map(row=><option value={row.id} key={row.id}>{row.name}</option>)}</select></label><NativeBatchBindingFields project={project} value={plan.contentBinding} onChange={binding=>edit({...plan,contentBinding:binding,...(binding.mode==='set'?{content:{...plan.content,mode:{mode:'set',value:'variable'}}}:{})})}/><NativeBatchContentFields value={plan.content} project={project} onChange={content=>edit({...plan,content})}/></>}
    {task==='style'&&<section aria-label='批量命名样式'>
      {presetSelection&&(selectionTransferTools||onTakeSelectionRecipe&&!!base.objectGroups?.length)&&<details className='native-preset-scope'>
       <summary>取用整组选区配方</summary>
       {onTakeSelectionRecipe&&!!base.objectGroups?.length&&<>
       <label>工程选区配方<select aria-label='工程选区配方' value={selectionGroupId} onChange={event=>setSelectionGroupId(event.target.value)}>
        <option value=''>选择配方或内部组合</option>{base.objectGroups.map(group=><option key={group.id} value={group.id}>{group.name} · {group.members.length}个成员{base.nativeGroupTakeProfiles?.some(row=>row.groupId===group.id)?' · 有常用设置':''}</option>)}
       </select></label><button type='button' disabled={!selectionGroupId||changedElsewhere||!ids.length} onClick={()=>onTakeSelectionRecipe(selectionGroupId,ids,viewViewport.current)}>为当前选区对应与取用</button>
       </>}
       {selectionTransferTools?.({ids,objects:available,groupId:selectionGroupId,device:viewDevice,getViewport:()=>viewViewport.current})}
      </details>}
      {presetSelection&&<NativeBatchPresetSources screens={base} objects={selected} active={source} canUseStyles={styles.length>0} onStyle={selectStyle} onMember={selectMember}/>}
      {!plan.groupMember&&<label>命名方案<select aria-label='批量命名方案' value={plan.styleId} onChange={event=>selectStyle(event.target.value)}><option value=''>{presetSelection?'选择要取用的命名方案':'不取用方案，只执行已指定参数'}</option>{styles.map(style=><option key={style.id} value={style.id}>{style.name} · {WEB_NATIVE_PART_LABELS[style.part]}</option>)}</select></label>}
      {presetSelection?<details className='native-preset-scope'><summary>取用范围与字段保护</summary>{scopeFields}{styleScopeFields}</details>:styleScopeFields}
      {resolved?<p>方案用于{compatible}个同类对象，{selected.length-compatible}个不同类型不取用方案。{presetSelection?'选择对象可逐项核对。切换来源时，同一对象的保留项继续有效。':'先取用方案，再按已指定参数微调；恢复继承与保护规则同样适用。'}</p>:<p>{presetTarget?'命名方案来自同类对象，可在对象的外观任务中保存。':presetSelection?'选择命名方案、常用预设或组合成员，为当前选区生成候选。':'先在单对象外观中保存命名样式，即可在这里批量使用；没有方案也能直接批量调参。'}</p>}
      {style?.recipe&&<div className='native-style-recipe'>
        <p>原生配方 · {style.recipe.fields.length}个字段。仅恢复配方中明确指定的继承项。</p>
        {onSaveRecipe&&!memberContext&&!compareOpen&&<button type='button' data-edit-native-recipe onClick={()=>{
          setRecipePreviewState(plan.state==='all'?'normal':plan.state);setNarrowPanel('parameters');setRecipeEditing(true);setComparison('after');setMessage('');
          requestAnimationFrame(()=>inspector.current?.querySelector<HTMLInputElement>('.native-style-recipe input')?.focus());
        }}>编辑配方或另存变体</button>}
      </div>}
      {presetSelection&&resolved&&<NativePresetSelectionReview objects={selected} available={available}
       removed={available.filter(row=>removedIds.includes(row.id))} stylePart={resolved.part} focused={previewFocus} possible={possible}
       changes={result?.changes??[]} exceptions={plan.styleExceptions} valueText={valueText} onFocus={focus}
       onExceptions={styleExceptions=>edit({...plan,styleExceptions})}
       onRemove={id=>select(ids.filter(row=>row!==id))}
       onRestore={id=>{if(select([...ids,id]))focus(id);}}
       onReplace={(from,to)=>{if(select(ids.map(id=>id===from?to:id)))focus(to);}}/>}
    </section>}
    {!memberContext&&onSaveRecipe&&!importOpen&&!compareOpen&&result&&<NativeStyleRecipeCapture changes={result.changes} focused={previewFocus}
      disabled={changedElsewhere} valueText={valueText} onSave={(id,name,values)=>saveRecipe(()=>{
        const target=available.find(row=>row.id===id);
        if(!target)throw Error('取值对象已不可用，请重新选择。');
        return captureNativeStyleRecipe(target.part,nextNativeStyleId(base),name,values);
      })}/>}
    </>}
    </section><section className='native-batch-preview' aria-label='批量静音候选预览' inert={importOpen}>
    {compareOpen&&task==='style'&&original?.project?<NativeGroupComparisonPreview appearanceSample={appearanceSample} original={original.project}
     first={describeCandidate(planA,candidateA)} second={describeCandidate(planB,candidateB)} reader={reader} surface={surface}
     target={focusObject} selectionIds={ids} focusRequest={focusRequest} device={viewDevice} onDevice={setViewDevice}
     initialViewport={viewViewport.current} initialVisualState={selectionPreviewState} initialContentState={selectionContentScope==='base'?'live':selectionContentScope}
     onViewChange={rememberComparisonView}/>
    :<><div className='native-batch-result-summary' role='status'><strong>{recipeEditing?`候选影响${result?.changes.length??0}个对象`:`已选${selected.length}个对象 · 将修改${result?.changes.length??0}个`}</strong><span>{recipeEditing?'独立静音预览，保存时只写入配方库。':memberContext?'独立静音候选；采用后进入本次组合草稿，可一次撤销。未对应成员仍可编辑，但不会出现在画面上。':'独立静音候选；应用后写入外观草稿，可一次撤销。'}</span><label>比较画面<select aria-label='批量比较画面' value={comparison} onChange={event=>setComparison(event.target.value)}><option value='after'>{presetTarget||presetSelection?'本次预设候选':'本次共同修改'}</option><option value='before'>{memberContext?'共同修改前的组合':'修改前的页面'}</option></select></label><label><input type='checkbox' aria-label='显示批量选择框线' checked={showSelection} onChange={event=>setShowSelection(event.target.checked)}/>显示所选对象框线</label> {(recipeEditing&&style?.part!=='text'||presetSelection&&!recipeEditing&&focusObject?.part!=='text')&&<label>预览状态<select aria-label={recipeEditing?'配方预览状态':'选区预设预览状态'} value={recipeEditing?recipePreviewState:selectionPreviewState} onChange={event=>(recipeEditing?setRecipePreviewState:setSelectionPreviewState)(event.target.value as WebLayoutVisualState)}><option value='normal'>普通</option><option value='hover'>悬停</option><option value='selected'>选中</option><option value='pressed'>按下</option><option value='disabled'>禁用</option></select></label>}
     {presetSelection&&focusObject&&Object.keys(focusObject.contentSources??{}).length>0&&<label>试看内容<select aria-label='选区预设内容试看' value={Object.hasOwn(focusObject.contentSources??{},selectionContentScope)?selectionContentScope:'base'} onChange={event=>setSelectionContentScope(event.target.value as WebNativeContentScope)}>
      <option value='base'>当前页面内容</option>{Object.entries(WEB_NATIVE_CONTENT_STATES).filter(([key])=>Object.hasOwn(focusObject.contentSources??{},key)).map(([key,label])=><option value={key} key={key}>{label}</option>)}
     </select></label>}
     <button type='button' onClick={()=>setPreviewRequest(value=>value+1)}>放大预览</button></div>{!presetSelection&&!recipeEditing&&(error||message)&&<p role={error?'alert':'status'} className='native-batch-error'>{error||message}</p>}
    {!importOpen&&<PlayerSkinPreview appearanceSample={appearanceSample} initialViewport={viewViewport.current} onViewportChange={size=>{viewViewport.current=size;}} startNativePicking={autoPick} viewportComparison={independentViewport||!!presetTarget||presetSelection} openRequest={previewRequest} project={previewProject} reader={reader} surface={previewSurface} setSurface={()=>{}} previewDevice={viewDevice} onPreviewDevice={device=>{setViewDevice(device);if(!independentViewport&&!presetTarget&&!presetSelection&&plan.device!=='both')edit({...plan,device});}} fixedSurface fitHeight hideStateExperiment layoutEditor={page?{surface:previewSurface,page,selection:'native_object:'+actualId(previewFocus),device:viewDevice,selectionOnly:true,onSelect:id=>chooseActual(id.slice(14)),onDevice:setViewDevice,onChange:()=>{},onNativeObjects:memberContext?undefined:reportObjects,visualState:recipeEditing?recipePreviewState:presetSelection?focusObject?.part==='text'?'normal':selectionPreviewState:plan.state==='all'?'normal':plan.state,nativeContentScope:presetSelection?(Object.hasOwn(focusObject?.contentSources??{},selectionContentScope)?selectionContentScope:'base'):plan.contentScope&&Object.hasOwn(focusObject?.contentSources??{},plan.contentScope)?plan.contentScope:'base',nativeBatch:{selected:ids.map(actualId).filter(Boolean),allowed:presetTarget?[presetTarget.id]:memberContext?available.map(row=>actualId(row.id)).filter(Boolean):undefined,onToggle:toggleActual,focusRequest,showSelection,focused:presetSelection?actualId(previewFocus):undefined}}:undefined}/>}
    </>}
    </section></div>
    {!presetSelection&&!recipeEditing&&<section className='native-batch-review' aria-label='批量修改明细'><details onToggle={event=>setReviewOpen(event.currentTarget.open)}><summary>查看修改明细 · {result?.changes.length??0}个对象{result?.skipped.length?` · ${result.skipped.length}项保护或跳过`:''}{result?.clamped.length?` · ${result.clamped.length}项范围限制`:''}</summary>{reviewOpen&&result&&<div><ol>{result.changes.slice(Math.min(reviewPage,Math.max(0,Math.ceil(result.changes.length/10)-1))*10,Math.min(reviewPage,Math.max(0,Math.ceil(result.changes.length/10)-1))*10+10).map(row=><li key={row.id}><strong>{row.label}</strong><ul>{row.fields.map((field,index)=><li key={index}>{field.label}：{valueText(field.before,field.label)} → {valueText(field.after,field.label)}</li>)}</ul></li>)}</ol>{result.changes.length>10&&<div><button type='button' disabled={!reviewPage} onClick={()=>setReviewPage(value=>value-1)}>上一组明细</button><button type='button' disabled={(reviewPage+1)*10>=result.changes.length} onClick={()=>setReviewPage(value=>value+1)}>下一组明细</button></div>}{!!result.skipped.length&&<details><summary>保护与跳过</summary><ul>{result.skipped.slice(0,80).map((row,index)=><li key={index}>{row.label}：{row.reason}</li>)}</ul>{result.skipped.length>80&&<p>其余{result.skipped.length-80}项可缩小选区后查看。</p>}</details>}{!!result.clamped.length&&<details><summary>数值范围限制</summary><ul>{result.clamped.slice(0,80).map((row,index)=><li key={index}>{row}</li>)}</ul></details>}</div>}</details></section>}
    {!recipeEditing&&<footer><div><button type='button' disabled={!undo.length} onClick={()=>{const previous=undo.at(-1);if(previous){setUndo(undo.slice(0,-1));setRedo([...redo,structuredClone(plan)]);setPlan(previous);setMessage('');}}}>撤销本次参数</button><button type='button' disabled={!redo.length} onClick={()=>{const next=redo.at(-1);if(next){setRedo(redo.slice(0,-1));setUndo([...undo,structuredClone(plan)]);setPlan(next);setMessage('');}}}>重做本次参数</button><button type='button' onClick={()=>{sourceStarted.current[editSide]=false;edit(emptyNativeBatchPlan(viewDevice));}}>重置本次参数</button>
    {!presetTarget&&onSaveSelectionRecipe&&<button ref={selectionCaptureTrigger} type='button' disabled={!canApply} onClick={()=>setSelectionCaptureOpen(true)}>{compareOpen?'保存选区候选 '+editSide+' 为配方':'保存选区为配方'}</button>}</div><div><button type='button' onClick={onClose}>{presetTarget?'取消取用原生预设':presetSelection?'取消选区预设':memberContext?'取消共同修改':'取消批量修改'}</button>{nextTarget&&<button type='button' disabled={!canApply} onClick={()=>{if(canApply&&result)movePreset(nextTarget,result.screens);}}>采用并取用下一项</button>}{compareOpen?([['A',candidateA],['B',candidateB]] as const).map(([side,candidate])=><button key={side} type='button'
     className={side===editSide?'native-batch-apply':undefined} disabled={changedElsewhere||!candidate?.project||!candidate.result?.changes.length}
     onClick={()=>{if(candidate?.result)onApply(candidate.result.screens);}}>采用选区候选 {side}</button>):<button type='button' className='native-batch-apply' disabled={!canApply} onClick={()=>{if(result)onApply(result.screens);}}>{presetTarget?'采用预设到外观草稿':presetSelection?'采用选区预设到外观草稿':memberContext?'采用共同修改到组合草稿':'采用批量修改到外观草稿'}</button>}</div></footer>}
    {selectionCaptureOpen&&result&&<NativeSelectionRecipeCapture changes={result.changes} objects={available} valueText={valueText}
     candidateName={compareOpen?'选区候选 '+editSide:'当前选区候选'} onClose={closeSelectionCapture}
     onSave={(name,changes,roles,takeNext)=>{
      if(changedElsewhere||!onSaveSelectionRecipe)throw Error('外观草稿已改变，请返回后重新打开。');
      const group=captureNativeSelectionRecipe(surface,available,changes,nextNativeGroupId(base),name,roles);
      const saved=saveNativeObjectGroup(base,group),next=prepareScreens?.(saved)??saved;
      appearanceWithNativeScreens(project,next);
      onSaveSelectionRecipe(next,group);setBase(next);setSelectionGroupId(group.id);
      if(takeNext&&onTakeSelectionRecipe)onTakeSelectionRecipe(group.id,[],viewViewport.current,ids);
      else{closeSelectionCapture();setMessage('「'+group.name+'」已保存到工程选区配方。');}
     }}/>}
  </dialog>;
}
