import {useState} from 'react';
import type {WebCustomPage,WebCustomPageDetailBindings,CustomListField} from '@world-studio/project-domain';
import {addCustomDetailField} from './custom-detail-field-edit';
import {WorkspaceDialog} from './WorkspaceDialog';
export interface DetailFieldOption {readonly field:CustomListField;readonly listName:string;}
export function CustomPageDetailBindingsDialog({page,availableFields,onClose,onApply}: {
 readonly page:WebCustomPage;
 readonly availableFields:readonly DetailFieldOption[];
 readonly onClose:()=>void;
 readonly onApply:(page:WebCustomPage)=>void;
}) {
 const [draft,setDraft]=useState(page);
 const [error,setError]=useState('');
 const changeBindings=(detailBindings:WebCustomPageDetailBindings|undefined)=>{
  setDraft(current=>{
   const next={...current};
   if(detailBindings)next.detailBindings=detailBindings;
   else delete next.detailBindings;
   return next;
  });
  setError('');
 };
 const addField=(field:CustomListField)=>{
  try{setDraft(addCustomDetailField(draft,field));setError('');}
  catch(e){setError((e as Error).message);}
 };
 const dirty=draft.layout!==page.layout||JSON.stringify(draft.detailBindings)!==JSON.stringify(page.detailBindings);
 return <WorkspaceDialog title='绑定列表条目内容' location={page.name} className='custom-page-dialog' onClose={onClose}>
  <div className='custom-page-form'>
   <CustomPageDetailSettings page={draft} availableFields={availableFields} onChange={changeBindings} onAddField={addField}/>
   {error&&<p role='alert'>{error}</p>}
   <footer><button type='button' onClick={onClose}>取消</button><button type='button' data-custom-page-primary disabled={!dirty} onClick={()=>onApply(draft)}>应用内容绑定</button></footer>
  </div>
 </WorkspaceDialog>;
}

function CustomPageDetailSettings({page,onChange,availableFields,onAddField}:{page:WebCustomPage;onChange:(bindings:WebCustomPageDetailBindings|undefined)=>void;availableFields:readonly DetailFieldOption[];onAddField:(field:CustomListField)=>void}) {
 const [picked,setPicked]=useState(''),blank={title:'',body:'',image:'',category:''} as WebCustomPageDetailBindings,bindings=page.detailBindings??blank,extra=bindings.fields??[],used=new Set([bindings.title,bindings.body,bindings.image,bindings.category,...extra.map(f=>f.componentId),...(bindings.actions??[]).map(a=>a.componentId),bindings.actionFeedback??'',bindings.conversation?.componentId??'',bindings.conversationEntry??''].filter(Boolean)),choices=availableFields.filter(v=>!extra.some(b=>b.fieldId===v.field.id)),selected=choices.find(v=>v.field.id===picked)??choices[0],freeText=page.layout.components.filter(c=>c.kind==='text'&&!used.has(c.id));
 const replace=(i:number,change:Partial<Pick<typeof extra[number],'fieldId'|'componentId'|'showLabel'|'emptyText'>>)=>onChange({...bindings,fields:extra.map((b,n)=>n===i?{...b,...change}:b)});
 return <fieldset><legend>详情页数据来源</legend><label className='custom-page-check'><input type='checkbox' aria-label='作为列表共用详情页' checked={!!page.detailBindings} onChange={e=>onChange(e.target.checked?blank:undefined)}/>作为列表共用详情页</label>
 <small>从列表进入时，下列组件自动显示所选条目的内容；布局、字体、颜色和动效仍由你编辑。直接打开此页时显示组件原有内容。</small>
 {page.detailBindings&&<>{(['title','body','category','image'] as const).map((field,index)=><label key={field}>{['条目标题','详情正文','分类名称','条目配图'][index]}显示在<select aria-label={`详情绑定${field}`} value={bindings[field]} onChange={e=>onChange({...bindings,[field]:e.target.value})}><option value=''>不绑定</option>{page.layout.components.filter(c=>c.kind===(field==='image'?'image':'text')&&(c.id===bindings[field]||!used.has(c.id))).map(c=><option key={c.id} value={c.id}>{c.name||c.text||c.id}</option>)}</select></label>)}
 <section className='custom-detail-fields' aria-label='详情自定义字段绑定'><strong>自己的字段，自己的显示方式</strong><label>添加哪个字段<select aria-label='待添加的详情字段' value={selected?.field.id??''} onChange={e=>setPicked(e.target.value)}>{!choices.length&&<option value=''>{availableFields.length?'可用字段已全部绑定':'先在列表的自定义字段中添加信息'}</option>}{choices.map(v=><option key={v.field.id} value={v.field.id}>{v.field.label} · {v.listName}</option>)}</select></label><button type='button' disabled={!selected||!onAddField||page.layout.components.length>=24||extra.length>=8} onClick={()=>{if(selected)onAddField?.(selected.field);}}>新建字段文字组件并绑定</button><button type='button' disabled={!selected||!freeText.length||extra.length>=8} onClick={()=>{if(selected&&freeText[0])onChange({...bindings,fields:[...extra,{fieldId:selected.field.id,componentId:freeText[0].id,showLabel:true,emptyText:'未填写'}]});}}>绑定到已有文字组件</button><small>新增组件放在详情下方，可在画布中调整。每个字段对应一个文字组件，显示所选条目的值。</small>
 {extra.map((binding,i)=>{const source=availableFields.find(v=>v.field.id===binding.fieldId);return <details className='custom-detail-field-row' key={binding.fieldId}><summary>{source?.field.label??'来源字段待修复'} → {page.layout.components.find(c=>c.id===binding.componentId)?.name??'文字组件'}</summary><label>来自字段<select aria-label={`详情字段来源${i+1}`} value={binding.fieldId} onChange={e=>replace(i,{fieldId:e.target.value})}>{!source&&<option value={binding.fieldId}>来源字段已移除，显示将隐藏</option>}{availableFields.filter(v=>v.field.id===binding.fieldId||!extra.some(b=>b.fieldId===v.field.id)).map(v=><option key={v.field.id} value={v.field.id}>{v.field.label} · {v.listName}</option>)}</select></label><label>显示在文字组件<select aria-label={`详情字段组件${i+1}`} value={binding.componentId} onChange={e=>replace(i,{componentId:e.target.value})}>{page.layout.components.filter(c=>c.kind==='text'&&(c.id===binding.componentId||!used.has(c.id))).map(c=><option key={c.id} value={c.id}>{c.name||c.text||c.id}</option>)}</select></label><label><input type='checkbox' aria-label={`详情字段显示名称${i+1}`} checked={binding.showLabel} onChange={e=>replace(i,{showLabel:e.target.checked})}/>显示字段名称</label><label>未填写时显示<input aria-label={`详情字段空值${i+1}`} maxLength={160} value={binding.emptyText} placeholder='留空则隐藏这个组件' onChange={e=>replace(i,{emptyText:e.target.value})}/></label><button type='button' aria-label={`取消详情字段绑定${i+1}`} onClick={()=>onChange({...bindings,fields:extra.filter((_,n)=>n!==i)})}>取消对应，保留文字组件</button></details>;})}</section>
 {bindings.conversation&&<p>聊天区域：{page.layout.components.find(c=>c.id===bindings.conversation!.componentId)?.name??bindings.conversation.componentId}。消息与分支在来源条目的“聊天与回复”编辑。</p>}{bindings.conversationEntry&&<p>发消息入口按所选条目显示；未添加会话的条目会隐藏此按钮。入口文字、位置和样式仍可在画布调整。</p>}
 {!!bindings.actions?.length&&<details><summary>条目操作按钮与反馈</summary><p>这些按钮按当前条目显示。文字、条件和效果在来源条目的“道具与操作”或“联系人与关系”编辑；在页面组件中调整布局、外观和动效。没有对应操作的条目自动隐藏该按钮。</p>{bindings.actions.map((a,i)=><label key={a.actionId}>操作槽{i+1}<select aria-label={`详情条目操作组件${i+1}`} value={a.componentId} onChange={e=>onChange({...bindings,actions:bindings.actions!.map(row=>row.actionId===a.actionId?{...row,componentId:e.target.value}:row)})}>{page.layout.components.filter(c=>c.kind==='button'&&(c.id===a.componentId||!used.has(c.id))).map(c=><option key={c.id} value={c.id}>{c.name||c.text}</option>)}</select></label>)}<label>反馈文字组件<select aria-label='详情条目反馈组件' value={bindings.actionFeedback??''} onChange={e=>{const next={...bindings};if(e.target.value)next.actionFeedback=e.target.value;else delete next.actionFeedback;onChange(next);}}><option value=''>使用页面底部提示</option>{page.layout.components.filter(c=>c.kind==='text'&&(c.id===bindings.actionFeedback||!used.has(c.id))).map(c=><option key={c.id} value={c.id}>{c.name||c.text}</option>)}</select></label></details>}
 </>}
 </fieldset>;
}
