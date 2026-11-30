import {customFieldValue,customFieldVisible,customFieldVariableType,formatCustomField,webLayoutVariableValues,type CanonicalProject,type CustomListField,type CustomFieldSource,type WebCustomPageList,type WebCustomListItem} from '@world-studio/project-domain';
import {LayoutComponentConditionSettings} from './LayoutComponentConditionSettings';
import {variableOptionLabels} from './variable-option-labels';

export function CustomFieldSourceSettings({project,list,item,field,onChange}:{project:CanonicalProject;list:WebCustomPageList;item:WebCustomListItem;field:CustomListField;onChange:(list:WebCustomPageList)=>void}) {
 const source=item.fieldSources?.[field.id]??{variableId:'',visibleWhen:null},variables=project.variables.variables.filter(v=>v.type===customFieldVariableType(field)),labels=variableOptionLabels(variables),values=webLayoutVariableValues(project.variables.variables),context={variables:values,sources:item.fieldSources};
 const bound=project.variables.variables.find(v=>v.id===source.variableId),valid=!!bound&&bound.type===customFieldVariableType(field),actual=customFieldValue(field,item.fieldValues,context);
 const update=(next:CustomFieldSource|null)=>onChange({...list,items:list.items.map(row=>row!==item?row:{...row,fieldSources:next?{...row.fieldSources,[field.id]:next}:Object.fromEntries(Object.entries(row.fieldSources??{}).filter(([id])=>id!==field.id))})});
 return <section className='custom-field-dynamic' aria-label='字段数据与条件'>
  <p>正在配置“{item.button.text}”的“{field.label}”。其他条目可选择自己的变量；显示格式在“设计字段”中统一调整。</p>
  <label>数据来源<select aria-label='字段剧情变量' value={source.variableId} onChange={e=>update({...source,variableId:e.target.value})}><option value=''>使用填写值与默认值</option>{source.variableId&&!valid&&<option value={source.variableId}>缺失或类型不符：{source.variableId}</option>}{variables.map(v=><option key={String(v.id)} value={String(v.id)}>{labels[String(v.id)]}</option>)}</select></label>
  {!variables.length&&<small>还没有匹配变量。可从项目菜单进入“章节与角色→变量”添加{field.type==='number'?'数值':field.type==='boolean'?'开关':'文本'}变量后再选择。</small>}
  {source.variableId&&<small>绑定只读取剧情状态。变量缺失、类型不符{field.type==='choice'?'或不匹配选项':''}时使用原填写值；原值为空时仍保留为空。0和关闭状态都是有效值。</small>}
  {field.type==='choice'&&source.variableId&&<small>文本变量需等于一个选项名称或标识：{field.options.map(o=>`${o.label}（${o.id}）`).join('、')}。</small>}
  <div className='custom-field-live-result' role='status'>按作品初始值：{customFieldVisible(field,context)?`显示“${formatCustomField(field,item.fieldValues,'未填写',context)}”`:'隐藏'}{source.variableId&&!valid?' · 当前使用填写值回退':''}{source.variableId&&valid&&field.type==='choice'&&values[source.variableId]!==actual&&field.options.every(o=>o.label!==values[source.variableId])?' · 选项不匹配，使用填写值回退':''}。可在右侧真实预览的“状态试验”中修改临时值。</div>
  <details><summary>此条目的字段显隐条件{source.visibleWhen?' · 已设置':''}</summary><LayoutComponentConditionSettings key={item.button.id+field.id} component={{...item.button,id:`layout_source_${field.id}`,kind:'text',conditions:source.visibleWhen?{visible:source.visibleWhen}:{}}} project={project} onChange={conditions=>update({...source,visibleWhen:conditions?.visible??null})}/></details>
  <button type='button' disabled={!item.fieldSources?.[field.id]} onClick={()=>update(null)}>清除此字段数据与条件</button>
 </section>;
}

export function CustomFieldNumberSettings({field,onChange}:{field:CustomListField;onChange:(field:CustomListField)=>void}) {
 const format=field.numberFormat??{style:'decimal',digits:0,grouping:false};
 return <details><summary>数值显示格式{field.numberFormat?' · 自定义':''}</summary><label><input type='checkbox' aria-label='自定义字段数值格式' checked={!!field.numberFormat} onChange={e=>{if(e.target.checked)onChange({...field,numberFormat:format});else{const {numberFormat:_,...next}=field;onChange(next);}}}/>统一格式化数值</label><small>同时用于填写值与动态变量。百分比按0.25 → 25%显示；原始数值不变。</small>{field.numberFormat&&<><label>数值形式<select aria-label='字段数值形式' value={format.style} onChange={e=>onChange({...field,numberFormat:{...format,style:e.target.value as typeof format.style}})}><option value='decimal'>普通数值</option><option value='percent'>百分比</option></select></label><label>小数位数<select aria-label='字段小数位数' value={format.digits} onChange={e=>onChange({...field,numberFormat:{...format,digits:Number(e.target.value)}})}>{[0,1,2,3].map(n=><option key={n} value={n}>{n}位</option>)}</select></label><label><input type='checkbox' aria-label='字段千位分隔' checked={format.grouping} onChange={e=>onChange({...field,numberFormat:{...format,grouping:e.target.checked}})}/>千位分隔</label></>}</details>;
}
