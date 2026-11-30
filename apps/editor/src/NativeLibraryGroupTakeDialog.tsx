import {useCallback,useMemo,useRef,useState} from 'react';
import {
 WEB_LAYOUT_SURFACE_LABELS,setWebNativePresetPinned,
 type CanonicalProject,type WebLayoutViewportSize,type WebLayoutVisualState,type WebNativeContentScope,type WebNativeObjectDescriptor,type WebNativeObjectGroup,type WebNativeObjectStyle,type WebNativeRegionSurface,type WebPlayerScreens,
} from '@world-studio/project-domain';
import type {AssetLibraryReader} from './asset-library-card';
import {applyNativeObjectGroup,nativeGroupCandidateProject,nextNativeGroupId,saveNativeObjectGroup} from './native-object-groups';
import {NativeObjectGroupMemberEditor,type NativeMemberEditPreview} from './NativeObjectGroupMemberEditor';
import {NativeGroupMemberFieldTake} from './NativeGroupMemberFields';
import {NativeGroupComparisonPreview} from './NativeGroupComparisonPreview';
import {LayoutPresetNarrowSwitch,type LayoutPresetPanel} from './LayoutPresetNarrowSwitch';
import {applyNativeObjectStyle,captureNativeStyleRecipe,nextNativeStyleId,saveNativeObjectStyle,type NativeStyleOptions} from './native-object-styles';
import {nativeObjectDifferences} from './native-object-batch';
import {nativeGroupPreviewFieldValue} from './native-group-changes';
import {NativeStyleRecipeCapture,NativeStyleRecipeEditor} from './NativeStyleRecipePanel';
import {isNativeObjectPresetPinned,nativeObjectPresetSources,type NativeObjectPresetSource,type NativePresetView} from './native-object-reuse';
import './styles/native-object-batch.css';
import './styles/native-object-groups.css';
import {
 NativeGroupTakeFields,NativeGroupTakePreview,nativeGroupRange,nativeGroupTakeHasEmptyStates,
 suggestedNativeGroupMember,useNativeGroupModal,type NativeGroupTakeRange,
} from './NativeGroupBundleTools';

type SourceChoice=NativeObjectPresetSource&{excluded:readonly string[]};
const sameSource=(first:NativeObjectPresetSource,second:NativeObjectPresetSource)=>first.kind===second.kind&&first.id===second.id;

export function NativeLibraryGroupTakeDialog({screens,target,surface,project,reader,initialDevice,initialViewport,initialTake,initialVisualState,initialContentState,rememberedRange,preferredGroupId,preferredSource,recentSource,nextTarget,startComparing=false,startEditing=false,onLibraryChange,onApply,onClose}:{
 screens:WebPlayerScreens;target:WebNativeObjectDescriptor;surface:WebNativeRegionSurface;project:CanonicalProject;reader:AssetLibraryReader|null;
 initialDevice:NativeStyleOptions['device'];initialViewport?:WebLayoutViewportSize|undefined;initialTake?:NativeStyleOptions|undefined;rememberedRange?:NativeGroupTakeRange|undefined;
 preferredGroupId?:string|undefined;preferredSource?:NativeObjectPresetSource|undefined;recentSource?:NativeObjectPresetSource|undefined;
 initialVisualState?:WebLayoutVisualState|undefined;initialContentState?:WebNativeContentScope|undefined;
 nextTarget?:string|undefined;startComparing?:boolean;startEditing?:boolean;onLibraryChange?:(screens:WebPlayerScreens,notice:string)=>void;
 onApply:(screens:WebPlayerScreens,range:NativeGroupTakeRange,source:NativeObjectPresetSource,continueToNext:boolean)=>void;onClose:()=>void;
}){
 const {groups,styles}=useMemo(()=>nativeObjectPresetSources(screens,target),[screens.objectGroups,screens.objectStyles,target]);
 const choices:NativeObjectPresetSource[]=[
  ...groups.map(({group,members})=>({kind:'group' as const,id:group.id,memberKey:suggestedNativeGroupMember(members,target)?.key??''})),
  ...styles.map(style=>({kind:'style' as const,id:style.id})),
 ];
 const groupSource=(source:NativeObjectPresetSource)=>source.kind==='group'?groups.find(row=>row.group.id===source.id):undefined;
 const namedStyle=(source:NativeObjectPresetSource)=>source.kind==='style'?styles.find(row=>row.id===source.id):undefined;
 const restoreSource=(source:NativeObjectPresetSource|undefined)=>{
  if(!source)return undefined;
  const entry=choices.find(choice=>sameSource(choice,source));
  if(!entry)return undefined;
  return source.kind==='group'&&groupSource(source)?.members.some(member=>member.key===source.memberKey)?source:entry;
 };
 const alternate=(source:NativeObjectPresetSource)=>choices.find(choice=>choice.kind===source.kind&&!sameSource(choice,source))
  ??choices.find(choice=>!sameSource(choice,source))??source;
 const initialGroup=groups.find(row=>row.group.id===preferredGroupId)??groups[0];
 const initial=restoreSource(preferredSource??(startComparing?recentSource:undefined))
  ??restoreSource(initialGroup?{kind:'group',id:initialGroup.group.id,memberKey:''}:undefined)
  ??choices[0]??{kind:'group' as const,id:'',memberKey:''};
 const [first,setFirst]=useState<SourceChoice>(()=>({...initial,excluded:[]}));
 const [second,setSecond]=useState<SourceChoice>(()=>({...alternate(initial),excluded:[]}));
 const [comparing,setComparing]=useState(startComparing),[activeSide,setActiveSide]=useState<'A'|'B'>('A'),[narrowPanel,setNarrowPanel]=useState<LayoutPresetPanel>(startComparing?'preview':'parameters');
 const [saveMessage,setSaveMessage]=useState('');
 const [editing,setEditing]=useState(startEditing),[recipeDraft,setRecipeDraft]=useState<WebNativeObjectStyle>();
 const [recipeActionsHost,setRecipeActionsHost]=useState<HTMLDivElement|null>(null);
 const [memberDraft,setMemberDraft]=useState<NativeMemberEditPreview>();
 const [memberActionsHost,setMemberActionsHost]=useState<HTMLDivElement|null>(null);
 const view=useRef<NativePresetView>({viewport:initialViewport,visual:initialTake?.appearanceStates?.[0]??initialVisualState,
  content:initialTake?.contentScopes?.find(scope=>scope!=='base')??(initialContentState==='base'?undefined:initialContentState)});
 const rememberView=useCallback((patch:NativePresetView)=>{view.current={...view.current,...patch};},[]);
 const compare=comparing&&choices.length>1;
 const hasRecipe=(choice:NativeObjectPresetSource)=>choice.kind==='group'
  ?!!groupSource(choice)?.members.find(row=>row.key===choice.memberKey)?.recipe
  :!!namedStyle(choice)?.recipe;
 const [take,setTake]=useState<NativeStyleOptions>(()=>({
  content:startComparing||hasRecipe(initial)?'all':'appearance',devices:'both',device:initialDevice,state:'all',replace:false,protect:false,...rememberedRange,...initialTake,
 }));
 const dialog=useRef<HTMLDialogElement>(null);
 useNativeGroupModal(dialog,startEditing?(initial.kind==='group'?'组合成员调整设备':'配方名称'):initial.kind==='group'?'来源工程组合':'来源命名方案');
 const choose=activeSide==='B'&&compare?second:first,setChoose=activeSide==='B'&&compare?setSecond:setFirst;
 const source=groupSource(choose),style=namedStyle(choose),member=choose.kind==='group'?source?.members.find(row=>row.key===choose.memberKey):undefined;
 const fieldSource=member??(style?{...style,label:style.name}:undefined);
 const editingRecipe=editing&&style?.recipe?style:undefined;
 const editingMember=editing&&source&&member?member:undefined;
 const editingGroup=editingMember?source?.group:undefined;
 const draftTake:NativeStyleOptions={content:'all',contentScope:'all',devices:'both',device:take.device,state:'all',replace:false,protect:false};
 const draftCandidate=useMemo(()=>{
  if(!editingGroup||!editingMember)return undefined;
  try{
   const value=applyNativeObjectGroup(screens,surface,[target],memberDraft?.group??editingGroup,{[editingMember.key]:target.id},[editingMember.key],draftTake);
   return {project:nativeGroupCandidateProject(project,value.screens),error:''};
  }catch(error){return {project:null,error:(error as Error).message};}
 },[editingGroup,editingMember,memberDraft,screens,project,surface,target,take.device]);
 const pinned=!!fieldSource&&isNativeObjectPresetPinned(screens,choose);
 const prepare=(choice:SourceChoice,side:'A'|'B')=>{
  const entry=groupSource(choice),style=namedStyle(choice),member=choice.kind==='group'?entry?.members.find(row=>row.key===choice.memberKey):undefined;
  const name=style?.name??(entry?(member&&entry.members.length>1?entry.group.name+' · '+member.label:entry.group.name):'选择来源');
  if(!(style||entry&&member)||nativeGroupTakeHasEmptyStates(take))return {name,project:null,fields:[]};
  try{
   const value=style&&editingRecipe&&activeSide===side&&recipeDraft?.id===style.id?recipeDraft:style;
   const next=value?applyNativeObjectStyle(screens,{surface,part:target.part,object:target},value,take,choice.excluded)
    :applyNativeObjectGroup(screens,surface,[target],entry!.group,{[member!.key]:target.id},[member!.key],take,{[member!.key]:choice.excluded}).screens;
   const fields=nativeObjectDifferences(screens.objects?.[surface]?.[target.id],next.objects?.[surface]?.[target.id]);
   return {name,project:nativeGroupCandidateProject(project,next),fields,screens:next};
  }catch(error){return {name,project:null,fields:[],error:(error as Error).message};}
 };
 const preview=useMemo(()=>prepare(first,'A'),[first,groups,styles,project,screens,surface,take,target,editingRecipe,recipeDraft,activeSide]);
 const comparison=useMemo(()=>compare?prepare(second,'B'):null,[second,compare,groups,styles,project,screens,surface,take,target,editingRecipe,recipeDraft,activeSide]);
 const currentCandidate=activeSide==='B'&&comparison?comparison:preview;
 const rangeLabel={all:'外观、排版与内容',appearance:'外观',layout:'排版',content:'文字与图标'}[take.content];
 const takeFields=<NativeGroupTakeFields take={take} target={target} onChange={setTake} labelPrefix='库内组合'
  allowReplace={compare?!hasRecipe(first)||!hasRecipe(second):!hasRecipe(first)}/>;
 const recent=restoreSource(recentSource),recentName=recent?(groupSource(recent)?.group.name??namedStyle(recent)?.name):undefined;
 const select=(next:NativeObjectPresetSource)=>{
  setChoose({...next,excluded:[]});setSaveMessage('');
  if(!compare&&!rememberedRange&&hasRecipe(next))setTake(current=>({...current,content:'all'}));
 };
 const changeDevice=(device:NativeStyleOptions['device'])=>setTake(current=>current.device===device?current:{...current,device});
 const toggleComparison=()=>{
  if(compare){setComparing(false);setActiveSide('A');return;}
  if(!restoreSource(second)||sameSource(second,first))setSecond({...alternate(first),excluded:[]});
  setComparing(true);
  setNarrowPanel('preview');
 };
 const apply=(side:'A'|'B',continueToNext=false)=>{
  const candidate=side==='A'?preview:comparison,choice=side==='A'?first:second;
  if(!editingRecipe&&candidate?.screens&&candidate.fields.length){
   const {excluded:_excluded,...source}=choice;
   onApply(candidate.screens,nativeGroupRange(take),source,continueToNext);
  }
 };
 const openEditor=()=>{
  setEditing(true);setSaveMessage('');setNarrowPanel('parameters');
  requestAnimationFrame(()=>dialog.current?.querySelector<HTMLElement>(member?'[aria-label="组合成员调整设备"]':'[aria-label="配方名称"]')?.focus({preventScroll:true}));
 };
 const closeEditor=()=>{setEditing(false);setRecipeDraft(undefined);};
 const focusSource=()=>requestAnimationFrame(()=>dialog.current?.querySelector<HTMLSelectElement>(choose.kind==='group'?'[aria-label="库内组合来源成员"]':'[aria-label="来源命名方案"]')?.focus({preventScroll:true}));
 const storeMember=(draft:WebNativeObjectGroup,copy:boolean)=>{
  if(!onLibraryChange||!editingMember)return;
  try{
   const saved={...draft,name:draft.name.trim(),id:copy?nextNativeGroupId(screens):draft.id};
   const next=saveNativeObjectGroup(screens,saved);
   nativeGroupCandidateProject(project,next);
   const notice='「'+saved.name+' · '+saved.members.find(row=>row.key===editingMember.key)!.label+'」已保存，可继续取用。';
   onLibraryChange(next,notice);
   setChoose(current=>({...current,id:saved.id}));
   closeEditor();setSaveMessage(notice);focusSource();
  }catch(error){setSaveMessage((error as Error).message);}
 };
 const togglePin=()=>{
  if(!onLibraryChange||!fieldSource)return;
  try{
   const {excluded:_excluded,...source}=choose;
   const next=setWebNativePresetPinned(screens,source,!pinned),notice=pinned?'已取消固定。':'已固定到当前工程的常用预设。';
   onLibraryChange(next,notice);setSaveMessage(notice);
  }catch(error){setSaveMessage((error as Error).message);}
 };
 const storeRecipe=(create:()=>WebNativeObjectStyle,keepExcluded=false)=>{
  if(!onLibraryChange)return;
  try{
   const recipe=create(),next=saveNativeObjectStyle(screens,recipe);
   nativeGroupCandidateProject(project,next);
   const notice='「'+recipe.name+'」已存入原生配方库。';
   onLibraryChange(next,notice);
   setChoose(current=>({kind:'style',id:recipe.id,excluded:keepExcluded?current.excluded.filter(key=>recipe.recipe?.fields.includes(key)):[]}));
   closeEditor();setSaveMessage(notice);focusSource();
  }catch(error){setSaveMessage((error as Error).message);}
 };
 return <dialog ref={dialog} className='native-group-file-dialog native-library-take-dialog' aria-label='从工程组合库取用' data-narrow-panel={narrowPanel} data-editing-member={!!editingMember||undefined}
  onCancel={event=>{event.preventDefault();event.stopPropagation();onClose();}}>
  <header className='native-group-comparison-heading'><div><h3>为「{target.label}」{editingMember?'编辑组合成员':editingRecipe?'编辑原生配方':compare?'对照原生预设':'取用工程预设'}</h3><p>{editingMember?'在当前对象上静音试看。保存回到取用步骤，可继续选择要应用的参数。':compare?'两套候选从同一目标出发。可分别选命名方案或组合成员，再独立挑选字段。':'选择同类成员与参数范围。采用后进入外观草稿，可撤销。'}</p></div>
   {!editingMember&&choices.length>1&&(!editingRecipe||!compare)&&<button type='button' aria-pressed={compare} onClick={toggleComparison}>{compare?'结束两套对照':'对照另一套预设'}</button>}
  </header>
  <LayoutPresetNarrowSwitch panel={narrowPanel} onChange={setNarrowPanel}/>
  <div className='native-group-file-body'>
   <fieldset className='native-group-file-settings'><legend>{editingMember?'成员参数':editingRecipe?'配方参数':'取用范围'}</legend>
    {editingGroup&&editingMember?<NativeObjectGroupMemberEditor key={editingGroup.id+':'+editingMember.key}
     group={editingGroup} focusedMember={editingMember.key} screens={screens} surface={surface} objects={[target]}
     mapping={{[editingMember.key]:target.id}} actionHost={memberActionsHost} project={project} reader={reader}
     device={take.device} onDevice={changeDevice} onPreview={setMemberDraft} onSave={storeMember} onCancel={()=>{closeEditor();setSaveMessage('');focusSource();}}/>
    :editingRecipe?<NativeStyleRecipeEditor key={editingRecipe.id} style={editingRecipe} current={screens.objects?.[surface]?.[target.id]}
     targetLabel={target.label} disabled={!onLibraryChange} valueText={(value,_label,key)=>nativeGroupPreviewFieldValue(value,key,project)}
     actionHost={recipeActionsHost} onDraft={setRecipeDraft} onCancel={()=>{closeEditor();focusSource();}} onSave={(draft,copy)=>storeRecipe(()=>copy?{...draft,id:nextNativeStyleId(screens)}:draft,true)}/>
    :<>
    {compare&&<div className='native-group-comparison-edit' role='group' aria-label='设置哪套候选'>
     <button type='button' aria-pressed={activeSide==='A'} onClick={()=>setActiveSide('A')}>设置 A</button>
     <button type='button' aria-pressed={activeSide==='B'} onClick={()=>setActiveSide('B')}>设置 B</button>
    </div>}
    {groups.length>0&&styles.length>0&&<label>来源类型<select aria-label='原生预设来源类型' value={choose.kind} onChange={event=>{
     const next=choices.find(choice=>choice.kind===event.target.value&&!sameSource(choice,activeSide==='A'?second:first))??choices.find(choice=>choice.kind===event.target.value);
     if(next)select(next);
    }}><option value='group'>工程组合成员</option><option value='style'>命名样式与配方</option></select></label>}
    {choose.kind==='group'?<>
     <label>来源工程组合<select aria-label='来源工程组合' value={choose.id} onChange={event=>{
      const next=choices.find(row=>row.kind==='group'&&row.id===event.target.value);if(next)select(next);
     }}>
      {!source&&<option value=''>选择同类工程组合</option>}
      {groups.map(({group})=><option key={group.id} value={group.id}>{group.name} · {WEB_LAYOUT_SURFACE_LABELS[group.surface]}</option>)}
     </select></label>
     <label>来源成员<select aria-label='库内组合来源成员' value={choose.memberKey} onChange={event=>select({kind:'group',id:choose.id,memberKey:event.target.value})}>
      <option value=''>选择兼容成员</option>
      {source?.members.map(row=><option value={row.key} key={row.key}>{row.label}</option>)}
     </select></label>
    </>:<label>来源命名方案<select aria-label='来源命名方案' value={choose.id} onChange={event=>select({kind:'style',id:event.target.value})}>
     {!style&&<option value=''>选择同类命名方案</option>}
     {styles.map(row=><option value={row.id} key={row.id}>{row.name} · {row.recipe?'逐字段配方':'命名样式'}</option>)}
    </select></label>}
    {compare&&recent&&recentName&&<button type='button' onClick={()=>select(recent)}>最近采用 · {recentName}</button>}
    {onLibraryChange&&fieldSource&&<div className='native-library-source-tools'>
     <button type='button' aria-pressed={pinned} onClick={togglePin}>{pinned?'取消固定':'固定到常用'}</button>
     {style?.recipe&&<button type='button' onClick={openEditor}>编辑这份配方</button>}
     {member&&<button type='button' onClick={openEditor}>编辑这个组合成员</button>}
    </div>}
    {rememberedRange&&<small>已沿用同类对象上次确认的取用范围。</small>}
    {fieldSource&&<NativeGroupMemberFieldTake key={JSON.stringify([choose.kind,choose.id,choose.kind==='group'?choose.memberKey:''])} member={fieldSource}
     excluded={choose.excluded} onChange={excluded=>setChoose(current=>({...current,excluded}))}/>}
    {onLibraryChange&&currentCandidate.project&&currentCandidate.fields.length>0&&<NativeStyleRecipeCapture
     key={JSON.stringify([activeSide,choose.kind,choose.id,choose.kind==='group'?choose.memberKey:''])}
     changes={[{id:target.id,label:target.label,fields:currentCandidate.fields}]} focused={target.id} disabled={false}
     title={compare?'把候选 '+activeSide+' 另存为配方':'把当前候选另存为配方'} defaultName={currentCandidate.name.slice(0,75)+' · 变体'}
     valueText={(value,_label,key)=>nativeGroupPreviewFieldValue(value,key,currentCandidate.project!)} onSave={(_id,name,values)=>storeRecipe(()=>captureNativeStyleRecipe(target.part,nextNativeStyleId(screens),name,values))}/>}
    {compare?<details><summary>共同取用范围 · {rangeLabel}</summary><small>设备和状态的取用范围同时作用于 A 与 B。</small>{takeFields}</details>:takeFields}
    {!compare&&preview.fields.length>0&&<details><summary>查看参数变化 · {preview.fields.length}项</summary>
     <ul>{preview.fields.map(field=><li key={field.key}>{field.label}</li>)}</ul>
    </details>}
    </>}
    {saveMessage&&<p role='status'>{saveMessage}</p>}
   </fieldset>
   <section className='native-group-file-preview' aria-label='工程组合静音候选'>
    {editingMember?draftCandidate?.project?<NativeGroupTakePreview key='member-editor' before={project} after={draftCandidate.project}
     reader={reader} surface={surface} target={target} take={draftTake} initialViewport={view.current.viewport} initialVisualState={view.current.visual}
     initialContentState={view.current.content} editingState={memberDraft} onViewChange={rememberView} labelPrefix='编辑组合成员' onPreviewDevice={changeDevice}/>
     :<p role='alert'>{draftCandidate?.error}</p>
    :compare&&comparison?<NativeGroupComparisonPreview original={project} first={preview} second={comparison}
     reader={reader} surface={surface} target={target} device={take.device} onDevice={changeDevice} initialViewport={view.current.viewport}
     initialVisualState={view.current.visual??take.appearanceStates?.[0]??'normal'} initialContentState={view.current.content??take.contentScopes?.find(scope=>scope!=='base')} onViewChange={rememberView}/>
     :preview.project?<NativeGroupTakePreview key={JSON.stringify(first.kind==='group'?[first.id,first.memberKey]:[first.id])}
     before={project} after={preview.project} reader={reader} surface={surface} target={target} take={take} initialViewport={view.current.viewport}
     initialVisualState={view.current.visual} initialContentState={view.current.content} onViewChange={rememberView} labelPrefix='库内组合' onPreviewDevice={changeDevice}/>
     :<div className='native-group-preview-pending'><strong>选择来源和取用范围</strong><p>在这里比较当前对象和取用候选。</p></div>}
   </section>
  </div>
  <p className='native-group-file-status' role={!compare&&preview.error?'alert':'status'}>
   {editingMember?'先保存或另存组合，再确认取用范围。':editingRecipe?'先更新或另存配方，再采用到对象。':compare?'采用 A 或 B 后，来源仍可在库中再次取用。':preview.error||(preview.fields.length?`将调整「${target.label}」的 ${preview.fields.length} 项参数。`:preview.project?'当前勾选的参数与目标相同。':'请选择来源成员及要取用的状态。')}
  </p>
  <footer>
   {editingRecipe&&<div ref={setRecipeActionsHost} className='native-recipe-sticky-actions'/>}
   {editingMember?<div ref={setMemberActionsHost} className='native-member-sticky-actions'/>:<button type='button' onClick={onClose}>取消工程组合取用</button>}
   {!editingRecipe&&!editingMember&&(compare?<><button type='button' disabled={!preview.fields.length} onClick={()=>apply('A')}>采用 A</button>
    <button type='button' disabled={!comparison?.fields.length} onClick={()=>apply('B')}>采用 B</button></>:
    <><button type='button' disabled={!preview.fields.length} onClick={()=>apply('A')}>采用到外观草稿</button>
     {nextTarget&&<button type='button' title={nextTarget} disabled={!preview.fields.length} onClick={()=>apply('A',true)}>采用并继续下一项</button>}</>)}
  </footer>
 </dialog>;
}
