import {WEB_LAYOUT_MOTION_PRESETS,WEB_READING_GROUP_PART_LABELS,WEB_READING_OBJECT_LABELS,type WebLayoutMotionPhase,type WebReadingObjectTarget} from '@world-studio/project-domain';
import type {Ref} from 'react';
import {readingEffectChanges} from './reading-effect-selection';
import type {compareReadingGroupVersions} from './reading-group-version';
import {readingSelectionFieldText} from './reading-selection-presets';

export function ReadingGroupVersionFields({comparison,focus,selected,assets,focusRef,onFocus,onSelect}:{
 comparison:ReturnType<typeof compareReadingGroupVersions>;focus:WebReadingObjectTarget;selected:readonly string[];
 assets:ReadonlyMap<string,string>;focusRef:Ref<HTMLSelectElement>;onFocus:(target:WebReadingObjectTarget)=>void;onSelect:(ids:readonly string[])=>void;
}){
 const chosen=new Set(selected);
 const row=comparison.rows.find(entry=>entry.target===focus);
 const ids=row?.fields.map(field=>field.id)??[];
 const all=ids.length>0&&ids.every(id=>chosen.has(id));
 const display=(field:NonNullable<typeof row>['fields'][number],after:boolean)=>{
  const value=after?field.after:field.before;
  if(!after&&!field.stored)return 'A 未包含此字段';
  if(value===undefined)return '恢复继承';
  if(value&&typeof value==='object'&&'preset' in value&&typeof value.preset==='string'&&'duration' in value){
   const presets=WEB_LAYOUT_MOTION_PRESETS[field.path.at(-1) as WebLayoutMotionPhase] as Readonly<Record<string,string>>|undefined;
   return `${presets?.[value.preset]??value.preset} · ${value.duration} ms`;
  }
  return readingSelectionFieldText(value,field.key,assets);
 };
 return <section className='reading-version-fields' aria-label='阅读搭配合入字段'>
  <div className='reading-version-field-toolbar'>
   <label>合入对象<select ref={focusRef} aria-label='阅读版本合入对象' value={row?.target??''} onChange={event=>onFocus(event.target.value as WebReadingObjectTarget)}>
    {!row&&<option value=''>当前对象没有可合入字段</option>}
    {comparison.rows.map(entry=><option key={entry.target} value={entry.target}>{WEB_READING_OBJECT_LABELS[entry.target]} · {entry.fields.filter(field=>chosen.has(field.id)).length}/{entry.fields.length}</option>)}
   </select></label>
   <button type='button' disabled={!ids.length} onClick={()=>onSelect(all?selected.filter(id=>!ids.includes(id)):[...new Set([...selected,...ids])])}>
    {all?'清空此对象':'选择此对象全部字段'}
   </button>
  </div>
  {!row&&<p>选择其他阅读对象查看差异。</p>}
  {comparison.outsideScope>0&&<small>{comparison.outsideScope} 项在 A 的组合范围之外。</small>}
  {comparison.unavailableInheritance>0&&<small>{comparison.unavailableInheritance} 项恢复继承需要使用替换式配方。</small>}
  {row&&Object.entries(WEB_READING_GROUP_PART_LABELS).map(([part,label])=>{
   const fields=row.fields.filter(field=>field.part===part);
   return fields.length>0&&<fieldset key={part}><legend>{label}</legend>{fields.map(field=>{
    const take=chosen.has(field.id);
    const details=typeof field.before==='object'||typeof field.after==='object'?readingEffectChanges(field.before,field.after):[];
    return <div key={field.id} className='reading-version-field'>
     <label><input type='checkbox' checked={take} aria-label={`合入${WEB_READING_OBJECT_LABELS[focus]}的${field.label}`}
      onChange={event=>onSelect(event.target.checked?[...selected,field.id]:selected.filter(id=>id!==field.id))}/>{field.label}</label>
     <small>{display(field,false)} → <strong>{display(field,true)}</strong></small>
     {details.length>0&&<details><summary>查看参数详情</summary><ul>{details.map((change,index)=><li key={index}>{change.label} · {change.before} → {change.after}</li>)}</ul></details>}
    </div>;
   })}</fieldset>;
  })}
 </section>;
}
