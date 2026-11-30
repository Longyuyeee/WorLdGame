import {useEffect,useRef,useState} from 'react';
import {readStageParticleBursts,stageParticleBurstsText,type StageEffectSettings} from '@world-studio/story-core';
import {arrangeBurstFragment} from './particle-burst-fragments';
import {BurstPatternFields,burstPatternForm,parseBurstPatternForm} from './BurstPatternFields';
import {BurstPatternInspect} from './BurstPatternInspect';
import {BurstPatternStyleSummary} from './BurstPatternStyleSummary';

export function ParticleBurstPatternComposer({table,base,onPreview,onCommit,onInspect}:{table:string;base:StageEffectSettings;onPreview:(v:Partial<StageEffectSettings>|null)=>void;onCommit:(table:string)=>void;onInspect:(index:number,at:number)=>void}){
 const [form,setForm]=useState(()=>burstPatternForm(2)),[armed,setArmed]=useState(false),rows=readStageParticleBursts(table)!,callbacks=useRef({onPreview});callbacks.current={onPreview};
 const result=arrangeBurstFragment(rows,base,rows.map((_,i)=>i),{name:'当前编辑片段',settings:{...base,particleBursts:table}},rows.map((_,i)=>i),{mode:'replace',scope:'all',start:rows[0]!.at,gap:400,spacing:'source',durationScale:1,interval:300,shiftAfter:false,repeat:parseBurstPatternForm(form)}),text=result.rows?stageParticleBurstsText(result.rows):'',changed=!!text&&text!==table,key=armed?(result.error?'invalid':changed?text:''):'';
 useEffect(()=>{setArmed(false);},[table]);
 useEffect(()=>{callbacks.current.onPreview(key?key==='invalid'?{}:{particleBursts:key}:null);},[key]);
 useEffect(()=>()=>callbacks.current.onPreview(null),[]);
 return <section className='burst-pattern-composer' aria-label='独立片段重复编排'><p>将当前整段作为第一轮，按规则重新展开整份片段。第一轮首发时刻保留；确认后每一批仍可独立编辑，整次编排可一次撤销。</p>
  <BurstPatternFields form={form} onChange={setForm} sourceCount={rows.length}/>
  {armed&&result.error&&<p role='alert'>{result.error}</p>}
  {armed&&result.rows&&<><section className='burst-fragment-review' aria-label='重复编排完整时间表'><strong>◷ {result.rows.length}/8次 · {form.rounds}轮</strong>{result.entries.map((e,i)=><div key={i}><b>第{i+1}次 · 第{e.round!+1}轮</b><span>{e.row.at}ms</span><small>{e.row.count}片 · 来源第{e.source!+1}次{e.row.enabled?'':' · 停用'}</small><BurstPatternStyleSummary row={e.row} base={base} index={i}/></div>)}</section><BurstPatternInspect entries={result.entries} onInspect={onInspect} label='重复试看轮次'/></>}
  <div className='particle-life-point-actions'>{!armed?<button type='button' onClick={()=>setArmed(true)}>生成重复草稿</button>:<><button type='button' disabled={!changed||!!result.error} onClick={()=>{setArmed(false);onPreview(null);onCommit(text);}}>确认重复编排</button><button type='button' onClick={()=>{setArmed(false);onPreview(null);}}>取消重复草稿</button></>}</div>
  {armed&&result.rows&&!changed&&<small>结果与当前片段一致，无需更新。</small>}
 </section>;
}
