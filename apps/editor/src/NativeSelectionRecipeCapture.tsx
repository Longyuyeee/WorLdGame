import {useRef,useState} from 'react';
import {WEB_NATIVE_PART_LABELS,type WebNativeObjectDescriptor} from '@world-studio/project-domain';
import {useNativeGroupModal} from './NativeGroupBundleTools';
import type {NativeBatchChange} from './native-object-batch';
import './styles/native-selection-recipe.css';

export function NativeSelectionRecipeCapture({changes,objects,candidateName,valueText,onSave,onClose}:{
 changes:readonly NativeBatchChange[];objects:readonly WebNativeObjectDescriptor[];candidateName:string;
 valueText:(value:unknown,label:string)=>string;
 onSave:(name:string,changes:readonly NativeBatchChange[],roles:Readonly<Record<string,string>>,takeNext:boolean)=>void;
 onClose:()=>void;
}){
 const dialog=useRef<HTMLDialogElement>(null);
 const [snapshot]=useState(()=>structuredClone(changes)),[name,setName]=useState('');
 const [excludedObjects,setExcludedObjects]=useState<readonly string[]>([]),[excludedFields,setExcludedFields]=useState<Readonly<Record<string,readonly string[]>>>({});
 const [roles,setRoles]=useState(()=>Object.fromEntries(changes.map(row=>[row.id,row.label.split(/\s*·\s*/u).at(-1)!.trim()])));
 const [error,setError]=useState('');
 useNativeGroupModal(dialog,'选区配方名称');
 const selected=snapshot.filter(row=>!excludedObjects.includes(row.id))
  .map(row=>({...row,fields:row.fields.filter(field=>!excludedFields[row.id]?.includes(field.key))})).filter(row=>row.fields.length);
 const fieldCount=selected.reduce((count,row)=>count+row.fields.length,0);
 const valid=!!name.trim()&&selected.length>0&&selected.length<=64&&selected.every(row=>roles[row.id]?.trim());
 const save=(takeNext:boolean)=>{
  if(!valid)return;
  try{onSave(name.trim(),selected,roles,takeNext);}
  catch(cause){setError((cause as Error).message);}
 };
 return <dialog ref={dialog} className='native-selection-recipe-dialog' aria-label='保存选区配方' onCancel={event=>{event.preventDefault();event.stopPropagation();onClose();}}>
  <header><h3>保存选区配方</h3><p>{candidateName} · {selected.length}个对象，{fieldCount}个字段</p></header>
  <div className='native-selection-recipe-body'>
   <label>配方名称<input aria-label='选区配方名称' maxLength={80} placeholder='例如 月台存档卡片组' value={name} onChange={event=>{setName(event.target.value);setError('');}}/></label>
   <p>勾选本次变动中要复用的字段。填写对象角色后，可在其他选区或页面重新对应。</p>
   <ul>{snapshot.map(row=>{
    const enabled=!excludedObjects.includes(row.id),count=row.fields.filter(field=>!excludedFields[row.id]?.includes(field.key)).length;
    const object=objects.find(object=>object.id===row.id);
    return <li key={row.id}>
     <label className='native-selection-recipe-object'><input type='checkbox' checked={enabled} aria-label={'保存配方对象：'+row.label} onChange={event=>setExcludedObjects(event.target.checked?excludedObjects.filter(id=>id!==row.id):[...excludedObjects,row.id])}/><strong>{row.label}</strong><small>{object&&WEB_NATIVE_PART_LABELS[object.part]} · {count}项</small></label>
     <fieldset disabled={!enabled}><label>对象角色<input aria-label={'配方对象角色：'+row.label} maxLength={80} value={roles[row.id]??''} onChange={event=>setRoles({...roles,[row.id]:event.target.value})}/></label>
      <details><summary>保存字段 · {count}/{row.fields.length}</summary>
       {row.fields.map(field=><label className='native-selection-recipe-field' key={field.key}>
        <input type='checkbox' checked={!excludedFields[row.id]?.includes(field.key)} aria-label={'保存'+row.label+'的'+field.label} onChange={event=>{
         const current=excludedFields[row.id]??[];
         setExcludedFields({...excludedFields,[row.id]:event.target.checked?current.filter(key=>key!==field.key):[...current,field.key]});
        }}/><span>{field.label}<small>{valueText(field.before,field.label)} → {valueText(field.after,field.label)}</small></span>
       </label>)}
      </details>
     </fieldset>
    </li>;
   })}</ul>
   {selected.length>64&&<p role='alert'>一份配方最多保存64个对象，请取消部分对象。</p>}
   {error&&<p role='alert'>{error}</p>}
  </div>
  <footer><button type='button' onClick={onClose}>返回候选</button><button type='button' disabled={!valid} onClick={()=>save(false)}>保存选区配方</button><button type='button' data-primary disabled={!valid} onClick={()=>save(true)}>保存并为另一组选区取用</button></footer>
 </dialog>;
}
