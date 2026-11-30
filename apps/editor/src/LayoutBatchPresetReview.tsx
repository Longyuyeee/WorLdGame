import {WEB_LAYOUT_MOTION_PHASE_LABELS,type WebLayoutComponent} from '@world-studio/project-domain';
import {componentLabel} from './layout-component-authoring';
import {LAYOUT_BATCH_STYLE_LABELS,type LayoutBatchPlan,type LayoutBatchResult,type LayoutBatchStyleKey} from './layout-batch-plan';
import {readingEffectChanges} from './reading-effect-selection';

type Parameter=LayoutBatchStyleKey|'motion';
type Field=LayoutBatchResult['changes'][number]['fields'][number];
export const LAYOUT_BATCH_STATES={normal:'普通',hover:'悬停',pressed:'按下',selected:'选中',disabled:'不可用'} as const;
const valueLabels:Readonly<Record<string,string>>={normal:'常规',bold:'加粗',left:'左对齐',center:'居中',right:'右对齐',inherit:'跟随游戏字体',sans:'系统黑体',serif:'系统宋体',cover:'填充',contain:'完整显示',stretch:'拉伸'};
const valueText=(key:Parameter,value:unknown):string=>{
 if(value===undefined)return '继承';
 if(key==='motion'&&value&&typeof value==='object'){
  const phases=Object.keys(WEB_LAYOUT_MOTION_PHASE_LABELS) as (keyof typeof WEB_LAYOUT_MOTION_PHASE_LABELS)[];
  return phases.filter(phase=>Object.hasOwn(value,phase)).map(phase=>WEB_LAYOUT_MOTION_PHASE_LABELS[phase]).join('、')||'已设置动效';
 }
 if(typeof value==='number')return value+(key==='opacity'?'%':' px');
 if(typeof value==='object')return JSON.stringify(value);
 return valueLabels[String(value)]??String(value);
};
const parameterOf=(path:string):Parameter=>path==='motion'?'motion':path.split('.')[1] as LayoutBatchStyleKey;

export function LayoutBatchPresetReview({rows,selected,plan,available,changes,onSelect,onEdit}:{rows:readonly WebLayoutComponent[];selected:string;plan:LayoutBatchPlan;available:LayoutBatchResult['changes'];changes:LayoutBatchResult['changes'];onSelect:(id:string)=>void;onEdit:(plan:LayoutBatchPlan)=>void}){
 const target=rows.find(row=>row.id===selected)??rows[0];
 if(!target)return null;
 const name=componentLabel(target),excluded=plan.templateExcluded?.includes(target.id)??false;
 const override=plan.templateOverrides?.[target.id],excludedFields=override?.excludedFields??[];
 const hasSource=!!plan.templateByKind?.[target.kind];
 const availableFields=available.find(row=>row.id===target.id)?.fields??[];
 const parameters=new Map<Parameter,Field[]>();
 for(const field of availableFields){
  const key=parameterOf(field.path);
  const group=parameters.get(key);
  if(group)group.push(field);
  else parameters.set(key,[field]);
 }
 const setParameter=(key:Parameter,take:boolean)=>onEdit({...plan,templateOverrides:{...plan.templateOverrides,[target.id]:key==='motion'
  ?{...override,skipMotion:!take}
  :{...override,excludedFields:take?excludedFields.filter(field=>field!==key):[...excludedFields,key]}}});
 return <section className='layout-preset-review' aria-label='逐个预览组件改动'>
  <h4>逐个预览 · {rows.length} 个组件</h4>
  <ul className='layout-preset-targets'>
   {rows.map(row=>{
    const count=changes.find(change=>change.id===row.id)?.fields.length??0;
    const label=componentLabel(row);
    return <li key={row.id}><button type='button' aria-label={`预览组件：${label}`} aria-pressed={row.id===target.id} onClick={()=>onSelect(row.id)}>
     <span>{label}</span><small>{count?`${count} 项改动`:plan.templateExcluded?.includes(row.id)?'保留原设置':'无改动'}</small>
    </button></li>;
   })}
  </ul>
  <section className='layout-preset-target-detail' aria-label={`${name}的预设改动`}>
   <h4>{name}</h4>
   <label><input type='checkbox' aria-label={`保留组件原设置：${name}`} checked={excluded} disabled={!hasSource}
    onChange={event=>onEdit({...plan,templateExcluded:event.target.checked?[...plan.templateExcluded??[],target.id]:plan.templateExcluded?.filter(id=>id!==target.id)??[]})}/>保留此组件原设置</label>
   {!hasSource?<p>先为此类组件选择预设。</p>:!parameters.size?<p>此组件在当前取用范围内没有参数差异。</p>:<fieldset disabled={excluded}>
    <legend>此组件取用的参数</legend>
    {[...parameters].map(([key,fields])=>{
     const take=key==='motion'?!override?.skipMotion:!excludedFields.includes(key);
     const label=key==='motion'?'动效组合':LAYOUT_BATCH_STYLE_LABELS[key];
     return <div key={key} className='layout-preset-parameter' data-take={take&&!excluded}>
      <label><input type='checkbox' checked={take} aria-label={`取用${name}的${label}`}
       onChange={event=>setParameter(key,event.target.checked)}/>{label}</label>
      <ul>{fields.map(field=>{
       const state=field.path.split('.')[0] as keyof typeof LAYOUT_BATCH_STATES;
       const motionChanges=key==='motion'&&take&&!excluded?readingEffectChanges(field.before,field.after):[];
       return <li key={field.path}>{LAYOUT_BATCH_STATES[state]&&<span>{LAYOUT_BATCH_STATES[state]} · </span>}
        <span>{valueText(key,field.before)}</span> {take&&!excluded?<>→ <strong>{valueText(key,field.after)}</strong></>:<strong> · 保留</strong>}
        {!!motionChanges.length&&<details><summary>动效参数明细</summary><ul>{motionChanges.map((change,index)=><li key={index}>
         {change.label} · {change.before} → <strong>{change.after}</strong>
        </li>)}</ul></details>}
       </li>;
      })}</ul>
     </div>;
    })}
   </fieldset>}
  </section>
 </section>;
}
