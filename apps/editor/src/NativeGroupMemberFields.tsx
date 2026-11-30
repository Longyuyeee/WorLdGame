import {
 webNativeRecipeFieldKeys,webNativeStyleFieldValues,
 type WebLayoutVisualState,type WebNativeContentScope,type WebNativeGroupMemberRecipe,type WebNativeObjectGroupMember,type WebNativePartAppearance,
} from '@world-studio/project-domain';
import {nativeObjectFieldLabel} from './native-object-batch';
import './styles/native-group-member-fields.css';

export function NativeGroupMemberFieldScope({member,task,device,state,contentScope,open,onOpen,onChange}:{
 member:WebNativeObjectGroupMember;task:'layout'|'style'|'content';device:'desktop'|'mobile';state:WebLayoutVisualState;
 contentScope:WebNativeContentScope;open:boolean;onOpen:(open:boolean)=>void;onChange:(recipe:WebNativeGroupMemberRecipe|undefined)=>void;
}){
 const {recipe}=member,values=webNativeStyleFieldValues(member),authored=Object.keys(values);
 const mobile=device==='mobile',area=task==='layout'?(mobile?'mobileLayout':'layout'):task==='style'?(mobile?'mobile':'common'):(mobile?'mobileContent':'content');
 const keys=webNativeRecipeFieldKeys(member.part,area,task==='style'?state:contentScope);
 const visible=keys.filter(key=>Object.hasOwn(values,key)||recipe?.fields.includes(key));
 const available=keys.filter(key=>!visible.includes(key));
 const change=(key:string,mode:string)=>{
  if(!recipe)return;
  const fields=recipe.fields.filter(field=>field!==key),inherit=recipe.inherit?.filter(field=>field!==key)??[];
  if(mode!=='keep')fields.push(key);
  if(mode==='inherit')inherit.push(key);
  onChange({fields,...(inherit.length?{inherit}:{})});
 };
 return <details className='native-member-field-scope' open={open} onToggle={event=>onOpen(event.currentTarget.open)}>
  <summary>成员取用字段 · {recipe?`${recipe.fields.length} 项`:'整套配置'}</summary>
  <label>成员取用方式<select aria-label='成员取用方式' value={recipe?'fields':'whole'} onChange={event=>onChange(event.target.value==='fields'?{fields:authored}:undefined)}>
   <option value='whole'>取用整套成员配置</option><option value='fields'>只取指定字段</option>
  </select></label>
  {recipe&&<>
   <small>这里只列当前设备、任务与状态。保留目标时，库中的参数仍可编辑。新参数需要明确加入取用范围。</small>
   <div className='native-member-field-actions'>
    <button type='button' disabled={!authored.length} onClick={()=>onChange({fields:authored})}>取用所有已配置字段</button>
    <button type='button' disabled={!recipe.fields.length} onClick={()=>onChange({fields:[]})}>清空全部取用字段</button>
   </div>
   <ul>{visible.map(key=>{
    const authored=Object.hasOwn(values,key),mode=!recipe.fields.includes(key)?'keep':recipe.inherit?.includes(key)||!authored?'inherit':'set';
    const label=nativeObjectFieldLabel(key);
    return <li key={key}><label>{label}<select aria-label={label} value={mode} onChange={event=>change(key,event.target.value)}>
     <option value='keep'>保留目标值</option>{authored&&<option value='set'>使用组合值</option>}<option value='inherit'>让目标恢复继承</option>
    </select></label></li>;
   })}</ul>
   {!visible.length&&<small>当前范围没有独立配置，可先编辑参数，或添加需要恢复继承的字段。</small>}
   {available.length>0&&<label>添加恢复继承字段<select aria-label='添加恢复继承字段' value='' onChange={event=>{if(event.target.value)change(event.target.value,'inherit');}}>
    <option value=''>选择要恢复继承的字段</option>{available.map(key=><option key={key} value={key}>{nativeObjectFieldLabel(key)}</option>)}
   </select></label>}
  </>}
 </details>;
}

export function NativeGroupMemberFieldTake({member,excluded=[],onChange}:{
 member:WebNativePartAppearance&Pick<WebNativeObjectGroupMember,'label'|'recipe'>;excluded?:readonly string[]|undefined;onChange:(excluded:readonly string[])=>void;
}){
 if(!member.recipe)return null;
 const {fields,inherit}=member.recipe,values=webNativeStyleFieldValues(member);
 const enabled=fields.filter(key=>!excluded.includes(key)).length;
 return <details className='native-member-field-take'>
  <summary>本次取用字段 · {enabled}/{fields.length}</summary>
  {fields.length?<><small>可为当前目标临时跳过字段，仍按本次所选设备与状态取用。</small>
   <ul>{fields.map(key=>{
    const label=nativeObjectFieldLabel(key),reset=inherit?.includes(key)||!Object.hasOwn(values,key);
    return <li key={key}><label><input type='checkbox' aria-label={`取用「${member.label}」的${label}`} checked={!excluded.includes(key)}
     onChange={event=>onChange(event.target.checked?excluded.filter(field=>field!==key):[...excluded,key])}/>
     <span>{label}{reset&&<small> · 恢复继承</small>}</span></label></li>;
   })}</ul></>:<small>这个成员只用于对应关系，保留目标参数。</small>}
 </details>;
}
