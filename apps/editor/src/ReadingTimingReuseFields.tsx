import {ALL_WEB_READING_TIMING_FIELDS,WEB_READING_TIMING_FIELDS,WEB_READING_MOTION_WHEN,WEB_READING_MOTION_CONTEXT,WEB_READING_MOTION_UNTIL,WEB_READING_MOTION_REPLAY,DEFAULT_WEB_READING_MOTION_TIMING,webReadingTimingFields,type WebReadingTimingField,type WebReadingMotionTiming,type WebReadingEnsembleTrack,type WebReadingEnsembleTarget} from "@world-studio/project-domain";
import {useEffect,useRef,useState,type Ref} from "react";
import type {ReadingBatchRuleConflict,ReadingBatchRuleOperations} from "./reading-line-batch";
import type {ReadingBatchRuleFieldOperation,ReadingBatchRuleFields} from "./reading-batch-rules";
const ruleOperationLabels={keep:"保留本句当前值",replace:"取用来源",clear:"恢复阅读默认"} satisfies Record<ReadingBatchRuleFieldOperation,string>;
export function ReadingTimingReuseFields({value,onChange}:{value:readonly WebReadingTimingField[];onChange:(value:readonly WebReadingTimingField[])=>void}){
 return <details className="reading-timing-reuse-fields"><summary>规则维度 · 已选{value.length}/6</summary><div className="reading-timing-reuse-actions"><button type="button" onClick={()=>onChange(ALL_WEB_READING_TIMING_FIELDS)}>全部规则维度</button><button type="button" onClick={()=>onChange(["context"])}>仅取台词关系</button><button type="button" onClick={()=>onChange(["until"])}>仅取结束时机</button><button type="button" onClick={()=>onChange(["replay","retrigger"])}>仅取重播方式</button></div><fieldset><legend>保存、更新与取用共用此范围</legend>{ALL_WEB_READING_TIMING_FIELDS.map(field=><label key={field}><input type="checkbox" aria-label={`反馈规则维度：${WEB_READING_TIMING_FIELDS[field]}`} checked={value.includes(field)} onChange={event=>onChange(event.target.checked?[...value,field]:value.filter(key=>key!==field))}/>{WEB_READING_TIMING_FIELDS[field]}</label>)}</fieldset><small>只保存勾选维度；取用时与来源携带范围取交集。采用后保存当前对象完整规则，未选维度保留目标本次的值；动作参数保持。</small></details>;
}
export function ReadingBatchRuleFields({target,label,source,value,onChange}:{target:WebReadingEnsembleTarget;label:string;source:WebReadingEnsembleTrack|undefined;value:ReadingBatchRuleOperations[WebReadingEnsembleTarget];onChange:(value:ReadingBatchRuleOperations[WebReadingEnsembleTarget])=>void}){
 const fields=source?webReadingTimingFields(source):[];
 return <section className="reading-batch-rule-fields"><label><input type="checkbox" aria-label={`细分规则：${label}`} checked={!!value} onChange={event=>onChange(event.target.checked?{}:undefined)}/>逐维度处理这条规则</label>{value && <><div className="reading-timing-reuse-actions"><button type="button" aria-label={`仅取${label}来源维度`} onClick={()=>onChange(Object.fromEntries(fields.map(field=>[field,"replace"]))) }>取用来源携带维度</button><button type="button" aria-label={`保留${label}全部规则维度`} onClick={()=>onChange({})}>全部保留</button></div>{ALL_WEB_READING_TIMING_FIELDS.map(field=><label key={field}><span>{WEB_READING_TIMING_FIELDS[field]}<small>{fields.includes(field)?"来源已携带":"来源未携带"}</small></span><select aria-label={`${label}规则维度：${WEB_READING_TIMING_FIELDS[field]}`} value={value[field] ?? "keep"} onChange={event=>onChange({...value,[field]:event.target.value as "keep"|"replace"|"clear"})}><option value="keep">保留目标当前值</option><option value="replace" disabled={!fields.includes(field)}>取用来源</option><option value="clear">恢复阅读默认</option></select></label>)}<small>细分取用会保存该句完整规则快照，未选维度保留目标当前值。重新跟随角色请关闭细分并用整类“恢复继承”。</small><small data-rule-target={target}>开始与结束冲突时整批不写入，可同时取用相关维度或保留目标。</small></>}</section>;
}
export function ReadingLineRuleExceptionFields({label,current,source,batch,value,review,onChange}:{
  label:string;
  current:WebReadingMotionTiming|undefined;
  source:WebReadingEnsembleTrack|undefined;
  batch:NonNullable<ReadingBatchRuleOperations[WebReadingEnsembleTarget]>;
  value:ReadingBatchRuleOperations[WebReadingEnsembleTarget];
  review?:ReadingBatchRuleConflict|undefined;
  onChange:(value:ReadingBatchRuleOperations[WebReadingEnsembleTarget])=>void;
}){
  const details=useRef<HTMLDetailsElement>(null);
  const ending=useRef<HTMLSelectElement>(null);
  const [showAll,setShowAll]=useState(false);
  useEffect(()=>{
    if(!review || !details.current)return;
    details.current.open=true;
    ending.current?.focus();
  },[review]);
  const available=source?webReadingTimingFields(source):[];
  const count=Object.keys(value ?? {}).length;
  const active=ALL_WEB_READING_TIMING_FIELDS.filter(field=>field==="when" || field==="until" || value?.[field] ||
    batch[field] && batch[field]!=="keep");
  const visible=showAll?ALL_WEB_READING_TIMING_FIELDS:active;
  return <details ref={details} className="reading-line-rule-exception">
    <summary>逐项设置{label}例外{count>0 && ` · ${count} 项`}</summary>
    <ReadingRuleFieldControls label={label} current={current} available={available} fields={visible} batch={batch}
      value={value} ending={ending} currentValueLabel="本句原值" onChange={onChange}/>
    {active.length<ALL_WEB_READING_TIMING_FIELDS.length && <button type="button" aria-expanded={showAll} onClick={()=>setShowAll(!showAll)}>
      {showAll?"收起其余规则维度":"显示其余规则维度"}
    </button>}
    <small>只调整这句的共用反馈规则。</small>
  </details>;
}
export function ReadingRuleFieldControls({
  label,current,available=ALL_WEB_READING_TIMING_FIELDS,fields=ALL_WEB_READING_TIMING_FIELDS,batch,value,
  ending,currentValueLabel,onChange,
}:{
  label:string;
  current:WebReadingMotionTiming|undefined;
  available?:readonly WebReadingTimingField[];
  fields?:readonly WebReadingTimingField[];
  batch?:ReadingBatchRuleFields|undefined;
  value:ReadingBatchRuleFields|undefined;
  ending?:Ref<HTMLSelectElement>;
  currentValueLabel:string;
  onChange:(value:ReadingBatchRuleFields|undefined)=>void;
}){
  return <div className="reading-rule-field-controls">{fields.map(field=><label key={field}>
    <span>{WEB_READING_TIMING_FIELDS[field]}<small>{currentValueLabel} · {readingTimingFieldLabel(current,field)}</small></span>
    <select ref={field==="until"?ending:undefined}
      aria-label={`${label}${batch?"本句规则":"规则维度"}：${WEB_READING_TIMING_FIELDS[field]}`}
      value={value?.[field] ?? (batch?"":"keep")} onChange={event=>{
        const next={...value};
        if(event.target.value && (batch || event.target.value!=="keep"))next[field]=event.target.value as ReadingBatchRuleFieldOperation;
        else delete next[field];
        onChange(Object.keys(next).length?next:undefined);
      }}>
      {batch && <option value="">沿用本批 · {ruleOperationLabels[batch[field] ?? "keep"]}</option>}
      <option value="keep">{batch?ruleOperationLabels.keep:"保留目标当前值"}</option>
      <option value="replace" disabled={!available.includes(field)}>{ruleOperationLabels.replace}</option>
      <option value="clear">{ruleOperationLabels.clear}</option>
    </select>
  </label>)}</div>;
}
export function readingTimingFieldLabel(value:WebReadingMotionTiming|null|undefined,field:WebReadingTimingField){const timing=value ?? DEFAULT_WEB_READING_MOTION_TIMING;switch(field){case "when":return WEB_READING_MOTION_WHEN[timing.when];case "context":return WEB_READING_MOTION_CONTEXT[timing.context ?? "any"];case "until":return WEB_READING_MOTION_UNTIL[timing.until ?? "condition"];case "replay":return WEB_READING_MOTION_REPLAY[timing.replay];case "stop":return timing.stop==="keep"?"继续播放，直到离开":"停止并释放效果";case "retrigger":return timing.retrigger==="restart"?"从头重播":"忽略本次，保持当前播放";}}
export function ReadingTimingComparison({before,after}:{before:WebReadingMotionTiming|undefined;after:WebReadingMotionTiming|undefined}){
  return <table className="reading-timing-comparison">
    <thead><tr><th scope="col">维度</th><th scope="col">原设置</th><th scope="col">套用后</th></tr></thead>
    <tbody>{ALL_WEB_READING_TIMING_FIELDS.map(field=>{
      const old=readingTimingFieldLabel(before,field),next=readingTimingFieldLabel(after,field);
      return <tr key={field} data-rule-difference={old!==next||undefined}>
        <th scope="row">{WEB_READING_TIMING_FIELDS[field]}</th><td>{old}</td><td>{next}</td>
      </tr>;
    })}</tbody>
  </table>;
}
