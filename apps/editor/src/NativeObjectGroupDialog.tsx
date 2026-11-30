import {NativeObjectGroupMemberEditor,type NativeMemberEditPreview} from './NativeObjectGroupMemberEditor';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {readWebPlayerAppearance,WEB_NATIVE_LAYOUT_CHOICES,WEB_LAYOUT_SURFACE_LABELS,WEB_NATIVE_CONTENT_STATES,WEB_NATIVE_PART_LABELS,type CanonicalProject,type WebNativeObjectDescriptor,type WebNativeObjectGroup,type WebNativeRegionSurface,type WebPlayerScreens,type WebLayoutVisualState,type WebNativeContentScope,type WebNativeContentState,type WebLayoutViewportSize} from '@world-studio/project-domain';
import type {AppearanceFlowSample} from "@world-studio/player-shell";
import {PlayerSkinPreview} from './player-skin-preview';
import type {AssetLibraryReader} from './asset-library-card';
import {applyNativeObjectGroup,captureNativeObjectGroup,nativeGroupCandidateProject,nextNativeGroupId,removeNativeObjectGroup,saveNativeObjectGroup,suggestNativeGroupMapping,type NativeGroupFieldExceptions,type NativeGroupMapping} from './native-object-groups';
import {type NativeStyleOptions} from './native-object-styles';
import {NativeGroupMappingFields} from './NativeGroupMappingFields';
import {removeNativeGroupTakeProfile,resolveNativeGroupTakeProfile,saveNativeGroupTakeProfile} from './native-group-take-profiles';
import {NativeGroupComparisonPreview} from './NativeGroupComparisonPreview';
import {NativeGroupVersionReview} from './NativeGroupVersionReview';
import {mergeNativeGroupVersion,nativeGroupVersionMembers,nativeGroupVersionProfileImpact,saveNativeGroupVersion} from './native-group-version';
import {LayoutPresetNarrowSwitch,type LayoutPresetPanel} from './LayoutPresetNarrowSwitch';
import './styles/native-object-groups.css';

const defaultTakeOptions=(device:'desktop'|'mobile'):NativeStyleOptions=>({
 content:'all',contentScope:'all',devices:'both',device,state:'all',replace:false,protect:false,
});

export function NativeObjectGroupDialog({screens,objects,surface,initialIds,initialGroupId,initialDevice,initialViewport,excludeSuggestedIds,project,reader,prepareScreens,appearanceSample,returnLabel='返回对象编辑',onChange,onClose}:{screens:WebPlayerScreens;objects:readonly WebNativeObjectDescriptor[];surface:WebNativeRegionSurface;initialIds:readonly string[];initialGroupId?:string|undefined;initialDevice:'desktop'|'mobile';initialViewport?:WebLayoutViewportSize|undefined;excludeSuggestedIds?:readonly string[]|undefined;project:CanonicalProject;reader:AssetLibraryReader|null;prepareScreens?:((screens:WebPlayerScreens)=>WebPlayerScreens)|undefined;appearanceSample?:AppearanceFlowSample|undefined;returnLabel?:string;onChange:(screens:WebPlayerScreens)=>void;onClose:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null),library=screens.objectGroups??[],[mode,setMode]=useState<'capture'|'apply'|'edit'>(library.length?'apply':'capture'),[selectedId,setSelectedId]=useState(library.find(row=>row.id===initialGroupId)?.id??library[0]?.id??''),[name,setName]=useState(library[0]?.name??'我的内部组合'),[captureIds,setCaptureIds]=useState<readonly string[]>(initialIds),[search,setSearch]=useState(''),[overrides,setOverrides]=useState<NativeGroupMapping>({}),[enabled,setEnabled]=useState<readonly string[]>(),[message,setMessage]=useState(''),[comparison,setComparison]=useState('after'),[device,setDevice]=useState(initialDevice),[focused,setFocused]=useState(initialIds[0]??''),[discovered,setDiscovered]=useState<readonly WebNativeObjectDescriptor[]>([]);
 const reportObjects=useCallback((rows:readonly WebNativeObjectDescriptor[])=>setDiscovered(current=>JSON.stringify(current)===JSON.stringify(rows)?current:rows),[]),available=useMemo(()=>[...discovered,...objects.filter(row=>!discovered.some(other=>other.id===row.id))],[discovered,objects]);
 const [excludedFields,setExcludedFields]=useState<NativeGroupFieldExceptions>({});
 const [profileSurface,setProfileSurface]=useState<WebNativeRegionSurface>(),[profileLoaded,setProfileLoaded]=useState(false);
 const [compareOpen,setCompareOpen]=useState(false),[compareId,setCompareId]=useState(''),[editSide,setEditSide]=useState<'A'|'B'>('A');
 const [compareOverrides,setCompareOverrides]=useState<NativeGroupMapping>({}),[compareEnabled,setCompareEnabled]=useState<readonly string[]>();
 const [compareExcluded,setCompareExcluded]=useState<NativeGroupFieldExceptions>({});
 const [versionSelected,setVersionSelected]=useState<readonly string[]>();
 const [versionFocusRequest,setVersionFocusRequest]=useState(0);
 const [narrowPanel,setNarrowPanel]=useState<LayoutPresetPanel>('parameters');
 const viewViewport=useRef(initialViewport);
 const rememberViewport=useCallback((viewport:WebLayoutViewportSize)=>{viewViewport.current=viewport;},[]);
 const [options,setOptions]=useState(()=>defaultTakeOptions(initialDevice));
 useEffect(()=>{dialog.current?.showModal();},[]);
 const selected=library.find(row=>row.id===selectedId),scope=initialIds.length?initialIds:available.filter(row=>!excludeSuggestedIds?.includes(row.id)).map(row=>row.id),mapping=selected?suggestNativeGroupMapping(selected,available,scope,overrides):{},active=selected?(enabled??selected.members.map(row=>row.key)):[],mappingKey=JSON.stringify(mapping);
 const profiles=(screens.nativeGroupTakeProfiles??[]).filter(row=>row.groupId===selectedId);
 const currentProfile=profiles.find(row=>row.surface===surface);
 const chosenProfile=profiles.find(row=>row.surface===profileSurface)??currentProfile??profiles[0];
 const matchedMembers=active.filter(key=>available.some(row=>row.id===mapping[key])).length;
 const groupB=mode==='apply'&&compareOpen?library.find(row=>row.id===compareId&&row.id!==selected?.id):undefined;
 const updatingVersion=!!groupB&&versionSelected!==undefined;
 const activeKey=active.join('|');
 const targetIds=active.flatMap(key=>mapping[key]?[mapping[key]]:[]),targetKey=JSON.stringify(targetIds);
 const comparisonObjects=useMemo(()=>available.filter(row=>targetIds.includes(row.id)),[available,targetKey]);
 const mappingB=groupB?suggestNativeGroupMapping(groupB,comparisonObjects,targetIds,compareOverrides):{};
 const enabledB=compareEnabled??groupB?.members.filter(row=>!!mappingB[row.key]).map(row=>row.key)??[];
 const mappingBKey=JSON.stringify(mappingB),enabledBKey=JSON.stringify(enabledB);
 const focusCompare=comparisonObjects.find(row=>row.id===focused)??comparisonObjects[0];
 const changeDevice=setDevice;
 const loadProfile=()=>{
  if(!selected||!chosenProfile)return;
  const restored=resolveNativeGroupTakeProfile(chosenProfile,selected,surface,available,scope);
  setOverrides(restored.overrides);
  setEnabled(restored.enabled);
  setExcludedFields(restored.excluded);
  setOptions(chosenProfile.range);
  setProfileLoaded(true);
  setFocused(Object.values(restored.overrides).find(Boolean)??'');
  setComparison('after');
  setMessage(chosenProfile.needsReview?'此设置使用了已更新的配方字段。核对预览后，可更新本页常用设置。':'已载入常用设置。请核对目标和取用范围，再采用到页面。');
 };
 const saveProfile=()=>{
  if(!selected)return;
  try{
   const next=saveNativeGroupTakeProfile(screens,selected,surface,available,mapping,active,excludedFields,options);
   onChange(next);
   setProfileSurface(surface);
   setMessage('当前页面的成员对应和取用范围已存入外观草稿。');
  }catch(error){setMessage((error as Error).message);}
 };
 const mapMember=(key:string,id:string)=>{
  setOverrides(current=>{
   const next={...current,[key]:id};
   if(profileLoaded&&current[key]!==id&&selected){
    const members=new Map(selected.members.map(row=>[row.key,row]));
    for(const row of selected.members){
     let parent=row.parentKey;
     while(parent&&parent!==key)parent=members.get(parent)?.parentKey;
     if(parent===key)next[row.key]='';
    }
   }
   return next;
  });
  if(id)setFocused(id);
 };
 const switchCompareGroup=(id:string)=>{setCompareId(id);setCompareOverrides({});setCompareEnabled(undefined);setCompareExcluded({});setVersionSelected(undefined);};
 const toggleCompare=()=>{
  if(groupB){setCompareOpen(false);setEditSide('A');setVersionSelected(undefined);return;}
  if(!library.some(row=>row.id===compareId&&row.id!==selected?.id))switchCompareGroup(library.find(row=>row.id!==selected?.id)?.id??'');
  setCompareOpen(true);setEditSide('A');setNarrowPanel('preview');
 };
 const [memberActions,setMemberActions]=useState<HTMLDivElement|null>(null);
 const [memberPreview,setMemberPreview]=useState<NativeMemberEditPreview>(),[memberRequest,setMemberRequest]=useState<{key:string}>();
 const working=mode==='edit'&&memberPreview?memberPreview.group:selected,editMapping=working?suggestNativeGroupMapping(working,available,scope,overrides):{},editMappingKey=JSON.stringify(editMapping),previewMapping=mode==='edit'?editMapping:mapping,previewKeys=mode==='edit'?(working?.members.filter(row=>!!editMapping[row.key]).map(row=>row.key)??[]):active,previewKey=previewKeys.join('|');
 useEffect(()=>{if(mode==='edit'&&memberPreview)setFocused(editMapping[memberPreview.memberKey]??'');},[mode,memberPreview,editMappingKey]);
 const editOptions:NativeStyleOptions={content:'all',contentScope:'all',devices:'both',device,state:'all',replace:true,protect:false};
 const result=useMemo(()=>{if(mode==='capture'||!working)return {value:null,error:''};try{
  const ready=previewKeys.filter(key=>!!available.find(row=>row.id===previewMapping[key]));
  const pending=previewKeys.length-ready.length;
  const value=applyNativeObjectGroup(screens,surface,available,working,previewMapping,ready,mode==='edit'?editOptions:options,mode==='apply'?excludedFields:undefined);
  return {value,error:pending?'还有'+pending+'个启用成员未对应，请选择目标或取消此成员；已对应成员可先预览。':''};
 }catch(error){return {value:null,error:(error as Error).message};}},[mode,working,screens,surface,available,mappingKey,editMappingKey,previewKey,options,device,excludedFields]);
 const previewProject=useCallback((screens:WebPlayerScreens)=>nativeGroupCandidateProject(project,prepareScreens?.(screens)??screens),[project,prepareScreens]);
 const resultB=useMemo(()=>{
  if(!groupB)return null;
  try{
   const value=applyNativeObjectGroup(screens,surface,comparisonObjects,groupB,mappingB,enabledB,options,compareExcluded);
   return {value,project:previewProject(value.screens),error:''};
  }catch(error){return {value:null,project:null,error:(error as Error).message};}
 },[groupB,screens,surface,comparisonObjects,mappingBKey,enabledBKey,options,compareExcluded,previewProject]);
 const candidateA=useMemo(()=>{
  if(!groupB||!result.value)return {project:null,error:result.error};
  try{return {project:previewProject(result.value.screens),error:''};}
  catch(error){return {project:null,error:(error as Error).message};}
 },[groupB,result,previewProject]);
 const versionMembers=useMemo(()=>selected&&groupB
  ?nativeGroupVersionMembers(selected,groupB,mapping,mappingB,active,enabledB):[],
 [selected,groupB,mappingKey,mappingBKey,enabledBKey,activeKey]);
 const versionDraft=useMemo(()=>{
  if(!selected||!versionSelected?.length)return undefined;
  try{return {group:mergeNativeGroupVersion(selected,versionMembers,versionSelected),error:''};}
  catch(error){return {group:null,error:(error as Error).message};}
 },[selected,versionMembers,versionSelected]);
 const affectedProfiles=selected&&versionSelected?nativeGroupVersionProfileImpact(screens,selected.id,versionMembers,versionSelected):[];
 const previewVersion=useCallback((group:WebNativeObjectGroup)=>{
  try{
   const result=applyNativeObjectGroup(screens,surface,available,group,mapping,active,defaultTakeOptions('desktop'));
   return {members:result.members,project:previewProject(result.screens),error:''};
  }catch(error){return {members:[],project:null,error:(error as Error).message};}
 },[screens,surface,available,mappingKey,activeKey,previewProject]);
 const versionBefore=useMemo(()=>updatingVersion&&selected?previewVersion(selected):undefined,[updatingVersion,selected,previewVersion]);
 const versionAfter=useMemo(()=>versionSelected?.length&&versionDraft?.group?previewVersion(versionDraft.group):versionBefore,
  [versionSelected,versionDraft,versionBefore,previewVersion]);
 const startVersionUpdate=()=>{
  setVersionSelected([]);
  setMessage('');
  if(!versionMembers.some(row=>row.targetId===focused&&row.fields.length)){
   setFocused(versionMembers.find(row=>row.fields.length)?.targetId??'');
  }
  setNarrowPanel('parameters');
 };
 const saveVersionUpdate=()=>{
  if(!versionDraft?.group||!versionSelected?.length||!versionAfter?.project)return;
  try{
   onChange(saveNativeGroupVersion(screens,versionDraft.group,affectedProfiles));
   setCompareOpen(false);
   setVersionSelected(undefined);
   setEditSide('A');
   if(affectedProfiles[0])setProfileSurface(affectedProfiles[0].surface);
   setMessage(affectedProfiles.length?`配方已更新。请复核 ${affectedProfiles.length} 份受影响的常用取用设置。`:'配方已更新，可在对应与取用中继续预览。');
  }catch(error){setMessage((error as Error).message);}
 };
 const originalEdit=useMemo(()=>{if(mode!=='edit'||!selected)return null;try{return applyNativeObjectGroup(screens,surface,available,selected,editMapping,previewKeys,editOptions);}catch{return null;}},[mode,selected,screens,surface,available,editMappingKey,previewKey,device]);
 const candidate=mode==='edit'?(comparison==='before'?originalEdit?.screens:result.value?.screens)??screens:mode==='apply'&&comparison==='after'&&result.value?result.value.screens:screens;
 const saveMemberDraft=(group:import('@world-studio/project-domain').WebNativeObjectGroup,copy:boolean)=>{try{const saved={...group,name:group.name.trim(),id:copy?nextNativeGroupId(screens):group.id};onChange(saveNativeObjectGroup(screens,saved));setCompareOpen(false);setEditSide('A');setExcludedFields({});setSelectedId(saved.id);setName(saved.name);setMode('apply');setMemberPreview(undefined);setComparison('after');setMessage('成员修改已保存到组合库；页面对象保留。选择范围并采用后才写入页面。');}catch(error){setMessage((error as Error).message);}};
 const preview=useMemo(()=>{try{return {project:previewProject(candidate),error:''};}catch(error){return {project:null,error:(error as Error).message};}},[previewProject,candidate]);
 const page=preview.project?readWebPlayerAppearance(preview.project)?.skin?.layout?.[surface]:undefined,focus=available.find(row=>row.id===focused),filtered=available.filter(row=>row.label.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
 const choose=(id:string)=>{
  setSelectedId(id);
  setExcludedFields({});
  setOverrides({});
  setEnabled(undefined);
  setVersionSelected(undefined);
  if(profileLoaded)setOptions(defaultTakeOptions(device));
  setProfileLoaded(false);
  setProfileSurface(undefined);
  setMessage('');
  const row=library.find(row=>row.id===id);
  if(row)setName(row.name);
 };
 const save=(update:boolean)=>{try{if(update&&!selected)return;const group=captureNativeObjectGroup(screens,surface,available,captureIds,update?selected!.id:nextNativeGroupId(screens),name),next=saveNativeObjectGroup(screens,group,update);onChange(next);setCompareOpen(false);setEditSide('A');setExcludedFields({});setSelectedId(group.id);setOverrides({});setEnabled(undefined);setMode('apply');setMessage('组合已存入外观草稿。可换到另一组对象取用；应用外观并保存工程后保留。');}catch(error){setMessage((error as Error).message);}};
 const valueText=(value:unknown,label:string):string=>{
  if(value===undefined)return '继承';if(typeof value==='boolean')return value?'是':'否';
  if(typeof value==='object'){if(value&&'variableId' in value)return String(project.variables.variables.find(row=>row.id===value.variableId)?.name??'缺失变量');return '已设置';}
  if(typeof value==='string'){
   if(/ · (自定义文字|文字前缀|文字后缀)$/u.test(label))return value||'空文字';
   if(label.endsWith('文字来源'))return ({native:'跟随原文',custom:'自定义文字',variable:'变量文字'} as Record<string,string>)[value]??value;
   if(label.endsWith('图标位置'))return value==='after'?'图标在后':'图标在前';
   if(value.startsWith('asset:')||label.endsWith('图标'))return value?String(project.assets.assets.find(row=>String(row.assetId??row.id)===(value.startsWith('asset:')?value.slice(6):value))?.displayName??'缺失素材'):'不用图标';
   const choice=Object.values(WEB_NATIVE_LAYOUT_CHOICES).find(meta=>label.endsWith(' · '+meta.label));if(choice)return (choice.values as Record<string,string>)[value]??value;
   if(label.endsWith('字体'))return ({inherit:'跟随游戏字体',sans:'系统黑体',serif:'系统宋体'} as Record<string,string>)[value]??value;
   if(label.endsWith('字重'))return value==='bold'?'加粗':'常规';if(label.endsWith('对齐'))return ({left:'左对齐',center:'居中',right:'右对齐'} as Record<string,string>)[value]??value;
  }return String(value)||'空文字';
 };

 return <dialog ref={dialog} className='native-object-group-dialog' aria-label='内部对象组合库' data-comparing={!!groupB||undefined} data-narrow-panel={groupB?narrowPanel:undefined} onCancel={event=>{event.preventDefault();onClose();}}>
  <header><div><h3>{updatingVersion?'局部更新库内配方':'内部对象组合库'}</h3><p>{updatingVersion
   ?`A · ${selected?.name}　←　B · ${groupB.name}`
   :'把不同类型的内部内容一起保存，再按成员和范围独立取用。'}</p></div><button type='button' aria-label='关闭内部组合库' onClick={onClose}>关闭 ×</button></header>
  {groupB&&<LayoutPresetNarrowSwitch panel={narrowPanel} onChange={setNarrowPanel}/>}
  <div className='native-group-body'><section className={'native-group-controls'+(mode==='edit'?' is-editing':'')} aria-label='内部组合设置'>
   {mode!=='edit'&&!updatingVersion&&<><nav aria-label='内部组合任务'><button type='button' aria-pressed={mode==='capture'} onClick={()=>{setMode('capture');setMessage('');}}>① 保存整组选区</button><button type='button' aria-pressed={mode==='apply'} onClick={()=>{setMode('apply');setMessage('');}}>② 对应与取用</button><button type='button' disabled={!selected} aria-pressed={false} onClick={()=>{setMemberRequest(undefined);setMemberPreview(undefined);setComparison('after');setMode('edit');setMessage('');}}>③ 编辑库内成员</button></nav>
   <label>已保存组合<select aria-label='选择内部组合' value={selectedId} onChange={event=>choose(event.target.value)}><option value=''>选择已保存的内部组合</option>{library.filter(row=>row.id!==groupB?.id).map(row=><option key={row.id} value={row.id}>{row.name} · {row.members.length}个成员 · {WEB_LAYOUT_SURFACE_LABELS[row.surface]}</option>)}</select></label></>}
   {message&&<p role='status'>{message}</p>}
   {mode==='edit'&&selected?<NativeObjectGroupMemberEditor key={selected.id} group={selected} screens={screens} surface={surface} objects={available} mapping={editMapping} selectionRequest={memberRequest} actionHost={memberActions} project={project} reader={reader} appearanceSample={appearanceSample} prepareScreens={prepareScreens} device={device} onDevice={changeDevice} onPreview={setMemberPreview} onSave={saveMemberDraft} onCancel={()=>{setMode('apply');setMemberPreview(undefined);setMessage('本次成员修改已放弃，组合库与页面保留。');}}/>:mode==='capture'?<><label>组合名称<input aria-label='内部组合名称' maxLength={80} value={name} onChange={event=>setName(event.target.value)}/></label><label>查找成员<input type='search' aria-label='搜索内部组合成员' value={search} onChange={event=>setSearch(event.target.value)}/></label><p>已选 {captureIds.length} 个成员，最多64个。保存作者设置的双端外观、排版与内容；游戏动作和运行数据由目标自己保留。</p><ul className='native-group-capture-list'>{filtered.map(row=><li key={row.id}><label><input type='checkbox' aria-label={'保存组合成员：'+row.label} checked={captureIds.includes(row.id)} onChange={event=>setCaptureIds(event.target.checked?[...captureIds,row.id]:captureIds.filter(id=>id!==row.id))}/><span>{row.label}<small>{WEB_NATIVE_PART_LABELS[row.part]}</small></span></label></li>)}</ul><button type='button' disabled={!captureIds.length||captureIds.length>64} onClick={()=>save(false)}>保存选区为新组合</button>{selected&&<button type='button' disabled={!captureIds.length||captureIds.length>64} onClick={()=>save(true)}>用当前选区更新所选组合</button>}</>:selected?<>
    {updatingVersion?<NativeGroupVersionReview members={versionMembers} selected={versionSelected!} project={project}
     activeCount={active.length} focused={focused} affected={affectedProfiles} onSelect={setVersionSelected}
     onFocus={id=>{setFocused(id);setVersionFocusRequest(request=>request+1);setNarrowPanel('preview');}}/>
    :<>
    {!groupB&&<details className='native-group-take-profile' open={!!chosenProfile}>
     <summary>常用取用设置{chosenProfile?.needsReview?' · 待复核':''}{profileLoaded?' · '+matchedMembers+'/'+active.length+' 已对应':''}</summary>
     {chosenProfile&&<>
      {profiles.length>1?<label>设置来源页面<select aria-label='常用取用设置来源' value={chosenProfile.surface} onChange={event=>setProfileSurface(event.target.value as WebNativeRegionSurface)}>
       {profiles.map(row=><option key={row.surface} value={row.surface}>{WEB_LAYOUT_SURFACE_LABELS[row.surface]}{row.needsReview?' · 待复核':''}</option>)}
      </select></label>:<small>设置来源页面 · {WEB_LAYOUT_SURFACE_LABELS[chosenProfile.surface]}</small>}
      <button type='button' onClick={loadProfile}>载入并核对常用取用设置</button>
     </>}
     <p>每个组合可为本页保存一份常用设置。载入后可更换对象、跳过成员或调整字段。</p>
     <div className='native-group-profile-actions'>
      <button type='button' disabled={!active.length||!!result.error} onClick={saveProfile}>{currentProfile?'更新本页常用取用设置':'保存当前对应与范围'}</button>
      {chosenProfile&&<button type='button' onClick={()=>{
       onChange(removeNativeGroupTakeProfile(screens,selected.id,chosenProfile.surface));
       setMessage('已移除常用取用设置。');
      }}>移除所选常用设置</button>}
     </div>
    </details>}
    {library.length>1&&<button type='button' aria-pressed={!!groupB} onClick={toggleCompare}>{groupB?'结束两套对照':'对照另一套内部组合'}</button>}
    {groupB&&<>
     <label>候选 B<select aria-label='候选 B 内部组合' value={groupB.id} onChange={event=>switchCompareGroup(event.target.value)}>
      {library.filter(row=>row.id!==selected.id).map(row=><option key={row.id} value={row.id}>{row.name}</option>)}
     </select></label>
     <div className='native-group-comparison-edit' role='group' aria-label='设置哪套候选'>
      <button type='button' aria-pressed={editSide==='A'} onClick={()=>setEditSide('A')}>设置 A</button>
      <button type='button' aria-pressed={editSide==='B'} onClick={()=>setEditSide('B')}>设置 B</button>
     </div>
     <small>两侧比较 A 已对应的目标。B 可指定同一选区中的目标或保留其中一项。</small>
     <button type='button' disabled={!!result.error||!!resultB?.error||!versionMembers.some(row=>row.fields.length)} onClick={startVersionUpdate}>从版本 B 局部更新库内 A</button>
    </>}
    {groupB&&editSide==='B'?<NativeGroupMappingFields key={groupB.id} group={groupB} objects={comparisonObjects} mapping={mappingB} active={enabledB} excluded={compareExcluded} focused={focused} onFocus={setFocused}
     onEnable={setCompareEnabled} onMap={(key,id)=>{setCompareOverrides(current=>({...current,[key]:id}));if(id)setFocused(id);}}
     onExclude={(key,fields)=>setCompareExcluded(current=>({...current,[key]:fields}))} onReset={()=>{setCompareOverrides({});setCompareEnabled(undefined);}}/>
    :<NativeGroupMappingFields key={selected.id} group={selected} objects={available} mapping={mapping} active={active} excluded={excludedFields} focused={focused} onFocus={setFocused}
     onEnable={setEnabled} onMap={mapMember}
     onExclude={(key,fields)=>setExcludedFields(current=>({...current,[key]:fields}))} onReset={()=>{setOverrides({});setEnabled(undefined);setProfileLoaded(false);}}/>}
    <fieldset><legend>取用范围</legend><label>取用内容<select aria-label='组合取用内容' value={options.content} onChange={event=>setOptions({...options,content:event.target.value as NativeStyleOptions['content']})}><option value='all'>外观、排版与内容</option><option value='appearance'>只取外观与视觉状态</option><option value='layout'>只取尺寸与排版</option><option value='content'>只取文字与图标内容</option></select></label><label>取用设备<select aria-label='组合取用设备' value={options.devices==='both'?'both':options.device} onChange={event=>{const range=event.target.value;setOptions({...options,devices:range==='both'?'both':'current',device:range==='mobile'?'mobile':'desktop'});}}><option value='both'>共用与手机一起取用</option><option value='desktop'>仅共用配置</option><option value='mobile'>仅手机覆盖</option></select></label>{['all','appearance'].includes(options.content)&&<label>视觉状态<select aria-label='组合视觉状态' value={options.state} onChange={event=>setOptions({...options,state:event.target.value as WebLayoutVisualState|'all'})}>{Object.entries({all:'全部视觉状态',normal:'普通',hover:'悬停',selected:'选中',pressed:'按下',disabled:'禁用'}).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>}{['all','content'].includes(options.content)&&<label>内容状态<select aria-label='组合内容状态' value={options.contentScope??'all'} onChange={event=>setOptions({...options,contentScope:event.target.value as 'all'|WebNativeContentScope})}><option value='all'>通用与全部内容状态</option><option value='base'>只取通用内容</option>{Object.entries(WEB_NATIVE_CONTENT_STATES).map(([id,label])=><option key={id} value={id}>只取{label}状态</option>)}</select></label>}<label><input type='checkbox' aria-label='保护组合目标独立字段' checked={options.protect??false} onChange={event=>setOptions({...options,protect:event.target.checked})}/>保留目标已有的独立字段</label><label><input type='checkbox' aria-label='组合未设置字段恢复继承' checked={options.replace} onChange={event=>setOptions({...options,replace:event.target.checked})}/>整套取用的成员在所选范围内恢复未设置字段的继承</label><small>取用只修改显示配置，不改变目标身份、动作或实际父子关系。目标变量不存在时保留回退文字，需之后重新选择变量。</small></fieldset>
    <details><summary>管理当前组合</summary><label>组合名称<input aria-label='重命名内部组合' maxLength={80} value={name} onChange={event=>setName(event.target.value)}/></label><button type='button' onClick={()=>{try{onChange(saveNativeObjectGroup(screens,{...selected,name:name.trim()}));setMessage('组合名称已更新，可撤销。');}catch(error){setMessage((error as Error).message);}}}>重命名组合</button><button type='button' onClick={()=>{onChange(removeNativeObjectGroup(screens,selected.id));setSelectedId('');setOverrides({});setEnabled(undefined);setMessage('组合已从草稿移除，页面对象保持，可在外观工作台撤销。');}}>移除所选组合</button></details>
    </>}
   </>:<p>先从当前选区保存一个组合，再选择目标取用。</p>}
  </section><section className='native-group-preview' aria-label='内部组合静音预览'>
   {groupB&&selected&&resultB?<>
    <label>对照目标<select aria-label='原生组合对照目标' value={focusCompare?.id??''} onChange={event=>setFocused(event.target.value)}>
     {!comparisonObjects.length&&<option value=''>先对应目标对象</option>}
     {comparisonObjects.map(row=><option key={row.id} value={row.id}>{row.label}</option>)}
    </select></label>
    <NativeGroupComparisonPreview appearanceSample={appearanceSample} original={project} reader={reader} surface={surface} target={focusCompare} focusRequest={versionFocusRequest}
     device={device} onDevice={changeDevice} initialViewport={viewViewport.current} initialVisualState={options.state==='all'?'normal':options.state}
     onViewChange={view=>{if(view.viewport)rememberViewport(view.viewport);}}
     initialContentState={options.contentScope&&options.contentScope!=='all'&&options.contentScope!=='base'?options.contentScope as WebNativeContentState:undefined}
     first={updatingVersion?{name:'已保存的配方',summary:'更新前',project:versionBefore?.project??null,error:versionBefore?.error??'',
      fields:versionBefore?.members.find(row=>mapping[row.key]===focusCompare?.id)?.fields??[]}
      :{name:selected.name,...candidateA,fields:result.value?.members.find(row=>mapping[row.key]===focusCompare?.id)?.fields??[]}}
     second={updatingVersion?{name:'局部更新候选',summary:`选中 ${versionSelected?.length??0} 个字段`,project:versionDraft?.error?null:versionAfter?.project??null,error:versionDraft?.error||versionAfter?.error||'',
      fields:versionAfter?.members.find(row=>mapping[row.key]===focusCompare?.id)?.fields??[]}
      :{name:groupB.name,project:resultB.project,error:resultB.error,fields:resultB.value?.members.find(row=>mappingB[row.key]===focusCompare?.id)?.fields??[]}}/>
   </>:<>
   <div className='native-group-preview-tools'><strong>{mode==='capture'?'当前选区原画面':mode==='edit'?`库内成员编辑 · ${previewKeys.length} 个已对应成员可试看`:`已启用 ${active.length} 个成员 · 将修改 ${result.value?.changed??0} 个对象`}</strong>{mode!=='capture'&&<label>比较画面<select aria-label='内部组合比较画面' value={comparison} onChange={event=>setComparison(event.target.value)}><option value='after'>{mode==='edit'?'本次成员修改':'取用后的候选'}</option><option value='before'>{mode==='edit'?'已保存的组合':'取用前的草稿'}</option></select></label>}</div>
   {(result.error||preview.error)&&<p role='alert'>{result.error||preview.error}</p>}
   <PlayerSkinPreview appearanceSample={appearanceSample} initialViewport={viewViewport.current} onViewportChange={rememberViewport} viewportComparison project={preview.project} reader={reader} surface={surface} setSurface={()=>{}} fixedSurface fitHeight hideStateExperiment previewDevice={device} onPreviewDevice={changeDevice} layoutEditor={page?{surface,page,selection:'native_object:'+focused,device,selectionOnly:true,onSelect:id=>{const actual=id.slice(14);setFocused(actual);if(mode==='edit'){const key=working?.members.find(row=>editMapping[row.key]===actual)?.key;if(key)setMemberRequest({key});}},onDevice:setDevice,onChange:()=>{},onNativeObjects:reportObjects,visualState:mode==='edit'?memberPreview?.state??'normal':options.state==='all'?'normal':options.state,nativeContentScope:mode==='edit'?memberPreview?.contentScope??'base':options.contentScope&&options.contentScope!=='all'&&Object.hasOwn(focus?.contentSources??{},options.contentScope)?options.contentScope:'base'}:undefined}/>
   {mode==='apply'&&result.value&&<details className='native-group-differences'><summary>查看成员差异 · {result.value.changed}个对象</summary><ol>{result.value.members.map(row=><li key={row.key}><strong>{row.source} → {row.target}</strong>{row.fields.length?<ul>{row.fields.map((field,index)=><li key={index}>{field.label}：{valueText(field.before,field.label)} → {valueText(field.after,field.label)}</li>)}</ul>:<p>所选范围内没有变化。</p>}</li>)}</ol></details>}
   </>}
  </section></div>
  <footer data-updating-version={updatingVersion||undefined}>{mode==='edit'?<div ref={setMemberActions} className='native-group-edit-footer'/>:updatingVersion?<>
   <small>选中 {versionSelected?.length??0} 个字段。保存后回到配方取用，可从外观工作台撤销。</small>
   <button type='button' onClick={()=>{setVersionSelected(undefined);setNarrowPanel('preview');setMessage('');}}>返回版本对照</button>
   <button type='button' data-primary='true' disabled={!versionSelected?.length||!versionDraft?.group||!versionAfter?.project} onClick={saveVersionUpdate}>更新库内配方 A</button>
  </>:<><small>保存组合写入外观草稿；对应、范围和比较只生成候选。采用后可一次撤销。</small><button type='button' onClick={onClose}>{returnLabel}</button>{groupB?<><button type='button' disabled={!candidateA.project||!!result.error||!result.value?.changed} onClick={()=>{if(result.value){onChange(result.value.screens);onClose();}}}>采用 A</button>
   <button type='button' disabled={!resultB?.project||!resultB.value?.changed} onClick={()=>{if(resultB?.value){onChange(resultB.value.screens);onClose();}}}>采用 B</button></>:<button type='button' disabled={mode!=='apply'||!!result.error||!!preview.error||!result.value?.changed} onClick={()=>{if(result.value){onChange(result.value.screens);onClose();}}}>采用组合取用到外观草稿</button>}</>}</footer>
 </dialog>;
}
