import {WEB_LAYOUT_SURFACE_LABELS,type CanonicalProject,type WebNativeGroupTakeProfile} from '@world-studio/project-domain';
import {nativeGroupPreviewFieldValue} from './native-group-changes';
import type {NativeGroupVersionField,NativeGroupVersionMember} from './native-group-version';

export function NativeGroupVersionReview({members,selected,project,activeCount,focused,affected,onSelect,onFocus}:{
 members:readonly NativeGroupVersionMember[];selected:readonly string[];project:CanonicalProject;activeCount:number;
 focused:string;affected:readonly WebNativeGroupTakeProfile[];onSelect:(ids:readonly string[])=>void;onFocus:(id:string)=>void;
}){
 const chosen=new Set(selected);
 const fieldValue=(value:NativeGroupVersionField['before'],key:string)=>
  value.kind==='keep'?'保留目标原值':value.kind==='inherit'?'恢复继承':nativeGroupPreviewFieldValue(value.value,key,project);
 const pick=(ids:readonly string[],checked:boolean)=>onSelect(checked?[...new Set([...selected,...ids])]:selected.filter(id=>!ids.includes(id)));
 const changed=members.filter(member=>member.fields.length);
 return <section className='native-group-version-review' aria-label='局部更新配方字段'>
  <p>勾选要从 B 合入 A 的字段，再对照同一对象的更新前后画面。</p>
  {activeCount>members.length&&<p>{activeCount-members.length} 个成员尚未在两版中对应到同一目标。返回版本对照可调整。</p>}
  {!changed.length&&<p>已对应的成员没有字段差异。</p>}
  {changed.map(row=>{
   const ids=row.fields.map(field=>field.id),count=ids.filter(id=>chosen.has(id)).length;
   const converts=!row.target.recipe&&row.fields.some(field=>chosen.has(field.id)&&field.after.kind!=='value');
   return <details key={row.target.key} open={focused===row.targetId||undefined}>
    <summary>{row.target.label} · {count}/{ids.length} 项</summary>
    <small>更新来源 · {row.source.label}</small>
    <div className='native-group-version-actions'>
     <button type='button' onClick={()=>pick(ids,count!==ids.length)}>{count===ids.length?'清空本成员':'选取本成员全部差异'}</button>
     <button type='button' onClick={()=>onFocus(row.targetId)}>定位对象</button>
    </div>
    <ul>{row.fields.map(field=><li key={field.id}>
     <label><input type='checkbox' aria-label={'更新 '+row.target.label+' 的'+field.label} checked={chosen.has(field.id)}
      onChange={event=>pick([field.id],event.target.checked)}/><span>{field.label}</span></label>
     <small>{fieldValue(field.before,field.key)} → {fieldValue(field.after,field.key)}</small>
    </li>)}</ul>
    {converts&&<small>此成员会改为按指定字段取用，以记录继承和保留范围。</small>}
   </details>;
  })}
  {!!affected.length&&<p role='status'>有 {affected.length} 份常用取用设置需要复核 · {affected.map(row=>WEB_LAYOUT_SURFACE_LABELS[row.surface]).join('、')}</p>}
 </section>;
}
