import {LayoutPageTakeDialog} from './LayoutPageTakeDialog';
import {useEffect,useMemo,useRef,useState} from 'react';
import {defaultWebPageLayout,readWebAssetSources,readWebPlayerAppearance,WEB_LAYOUT_ACTION_LABELS,WEB_LAYOUT_SURFACE_LABELS,webLayoutActions,type CanonicalProject,type WebLayoutComponent,type WebLayoutComponentGroup,type WebLayoutSurface,type WebLayoutViewportSize} from '@world-studio/project-domain';
import type {AssetLibraryReader} from './asset-library-card';
import type {CommitSkinImport} from './PlayerSkinBundleTools';
import {readAssetFile} from './asset-file-import';
import {defaultSkinChoices,skinAssetCandidates,skinAssetChoiceStatus,type SkinAssetChoice} from './player-skin-bundle';
import {exportLayoutGroupBundle,layoutGroupBundleAssets,layoutGroupVariableChoiceError,layoutGroupVariableReferences,layoutGroupVersionVariableReferences,LAYOUT_GROUP_BUNDLE_MAX_BYTES,prepareLayoutGroupImport,prepareLayoutGroupVersionImport,readLayoutGroupBundle,type LayoutGroupBundle,type LayoutGroupImportOptions,type LayoutGroupImportPlan,type LayoutGroupVersionImport,type LayoutGroupVersionImportPlan,type LayoutTransferImportPlan} from './layout-group-bundle';
import {emptyLayoutGroupPlan,LAYOUT_GROUP_SCOPES,layoutGroupCopyName,suggestLayoutGroupMapping,type LayoutGroupScope} from './layout-component-groups';
import {LAYOUT_VARIABLE_TYPE_LABELS} from './layout-interaction-reuse';
import {PlayerSkinPreview} from './player-skin-preview';
import {LayoutGroupVersionDialog,type LayoutGroupVersionMapping} from './LayoutGroupVersionDialog';
import {componentLabel,layoutComponentFieldLabel} from './layout-component-authoring';
import './styles/native-group-bundle.css';
import './styles/layout-group-bundle.css';

const describeChanges=(fields:readonly string[])=>[...new Set(fields.map(layoutComponentFieldLabel))].join('、');
const componentKinds = { text:"文字", image:"图片", button:"按钮", meter:"数值条" };
function bundledParameters(row:WebLayoutComponent) {
 return [
  row.mobile?"独立桌面与手机布局":"桌面布局",
  row.viewportRules?.length && `${row.viewportRules.length} 条画幅规则`,
  (row.textBinding || row.meter) && "变量内容",
  (row.assetId || row.imageStates) && "图片与图片状态",
  (row.appearance || row.appearanceStates) && "外观与状态",
  row.motion && "动效",
  row.conditions && "显示与交互条件",
  (row.kind==="button" || row.interaction) && "按钮动作与去向",
 ].filter(Boolean).join(" · ");
}


export function LayoutGroupBundleTools({project,groups,reader,surface,customPageId,initialViewport,initialIds,boundActionIds=[],blocked,onCommit,onBlockingChange,onImported}:{project:CanonicalProject;groups:readonly WebLayoutComponentGroup[];reader:AssetLibraryReader|null;surface:WebLayoutSurface;customPageId?:string|undefined;initialViewport?:WebLayoutViewportSize|undefined;initialIds?:readonly string[]|undefined;boundActionIds?:readonly string[];blocked:boolean;onCommit:CommitSkinImport|undefined;onBlockingChange:(value:boolean)=>void;onImported:(plan:LayoutGroupImportPlan|LayoutGroupVersionImportPlan)=>void}){
 const pageOnly=useRef(false);
 const [mode,setMode]=useState<'export'|LayoutGroupBundle|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),input=useRef<HTMLInputElement>(null),controller=useRef<AbortController|null>(null),entry=useRef<HTMLElement|null>(null);
 useEffect(()=>{onBlockingChange(busy||!!mode);},[busy,mode,onBlockingChange]);useEffect(()=>()=>{controller.current?.abort();onBlockingChange(false);},[onBlockingChange]);
 const close=()=>{
  setMode(null);
  const trigger=entry.current;
  requestAnimationFrame(()=>{if(trigger?.isConnected&&!trigger.matches(':disabled'))trigger.focus({preventScroll:true});});
 };
 return <section className='native-group-bundle-tools layout-group-bundle-tools' aria-label='独立自由组合包'>
  <button type='button' title={blocked?'先应用或放弃当前外观修改':'选择 .worldgroup.zip，逐个预览并取用'} disabled={busy||blocked||!onCommit}
   onClick={event=>{pageOnly.current=true;entry.current=event.currentTarget;input.current?.click();}}>跨作品取用</button>
  {pageOnly.current&&message&&<p role='status'>{message}</p>}
  {pageOnly.current&&busy&&<button type='button' onClick={()=>controller.current?.abort()}>停止读取</button>}
  <details><summary>自由组合包 · 跨作品复用</summary><p>把多个组件的内容、双端布局、状态和动效一起带走。另一作品导入时，重新对应素材、变量与按钮去向。</p><div><button type='button' disabled={!groups.length||busy} onClick={event=>{entry.current=event.currentTarget;setMode('export');}}>导出自由组合包</button><button type='button' disabled={busy||blocked||!onCommit} onClick={event=>{pageOnly.current=false;entry.current=event.currentTarget;input.current?.click();}}>导入自由组合包</button><input ref={input} hidden aria-label='选择自由组合包文件' type='file' accept='.worldgroup.zip,.zip,application/zip' disabled={busy||blocked||!onCommit} onChange={event=>{const file=event.target.files?.[0];event.target.value='';if(!file)return;const task=new AbortController();controller.current=task;setBusy(true);setMessage('正在读取自由组合包…');void readAssetFile(file,{maxBytes:LAYOUT_GROUP_BUNDLE_MAX_BYTES,signal:task.signal}).then(bytes=>readLayoutGroupBundle(bytes,task.signal)).then(bundle=>{setMode(bundle);setMessage('');}).catch(error=>setMessage(task.signal.aborted?'读取已停止，工程未改变。':(error as Error).message)).finally(()=>{if(controller.current===task)controller.current=null;setBusy(false);});}}/></div>{blocked&&<small>应用或放弃当前外观修改后，可导入自由组合包。</small>}{!pageOnly.current&&message&&<p role='status'>{message}</p>}{!pageOnly.current&&busy&&<button type='button' onClick={()=>controller.current?.abort()}>停止读取自由组合包</button>}</details>
  {mode==='export'&&<LayoutGroupExportDialog project={project} groups={groups} reader={reader} onClose={close}/>}
  {mode&&mode!=='export'&&onCommit&&pageOnly.current&&<LayoutPageTakeDialog bundle={mode} project={project} reader={reader} surface={surface}
   initialViewport={initialViewport} customPageId={customPageId} boundActionIds={boundActionIds} onCommit={onCommit} onClose={close}
   onDone={plan=>{onImported(plan);setMessage('已取用到本页，可整组撤销。请保存工程。');close();}}/>}
  {mode&&mode!=='export'&&onCommit&&!pageOnly.current&&<LayoutGroupImportDialog initialViewport={initialViewport} initialIds={initialIds}
   bundle={mode} project={project} reader={reader} surface={surface} customPageId={customPageId} boundActionIds={boundActionIds}
   onCommit={onCommit} onClose={close} onDone={plan=>{onImported(plan);
    setMessage(plan.purpose==='update'?`已局部更新「${plan.group.name}」，可整步撤销。请保存工程。`:
     `“${plan.group.name}”已${plan.purpose==='apply'?'存入组合库并取用到当前页':'存入自由组件组合库'}，请保存工程。`);close();
   }}/>}
 </section>;
}

export function LayoutGroupExportDialog({project,groups,reader,onClose}:{project:CanonicalProject;groups:readonly WebLayoutComponentGroup[];reader:AssetLibraryReader|null;onClose:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null),controller=useRef<AbortController|null>(null),[id,setId]=useState(groups[0]?.id??''),[name,setName]=useState(groups[0]?.name??''),[credits,setCredits]=useState(''),[privateSources,setPrivateSources]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const selected=groups.find(row=>row.id===id);let assets:ReturnType<typeof layoutGroupBundleAssets>=[],error='';try{if(!selected)throw Error('请选择一个组合。');assets=layoutGroupBundleAssets(project,{...selected,name:name.trim()});layoutGroupVariableReferences(selected);}catch(e){error=(e as Error).message;}
 useEffect(()=>{dialog.current?.showModal();return()=>controller.current?.abort();},[]);
 useEffect(()=>{if(!selected)return;try{const refs=new Set(layoutGroupBundleAssets(project,selected).map(row=>row.assetId));setCredits(readWebAssetSources(project).records.filter(row=>refs.has(row.assetId)).map(row=>row.credit).filter(Boolean).join('\n'));}catch{setCredits('');}},[id,project]);
 return <dialog ref={dialog} className='native-group-file-dialog layout-group-file-dialog' aria-label='导出自由组合包' onCancel={event=>{event.preventDefault();busy?controller.current?.abort():onClose();}}><header><h3>把完整自由组合带到另一部作品</h3><p>携带成员、图片字体、双端布局、状态、动效和引用说明。变量定义、初始值、目标页面与剧情由目标作品保留。</p></header><div className='native-group-file-export'><fieldset disabled={busy}><label>选择组合<select aria-label='导出哪个自由组合' value={id} onChange={event=>{setId(event.target.value);setName(groups.find(row=>row.id===event.target.value)?.name??'');setMessage('');}}>{groups.map(row=><option key={row.id} value={row.id}>{row.name} · {row.components.length}个成员</option>)}</select></label><label>包内组合名称<input aria-label='自由组合包名称' maxLength={60} value={name} onChange={event=>setName(event.target.value)}/></label><ul>{assets.map(row=><li key={row.assetId}>{row.displayName} · {row.kind==='font'?'字体':'图片'} · {(row.source.byteLength/1024).toFixed(1)} KB</li>)}</ul>{!assets.length&&<p>此组合没有独立素材文件。</p>}<label>公开署名与许可<textarea aria-label='自由组合包公开署名' rows={4} maxLength={12000} value={credits} onChange={event=>setCredits(event.target.value)}/></label><details><summary>附带来源记录</summary><label><input type='checkbox' checked={privateSources} onChange={event=>setPrivateSources(event.target.checked)}/>附带内部来源记录</label><small>默认携带公开署名；内部依据和审核信息由作者选择是否附带。</small></details></fieldset>{error&&<p role='alert'>{error}</p>}{message&&<p role='status'>{message}</p>}</div><footer><button type='button' onClick={()=>busy?controller.current?.abort():onClose()}>{busy?'停止打包':'关闭自由组合包导出'}</button><button type='button' disabled={busy||!!error} onClick={()=>{if(!selected)return;const task=new AbortController();controller.current=task;setBusy(true);setMessage('正在核对资源并打包…');void exportLayoutGroupBundle(project,{...selected,name:name.trim()},reader,credits,privateSources,task.signal).then(bytes=>{const url=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:'application/zip'})),link=document.createElement('a');link.href=url;link.download=(name.replace(/[<>:"/\\|?*]/gu,'-').trim()||'自由组合')+'.worldgroup.zip';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);setMessage('自由组合包已生成，可在另一部作品导入。');}).catch(e=>setMessage(task.signal.aborted?'打包已停止。':(e as Error).message)).finally(()=>{controller.current=null;setBusy(false);});}}>生成自由组合包</button></footer></dialog>;
}

export interface LayoutTransferDialogTarget {
 bundle:LayoutGroupBundle;project:CanonicalProject;reader:AssetLibraryReader|null;surface:WebLayoutSurface;customPageId?:string|undefined;boundActionIds?:readonly string[];initialSelection?:string|undefined;initialViewport?:WebLayoutViewportSize|undefined;onCommit:CommitSkinImport;onClose:()=>void;
}
interface LayoutVersionImportOptions {
 library:readonly WebLayoutComponentGroup[];
 initialIds:readonly string[];
 prepare:(options:LayoutGroupImportOptions,choices:Readonly<Record<string,SkinAssetChoice>>,id:string,signal:AbortSignal)=>Promise<LayoutGroupVersionImport>;
 onDone:(plan:LayoutGroupVersionImportPlan)=>void;
}
export function LayoutGroupImportDialog(props:LayoutTransferDialogTarget&{initialIds?:readonly string[]|undefined;onDone:(plan:LayoutGroupImportPlan|LayoutGroupVersionImportPlan)=>void}){
 const library=readWebPlayerAppearance(props.project)?.skin?.componentGroups??[];
 return <LayoutTransferImportDialog<LayoutGroupImportPlan> {...props} kind='group' library={library}
  version={{library,initialIds:props.initialIds??[],prepare:(options,choices,id,signal)=>
   prepareLayoutGroupVersionImport(props.bundle,props.project,choices,props.reader,options,id,signal),onDone:props.onDone}}
  onPrepare={(options,choices,signal)=>prepareLayoutGroupImport(props.bundle,props.project,choices,props.reader,options,signal)}/>;
}
export function LayoutTransferImportDialog<TPlan extends LayoutTransferImportPlan>({bundle,project,reader,surface,customPageId,boundActionIds=[],initialSelection,preferSelection=false,initialViewport,onCommit,onClose,onDone,kind,library,onPrepare,version}:LayoutTransferDialogTarget&{kind:'group'|'component';preferSelection?:boolean;library:readonly {readonly name:string}[];onPrepare:(options:LayoutGroupImportOptions,choices:Readonly<Record<string,SkinAssetChoice>>,signal:AbortSignal)=>Promise<TPlan>;onDone:(plan:TPlan)=>void;version?:LayoutVersionImportOptions}){
 const noun=kind==='component'?'组件':'自由组合',rangeNoun=kind==='component'?'组件':'组合';

 const appearance=readWebPlayerAppearance(project),pages=appearance?.skin?.layout?.pages??[],custom=pages.find(page=>page.id===customPageId),page=custom?.layout??appearance?.skin?.layout?.[surface]??defaultWebPageLayout(surface),allowed=webLayoutActions(surface);
 const member=bundle.group.components[0];
 const selection=kind==="component" && member ? page.components.find(row=>row.id===initialSelection && row.kind===member.kind) : undefined;
 const applyToSelection=preferSelection && !!selection;
 const dialog=useRef<HTMLDialogElement>(null),controller=useRef<AbortController|null>(null),[choices,setChoices]=useState(()=>defaultSkinChoices(bundle,project)),[plan,setPlan]=useState<TPlan|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState('先核对包内参数和素材，再检查静音候选。'),[step,setStep]=useState<'references'|'placement'|'review'>('references'),[compare,setCompare]=useState('after'),[device,setDevice]=useState<'desktop'|'mobile'>('desktop');
 const [options,setOptions]=useState<LayoutGroupImportOptions>(()=>({
  name:layoutGroupCopyName(bundle.group.name,library.map(row=>({...bundle.group,name:row.name}))),
  sameName:'copy',purpose:applyToSelection?'apply':'library',surface,customPageId,boundActionIds,variables:{},
  actions:Object.fromEntries(bundle.group.components.filter(row=>row.kind==='button').map(row=>[row.id,allowed.includes(row.action)?row.action:''])),
  navigation:Object.fromEntries(bundle.group.components.filter(row=>row.kind==='button').map(row=>[row.id,row.navigation?.kind==='page'?'':row.navigation?.kind==='back'?'back':'none'])),
  placement:{...emptyLayoutGroupPlan(bundle.group,page),mode:applyToSelection?'replace':'insert',
   mapping:{...suggestLayoutGroupMapping(bundle.group,page),...(member && selection?{[member.id]:selection.id}:{})}},
 }));
 const versionKinds=new Set(page.components.filter(row=>!version?.initialIds.length||version.initialIds.includes(row.id)).map(row=>row.kind)
  .filter(kind=>bundle.group.components.some(source=>source.kind===kind)));
 const versionGroups=version?.library.filter(group=>group.components.some(row=>versionKinds.has(row.kind)))??[];
 const versionAvailable=versionGroups.length>0;
 const [versionMode,setVersionMode]=useState(false),[preparedVersion,setPreparedVersion]=useState<LayoutGroupVersionImport>();
 const [originalId,setOriginalId]=useState(()=>versionGroups.find(row=>row.name===bundle.group.name)?.id??versionGroups[0]?.id??'');
 const versionEntry=useRef<HTMLButtonElement>(null);
 const versionMapping=useRef<LayoutGroupVersionMapping|undefined>(undefined);
 const references=useMemo(()=>versionMode?layoutGroupVersionVariableReferences(bundle):bundle.variableReferences,[versionMode,bundle]);
 useEffect(()=>{dialog.current?.showModal();return()=>controller.current?.abort();},[]);
 const invalidate=()=>{setPlan(null);setMessage('选择已变化，请重新检查候选。');},edit=(patch:Partial<LayoutGroupImportOptions>)=>{setOptions(current=>({...current,...patch}));invalidate();},place=(patch:Partial<LayoutGroupImportOptions['placement']>)=>edit({placement:{...options.placement,...patch}}),choice=(id:string,value:SkinAssetChoice|undefined)=>{setChoices(current=>{const next={...current};if(value)next[id]=value;else delete next[id];return next;});invalidate();};
 const mappingError=layoutGroupVariableChoiceError(references,project.variables.variables,options.variables),buttons=bundle.group.components.filter(row=>row.kind==='button'),navigationError=!versionMode&&buttons.some(row=>!options.actions[row.id]||!options.navigation[row.id]),duplicates=library.some(row=>row.name.trim().toLocaleLowerCase()===options.name.trim().toLocaleLowerCase());
 const unresolvedAssets=bundle.assets.filter(asset=>!choices[asset.assetId]).length;
 const run=async(commit:boolean)=>{
  if(busy)return;
  const task=new AbortController();controller.current=task;setBusy(true);
  try{
   if(commit){
    if(!plan)return;
    setMessage(`正在一起保存${noun}与所需素材…`);
    await onCommit(plan,task.signal);onDone(plan);
   }else if(versionMode&&version){
    setMessage('正在检查素材与变量…');
    setPreparedVersion(await version.prepare(options,choices,originalId,task.signal));
    setMessage('素材和变量已核对。');
   }else{
    setPlan(null);setMessage('正在核对对应并准备静音候选…');
    const next=await onPrepare(options,choices,task.signal);
    setPlan(next);setStep('review');setCompare('after');
    setMessage(`检查通过：${next.group.components.length}个库内成员，${next.inputs.length}份新增素材；${next.purpose==='library'?`确认时只入库，右侧为${noun}独立试看。`:`当前页${next.changes.length}个组件有变化。`}`);
   }
  }catch(error){
   setPlan(null);setMessage(task.signal.aborted?'操作已停止，未完成的提交不算成功。':(error as Error).message);
  }finally{if(controller.current===task)controller.current=null;setBusy(false);}
 };
 const purpose=<label>导入用途<select aria-label={noun+'包导入用途'} value={versionMode?'update':options.purpose} onChange={event=>{
  const value=event.target.value;
  setVersionMode(value==='update');
  if(value==='update'){setStep('references');invalidate();}
  else edit({purpose:value==='apply'?'apply':'library'});
 }}>
  <option value='library'>只存入{kind==='component'?'组件模板库':'组合库'}，稍后取用</option>
  <option value='apply'>存入{kind==='component'?'组件模板库':'组合库'}并取用到当前页</option>
  {versionAvailable&&<option value='update'>局部更新已有组合</option>}
 </select></label>;
 return <dialog ref={dialog} className='native-group-file-dialog layout-group-file-dialog' aria-label={kind==='component'?'导入独立组件包':'导入自由组合包'} onCancel={event=>{event.preventDefault();event.stopPropagation();busy?controller.current?.abort():onClose();}}><header><h3>带入“{bundle.group.name}”</h3><p>{bundle.group.components.length}个成员 · {bundle.assets.length}份素材 · {bundle.variableReferences.length}个变量 · 来源：{WEB_LAYOUT_SURFACE_LABELS[bundle.group.surface]} → {custom?.name??WEB_LAYOUT_SURFACE_LABELS[surface]}</p></header><div className='native-group-file-body'><fieldset className='native-group-file-settings' disabled={busy}><legend>导入设置</legend>
  {versionAvailable&&purpose}
  {versionMode?<label>要更新的库内组合 A<select aria-label='要更新的库内自由组合' value={originalId} onChange={event=>{
   setOriginalId(event.target.value);versionMapping.current=undefined;invalidate();
  }}>
   {versionGroups.map(group=><option key={group.id} value={group.id}>{group.name}</option>)}
  </select></label>:<nav className='layout-group-import-steps' aria-label={noun+'导入步骤'}>{([['references','1 核对内容'],['placement','2 采用方式'],['review','3 检查候选']] as const).map(([id,label])=><button type='button' key={id} aria-pressed={step===id} onClick={()=>setStep(id)}>{label}</button>)}</nav>}
  <div hidden={step!=='references'} className='layout-group-import-section'>
   {versionMode&&bundle.publicCredits&&<details><summary>随包署名</summary><pre>{bundle.publicCredits}</pre></details>}
   <section className='layout-group-package-contents' aria-label='包内参数清单'>
    <strong>包内参数</strong>
    <ul>{bundle.group.components.map(row=><li key={row.id}><strong>{componentLabel(row)} · {componentKinds[row.kind]}</strong><small>{bundledParameters(row)}</small></li>)}</ul>
    {preferSelection && <p>{selection?`当前选中「${componentLabel(selection)}」，默认只取用外观和动效。`:"组件类型不同，已选为先存入模板库。也可在下一步另选采用方式。"}</p>}
   </section>
   {!!references.length&&<details open><summary>变量对应 · {references.length}</summary>{references.map(ref=><label key={ref.id}>{ref.name} · {LAYOUT_VARIABLE_TYPE_LABELS[ref.type]}<select aria-label={noun+'变量对应：'+ref.name} value={options.variables[ref.id]??''} onChange={event=>edit({variables:{...options.variables,[ref.id]:event.target.value}})}><option value=''>选择同类型变量或明确回退</option>{project.variables.variables.filter(row=>row.type===ref.type).map(row=><option key={String(row.id)} value={String(row.id)}>{String(row.name??row.id)}</option>)}<option value='@fallback'>保留回退显示，移除相关变量规则</option></select></label>)}<small>回退会移除相关条件组、状态规则和变量操作，保留静态内容与其余动效；进度条使用空轨道和回退文字。</small></details>}{mappingError&&<p role='status'>{mappingError}</p>}
   {!versionMode&&!!buttons.length&&<details open><summary>按钮动作与页面去向 · {buttons.length}</summary>{buttons.map(member=><section key={member.id}><strong>{member.name??member.text}</strong><label>本页动作<select aria-label={'导入'+noun+'动作：'+(member.name??member.text)} value={options.actions[member.id]??''} onChange={event=>edit({actions:{...options.actions,[member.id]:event.target.value}})}><option value=''>选择目标页支持的动作</option>{allowed.map(action=><option key={action} value={action}>{WEB_LAYOUT_ACTION_LABELS[action]}</option>)}</select></label><label>页面去向<select aria-label={'导入'+noun+'去向：'+(member.name??member.text)} value={options.navigation[member.id]??''} onChange={event=>edit({navigation:{...options.navigation,[member.id]:event.target.value}})}><option value=''>明确选择目标去向</option><option value='none'>只执行所选按钮动作</option><option value='back'>返回上一页</option>{pages.map(row=><option key={row.id} value={'page:'+row.id}>打开{row.name}</option>)}</select></label>{member.navigation?.kind==='page'&&<small>来源去向：{bundle.pageReferences.find(row=>row.id===(member.navigation as {pageId:string}).pageId)?.name??'来源页面'}。页面去向优先于按钮动作；不会自动创建来源页。</small>}</section>)}</details>}
   <details open={!!bundle.assets.length}><summary>图片与字体对应 · {bundle.assets.length}{unresolvedAssets>0 && ` · ${unresolvedAssets}项待对应`}</summary>{bundle.assets.map(asset=>{const selected=choices[asset.assetId],candidates=skinAssetCandidates(project,asset),value=selected?.mode==='existing'?'existing:'+selected.assetId:selected?.mode??'';return <section key={asset.assetId}><strong>{asset.displayName} · {asset.kind==='font'?'字体':'图片'}</strong><small>{skinAssetChoiceStatus(asset,selected,candidates)}</small><label>对应方式<select aria-label={noun+'素材：'+asset.displayName} value={value} onChange={event=>choice(asset.assetId,event.target.value.startsWith('existing:')?{mode:'existing',assetId:event.target.value.slice(9)}:event.target.value?{mode:event.target.value as 'package'|'fallback'}:undefined)}><option value=''>选择素材或明确回退</option>{bundle.blobs.has(asset.source.digest)&&<option value='package'>使用包内文件</option>}{candidates.map(row=><option key={String(row.assetId??row.id)} value={'existing:'+String(row.assetId??row.id)}>已有：{String(row.displayName??row.assetId)}</option>)}{selected?.mode==='file'&&<option value='file'>替代文件：{selected.name}</option>}<option value='fallback'>{asset.kind==='font'?'使用系统黑体':'不使用这张图片'}</option></select></label>{!bundle.blobs.has(asset.source.digest)&&<small>包内文件缺失，请补齐、替代或明确使用回退。</small>}<label>补齐或替代文件<input type='file' aria-label={'替代'+noun+'素材：'+asset.displayName} accept={asset.kind==='font'?'.woff,.woff2,.ttf,.otf':'.png,.jpg,.jpeg,.webp'} onChange={event=>{const file=event.target.files?.[0];event.target.value='';if(!file)return;const task=new AbortController();controller.current=task;setBusy(true);setPlan(null);void readAssetFile(file,{maxBytes:(asset.kind==='font'?32:8)*1024*1024,signal:task.signal}).then(bytes=>choice(asset.assetId,{mode:'file',bytes,mimeType:file.type||'application/octet-stream',name:file.name})).catch(error=>setMessage((error as Error).message)).finally(()=>{if(controller.current===task)controller.current=null;setBusy(false);});}}/></label></section>;})}{!bundle.assets.length&&<p>此{kind==='component'?'组件':'组合'}没有独立素材文件。</p>}</details>
  </div>
  <div hidden={versionMode||step!=='placement'} className='layout-group-import-section'><label>存入名称<input aria-label={'导入'+noun+'名称'} maxLength={60} value={options.name} onChange={event=>edit({name:event.target.value})}/></label>{!versionAvailable&&purpose}{duplicates&&<label>同名处理<select aria-label={noun+'包同名处理'} value={options.sameName} onChange={event=>edit({sameName:event.target.value as 'copy'|'replace'})}><option value='copy'>保留已有记录，请改用新名称</option><option value='replace'>替换库内同名记录，已有页面实例保留</option></select></label>}
   {options.purpose==='apply'&&<><label>页面采用方式<select aria-label={'导入'+noun+'采用方式'} value={options.placement.mode} onChange={event=>place({mode:event.target.value as 'insert'|'replace'})}><option value='insert'>加入独立的新组件</option><option value='replace'>对应已有组件，局部取用</option></select></label><p>{kind==='component'?'模板保存完整组件。以下范围只决定本页采用的类别，目标其他参数保留。':'库记录始终保存完整组合。以下范围只决定哪些成员和类别同时采用到当前页，其他页保留。'}</p>{options.placement.mode==='replace'&&<><div className='layout-group-import-scopes'>{Object.entries(LAYOUT_GROUP_SCOPES).map(([key,label])=><label key={key}><input type='checkbox' aria-label={'导入'+rangeNoun+'取用：'+label} checked={options.placement.scopes.includes(key as LayoutGroupScope)} onChange={event=>place({scopes:event.target.checked?[...options.placement.scopes,key as LayoutGroupScope]:options.placement.scopes.filter(scope=>scope!==key)})}/>{label}</label>)}</div><label><input type='checkbox' aria-label={'导入'+rangeNoun+'空字段恢复继承'} checked={options.placement.replaceMissing} onChange={event=>place({replaceMissing:event.target.checked})}/>来源未设置的字段恢复继承</label></>}
    {bundle.group.components.map(member=><section key={member.id} className='layout-group-import-member'><label><input type='checkbox' aria-label={(kind==='component'?'导入取用组件：':'导入取用自由成员：')+(member.name??member.text)} checked={options.placement.enabled.includes(member.id)} onChange={event=>place({enabled:event.target.checked?[...options.placement.enabled,member.id]:options.placement.enabled.filter(id=>id!==member.id)})}/>{member.name??member.text}</label>{options.placement.mode==='replace'&&options.placement.enabled.includes(member.id)&&<><label>目标组件<select aria-label={(kind==='component'?'导入组件对应：':'导入自由成员对应：')+(member.name??member.text)} value={options.placement.mapping[member.id]??''} onChange={event=>place({mapping:{...options.placement.mapping,[member.id]:event.target.value}})}><option value=''>选择同类目标</option>{page.components.filter(row=>row.kind===member.kind).map(row=><option key={row.id} value={row.id}>{row.name??row.text}</option>)}</select></label><details><summary>本成员独立取用范围</summary><label><input type='checkbox' aria-label={'导入成员独立范围：'+(member.name??member.text)} checked={Object.hasOwn(options.placement.memberScopes,member.id)} onChange={event=>{const scopes={...options.placement.memberScopes};if(event.target.checked)scopes[member.id]=[...options.placement.scopes];else delete scopes[member.id];place({memberScopes:scopes});}}/>使用独立类别</label>{Object.hasOwn(options.placement.memberScopes,member.id)&&Object.entries(LAYOUT_GROUP_SCOPES).map(([key,label])=><label key={key}><input type='checkbox' aria-label={`导入成员${member.name??member.text}取用：${label}`} checked={options.placement.memberScopes[member.id]!.includes(key as LayoutGroupScope)} onChange={event=>place({memberScopes:{...options.placement.memberScopes,[member.id]:event.target.checked?[...options.placement.memberScopes[member.id]!,key as LayoutGroupScope]:options.placement.memberScopes[member.id]!.filter(scope=>scope!==key)}})}/>{label}</label>)}</details></>}</section>)}{options.placement.mode==='replace'&&<button type='button' onClick={()=>place({mapping:suggestLayoutGroupMapping(bundle.group,page)})}>重新建议同类成员对应</button>}
    <details><summary>双端位置与整体偏移</summary><label>作用设备<select aria-label={'导入'+rangeNoun+'位置设备'} value={options.placement.device} onChange={event=>place({device:event.target.value as 'both'|'desktop'|'mobile'})}><option value='both'>桌面与手机</option><option value='desktop'>仅桌面</option><option value='mobile'>仅手机</option></select></label>{(['dx','dy'] as const).map(key=><label key={key}>{key==='dx'?'横向':'纵向'}偏移<input type='number' aria-label={'导入'+rangeNoun+key} value={Number.isFinite(options.placement[key])?options.placement[key]:''} onChange={event=>place({[key]:event.target.value===''?NaN:Number(event.target.value)})}/></label>)}<small>插入保留完整双端配置，设备范围只限定偏移；局部替换的位置类别受此范围控制。锁定目标保留位置。</small></details></>}
  </div>
  <div hidden={versionMode||step!=='review'} className='layout-group-import-section'><strong>{plan?'候选已准备，可以比较后确认':'还没有检查通过的候选'}</strong><p>{options.purpose==='library'?`确认时仅保存完整${noun}与素材；右侧独立试看不写入页面。`:`确认时保存完整${noun}与素材，并按第二步范围采用到当前页。`}</p>{plan&&<><ul>{plan.changes.map(row=><li key={row.id}>{row.label}：{options.placement.mode==='insert'?'新增完整组件':describeChanges(row.fields)}</li>)}</ul>{plan.skipped.map(row=><p key={row}>{row}</p>)}<p>{kind==='component'?'组件模板':'组合记录'} {plan.group.components.length} 个成员 · 新增素材 {plan.inputs.length} 份 · 当前页变化 {plan.changes.length} 个组件</p></>}<details><summary>随包署名与来源</summary><pre>{bundle.publicCredits||'没有额外公开署名。'}</pre><small>{bundle.records.length}条来源记录，新增来源待复核。</small></details></div>
 </fieldset><section className='native-group-file-preview' aria-label={noun+'包静音候选'}>
   {plan ? <>
    <div className='layout-group-import-preview-tools'><label>比较画面<select aria-label={noun+'包比较画面'} value={compare} onChange={event=>setCompare(event.target.value)}><option value='after'>本次导入候选</option><option value='before'>当前作品原画面</option></select></label></div>
    <PlayerSkinPreview viewportComparison initialViewport={initialViewport} project={compare==='before'?project:plan.candidateProject} reader={plan.reader??reader} surface={surface} customPageId={customPageId} setSurface={()=>{}} previewDevice={device} onPreviewDevice={setDevice} fitHeight fixedSurface hideStateExperiment/>
   </> : <div className='layout-group-preview-pending'><strong>静音预览待检查</strong>
    <p>{versionMode?'核对素材与变量后，在同一组选区对照两版。组件动作和页面去向沿用库内组合。':`核对内容和采用方式后，点击下方「检查并预览${noun}」。确认导入前，工程保持原样。`}</p></div>}</section></div><p className='native-group-file-status' role='status'>{message}</p><footer><button type='button' onClick={()=>busy?controller.current?.abort():onClose()}>{busy?'停止当前操作':'取消'+noun+'导入'}</button><button ref={versionEntry} type='button' disabled={busy||!!mappingError||navigationError||unresolvedAssets>0||versionMode&&!originalId}
    onClick={()=>void run(false)}>{versionMode?'检查素材与变量并对照':`检查并预览${noun}`}</button>
   {!versionMode&&<button type='button' disabled={busy||!plan} onClick={()=>void run(true)}>确认导入{noun}</button>}
  </footer>
  {preparedVersion&&version&&<LayoutGroupVersionDialog fromPackage page={preparedVersion.page} surface={surface} customPageId={customPageId}
   project={preparedVersion.project} reader={preparedVersion.reader} original={preparedVersion.original} sources={[preparedVersion.incoming]}
   initialIds={version.initialIds} initialViewport={initialViewport} initialMapping={versionMapping.current}
   onMappingChange={mapping=>{versionMapping.current=mapping;}} onClose={()=>{
    setPreparedVersion(undefined);requestAnimationFrame(()=>versionEntry.current?.focus({preventScroll:true}));
   }} onSave={async(group,signal)=>{
    const update=preparedVersion.plan(group);
    await onCommit(update,signal);version.onDone(update);
   }}/>}
 </dialog>;
}
