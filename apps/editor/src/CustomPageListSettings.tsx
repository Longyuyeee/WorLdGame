import type {WebReadingEvent} from '@world-studio/project-domain';
import type {WebReadingEventSource} from '@world-studio/project-domain';
import type {ConversationFragment,ConversationMotionPreset,ConversationStylePreset,CustomConversation,JsonObject} from '@world-studio/project-domain';
import {CustomConversationSettings} from './CustomConversationSettings';
import {CustomContactSettings} from './CustomContactSettings';
import {CustomInventorySettings} from './CustomInventorySettings';
import type {AssetLibraryReader} from './asset-library-card';
import {CustomRichContentEditor} from './CustomRichContentEditor';
import {CustomListFieldsSettings} from './CustomListFieldsSettings';
import {CustomListPresentationSettings} from './CustomListPresentationSettings';
import type {CustomListStylePreset,CustomRichFragment} from '@world-studio/project-domain';
import {CustomListDiscoverySettings} from './CustomListDiscoverySettings';
import {useEffect,useRef,useState} from 'react';
import {resolveContactIdentity,webLayoutVariableValues,createWebCustomPageList,createWebCustomListItem,WEB_CUSTOM_LIST_LIMIT,WEB_CUSTOM_LIST_ITEM_LIMIT,WEB_CUSTOM_PAGE_LIMIT,type CanonicalProject,type WebCustomPageList,type WebCustomListItem,type WebLayoutBox,type WebLayoutVisualState} from '@world-studio/project-domain';
import {LayoutComponentActionSettings} from './LayoutComponentActionSettings';
import {LayoutComponentConditionSettings} from './LayoutComponentConditionSettings';
import {LayoutAppearanceEditor} from './LayoutAppearanceStateSettings';
import {ImageSelect} from './PlayerSkinImageSettings';
import {CustomListManageDialog} from './CustomPageDialogs';
import type {LayoutDevice} from './player-layout-edit';
import './styles/custom-page-lists.css';

const listTasks = [['content','条目内容'],['discovery','搜索与分类'],['layout','列表布局'],['card','卡片内容设计'],['fields','自定义字段']] as const;
const itemTasks = [['inventory','道具与操作'],['contact','联系人与关系'],['conversation','聊天与回复'],['actions','点击与已读'],['conditions','显示与解锁'],['style','条目外观']] as const;
type ListTask = (typeof listTasks[number] | typeof itemTasks[number])[0];

export function CustomPageListSettings({onRespond,project,lists,componentIds,selection,onSelect,onChange,onOpenAssets,reader,device,onDevice,onPreviewState,requestedItemId,requestedFocusLabel,pages,onCopy,onCreateDetail,onPreviewDetail,onUseDetail,detailPages,stylePresets,onStylePresets,onDesignDetail,onPlaceInventoryActions,onPlaceContactActions,onCreateConversation,onPreviewConversation,onConversationContext,onContactContext,identityPreview,onIdentityPreview,onConversationSet,onContactBehaviors,onBatchContacts,onBatchConversations,conversationStyles=[],onConversationStyles,conversationMotions=[],onConversationMotionApply,onConversationGraphApply,pageId,conversationFragments=[],onConversationFragments,onAdoptConversation,richFragments=[],onRichFragments}: {
 onRespond?:((source:WebReadingEventSource)=>void)|undefined;
  identityPreview?:{itemId:string;stateId:string}|undefined;onIdentityPreview?:((itemId:string,stateId:string|null)=>void)|undefined;
  onContactContext?:((itemId:string|undefined)=>void)|undefined;
  onConversationContext?:((itemId:string|undefined)=>void)|undefined;
  onConversationGraphApply?:((listId:string,itemId:string,conversation:CustomConversation,created:readonly JsonObject[],library:readonly ConversationFragment[],events?:readonly WebReadingEvent[])=>void)|undefined;conversationMotions?:readonly ConversationMotionPreset[];onConversationMotionApply?:((listId:string,itemId:string,conversation:CustomConversation,library:readonly ConversationMotionPreset[])=>void)|undefined;
  onConversationSet?:((listId:string,itemId:string)=>void)|undefined;
  onContactBehaviors?:((listId:string,itemId:string)=>void)|undefined;
  onBatchContacts?:((listId:string,itemId:string)=>void)|undefined;
  onBatchConversations?:((listId:string,itemId:string)=>void)|undefined;conversationStyles?:readonly ConversationStylePreset[];onConversationStyles?:((values:readonly ConversationStylePreset[])=>void)|undefined;
  pageId?:string|undefined;conversationFragments?:readonly ConversationFragment[];onConversationFragments?:((values:readonly ConversationFragment[])=>void)|undefined;onAdoptConversation?:((listId:string,itemId:string,conversation:CustomConversation,created:readonly JsonObject[])=>void)|undefined;
  onCreateConversation?:((listId:string,itemId:string)=>void)|undefined;
  onPreviewConversation?:((listId:string,itemId:string)=>void)|undefined;
  onPlaceContactActions?:((listId:string,itemId:string)=>void)|undefined;
  onPlaceInventoryActions?:((listId:string,itemId:string)=>void)|undefined;
  onDesignDetail?:((listId:string,itemId:string)=>void)|undefined;
  richFragments?:readonly CustomRichFragment[];onRichFragments?:((values:readonly CustomRichFragment[])=>void)|undefined;
  stylePresets:readonly CustomListStylePreset[];onStylePresets:(values:readonly CustomListStylePreset[])=>void;
  detailPages:readonly {id:string;name:string}[];onUseDetail:(listId:string,pageId:string)=>void;onCreateDetail:(listId:string,itemId:string)=>void;onPreviewDetail:(listId:string,itemId:string)=>void;pages:readonly {id:string;name:string}[];onCopy:(listId:string,pageId:string)=>string|undefined;
  requestedItemId?:string|undefined;requestedFocusLabel?:string|undefined;
  reader?:AssetLibraryReader|null|undefined;onOpenAssets?:(()=>void)|undefined;project:CanonicalProject;lists:readonly WebCustomPageList[];componentIds:readonly string[];
  selection:string;onSelect:(id:string)=>void;onChange:(lists:readonly WebCustomPageList[])=>void;
  device:LayoutDevice;onDevice:(device:LayoutDevice)=>void;onPreviewState:(id:string,state:WebLayoutVisualState)=>void;
}) {
  const list=lists.find(row=>row.id===selection)??lists[0];
  const [detailTarget,setDetailTarget]=useState(''),[itemId,setItemId]=useState(''),[task,setTask]=useState<ListTask>('content'),[state,setState]=useState<WebLayoutVisualState>('normal');
  const [managing,setManaging]=useState(false);
  const addListEntry=useRef<HTMLButtonElement>(null);
  const item=list?.items.find(row=>row.button.id===itemId)??list?.items[0],index=list?.items.findIndex(row=>row===item)??-1;
  useEffect(()=>{onConversationContext?.(task==='conversation'&&item?.conversation?item.button.id:undefined);onContactContext?.(task==='contact'&&item?.contact?item.button.id:undefined);},[task,list?.id,item?.button.id,!!item?.conversation]);
  useEffect(()=>{setState('normal');if(item)onPreviewState(item.button.id,'normal');},[list?.id,item?.button.id]);
  useEffect(()=>{if(requestedItemId){setItemId(requestedItemId);setTask(!requestedFocusLabel||requestedFocusLabel==='列表条目图片'?'content':'style');}},[requestedItemId,requestedFocusLabel]);
  const patch=(change:Partial<Pick<WebCustomPageList,'name'|'desktop'|'mobile'|'columns'|'mobileColumns'|'gap'|'itemHeight'|'emptyText'|'lockedText'|'showLocked'|'items'|'discovery'|'presentation'>>)=>{if(list)onChange(lists.map(row=>row.id===list.id?{...row,...change}:row));};
  const patchItem=(change:Partial<Pick<WebCustomListItem,'button'|'description'|'assetId'|'readVariableId'|'categoryId'|'detailText'>>)=>{if(list&&item)patch({items:list.items.map(row=>row===item?{...row,...change}:row)});};
  const designPageId=item?.button.navigation?.kind==='page'?item.button.navigation.pageId:undefined;
  const nextId=(prefix:string,used:readonly string[],max:number)=>Array.from({length:max+1},(_,i)=>`${prefix}${i+1}`).find(id=>!used.includes(id))!;
  const addList=()=>{const id=nextId('layout_list_',[...lists.map(row=>row.id),...componentIds],WEB_CUSTOM_LIST_LIMIT+componentIds.length);onChange([...lists,createWebCustomPageList(id,`我的列表${lists.length+1}`)]);onSelect(id);setItemId('');};
  const addItem=(copy=false)=>{if(!list)return;const id=nextId('layout_item_',list.items.map(row=>row.button.id),WEB_CUSTOM_LIST_ITEM_LIMIT),next=copy&&item?{...structuredClone(item),button:{...structuredClone(item.button),id,text:item.button.text.slice(0,43)+' · 副本',name:'条目副本'}}:createWebCustomListItem(id);patch({items:[...list.items,next]});setItemId(id);setTask('content');};
  const move=(delta:number)=>{if(!list||index<0)return;const rows=[...list.items],target=index+delta;if(target<0||target>=rows.length)return;[rows[index],rows[target]]=[rows[target]!,rows[index]!];patch({items:rows});};
  const box=list?(device==='mobile'?list.mobile??list.desktop:list.desktop):null;
  const patchBox=(change:Partial<Pick<WebLayoutBox,'anchor'|'x'|'y'|'width'|'height'>>)=>{if(box)patch({[device]:{...box,...change}});};
  const flags=project.variables.variables.filter(variable=>variable.type==='boolean');
  const selectTask=(next:ListTask)=>{
    setTask(next);
    if(next!=='style'){setState('normal');if(item)onPreviewState(item.button.id,'normal');}
  };
  const deleteList=()=>{
    if(!list)return;
    const remaining=lists.filter(row=>row.id!==list.id);
    setManaging(false);
    onChange(remaining);
    onSelect(remaining[0]?.id??'');
    if(!remaining.length)requestAnimationFrame(()=>addListEntry.current?.focus({preventScroll:true}));
  };
  const itemActions=list&&item&&<div className='custom-list-editor-row'>
    <button type='button' aria-label='复制当前条目' disabled={list.items.length>=WEB_CUSTOM_LIST_ITEM_LIMIT} onClick={()=>addItem(true)}>复制</button>
    <button type='button' aria-label='上移条目' disabled={index<=0} onClick={()=>move(-1)}>上移</button>
    <button type='button' aria-label='下移条目' disabled={index===list.items.length-1} onClick={()=>move(1)}>下移</button>
    <button type='button' aria-label='删除当前条目' onClick={()=>{patch({items:list.items.filter(row=>row!==item)});setItemId('');}}>删除</button>
  </div>;
  return <section className='custom-list-settings' aria-label='滚动列表编辑器'>
    <div className='custom-list-control-row'>
      <label>列表<select aria-label='正在编辑的滚动列表' disabled={!list} value={list?.id??''} onChange={e=>{onSelect(e.target.value);setItemId('');}}>{!lists.length&&<option value=''>还没有列表</option>}{lists.map(row=><option key={row.id} value={row.id}>{row.name||'未命名列表'}</option>)}</select></label>
      <button ref={addListEntry} type='button' disabled={lists.length>=WEB_CUSTOM_LIST_LIMIT} title={lists.length>=WEB_CUSTOM_LIST_LIMIT?`每页最多${WEB_CUSTOM_LIST_LIMIT}个列表`:undefined} onClick={addList}>添加滚动列表</button>
    </div>
    {list&&<>
      <div className='custom-list-control-row'>
        <label>任务<select aria-label='列表编辑任务' value={task} onChange={e=>selectTask(e.target.value as ListTask)}>
          <optgroup label='内容与布局'>{listTasks.map(([id,label])=><option key={id} value={id}>{label}</option>)}</optgroup>
          <optgroup label='条目互动与外观'>{itemTasks.map(([id,label])=><option key={id} value={id}>{label}</option>)}</optgroup>
        </select></label>
        <button type='button' aria-haspopup='dialog' onClick={()=>setManaging(true)}>管理列表</button>
      </div>
      {task==='discovery'?<CustomListDiscoverySettings list={list} onChange={next=>onChange(lists.map(row=>row.id===list.id?next:row))}/>:task==='layout'?<section aria-label='滚动列表布局'>
        <label>调整设备<select aria-label='列表布局设备' value={device} onChange={e=>onDevice(e.target.value as LayoutDevice)}><option value='desktop'>桌面</option><option value='mobile'>手机与窄屏</option></select></label>
        {device==='mobile'&&<label><input type='checkbox' aria-label='列表手机独立布局' checked={list.mobile!==null} onChange={e=>patch({mobile:e.target.checked?{...list.desktop}:null})}/>手机独立位置</label>}
        <label>锚点<select aria-label='列表锚点' value={box!.anchor} onChange={e=>patchBox({anchor:e.target.value as WebLayoutBox['anchor']})}>{(['top-left','top-center','top-right','middle-left','middle-center','middle-right','bottom-left','bottom-center','bottom-right'] as const).map((anchor,i)=><option key={anchor} value={anchor}>{['上左','上中','上右','中左','中中','中右','下左','下中','下右'][i]}</option>)}</select></label>
        <div className='custom-list-number-grid'>{([['x','列表水平偏移',-50,50],['y','列表垂直偏移',-50,50],['width','列表宽度',12,100],['height','列表高度',8,90]] as const).map(([key,label,min,max])=><label key={key}>{label} %<input aria-label={label} type='number' min={min} max={max} value={Number.isFinite(box![key])?box![key]:''} onChange={e=>patchBox({[key]:e.target.value===''?NaN:Number(e.target.value)})}/></label>)}</div>
        <label>桌面列数<select aria-label='列表桌面列数' value={list.columns} onChange={e=>patch({columns:Number(e.target.value)})}>{[1,2,3].map(n=><option key={n} value={n}>{n} 列</option>)}</select></label>
        <label>手机列数<select aria-label='列表手机列数' value={list.mobileColumns} onChange={e=>patch({mobileColumns:Number(e.target.value)})}>{[1,2].map(n=><option key={n} value={n}>{n} 列</option>)}</select></label>
        <div className='custom-list-number-grid'><label>条目高度 px<input aria-label='列表条目高度' type='number' min={72} max={400} value={Number.isFinite(list.itemHeight)?list.itemHeight:''} onChange={e=>patch({itemHeight:e.target.value===''?NaN:Number(e.target.value)})}/></label><label>条目间距 px<input aria-label='列表条目间距' type='number' min={4} max={32} value={Number.isFinite(list.gap)?list.gap:''} onChange={e=>patch({gap:e.target.value===''?NaN:Number(e.target.value)})}/></label></div>
        <label>空列表提示<input aria-label='列表空状态文字' maxLength={120} value={list.emptyText} onChange={e=>patch({emptyText:e.target.value})}/></label>
        <label><input type='checkbox' aria-label='显示未解锁条目' checked={list.showLocked} onChange={e=>patch({showLocked:e.target.checked})}/>显示未解锁条目</label>
        <label>锁定提示<input aria-label='列表锁定提示' maxLength={40} value={list.lockedText} onChange={e=>patch({lockedText:e.target.value})}/></label>
        <small>右侧开启“编辑预览布局”可拖动整个列表。条目在容器内自动排版，超出高度时滚动。</small>
      </section>:<>
        <div className='custom-list-control-row'>
          <label>条目<select aria-label='正在编辑的列表条目' value={item?.button.id??''} onChange={e=>setItemId(e.target.value)}>{!list.items.length&&<option value=''>先添加条目</option>}{list.items.map((row,i)=><option key={row.button.id} value={row.button.id}>{i+1}. {resolveContactIdentity(row,project,webLayoutVariableValues(project.variables.variables)).button.text||'未命名条目'}</option>)}</select></label>
          <button type='button' disabled={list.items.length>=WEB_CUSTOM_LIST_ITEM_LIMIT} onClick={()=>addItem()}>添加列表条目</button>
        </div>
        {task!=='content'&&itemActions}
        {task==='contact'&&onContactBehaviors&&<button type='button' disabled={!item?.contact} onClick={()=>onContactBehaviors(list.id,item!.button.id)}>打开关系事件工作台</button>}
        {task==='contact'&&onBatchContacts&&<button type='button' disabled={!item||!lists.some(l=>l.items.some(i=>i.contact))} onClick={()=>onBatchContacts(list.id,item!.button.id)}>打开联系人批量工作台</button>}
        {task==='conversation'&&onConversationSet&&item?.conversation&&<button type='button' onClick={()=>onConversationSet(list.id,item.button.id)}>会话列表与触发 · {1+(item.conversationSet?.variants.length??0)}套</button>}
        {task==='conversation'&&item?.conversationSet&&<p>这里编辑默认会话“{item.conversationSet.base.name}”；其他会话、触发方式和进度策略从上方会话列表进入。</p>}
        {task==='conversation'&&onBatchConversations&&<button type='button' disabled={!item||!lists.some(l=>l.items.some(i=>i.contact||i.conversation))} onClick={()=>onBatchConversations(list.id,item!.button.id)}>批量配置会话</button>}
        {task==='conversation'&&item&&<CustomConversationSettings onRespond={onRespond&&pageId?(nodeId,replyId)=>onRespond({kind:'reply',pageId,listId:list.id,itemId:item.button.id,entryId:'$base',nodeId,replyId}):undefined} onGraphApply={onConversationGraphApply?(conversation,created,library,events)=>onConversationGraphApply(list.id,item.button.id,conversation,created,library,events):undefined} motions={conversationMotions} onMotionApply={onConversationMotionApply?(conversation,library)=>onConversationMotionApply(list.id,item.button.id,conversation,library):undefined} styles={conversationStyles} onStyles={onConversationStyles} key={item.button.id} fragments={conversationFragments} onFragments={onConversationFragments} origin={pageId?{pageId,listId:list.id,itemId:item.button.id}:undefined} reader={reader} onAdopt={onAdoptConversation?(conversation,created)=>onAdoptConversation(list.id,item.button.id,conversation,created):undefined} project={project} list={list} item={item} onChange={next=>onChange(lists.map(row=>row.id===list.id?next:row))} onCreate={onCreateConversation?()=>onCreateConversation(list.id,item.button.id):undefined} onPreview={onPreviewConversation?()=>onPreviewConversation(list.id,item.button.id):undefined} onDesign={onPreviewConversation?()=>onPreviewConversation(list.id,item.button.id):undefined}/>}
        {task==='contact'&&item&&<CustomContactSettings onRespond={onRespond&&pageId?actionId=>onRespond({kind:'contact',pageId,listId:list.id,itemId:item.button.id,actionId}):undefined} reader={reader} previewStateId={identityPreview?.itemId===item.button.id?identityPreview.stateId:undefined} onPreviewState={onIdentityPreview?stateId=>onIdentityPreview(item.button.id,stateId):undefined} onEditConversation={()=>setTask('conversation')} onOpenAssets={onOpenAssets} project={project} list={list} item={item} onChange={next=>onChange(lists.map(row=>row.id===list.id?next:row))} onPlaceActions={onPlaceContactActions?()=>onPlaceContactActions(list.id,item.button.id):undefined} onPreview={item.button.navigation?.kind==='page'?()=>onPreviewDetail(list.id,item.button.id):undefined} onEditContent={()=>setTask('content')}/>}
        {task==='inventory'&&item&&<CustomInventorySettings onRespond={onRespond&&pageId?actionId=>onRespond({kind:'inventory',pageId,listId:list.id,itemId:item.button.id,actionId}):undefined} project={project} list={list} item={item} onChange={next=>onChange(lists.map(row=>row.id===list.id?next:row))} onPlaceActions={onPlaceInventoryActions?()=>onPlaceInventoryActions(list.id,item.button.id):undefined} onPreview={item.button.navigation?.kind==='page'?()=>onPreviewDetail(list.id,item.button.id):undefined} onEditContent={()=>setTask('content')}/>}
        {task==='fields'&&<CustomListFieldsSettings project={project} key={list.id} list={list} item={item} device={device} onDevice={onDevice} onChange={next=>onChange(lists.map(row=>row.id===list.id?next:row))}/>}
        {task==='card'&&<CustomListPresentationSettings project={project} reader={reader} onEditContent={part=>setTask(part==='fields'?'fields':'content')} key={list.id} list={list} item={item} device={device} onDevice={onDevice} onChange={next=>onChange(lists.map(row=>row.id===list.id?next:row))} presets={stylePresets} onPresets={onStylePresets} onEditFrame={()=>setTask('style')}/>}
        {item&&<>
          
          
          {task==='content'&&<>{item.contact?.identity&&<small>此人启用了角色来源／状态外观，这里编辑保留的自定义资料；显示来源在“联系人与关系 → 角色来源与外观”调整。</small>}<label className='custom-list-title'>条目标题<input aria-label='列表条目标题' maxLength={48} value={item.button.text} onChange={e=>patchItem({button:{...item.button,text:e.target.value,name:e.target.value||'未命名条目'}})}/></label>{itemActions}<label>摘要<textarea aria-label='列表条目摘要' rows={4} maxLength={400} value={item.description} onChange={e=>patchItem({description:e.target.value})}/></label><label>所属分类<select aria-label='列表条目分类' value={item.categoryId??''} onChange={e=>patchItem({categoryId:e.target.value})}><option value=''>未分类</option>{list.discovery?.categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><CustomRichContentEditor onDesignDetail={onDesignDetail&&detailPages.some(p=>p.id===designPageId)?()=>onDesignDetail(list.id,item.button.id):undefined} reader={reader} fragments={richFragments} onFragments={onRichFragments} key={list.id+item.button.id} project={project} item={item} onOpenAssets={onOpenAssets} onChange={next=>patch({items:list.items.map(row=>row===item?next:row)})} onPreview={item.button.navigation?.kind==='page'?()=>onPreviewDetail(list.id,item.button.id):undefined} onCreateDetail={()=>onCreateDetail(list.id,item.button.id)}/><ImageSelect project={project} label='列表条目图片' value={item.assetId} onChange={assetId=>patchItem({assetId})}/><small>在“点击与已读”选择详情页面；在“显示与解锁”按剧情变量控制出现与可用状态。</small></>}
          {task==='actions'&&<><button type='button' disabled={pages.length>=WEB_CUSTOM_PAGE_LIMIT} onClick={()=>onCreateDetail(list.id,item.button.id)}>新建并用于本列表的共用详情页</button><small>创建可自由编辑的详情模板，并把本列表全部条目的打开目标改为此页。已读、条件和外观保留；变量动作后设置为继续打开详情。</small><label>复用已有详情模板<select aria-label='列表共用详情模板' value={detailPages.some(p=>p.id===detailTarget)?detailTarget:detailPages[0]?.id??''} onChange={e=>setDetailTarget(e.target.value)}>{!detailPages.length&&<option value=''>先创建共用详情页</option>}{detailPages.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><button type='button' disabled={!detailPages.length} onClick={()=>onUseDetail(list.id,detailPages.some(p=>p.id===detailTarget)?detailTarget:detailPages[0]!.id)}>将本列表全部条目连接此模板</button><button type='button' disabled={item.button.navigation?.kind!=='page'} onClick={()=>onPreviewDetail(list.id,item.button.id)}>预览当前条目详情</button><label>已读状态<select aria-label='列表条目已读变量' value={item.readVariableId} onChange={e=>patchItem({readVariableId:e.target.value})}><option value=''>不记录已读</option>{item.readVariableId&&!flags.some(v=>v.id===item.readVariableId)&&<option value={item.readVariableId}>缺失开关，请重新选择</option>}{flags.map(flag=><option key={String(flag.id)} value={String(flag.id)}>{String(flag.name??flag.id)}</option>)}</select></label><small>选择开关后，点击成功会将其设为已读，再打开详情；会保存在游戏进度中。请先在工程变量中添加开关。</small><LayoutComponentActionSettings component={item.button} surface='menu' project={project} resumeLabel='只选中当前条目' onChange={button=>patchItem({button})}/>{item.readVariableId&&(item.button.interaction?.operations.length??0)>=8&&<p role='alert'>已读状态需要一个动作位置，请将自定义变量动作减少到7个以内。</p>}</>}
          {task==='conditions'&&<LayoutComponentConditionSettings component={item.button} project={project} onChange={conditions=>{const button={...item.button};if(conditions)button.conditions=conditions;else delete button.conditions;patchItem({button});}} onEditSelected={()=>{setTask('style');setState('selected');onPreviewState(item.button.id,'selected');}}/>}
          {task==='style'&&<LayoutAppearanceEditor key={item.button.id} component={item.button} project={project} state={state} onState={next=>{setState(next);onPreviewState(item.button.id,next);}} onChange={button=>patchItem({button})}/>}
        </>}
      </>}
      {managing&&<CustomListManageDialog key={list.id} list={list} pages={pages} pageId={pageId}
        onClose={()=>setManaging(false)} onRename={name=>patch({name})}
        onCopy={target=>{const error=onCopy(list.id,target);if(!error)setManaging(false);return error;}} onDelete={deleteList}/>}
    </>}
  </section>;
}
