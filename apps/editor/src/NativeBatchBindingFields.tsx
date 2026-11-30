import {defaultWebLayoutPair,defaultWebLayoutTextBinding,type CanonicalProject} from '@world-studio/project-domain';
import {LayoutTextBindingSettings} from './LayoutTextBindingSettings';
import type {NativeBatchPlan} from './native-object-batch';
export function NativeBatchBindingFields({project,value,onChange}:{project:CanonicalProject;value:NativeBatchPlan['contentBinding'];onChange:(value:NonNullable<NativeBatchPlan['contentBinding']>)=>void}){
 const operation=value??{mode:'keep'},binding=operation.value;
 return <details><summary>批量变量文字</summary><label>变量绑定策略<select aria-label='批量变量文字策略' value={operation.mode} onChange={event=>{const mode=event.target.value as typeof operation.mode,variable=project.variables.variables.find(row=>['number','boolean','string'].includes(String(row.type)));onChange({mode,...(mode==='set'&&variable?{value:binding??defaultWebLayoutTextBinding(String(variable.id),variable.type as 'number'|'boolean'|'string')}:{})});}}><option value='keep'>保持各自绑定</option><option value='set'>使用同一个变量绑定</option><option value='inherit'>恢复绑定继承</option></select></label>
 {operation.mode==='set'&&<LayoutTextBindingSettings project={project} component={{id:'layout_native_batch_binding',kind:'text',text:'',assetId:'',action:'resume',fit:'contain',desktop:defaultWebLayoutPair('save').primary,mobile:null,...(binding?{textBinding:binding}:{})}} onChange={component=>onChange(component.textBinding?{mode:'set',value:component.textBinding}:{mode:'inherit'})}/>}
 <small>设定绑定时一起切换为变量文字。缺失或类型改变时，各对象使用自己的回退文字或原文。</small></details>;
}
