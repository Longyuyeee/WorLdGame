import {DEFAULT_CONTAINER_PRESET_SELECTION,LayoutContainerPresetFields,type ContainerPresetPatch} from './LayoutContainerPresetFields';
import {LayoutContainerOverflowFields} from './LayoutContainerOverflowFields';
import {LayoutViewportRulesDialog} from './LayoutViewportRulesDialog';
import {LayoutComponentSizingFields,LayoutSizeLimits} from './LayoutSizingFields';
import {matchingWebLayoutViewportRule,webLayoutSizingRules,webLayoutWidthMode,webLayoutViewportDevice,resolveWebLayoutViewport,type WebLayoutViewportSize} from '@world-studio/project-domain';
import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {webLayoutContainerAncestors,webLayoutContainerDescendants,webLayoutContainerLeafIds,webLayoutContainerOwner,type CanonicalProject,type WebLayoutBox,type WebLayoutContainer,type WebLayoutContainerPreset,type WebLayoutContainerSettings,type WebLayoutSurface,type WebPageLayout} from '@world-studio/project-domain';
import {flattenLayoutContainers,resolveLayoutContainers,resolvePlayerLayout,type LayoutRect} from '@world-studio/player-shell/layout';
import type {AssetLibraryReader} from './asset-library-card';
import {ObjectEditingTaskBar,type ObjectEditingTask} from './ObjectEditingTaskBar';
import {PlayerSkinPreview} from './player-skin-preview';
import {layoutLibraryPreviewProject} from './layout-template-editing';
import {sameLayoutLibraryValue} from './layout-group-editing';
import {checkedContainerPage,containerTreeRows,createLayoutContainer,moveContainerItem,wrapLayoutContainer,removeLayoutContainer,setContainerMembers} from './layout-container-editing';
import './styles/native-object-batch.css';
import './styles/layout-containers.css';
type Device='desktop'|'mobile';type Task='members'|'layout'|'frame'|'presets'|'review';
const tasks:readonly ObjectEditingTask<Task>[]=[{id:'members',label:'所属与成员',icon:'folder',description:'一个成员归属一个容器。加入后由容器排版，移出后恢复自由布局。'},{id:'layout',label:'自动排列',icon:'appearance',description:'调整方向、间距、内部对齐和响应规则。'},{id:'frame',label:'容器区域',icon:'write',description:'设置区域、四边内边距、背景和溢出处理。'},{id:'presets',label:'取用预设',icon:'assets',description:'比较内置起点或其他容器的排列与留白。'},{id:'review',label:'比较与采用',icon:'assets',description:'比较原页面与本次规则，确认后整轮采用。'}];
type ContainerDraft={page:WebPageLayout;library:readonly WebLayoutContainerPreset[]|undefined};
const labels={text:'文字',image:'图片',button:'按钮',meter:'数值条'};
const framesToCompare = [
 { label: '桌面横屏', size: { width: 1440, height: 900 } },
 { label: '矮窗口', size: { width: 1024, height: 600 } },
 { label: '手机竖屏', size: { width: 390, height: 760 } },
] as const;
const paddingSides = ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft'] as const;
export function LayoutContainerDialog({page:initial,surface,customPageId,project,reader,initialIds,initialDevice,initialContainerId,initialContainerIds,initialPreset=false,initialViewport,fromPresetReview,initialLibrary,onApply,onApplyAndSelect,onPresetTargetChange,onClose}:{page:WebPageLayout;surface:WebLayoutSurface;customPageId?:string|undefined;project:CanonicalProject;reader:AssetLibraryReader|null;initialIds:readonly string[];initialDevice:Device;initialContainerId?:string|undefined;initialContainerIds?:readonly string[]|undefined;initialPreset?:boolean;initialViewport?:WebLayoutViewportSize|undefined;fromPresetReview?:boolean;initialLibrary?:readonly WebLayoutContainerPreset[]|undefined;onApply:(page:WebPageLayout,ids:readonly string[],library?:readonly WebLayoutContainerPreset[])=>void;onApplyAndSelect?:((page:WebPageLayout,ids:readonly string[],library?:readonly WebLayoutContainerPreset[])=>void)|undefined;onPresetTargetChange?:((id:string)=>void)|undefined;onClose:()=>void}){
 const requestedContainer=initial.containers?.find(container=>container.id===(initialContainerId??initialContainerIds?.[0]));
 const dialog=useRef<HTMLDialogElement>(null),inspector=useRef<HTMLElement>(null),allocated=useRef(new Set(initial.containers?.map(c=>c.id)??[])),[base]=useState(()=>structuredClone(initial)),[page,setPage]=useState(()=>structuredClone(initial)),[activeId,setActiveId]=useState<string|null>(()=>requestedContainer?.id??initial.containers?.find(c=>c.members.some(m=>initialIds.includes(m.id)))?.id??initial.containers?.[0]?.id??null),[workIds,setWorkIds]=useState<readonly string[]>(()=>initialIds.filter(id=>!webLayoutContainerOwner(initial,id,false))),[task,setTask]=useState<Task>(initialPreset&&requestedContainer?'presets':requestedContainer?'layout':'members'),[device,setDevice]=useState(initialDevice),[comparison,setComparison]=useState('after'),[areas,setAreas]=useState<Partial<Record<Device,LayoutRect>>>({}),[editing,setEditing]=useState(false),[frames,setFrames]=useState(true),[undo,setUndo]=useState<ContainerDraft[]>([]),[redo,setRedo]=useState<ContainerDraft[]>([]),[message,setMessage]=useState(''),[search,setSearch]=useState(''),[previewRequest,setPreviewRequest]=useState(0),[rendered,setRendered]=useState<Readonly<Record<string,LayoutRect>>>({});
 const [presetSelection,setPresetSelection]=useState(DEFAULT_CONTAINER_PRESET_SELECTION);
 const [library,setLibrary]=useState(initialLibrary);
 const libraryChanged=!sameLayoutLibraryValue(library,initialLibrary);
 const [batchIds,setBatchIds]=useState(initialContainerIds);
 const multi=batchIds!==undefined;
 const changeTask=(next:Task)=>{
  if(next!=='presets'&&next!=='review')setBatchIds(undefined);
  setTask(next);
 };
 const toggleBatch=()=>{
  setBatchIds(multi?undefined:activeId?[activeId]:[]);
  setEditing(false);setFrames(true);setTask('presets');
 };
 const [previewDevice,setPreviewDevice]=useState(initialDevice);
 const [requestedViewport, setRequestedViewport] = useState<{ size: WebLayoutViewportSize; serial: number }>();
 const [breakpointsOpen, setBreakpointsOpen] = useState(false);
 const breakpointTrigger = useRef<HTMLButtonElement>(null);
 const switchViewport = (size: WebLayoutViewportSize) => {
  setViewport(size);
  setRequestedViewport(current => ({ size, serial: (current?.serial ?? 0) + 1 }));
  setEditing(false);
 };
 const chooseDevice = (next: Device) => {
  setDevice(next);
  if (viewDevice !== next) {
   setPreviewDevice(next);
   switchViewport(framesToCompare[next === 'mobile' ? 2 : 0].size);
  }
 };
 const [viewport,setViewport]=useState<WebLayoutViewportSize>(initialViewport??(initialDevice==='mobile'?{width:390,height:740}:{width:960,height:620}));
 const viewDevice=webLayoutViewportDevice(viewport.width,viewport.height,!!customPageId);
 const closeBreakpoints = () => {
  setBreakpointsOpen(false);
  requestAnimationFrame(() => breakpointTrigger.current?.focus({ preventScroll: true }));
 };
 useLayoutEffect(()=>{
  const panel=dialog.current;
  panel?.showModal();
  return()=>{if(panel?.open)panel.close();};
 },[]);useEffect(()=>{if(inspector.current)inspector.current.scrollTop=0;},[task,activeId]);
 useLayoutEffect(()=>{
  if(task==='presets'&&activeId&&!multi)inspector.current?.querySelector<HTMLSelectElement>('[aria-label="容器预设来源"]')?.focus({preventScroll:true});
 },[activeId,task,multi]);
 const active=page.containers?.find(c=>c.id===activeId),settings=active&&(device==='mobile'?active.mobile??active.desktop:active.desktop),dirty=!sameLayoutLibraryValue(page,base);
 const restoreDraft=({page:next,library:nextLibrary}:ContainerDraft)=>{
  setPage(next);setLibrary(nextLibrary);
  setActiveId(next.containers?.some(c=>c.id===activeId)?activeId:next.containers?.[0]?.id??null);
  setComparison('after');setMessage('');
 };
 const edit=(next:WebPageLayout,nextLibrary=library)=>{
  if(sameLayoutLibraryValue(page,next)&&sameLayoutLibraryValue(library,nextLibrary))return;
  setUndo(rows=>[...rows.slice(-39),{page,library}]);setRedo([]);
  restoreDraft({page:next,library:nextLibrary});
 };
 const attempt=(run:()=>void)=>{try{run();}catch(error){setMessage((error as Error).message);}};
 const patch=(value:Partial<WebLayoutContainer>)=>{if(active)edit({...page,containers:page.containers!.map(c=>c.id===active.id?{...c,...value} as WebLayoutContainer:c)});};
 const patchPresets=(patches:ReadonlyMap<string,ContainerPresetPatch>)=>{
  const containers=page.containers?.map(container=>{
   const patch=patches.get(container.id);
   return patch?{...container,...patch}:container;
  });
  if(containers)edit({...page,containers});
 };
 const configure=(value:Partial<WebLayoutContainerSettings>)=>{if(active&&settings)patch({[device]:{...settings,...value} as WebLayoutContainerSettings});};
 const box=(value:Partial<WebLayoutBox>)=>{if(settings)configure({box:{...settings.box,...value} as WebLayoutBox});};
 const create=()=>attempt(()=>{const next=createLayoutContainer(page,workIds,allocated.current);allocated.current.add(next.id);edit(next.page);setActiveId(next.id);setTask('layout');});
 const createEmpty=(parentId:string|null)=>attempt(()=>{const made=createLayoutContainer(page,[],allocated.current,true),next=parentId?moveContainerItem(made.page,made.id,parentId):made.page;allocated.current.add(made.id);edit(next);setActiveId(made.id);setTask('members');setEditing(false);});
 const wrap=()=>attempt(()=>{if(!active)return;const made=wrapLayoutContainer(page,active.id,allocated.current);allocated.current.add(made.id);edit(made.page);setActiveId(made.id);setTask('members');setEditing(false);});
 const moveItem=(id:string,parentId:string|null)=>attempt(()=>{edit(moveContainerItem(page,id,parentId));setEditing(false);});
 const ancestors=active?webLayoutContainerAncestors(page,active.id):[],parent=active?webLayoutContainerOwner(page,active.id,false):undefined,controllingParent=active?webLayoutContainerOwner(page,active.id,true,device):undefined,descendants=active?webLayoutContainerDescendants(page,active.id):[],tree=containerTreeRows(page),selectContainer=(id:string)=>{setActiveId(id);setEditing(false);};

 const selectPresetTarget=(id:string)=>{selectContainer(id);setComparison('after');onPresetTargetChange?.(id);};
 const candidate=useMemo(()=>{try{checkedContainerPage(page);return {page,error:''};}catch(error){return {page:base,error:(error as Error).message};}},[page,base]),view=comparison==='before'?base:candidate.page;
 const preview=useMemo(()=>{try{return {project:layoutLibraryPreviewProject(project,view,surface,customPageId),error:''};}catch(error){return {project:null,error:(error as Error).message};}},[project,view,surface,customPageId]);
 const effectiveView=useMemo(()=>resolveWebLayoutViewport(view,viewport,viewDevice==='mobile'),[view,viewport,viewDevice]);
 const previewContainer = view.containers?.find(container => container.id === activeId);
 const matchingRule = matchingWebLayoutViewportRule(previewContainer?.viewportRules, viewport);
 const measured=areas[viewDevice],resolved=useMemo(()=>measured?resolveLayoutContainers(effectiveView,measured,viewDevice==='mobile',surface):[],[effectiveView,measured,viewDevice,surface]),modelGeometry=flattenLayoutContainers(resolved).find(c=>c.definition.id===activeId),geometry=modelGeometry?{...modelGeometry,rect:rendered[activeId??'']??modelGeometry.rect}:undefined,error=candidate.error||preview.error||(!customPageId&&measured&&resolvePlayerLayout(candidate.page,surface,measured,viewDevice==='mobile')?.components.some(r=>r.container&&r.inline)?'容器中的按钮与原生内容区域重叠，请调整容器区域，或在自定义页面中自由组织界面。':'');
 const samePadding = settings && paddingSides.every(side => settings[side] === settings.paddingTop);
 const canMoveOnCanvas = !multi && !error && viewDevice === device && !controllingParent && !!active?.enabled && !!settings?.active;
 const applyCanvasBox = (next: WebPageLayout) => {
  const changed = next.containers?.find(container => container.id === activeId);
  const nextBox = device === 'mobile' ? changed?.mobile?.box : changed?.desktop.box;
  if (canMoveOnCanvas && settings && nextBox) {
   configure({ box: nextBox, ...(nextBox.height !== settings.box.height ? {heightMode:'fixed'} : {}) });
  }
 };
 const capture=(value:LayoutRect|null)=>{if(value&&value.width>0&&value.height>0)setAreas(previous=>previous[viewDevice]&&Math.abs(previous[viewDevice]!.width-value.width)<.5&&Math.abs(previous[viewDevice]!.height-value.height)<.5?previous:{...previous,[viewDevice]:{left:0,top:0,width:value.width,height:value.height}});};
 const numeric=(key:'paddingTop'|'paddingRight'|'paddingBottom'|'paddingLeft'|'gap'|'rowGap'|'columns'|'minColumnWidth'|'radius',title:string)=><label>{title}<input type='number' aria-label={title.startsWith('容器')?title:'容器'+title} value={settings&&Number.isFinite(settings[key])?settings[key]:''} onChange={e=>configure({[key]:e.target.value===''?NaN:Number(e.target.value)})}/></label>;
 const setMembers=(ids:readonly string[])=>attempt(()=>{if(active)edit(setContainerMembers(page,active.id,ids));else setWorkIds(ids);});
 const affectedIds=multi
  ? [...new Set((page.containers??[]).filter(row=>!sameLayoutLibraryValue(row,base.containers?.find(old=>old.id===row.id)))
    .flatMap(row=>webLayoutContainerLeafIds(page,row.id)))]
  : active?webLayoutContainerLeafIds(page,active.id):[];
 const canApply=(dirty||libraryChanged)&&!error&&(!dirty||!!measured);
 const members=active?.members.map(m=>m.id)??workIds,filtered=page.components.filter(c=>(c.name??c.text).toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
 return <dialog ref={dialog} className='native-object-batch-dialog layout-container-dialog' aria-label='容器与自动布局' onCancel={e=>{e.preventDefault();onClose();}}>
  <header><div><h3>容器与自动布局</h3><p>{active?.name ?? '选择成员，或新建空容器'}</p>{fromPresetReview&&<p>采用容器修改后，请在新布局上重新比较预设。</p>}</div><button type='button' onClick={onClose}>关闭容器编辑 ×</button></header>
  <div className='native-batch-body'><section ref={inspector} className='native-batch-inspector' aria-label='容器布局设置'>
   <ObjectEditingTaskBar tasks={tasks} value={task} onChange={changeTask} label='容器编辑任务' objectName={multi?`已选${batchIds.length}个容器`:active?.name??'新建容器'} scope={parent?'父级：'+parent.name+' · 独立草稿':'页面根 · 独立草稿，采用后改变页面'}/>
   {!!page.containers?.length&&<button type='button' aria-pressed={multi} onClick={toggleBatch}>{multi?'结束容器多选':'在舞台多选容器'}</button>}
   {multi?<p>在舞台点选容器的框线，或从下方确认保留项。预设填入后可整步撤销。</p>:<label>当前容器<select aria-label='选择布局容器' value={activeId??''} onChange={e=>{const id=e.target.value;if(id&&task==='presets')selectPresetTarget(id);else{setActiveId(id||null);setEditing(false);}}}><option value=''>选择成员，新建容器</option>{tree.map(({container:c,ancestors})=><option key={c.id} value={c.id}>{'　'.repeat(ancestors.length)}{ancestors.length?'↳ ':''}{c.name} · {c.members.length}成员{c.enabled?'':' · 已停用'}</option>)}</select></label>}
   {!multi&&task!=='presets'&&<div className='container-inline-actions'><button type='button' onClick={()=>{setActiveId(null);setWorkIds([]);setTask('members');}}>选择成员新建容器</button>{!active&&<button type='button' onClick={()=>createEmpty(null)}>新建空容器</button>}{!active&&<button type='button' className='container-primary' disabled={!workIds.length} onClick={create}>将选中成员建为容器</button>}</div>}
   {multi&&<label>写入设备<select aria-label='容器调整设备' value={device} onChange={event=>chooseDevice(event.target.value as Device)}>
    <option value='desktop'>桌面</option><option value='mobile'>手机</option>
   </select></label>}
   {!multi&&active&&<>{task!=='presets'&&<><label>容器名称<input aria-label='布局容器名称' maxLength={60} value={active.name} onChange={e=>patch({name:e.target.value})}/></label><label><input type='checkbox' aria-label='启用布局容器' checked={active.enabled} onChange={e=>patch({enabled:e.target.checked})}/>启用此容器</label></>}<label>调整设备<select aria-label='容器调整设备' value={device} onChange={e=>chooseDevice(e.target.value as Device)}><option value='desktop'>桌面</option><option value='mobile'>手机</option></select></label><small>{device==='mobile'?(active.mobile?'手机完整独立规则':'手机跟随桌面；修改会建立整端独立规则'):'桌面规则；没有独立手机规则时也用于手机'}</small>{task!=='presets'&&device==='mobile'&&<div className='container-inline-actions'><button type='button' onClick={()=>patch({mobile:structuredClone(active.desktop)})}>复制桌面规则到手机</button><button type='button' disabled={!active.mobile} onClick={()=>patch({mobile:null})}>手机恢复跟随桌面</button></div>}{task!=='presets'&&<label><input type='checkbox' aria-label='当前设备使用容器布局' checked={settings!.active} onChange={e=>configure({active:e.target.checked})}/>当前设备使用容器布局</label>}</>}
   {!multi&&active&&task!=='presets'&&<details className='container-hierarchy-panel' open={task==='members'}><summary>所属路径与层级操作 · 第{ancestors.length+1}层</summary><nav className='container-breadcrumbs' aria-label='容器所属路径'><span>页面</span>{ancestors.map(c=><button type='button' key={c.id} title={c.name} onClick={()=>selectContainer(c.id)}>{c.name}</button>)}<strong>{active.name}</strong></nav><label>所属位置<select aria-label='容器所属位置' value={parent?.id??''} onChange={e=>moveItem(active.id,e.target.value||null)}><option value=''>页面根</option>{tree.filter(({container:c})=>c.id!==active.id&&!descendants.includes(c.id)).map(({container:c,ancestors})=><option key={c.id} value={c.id}>{'　'.repeat(ancestors.length)}{c.name}</option>)}</select></label><div className='container-inline-actions'><button type='button' onClick={wrap}>包进新的外层容器</button><button type='button' onClick={()=>createEmpty(active.id)}>新建子容器</button>{parent&&<button type='button' onClick={()=>selectContainer(parent.id)}>编辑父容器</button>}</div><p>每次所属移动作为一步历史。容器之间移动保留成员独立尺寸；回到页面根使用原自由布局。最多6层，空容器也可保留区域和规则。</p></details>}
   {task==='members'&&<section aria-label='容器成员与所属'><label>查找组件<input type='search' aria-label='搜索容器成员' value={search} onChange={e=>setSearch(e.target.value)}/></label><button type='button' onClick={()=>setMembers([...new Set([...members,...filtered.filter(c=>!c.locked&&(!webLayoutContainerOwner(page,c.id,false)||webLayoutContainerOwner(page,c.id,false)?.id===active?.id)).map(c=>c.id)])])}>加入所有未归属组件</button><p>成员顺序决定排列顺序，可直接移到其他容器。组件移到页面根后恢复自由布局；子容器回到页面根后继续使用自身规则。</p><ul className='container-member-list'>{filtered.map(c=>{const owner=webLayoutContainerOwner(page,c.id,false),blocked=!!owner&&owner.id!==active?.id;return <li key={c.id}><label><input type='checkbox' aria-label={'容器成员：'+(c.name??c.text)} disabled={blocked||!active&&!!c.locked} checked={members.includes(c.id)} onChange={e=>setMembers(e.target.checked?[...members,c.id]:members.filter(id=>id!==c.id))}/><span>{c.name??c.text}<small>{labels[c.kind]}{owner?' · '+owner.name:' · 自由组件'}{c.hidden?' · 隐藏':''}</small></span></label>{active&&blocked&&<button type='button' aria-label={'移入当前容器：'+(c.name??c.text)} onClick={()=>moveItem(c.id,active.id)}>移入此容器</button>}</li>;})}</ul><h4>子容器</h4><ul className='container-member-list'>{tree.filter(({container:c})=>c.id!==active?.id&&!ancestors.some(a=>a.id===c.id)).map(({container:c})=>{const owner=webLayoutContainerOwner(page,c.id,false),blocked=!!owner&&owner.id!==active?.id;return <li key={c.id}><label><input type='checkbox' aria-label={'嵌套容器：'+c.name} checked={members.includes(c.id)} disabled={blocked} onChange={e=>setMembers(e.target.checked?[...members,c.id]:members.filter(id=>id!==c.id))}/><span>{c.name}<small>{owner?'属于'+owner.name:'页面根'} · {c.members.length}成员</small></span></label>{active&&blocked&&<button type='button' aria-label={'移入当前容器：'+c.name} onClick={()=>moveItem(c.id,active.id)}>移入此容器</button>}</li>;})}</ul>{active&&<ol className='container-member-order'>{active.members.map((m,index)=>{const leaf=page.components.find(c=>c.id===m.id),child=page.containers?.find(c=>c.id===m.id),c={name:leaf?.name??child?.name??leaf?.text??m.id,text:leaf?.text??child?.name??m.id},member=device==='mobile'?m.mobile??m:m,updateMember=(patchValue:Partial<Pick<typeof m,'width'|'height'|'align'>>)=>patch({members:active.members.map(item=>item.id===m.id?device==='mobile'?{...item,mobile:{width:item.width,height:item.height,align:item.align,...item.mobile,...patchValue}}:{...item,...patchValue}:item)});return <li key={m.id}><strong>{child?'▣ ':''}{c.name??c.text}</strong>{child&&<button type='button' aria-label={'编辑子容器：'+child.name} onClick={()=>{selectContainer(child.id);setTask('layout');}}>编辑内部排列</button>}<label>成员所属<select aria-label={'成员所属：'+(c.name??c.text)} value={active.id} onChange={e=>moveItem(m.id,e.target.value||null)}><option value=''>页面根／自由布局</option>{tree.filter(({container:target})=>!child||target.id!==child.id&&!webLayoutContainerDescendants(page,child.id).includes(target.id)).map(({container:target,ancestors})=><option key={target.id} value={target.id}>{'　'.repeat(ancestors.length)}{target.name}</option>)}</select></label><div className='container-inline-actions'><button type='button' aria-label={'容器成员前移：'+(c.name??c.text)} disabled={!index} onClick={()=>{const ids=[...members];[ids[index],ids[index-1]]=[ids[index-1]!,ids[index]!];setMembers(ids);}}>↑</button><button type='button' aria-label={'容器成员后移：'+(c.name??c.text)} disabled={index===members.length-1} onClick={()=>{const ids=[...members];[ids[index],ids[index+1]]=[ids[index+1]!,ids[index]!];setMembers(ids);}}>↓</button></div><details><summary>成员尺寸与内部对齐</summary>{(['width','height'] as const).map(key=><label key={key}>{key==='width'?'宽度':'高度'}覆盖（px，留空沿用原尺寸）<input type='number' aria-label={'容器成员'+(key==='width'?'宽度':'高度')+'：'+(c.name??c.text)} disabled={key==='height'&&!!leaf&&webLayoutSizingRules(leaf,device==='mobile').heightMode==='content'||key==='width'&&(!!leaf&&webLayoutWidthMode(webLayoutSizingRules(leaf,device==='mobile'))!=='box'||!!child&&webLayoutWidthMode(device==='mobile'?child.mobile??child.desktop:child.desktop)!=='box')} value={member[key]===null||!Number.isFinite(member[key])?'':member[key]} onChange={e=>updateMember({[key]:e.target.value===''?null:Number(e.target.value)})}/></label>)}<label>成员内部对齐<select aria-label={'容器成员对齐：'+(c.name??c.text)} value={member.align} onChange={e=>updateMember({align:e.target.value as typeof m.align})}><option value='inherit'>跟随容器</option><option value='start'>靠起点</option><option value='center'>居中</option><option value='end'>靠终点</option><option value='stretch'>撑满跨轴</option></select></label>{device==='mobile'&&<button type='button' disabled={!m.mobile} onClick={()=>patch({members:active.members.map(item=>{if(item.id!==m.id)return item;const {mobile:_mobile,...rest}=item;return rest;})})}>手机成员尺寸恢复跟随：{c.name??c.text}</button>}<small>{device==='mobile'?(m.mobile?'手机成员独立尺寸与对齐':'手机成员跟随桌面，修改后独立'):'桌面成员尺寸与对齐'}。按钮实际最小尺寸保留，原自由布局不变。</small>{leaf&&<LayoutComponentSizingFields component={leaf} device={device} prefix={'成员「'+(c.name??c.text)+'」'} onChange={sizing=>edit({...page,components:page.components.map(row=>{if(row.id!==leaf.id)return row;const {sizing:_sizing,...rest}=row;return sizing?{...rest,sizing}:rest;})})}/>}</details></li>;})}</ol>}</section>}
   {active&&settings&&task==='layout'&&<section aria-label='容器自动排列参数'><label>容器宽度<select aria-label='容器宽度计算' value={webLayoutWidthMode(settings)} onChange={e=>configure({widthMode:e.target.value as 'box'|'fill'|'content'})}><option value='box'>使用原区域／父容器成员宽度</option><option value='fill'>撑满可用空间</option><option value='content'>随内部成员收拢</option></select></label>{webLayoutWidthMode(settings)==='fill'&&<label>在父级横排中的比例<input type='number' aria-label='容器撑满比例' min={1} max={12} value={Number.isFinite(settings.grow??1)?settings.grow??1:''} onChange={e=>configure({grow:e.target.value===''?NaN:Number(e.target.value)})}/></label>}{webLayoutWidthMode(settings)==='content'&&<p>根据可见成员、间距与内边距收拢，最大到可用区域。内部撑满成员以原区域／成员宽度作为收拢依据，再填充最终空间，避免相互无限撑开。</p>}<label>排列方式<select aria-label='容器排列方式' value={settings.direction} onChange={e=>configure({direction:e.target.value as typeof settings.direction})}><option value='column'>竖向排列</option><option value='row'>横向排列</option><option value='grid'>网格排列</option></select></label>{numeric('gap','成员间距（px）')}{settings.direction!=='column'&&numeric('rowGap','行间距（px）')}{settings.direction==='row'&&<label><input type='checkbox' aria-label='容器横排自动换行' checked={settings.wrap} onChange={e=>configure({wrap:e.target.checked})}/>空间不足自动换行</label>}{settings.direction==='grid'&&<>{numeric('columns','最多列数')}<label><input type='checkbox' aria-label='容器根据宽度自动减列' checked={settings.autoColumns} onChange={e=>configure({autoColumns:e.target.checked})}/>根据容器宽度自动减少列数</label>{settings.autoColumns&&numeric('minColumnWidth','每列期望最小宽度（px）')}</>}<label>跨轴对齐<select aria-label='容器跨轴对齐' value={settings.align} onChange={e=>configure({align:e.target.value as typeof settings.align})}><option value='start'>靠起点</option><option value='center'>居中</option><option value='end'>靠终点</option><option value='stretch'>撑满跨轴</option></select></label><label>剩余空间分配<select aria-label='容器剩余空间分配' value={settings.justify} onChange={e=>configure({justify:e.target.value as typeof settings.justify})}><option value='start'>靠起点</option><option value='center'>居中</option><option value='end'>靠终点</option><option value='between'>均分成员／行之间的空白</option></select></label><label>容器高度<select aria-label='容器高度方式' value={settings.heightMode} onChange={e=>configure({heightMode:e.target.value as typeof settings.heightMode})}><option value='fit'>随成员尺寸收拢，最大到当前画面</option><option value='fixed'>使用固定区域高度</option></select></label><p>“随成员收拢”跟随内部实际尺寸；文字和按钮可在成员设置中启用按内容撑高，换行后会带动父级重新排列。</p></section>}
   {active&&settings&&task==='frame'&&<section aria-label='容器区域与内边距'>{controllingParent&&<p role='note'>区域由父容器“{controllingParent.name}”排列，位置与实际尺寸请在父容器的成员参数中调整。<button type='button' onClick={()=>selectContainer(controllingParent.id)}>调整父容器中的本成员</button></p>}<fieldset className='container-padding-fields'>
    <legend>内边距</legend>
    <label>四边统一（px）<input type='number' min={0} max={96} step={1} aria-label='容器四边统一内边距（px）'
      placeholder={samePadding ? undefined : '各边不同'} value={samePadding && Number.isFinite(settings.paddingTop) ? settings.paddingTop : ''}
      onChange={event => { const value = event.currentTarget.valueAsNumber; configure({paddingTop:value,paddingRight:value,paddingBottom:value,paddingLeft:value}); }}/></label>
    <div className='container-padding-grid'>{numeric('paddingTop','上内边距（px）')}{numeric('paddingRight','右内边距（px）')}{numeric('paddingBottom','下内边距（px）')}{numeric('paddingLeft','左内边距（px）')}</div>
   </fieldset><label>区域锚点<select disabled={!!controllingParent} aria-label='容器区域锚点' value={settings.box.anchor} onChange={e=>box({anchor:e.target.value as WebLayoutBox['anchor']})}>{(['top','middle','bottom'] as const).flatMap((v,i)=>(['left','center','right'] as const).map((h,j)=><option key={v+h} value={v+'-'+h}>{['顶部','中部','底部'][i]}{['左侧','居中','右侧'][j]}</option>))}</select></label>{(['x','y','width','height'] as const).map((key,index)=><label key={key}>{['水平偏移','垂直偏移','区域宽度','区域高度'][index]}（%）<input type='number' aria-label={'容器区域'+key} disabled={!!controllingParent||key==='height'&&settings.heightMode==='fit'||key==='width'&&webLayoutWidthMode(settings)!=='box'} value={Number.isFinite(settings.box[key])?settings.box[key]:''} onChange={e=>box({[key]:e.target.value===''?NaN:Number(e.target.value)})}/></label>)}<LayoutContainerOverflowFields settings={settings} onChange={next=>patch({[device]:next})}/><label><input type='checkbox' aria-label='容器使用背景色' checked={settings.background!=='transparent'} onChange={e=>configure({background:e.target.checked?'#f1edf8':'transparent'})}/>使用容器背景色</label>{settings.background!=='transparent'&&<label>容器背景色<input type='color' aria-label='容器背景色' value={settings.background} onChange={e=>configure({background:e.target.value})}/></label>}{numeric('radius','容器圆角（px）')}<LayoutSizeLimits value={settings.limits} prefix='容器' onChange={limits=>{const {limits:_limits,...rest}=settings;patch({[device]:limits?{...rest,limits}:rest});}}/><button type='button' onClick={()=>{edit(removeLayoutContainer(page,active.id));setActiveId(null);setTask('members');}}>{parent||active.members.some(m=>page.containers?.some(c=>c.id===m.id))?'解散此层容器，保留内部成员':'移除容器，恢复成员自由布局'}</button></section>}
   {task==='presets'&&active&&<LayoutContainerPresetFields key={multi?'batch':active.id} container={active} containers={page.containers??[]} device={device} viewport={viewport} selectedIds={batchIds} selection={multi?undefined:presetSelection} onSelectionChange={multi?undefined:setPresetSelection}
    onTarget={multi?undefined:selectPresetTarget} onCandidates={patchPresets} library={library} onLibraryChange={library?rows=>edit(page,rows):undefined}/> }
   {task==='review'&&<section aria-label='容器布局修改清单'><p>进入时{base.containers?.length??0}个容器，本次{page.containers?.length??0}个容器。成员的内容与效果保持；采用后可在页面历史整步撤销。</p>{page.containers?.map(c=><article key={c.id}><strong>{c.name}</strong><p>{c.members.length}成员 · {c.desktop.direction==='column'?'竖排':c.desktop.direction==='row'?'横排':'网格'} · 手机{c.mobile?'独立规则':'跟随桌面'}{c.enabled?'':' · 已停用'}</p></article>)}<p>选择全部容器成员，可用原完整组件组合库保存规则并复用。只保存部分成员时，仅带走这些成员的容器关系。</p></section>}
   {message&&<p role='status'>{message}</p>}
  </section>
  <section className='native-batch-preview' aria-label='容器真实静音预览'>
   <div className='container-live-layout'>
    <div className='container-quick-viewports' role='group' aria-label='容器常用画幅'>
     {framesToCompare.map(({label,size}) => <button key={label} type='button'
       aria-pressed={viewport.width===size.width && viewport.height===size.height} onClick={()=>switchViewport(size)}>{label}</button>)}
    </div>
    <div className='container-live-status'>
     <div role='status'>
      <strong>{viewport.width} × {viewport.height} px · {viewDevice==='mobile' ? '手机与窄屏规则' : '桌面规则'}</strong>
      {previewContainer && <span>{matchingRule ? '按画幅覆盖 · '+matchingRule.name : viewDevice==='mobile' && previewContainer.mobile ? '使用手机基础设置' : '使用桌面基础设置'}</span>}
      {geometry && <small>{Math.round(geometry.rect.width)} × {Math.round(geometry.rect.height)} px{geometry.settings.direction==='grid' ? ' · 实际'+geometry.columns+'列' : ''}{geometry.overflow ? ' · 内容超出区域' : ''}</small>}
     </div>
     <button ref={breakpointTrigger} type='button' aria-haspopup='dialog' disabled={multi || !active || !!candidate.error}
       onClick={()=>{setEditing(false);setBreakpointsOpen(true);}}>编辑此容器的断点</button>
    </div>
   </div>
   {error&&<p role='alert' className='native-batch-error'>{error}</p>}
   <PlayerSkinPreview viewportComparison initialViewport={initialViewport} requestedViewport={requestedViewport} onViewportChange={setViewport}
     project={preview.project} reader={reader} surface={surface} customPageId={customPageId} setSurface={()=>{}}
     previewDevice={previewDevice} onPreviewDevice={next=>{setPreviewDevice(next);setEditing(false);}}
     fixedSurface fitHeight hideStateExperiment hideObjectPicker openRequest={previewRequest}
     layoutEditor={{surface,...(customPageId?{customPageId}:{}),page:effectiveView,device:viewDevice,selection:activeId??'primary',componentsOnly:true,containersOnly:true,batchSelection:batchIds,onBatchSelection:multi?setBatchIds:undefined,editing:editing&&canMoveOnCanvas,selectionOnly:frames&&(!editing||!canMoveOnCanvas),onEditingChange:value=>{if(value&&!canMoveOnCanvas)return;setEditing(value);if(value){setFrames(true);setComparison('after');}},onSelect:id=>{if(page.containers?.some(c=>c.id===id)){setActiveId(id);if(webLayoutContainerOwner(page,id,true,device))setEditing(false);}},onTakePreset:id=>{
      if(id!=='batch_presets')selectPresetTarget(id);
      setTask('presets');
      requestAnimationFrame(()=>inspector.current?.querySelector<HTMLSelectElement>('[aria-label="容器预设来源"]')?.focus());
     },onDevice:chooseDevice,onChange:applyCanvasBox,onArea:capture,onRenderedContainers:setRendered}}/>
   <div className='container-live-footer'>
    <label>比较画面<select aria-label='容器比较画面' value={comparison} onChange={e=>{setComparison(e.target.value);setEditing(false);}}>
      <option value='after'>本次容器草稿</option><option value='before'>进入时页面</option></select></label>
    <button type='button' onClick={()=>setPreviewRequest(n=>n+1)}>放大预览</button>
    <details>
     <summary>预览操作</summary>
     <div>
     <label>试看设备<select aria-label='容器试看设备' value={viewDevice} onChange={e=>{
       const next=e.target.value as Device;setPreviewDevice(next);switchViewport(framesToCompare[next==='mobile'?2:0].size);
     }}><option value='desktop'>桌面</option><option value='mobile'>手机</option></select></label>
     <label><input type='checkbox' aria-label='显示容器区域框' checked={frames} onChange={e=>{setFrames(e.target.checked);if(!e.target.checked)setEditing(false);}}/>显示区域框</label>
     <label><input type='checkbox' aria-label='在舞台编辑容器区域' disabled={!canMoveOnCanvas} checked={editing&&canMoveOnCanvas}
       onChange={e=>{setEditing(e.target.checked);setFrames(true);setComparison('after');}}/>在舞台移动或缩放容器</label>
     {matchingRule && <small>舞台操作修改所选设备的基础位置与尺寸。</small>}
     </div>
    </details>
   </div>
  </section></div>
  {breakpointsOpen && active && <LayoutViewportRulesDialog containerDraft initialPage={page} initialTarget={active.id}
    initialDevice={viewDevice} initialViewport={viewport} initialRuleId={matchingWebLayoutViewportRule(active.viewportRules,viewport)?.id}
    project={project} surface={surface} customPageId={customPageId} reader={reader}
    onApply={next=>{edit(next);setMessage('已加入容器草稿，可以继续切换画幅比较。');closeBreakpoints();}} onClose={closeBreakpoints}/>}
  <footer><div><button type='button' disabled={!undo.length} onClick={()=>{const prev=undo.at(-1);if(prev){setRedo([...redo,{page,library}]);setUndo(undo.slice(0,-1));restoreDraft(prev);setEditing(false);}}}>撤销本次容器编辑</button><button type='button' disabled={!redo.length} onClick={()=>{const next=redo.at(-1);if(next){setUndo([...undo,{page,library}]);setRedo(redo.slice(0,-1));restoreDraft(next);setEditing(false);}}}>重做本次容器编辑</button></div><div><button type='button' onClick={onClose}>取消容器编辑</button>{dirty&&!multi&&onApplyAndSelect&&affectedIds.length>1&&<button type='button' disabled={!canApply} onClick={()=>onApplyAndSelect(page,affectedIds,libraryChanged?library:undefined)}>采用并多选成员</button>}
   <button type='button' className='native-batch-apply' disabled={!canApply} onClick={()=>onApply(page,dirty?affectedIds:[],libraryChanged?library:undefined)}>{libraryChanged?(dirty?'采用容器布局与预设到外观草稿':'保存容器预设到外观草稿'):'采用容器布局到页面草稿'}</button></div></footer>
 </dialog>;
}
