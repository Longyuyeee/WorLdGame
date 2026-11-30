import {useRef} from 'react';
import type {WebNativeObjectDescriptor} from '@world-studio/project-domain';
import type {NativeBatchChange,NativeBatchPlan} from './native-object-batch';
import {compatibleNativeStyle} from './native-object-styles';

export function NativePresetSelectionReview({objects,available,removed,stylePart,focused,possible,changes,exceptions,valueText,onFocus,onExceptions,onRemove,onRestore,onReplace}:{
 objects:readonly WebNativeObjectDescriptor[];
 available:readonly WebNativeObjectDescriptor[];
 removed:readonly WebNativeObjectDescriptor[];
 stylePart:WebNativeObjectDescriptor['part'];
 focused:string;
 possible:readonly NativeBatchChange[];
 changes:readonly NativeBatchChange[];
 exceptions:NativeBatchPlan['styleExceptions'];
 valueText:(value:unknown,label:string)=>string;
 onFocus:(id:string)=>void;
 onExceptions:(exceptions:NonNullable<NativeBatchPlan['styleExceptions']>)=>void;
 onRemove:(id:string)=>void;
 onRestore:(id:string)=>void;
 onReplace:(from:string,to:string)=>void;
}){
 const section=useRef<HTMLElement>(null);
 const focusSelected=()=>requestAnimationFrame(()=>section.current?.querySelector<HTMLButtonElement>('button[aria-pressed=true], [aria-label^="重新加入对象："]')?.focus({preventScroll:true}));
 const current=objects.find(row=>row.id===focused)??objects[0];
 const restore=removed.length>0&&<div className='native-preset-selection-actions' aria-label='已移出对象'>
  {removed.map(row=><button key={row.id} type='button' aria-label={'重新加入对象：'+row.label} onClick={()=>{onRestore(row.id);focusSelected();}}>＋ {row.label}</button>)}
 </div>;
 if(!current)return <section ref={section} aria-label="逐个预览原生对象改动"><p>先从对象列表或静音画面加入对象。</p>{restore}</section>;
 const fields=possible.find(row=>row.id===current.id)?.fields??[];
 const exception=exceptions?.[current.id],keepFields=exception?.keepFields??[];
 const compatible=compatibleNativeStyle(stylePart,current.part);
 const replacements=available.filter(row=>compatibleNativeStyle(stylePart,row.part)&&!objects.some(item=>item.id===row.id));
 return <section ref={section} className="layout-preset-review" aria-label="逐个预览原生对象改动">
  <h4>逐个预览 · {objects.length} 个原生对象</h4>
  <ul className="layout-preset-targets">{objects.map(row=>{
   const count=changes.find(change=>change.id===row.id)?.fields.length??0;
   return <li key={row.id}><button type="button" aria-label={`预览原生对象：${row.label}`} aria-pressed={current.id===row.id} onClick={()=>onFocus(row.id)}>
    <span>{row.label}</span><small>{count?`${count} 项改动`:!compatibleNativeStyle(stylePart,row.part)?'类型不适用':exceptions?.[row.id]?.keepObject?'保留原设置':'无改动'}</small>
   </button></li>;
  })}</ul>
  <section className="layout-preset-target-detail" aria-label={`${current.label}的原生预设改动`}>
   <h4>{current.label}</h4>
   <details className='native-preset-selection-adjust'><summary>调整选区</summary>
    <div className='native-preset-selection-actions'>
     <button type='button' onClick={()=>{onRemove(current.id);focusSelected();}}>移出当前对象</button>
     {!!replacements.length&&<label>替换为另一对象<select aria-label='替换当前预览对象' value='' onChange={event=>{
      if(event.target.value){onReplace(current.id,event.target.value);focusSelected();}
     }}><option value=''>选择替换对象</option>{replacements.map(row=><option value={row.id} key={row.id}>{row.label}</option>)}</select></label>}
    </div>
    {restore}
   </details>
   <label><input type="checkbox" checked={!!exception?.keepObject} disabled={!fields.length}
    aria-label={`保留原生对象：${current.label}`} onChange={event=>onExceptions({...exceptions,[current.id]:{...exception,keepObject:event.currentTarget.checked}})}/>保留此对象原设置</label>
   {(exception?.keepObject||keepFields.length>0)&&<button type='button' onClick={()=>{
    const next={...exceptions};delete next[current.id];onExceptions(next);
   }}>恢复此对象的全部取用字段</button>}
   {fields.length?<fieldset disabled={exception?.keepObject}><legend>此对象取用的参数</legend>
    {fields.map(field=>{
     const take=!keepFields.includes(field.key);
     return <div key={field.key} className="layout-preset-parameter" data-take={take&&!exception?.keepObject}>
      <label><input type="checkbox" checked={take} aria-label={`取用${current.label}的${field.label}`}
       onChange={event=>onExceptions({...exceptions,[current.id]:{...exception,keepFields:event.currentTarget.checked?keepFields.filter(key=>key!==field.key):[...keepFields,field.key]}})}/>
       {field.label}</label>
      <ul><li>{valueText(field.before,field.label)} {take&&!exception?.keepObject?<>→ <strong>{valueText(field.after,field.label)}</strong></>:<strong> · 保留</strong>}</li></ul>
     </div>;
    })}
   </fieldset>:<p>{compatible?'当前取用范围内没有参数差异。':'此对象类型不适用当前方案，会保留原设置。'}</p>}
  </section>
 </section>;
}
