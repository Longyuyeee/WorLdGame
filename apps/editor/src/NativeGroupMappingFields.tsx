import {WEB_NATIVE_PART_LABELS,type WebNativeObjectDescriptor,type WebNativeObjectGroup} from '@world-studio/project-domain';
import {NativeGroupMemberFieldTake} from './NativeGroupMemberFields';
import {compatibleNativeStyle} from './native-object-styles';
import type {NativeGroupFieldExceptions,NativeGroupMapping} from './native-object-groups';

export function NativeGroupMappingFields({group,objects,mapping,active,excluded,focused,onFocus,onEnable,onMap,onExclude,onReset,summary,initialOpen=true}:{
 group:WebNativeObjectGroup;objects:readonly WebNativeObjectDescriptor[];mapping:NativeGroupMapping;active:readonly string[];
 excluded:NativeGroupFieldExceptions;onEnable:(ids:readonly string[])=>void;onMap:(key:string,id:string)=>void;
 focused?:string|undefined;onFocus?:((id:string)=>void)|undefined;
 onExclude?:((key:string,fields:readonly string[])=>void)|undefined;onReset:()=>void;summary?:string;initialOpen?:boolean;
}){
 return <details open={initialOpen||undefined}><summary>{summary??'成员对应'} · {active.length}/{group.members.length}</summary>
  <p>按类型、成员名称与实际所属关系建议对应。不确定时留空，可手动指定或取消此成员。</p>
  <ol className='native-group-member-mapping'>{group.members.map(member=>{
   const enabled=active.includes(member.key),target=objects.find(row=>row.id===mapping[member.key]);
   return <li key={member.key} data-previewing={!!target&&focused===target.id||undefined}>
    <label><input type='checkbox' aria-label={'取用组合成员：'+member.label} checked={enabled}
     onChange={event=>onEnable(event.target.checked?[...active,member.key]:active.filter(key=>key!==member.key))}/><strong>{member.label}</strong></label>
    <small>{WEB_NATIVE_PART_LABELS[member.part]}{member.role!==member.label.split(/\s*·\s*/u).at(-1)?.trim()?' · 对应角色 '+member.role:''}{member.parentKey?' · 属于'+group.members.find(row=>row.key===member.parentKey)?.label:''}</small>
    <select aria-label={'组合成员对应：'+member.label} disabled={!enabled} value={target?.id??''} onChange={event=>onMap(member.key,event.target.value)}>
     <option value=''>请选择目标对象</option>{objects.filter(row=>compatibleNativeStyle(member.part,row.part)).map(row=><option key={row.id} value={row.id}>{row.label}</option>)}
    </select>
    {onFocus&&<button type='button' disabled={!target} aria-label={'预览组合成员：'+member.label} onClick={()=>target&&onFocus(target.id)}>预览此对象</button>}
    {enabled&&!target&&<small>需要指定目标或取消此成员。</small>}
    {enabled&&onExclude&&<NativeGroupMemberFieldTake member={member} excluded={excluded[member.key]} onChange={fields=>onExclude(member.key,fields)}/>}
   </li>;
  })}</ol>
  <button type='button' onClick={onReset}>重新建议成员对应</button>
 </details>;
}
