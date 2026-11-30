import {useState} from 'react';
import {readStageParticleBursts,stageParticleBurstLifeSettings,stageParticleBurstTexture,type StageEffectSettings,type StageParticleLifePart} from '@world-studio/story-core';
import {StageParticleLifeControls} from './StageParticleLifeControls';
import {PARTICLE_LIFE_PARTS} from './stage-particle-life';
import {PARTICLE_SWAY_STARTERS} from './stage-particle-behavior';
import type {StageEffectForm} from './stage-effect-form';
import type {StageEffectPreset} from './stage-effect-authoring';
import type {ParticleBurstExtrasForm} from './particle-burst-extras';
import {burstLifeGroupFromForm,burstLifeGroupToForm,burstLifePatchForm,inheritedBurstLife,type BurstLifeDraft,type BurstLifeGesture,type BurstSwayForm} from './particle-burst-life';
export function ParticleBurstLifeFields({form,value,sway,inheritedSway,extras,presets,locked,colorBlocked,onUnblockColor,onChange,onSway,onRotation,onGesture,onPhase}:{form:StageEffectForm;value:BurstLifeDraft;sway:BurstSwayForm;inheritedSway:BurstSwayForm;extras:ParticleBurstExtrasForm;presets:readonly StageEffectPreset[];locked:boolean;colorBlocked:boolean;onUnblockColor:()=>void;onChange:(v:BurstLifeDraft)=>void;onSway:(v:BurstSwayForm)=>void;onRotation:(enabled:boolean)=>void;onGesture:(v:BurstLifeGesture|null)=>void;onPhase:(phase:number)=>void}){
 const [part,setPart]=useState<StageParticleLifePart>('size'),f=PARTICLE_LIFE_PARTS[part],inherited=inheritedBurstLife(form,part),group=value[part]??inherited,effective=group.override?group:inherited;
 const texture=stageParticleBurstTexture(form,extras as unknown as Parameters<typeof stageParticleBurstTexture>[1]),{textureAssetId:_,...rest}=form;
 const virtual=burstLifeGroupToForm({...rest,...(texture?{textureAssetId:texture}:{}),particleRotationEnabled:extras.rotationOverride?extras.rotationEnabled:form.particleRotationEnabled??false},group,part);
 const sourcePresets=presets.flatMap(p=>{const rows=readStageParticleBursts(p.settings.particleBursts);return rows?.length?rows.map((r,i)=>({name:`${p.name} · 第${i+1}次`,settings:{...p.settings,...stageParticleBurstLifeSettings(p.settings,r.life)}})): [p];});
 const update=(next:StageEffectForm)=>{onChange({...value,[part]:burstLifeGroupFromForm(next,part)});if(next.particleRotationEnabled!==virtual.particleRotationEnabled)onRotation(!!next.particleRotationEnabled);};
 const preview=(patch:Partial<StageEffectSettings>|null)=>onGesture(patch?{life:{...value,[part]:burstLifeGroupFromForm(burstLifePatchForm(virtual,patch),part)},invalid:!Object.keys(patch).length}:null);
 const actualSway=sway.override?sway:inheritedSway;
 return <section aria-label='本次爆发生命与摆动'>
 <p>仅编辑当前爆发。五项生命变化分别继承或自定；调整曲线会开启本项自定，关闭后保留参数。</p>
 <StageParticleLifeControls form={virtual} onChange={update} onPreview={preview} presets={sourcePresets} lifePreview={null} onLifePreview={v=>{if(v&&!v.playing)onPhase(v.phase);}} canCompareLife={false} selectedPart={part} onSelectPart={setPart} embedded locked={locked} header={<>
 <label className='effect-toggle'><input type='checkbox' aria-label={`自定本次${f.label}生命变化`} checked={group.override} disabled={locked} onChange={e=>onChange({...value,[part]:{...group,override:e.target.checked}})}/>自定本次{f.label}生命变化</label>
 <p className='particle-emission-readout'>当前生效：{group.override?'本次自定':'继承整层'} · {f.label}{effective.enabled?'变化已启用':'变化未启用'} · {effective.mode==='multi'?'多点分段':'三点基础'}。{!group.override?'下方为保留参数。':''}</p>
 {part==='color'&&colorBlocked&&<p role='status'>本次固定颜色正在替换生命颜色。<button type='button' disabled={locked} onClick={onUnblockColor}>停用本次固定颜色，保留色值</button></p>}
 {part==='spin'&&<small>此处曲线替代这一批的简单自转速度；关闭本次生命自转变化后，使用本次／整层的自转范围。</small>}
 </>}/>
 <small>选择曲线节点可定位本批的真实时间；按本批最短寿命取样，随机寿命可能处于更早阶段，100%查看结束前一刻。用上方“循环试看本次爆发”观察完整变化。</small>
 <button type='button' disabled={locked||!Object.values(value).some(g=>g.override)} onClick={()=>onChange(Object.fromEntries(Object.entries(value).map(([key,g])=>[key,{...g,override:false}])))}>五项生命变化恢复继承，保留曲线</button>
 <details className='particle-burst-look'><summary>↔ 摆动 · {sway.override?'本次自定':'继承整层'} · {actualSway.enabled?`${actualSway.amplitude}% / ${actualSway.period}ms`:'无摆动'}</summary>
 <label>摆动起点<select aria-label='本次爆发摆动起点' value='' disabled={locked} onChange={e=>{const p=PARTICLE_SWAY_STARTERS.find(p=>p.name===e.target.value);if(p)onSway({override:true,enabled:p.settings.particleSwayEnabled??true,amplitude:String(p.settings.particleSwayAmplitude),period:String(p.settings.particleSwayPeriod)});}}><option value=''>选择后继续调整</option>{PARTICLE_SWAY_STARTERS.map(p=><option key={p.name}>{p.name}</option>)}</select></label>
 <label className='effect-toggle'><input type='checkbox' aria-label='自定本次爆发摆动' checked={sway.override} disabled={locked} onChange={e=>onSway({...sway,override:e.target.checked})}/>自定本次爆发摆动</label>
 <label className='effect-toggle'><input type='checkbox' aria-label='启用本次爆发摆动' checked={sway.enabled} disabled={locked} onChange={e=>onSway({...sway,enabled:e.target.checked})}/>启用本次爆发摆动</label>
 <div className='effect-values'><label>摆动幅度（舞台高度%）<input type='number' aria-label='本次摆动幅度百分比' min={0} max={50} step={.1} disabled={locked} value={sway.amplitude} onChange={e=>onSway({...sway,amplitude:e.target.value})}/></label><label>摆动周期毫秒<input type='number' aria-label='本次摆动周期毫秒' min={200} max={30000} step={100} disabled={locked} value={sway.period} onChange={e=>onSway({...sway,period:e.target.value})}/></label></div>
 <small>沿本批运动方向的侧向摆动，独立于风力和自转；出生时不偏离发射点。关闭自定恢复整层，关闭启用可明确让这一批不摆动。</small>
 </details></section>;
}
