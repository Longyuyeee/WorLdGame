import {ParticleBurstPatternComposer} from './ParticleBurstPatternComposer';
import {useEffect,useRef,useState} from 'react';
import {stageEffectTextureIds,type StageEffectSettings} from '@world-studio/story-core';
import type {StageParticleBurstPreview} from '@world-studio/player-shell/stage-effects';
import type {ParticleBurstStageBinding} from './particle-burst-stage';
import type {ParticleBurstAssets} from './ParticleBurstExtrasFields';
import type {StageEffectPreset} from './stage-effect-authoring';
import {stageEffectForm} from './stage-effect-form';
import {ParticleBurstSequenceControls} from './ParticleBurstSequenceControls';
import {burstFragmentRows} from './particle-burst-fragments';
import {stageParticleBurstsText} from '@world-studio/story-core';
import {editBurstFragment,burstFragmentEditingChanges,burstFragmentEditingDirty,burstFragmentEditingPreset,burstFragmentEditingPreview,type BurstFragmentEditing} from './particle-burst-fragment-editing';

export interface BurstFragmentPreviewBinding {
 burstPreview:StageParticleBurstPreview|null;
 onBurstPreview:(v:StageParticleBurstPreview|null)=>void;
 onStageEdit:(v:ParticleBurstStageBinding|null)=>void;
 onSeek:(at:number,phase?:number)=>void;
}
export function ParticleBurstFragmentEditor({state,base,presets,assets,binding,onChange,onPreview,onSave,onUse,onClose,onDiscard}:{
 state:BurstFragmentEditing;base:StageEffectSettings;presets:readonly StageEffectPreset[];assets?:ParticleBurstAssets|undefined;binding:BurstFragmentPreviewBinding;
 onChange:(s:BurstFragmentEditing)=>void;onPreview:(v:Partial<StageEffectSettings>|null)=>void;
 onSave?:((p:StageEffectPreset,copy:boolean)=>void)|undefined;onUse:(p:StageEffectPreset)=>void;onClose:()=>void;onDiscard:()=>void;
}){
 const [task,setTask]=useState<'parameters'|'compare'|'pattern'>('parameters'),[view,setView]=useState<'edited'|'original'>('edited'),[copyName,setCopyName]=useState(state.original.name.slice(0,55)+' · 副本'),[notice,setNotice]=useState(''),[gesture,setGesture]=useState<Partial<StageEffectSettings>|null>(null),[busy,setBusy]=useState(false);
 const callbacks=useRef({onPreview,binding});callbacks.current={onPreview,binding};
 const originalTable=stageParticleBurstsText(burstFragmentRows(state.original)),previewTable=view==='original'?originalTable:state.table,settings=burstFragmentEditingPreview(base,previewTable),dirty=burstFragmentEditingDirty(state),changes=burstFragmentEditingChanges(state,base);
 let edited:StageEffectPreset|null=null,invalid='';try{edited=burstFragmentEditingPreset(state);}catch(e){invalid=(e as Error).message;}
 const missing=assets?stageEffectTextureIds({...burstFragmentEditingPreview(base,state.table),...gesture}).filter(id=>!assets.project.assets.assets.some(a=>(a.assetId??a.id)===id&&(!a.source||String((a.source as Record<string,unknown>).mimeType).startsWith('image/')))):[],blocked=!!gesture||busy||missing.length>0||!edited;
 useEffect(()=>{callbacks.current.onPreview({...settings,...(view==='edited'?gesture:null)});},[JSON.stringify(settings),JSON.stringify(gesture),view]);
 useEffect(()=>()=>{callbacks.current.onPreview(null);callbacks.current.binding.onStageEdit(null);callbacks.current.binding.onBurstPreview(null);},[]);
 const stop=()=>{binding.onStageEdit(null);binding.onBurstPreview(null);},selectView=(next:'edited'|'original')=>{stop();setView(next);},save=(copy:boolean)=>{try{const p=burstFragmentEditingPreset(state,copy?copyName:state.original.name);if(copy&&presets.some(a=>a.name===p.name))throw Error('副本名称已存在，请换一个名称；更新原版本请使用“更新库中片段”。');onSave?.(p,copy);setNotice(copy?'已另存副本，当前剧情保持。':'已更新片段库，当前剧情保持。');}catch(e){setNotice((e as Error).message);}};
 return <section className='burst-fragment-editor' aria-label='独立编辑爆发片段'>
  <header><span>✦ 片段库独立编辑</span><h3>{state.original.name}</h3><small>{dirty?'有未保存的片段修改':'与库中版本一致'} · 当前剧情时间表保持</small></header>
  <p>在当前舞台上调好这一段，再更新片段库、另存或用于本次复用。未自定的组继承当前整层；预览暂不使用整层延迟与淡入出。</p>
  <nav className='particle-force-tabs burst-fragment-editor-tabs' aria-label='独立片段编辑任务'><button type='button' disabled={!!gesture} aria-pressed={task==='parameters'} onClick={()=>setTask('parameters')}>修改片段参数</button><button type='button' disabled={!!gesture} aria-pressed={task==='pattern'} onClick={()=>{stop();setView('edited');setTask('pattern');}}>重复与渐变</button><button type='button' disabled={!!gesture} aria-pressed={task==='compare'} onClick={()=>setTask('compare')}>查看片段更改 · {changes.length}项</button></nav>
  <div className='burst-fragment-preview-switch' aria-label='片段原版对比'><button type='button' disabled={!!gesture} aria-pressed={view==='original'} onClick={()=>selectView('original')}>试看库中原片段</button><button type='button' disabled={!!gesture} aria-pressed={view==='edited'} onClick={()=>selectView('edited')}>试看编辑后片段</button></div>
  {view==='original'&&<p role='status'>正在查看库中原版。切回编辑后片段继续调参；已有编辑保持。</p>}
  <div className='particle-life-point-actions'><button type='button' disabled={!!gesture||!state.past.length} onClick={()=>{stop();setView('edited');onChange({...state,past:state.past.slice(0,-1),table:state.past.at(-1)!,future:[state.table,...state.future]});}}>撤销片段编辑</button><button type='button' disabled={!!gesture||!state.future.length} onClick={()=>{stop();setView('edited');onChange({...state,past:[...state.past,state.table],table:state.future[0]!,future:state.future.slice(1)});}}>重做片段编辑</button></div>
  {task==='pattern'&&view==='edited'&&<ParticleBurstPatternComposer table={state.table} base={burstFragmentEditingPreview(base,state.table)} onPreview={setGesture} onCommit={table=>{stop();setNotice('已展开为独立批次，可继续调参并一次撤销。');onChange(editBurstFragment(state,table));}} onInspect={(index,at)=>{binding.onBurstPreview({stage:index,isolate:false,playing:false,speed:1});binding.onSeek(at);}}/>}
  {task==='parameters'&&view==='edited'?<ParticleBurstSequenceControls allowFragmentEdit={false} assets={assets?{...assets,onBusyChange:v=>{setBusy(v);assets.onBusyChange?.(v);}}:undefined} form={stageEffectForm(burstFragmentEditingPreview(base,state.table))} presets={presets} onChange={f=>{setNotice('');onChange(editBurstFragment(state,f.particleBursts!));}} onPreview={setGesture} onSeek={binding.onSeek} burstPreview={binding.burstPreview} onBurstPreview={binding.onBurstPreview} onStageEdit={binding.onStageEdit}/>:task==='compare'?<section className='burst-fragment-changes' aria-label='爆发片段修改摘要'>{changes.length?changes.map((c,i)=><div key={i}><strong>{c.label}</strong><span><b>库中</b>{c.before}</span><span><b>编辑后</b>{c.after}</span></div>):<p>尚无参数变化。</p>}<button type='button' disabled={busy||!dirty} onClick={()=>{stop();setView('edited');onChange(editBurstFragment(state,originalTable));}}>还原库中片段参数</button></section>:null}
  {missing.length>0&&<p role='alert'>保留图片缺失或不是图片：{missing.join('、')}。请先修正再保存或复用。</p>}
  {invalid&&<p role='alert'>{invalid}</p>}
  <details className='burst-fragment-save-options'><summary>更新片段库或另存副本</summary><button type='button' disabled={!onSave||blocked||!dirty} onClick={()=>save(false)}>更新库中片段</button><label>副本名称<input aria-label='爆发片段副本名称' value={copyName} maxLength={60} onChange={e=>{setCopyName(e.target.value);setNotice('');}}/></label><button type='button' disabled={!onSave||blocked||!copyName.trim()} onClick={()=>save(true)}>另存爆发片段副本</button><small>更新只改变此名称的库中版本，已使用的剧情保持；另存要求新名称。</small></details>
  {notice&&<p role='status'>{notice}</p>}
  <div className='burst-fragment-editor-actions'><button type='button' disabled={blocked} onClick={()=>{if(edited)onUse(edited);}}>将编辑结果用于本次复用</button><button type='button' disabled={busy||!!gesture} onClick={onClose}>返回复用并保留编辑</button><button type='button' disabled={busy} onClick={onDiscard}>放弃片段编辑并返回</button></div>
  <small>本次复用只把结果设为来源，仍需选择安排方式并确认；片段草稿保留在当前复用工作区；离开该工作区或关闭窗口前，请保存需要保留的编辑。</small>
 </section>;
}
