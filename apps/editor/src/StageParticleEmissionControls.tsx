import type {ParticleBurstAssets} from "./ParticleBurstExtrasFields";
import type {ParticleBurstStageBinding} from "./particle-burst-stage";
import type {StageParticleBurstPreview} from "@world-studio/player-shell/stage-effects";
import {DEFAULT_STAGE_PARTICLE_BURSTS,STAGE_PARTICLE_EMISSION_BOUNDS,stageEffectLength,type StageEffectSettings,type StageParticleSettings} from "@world-studio/story-core";
import {ParticleBehaviorStarter} from "./ParticleBehaviorFields";
import {parseStageEffectForm,type StageEffectForm} from "./stage-effect-form";
import {PARTICLE_EMISSION_STARTERS,particleEmissionLabel} from "./stage-particle-emission";
import {ParticleBurstSequenceControls} from "./ParticleBurstSequenceControls";
import type {StageEffectPreset} from "./stage-effect-authoring";

export function StageParticleEmissionControls({pendingDraft=false,assets,form,onChange,onPreview,onSeek,presets,burstPreview,onBurstPreview,onStageEdit,onSaveBurstFragment,onFragmentEditing}:{pendingDraft?:boolean;assets?:ParticleBurstAssets|undefined;onFragmentEditing?:((editing:boolean)=>void)|undefined;onSaveBurstFragment?:((preset:StageEffectPreset)=>void)|undefined;onStageEdit:(v:ParticleBurstStageBinding|null)=>void;burstPreview:StageParticleBurstPreview|null;onBurstPreview:(p:StageParticleBurstPreview|null)=>void;form:StageEffectForm;onChange:(f:StageEffectForm)=>void;onPreview:(v:Partial<StageEffectSettings>|null)=>void;onSeek:(at:number,phase?:number)=>void;presets:readonly StageEffectPreset[]}){
  const mode=form.particleEmission??"legacy",value=parseStageEffectForm(form);
  const field=(key:keyof typeof STAGE_PARTICLE_EMISSION_BOUNDS,label:string,step=1)=><label>{label}<input type="number" aria-label={label} disabled={pendingDraft} value={form[key]} min={STAGE_PARTICLE_EMISSION_BOUNDS[key][0]} max={STAGE_PARTICLE_EMISSION_BOUNDS[key][1]} step={step} onChange={e=>onChange({...form,[key]:e.target.value})}/></label>;
  return <section className="particle-emission-panel" aria-label="粒子发射节奏">
    <fieldset className="particle-emission-selectors particle-pending-fields" disabled={pendingDraft}><label>发射方式<select aria-label="粒子发射方式" value={mode} onChange={e=>onChange({...form,particleEmission:e.target.value as NonNullable<StageParticleSettings["particleEmission"]>,...(e.target.value==="sequence"&&!form.particleBursts?{particleBursts:DEFAULT_STAGE_PARTICLE_BURSTS}:{})})}><option value="legacy">原有循环分布</option><option value="continuous">持续发射</option><option value="burst">单次爆发</option><option value="sequence">多次爆发 · 编排时间表</option></select></label><label>从起点调整<ParticleBehaviorStarter label="粒子发射起点" form={form} onChange={onChange} starters={PARTICLE_EMISSION_STARTERS}/></label></fieldset>
    {mode==="legacy"?<p>沿用原有密度和循环分布。切换发射方式后可控制出生节奏；切回来会保留已调的发射参数。</p>:mode==="sequence"?<><ParticleBurstSequenceControls onSaveBurstFragment={onSaveBurstFragment} onFragmentEditing={onFragmentEditing} assets={assets} onStageEdit={onStageEdit} burstPreview={burstPreview} onBurstPreview={onBurstPreview} form={form} onChange={onChange} onPreview={onPreview} onSeek={onSeek} presets={presets}/><div className="effect-values">{field("particleMaxAlive","同时在场粒子上限")}</div><small>达到上限时后续爆发替换最早的粒子；每层最多120片。时间表独立保留，切换单次或持续发射不会删除它。</small></>:mode==="burst"?<><div className="effect-values">{field("particleBurstCount","单次爆发粒子数量")}</div><p>延迟后同时发射这一批，按“运动”中的移动用时和随机速度自然结束；单次爆发不会循环补发。需要多次触发时可切换“多次爆发”编排。</p></>:<>
      <div className="effect-values">{field("particleRate","每秒发射粒子数量",.1)}{field("particleMaxAlive","同时在场粒子上限")}</div>
      <label className="effect-toggle"><input type="checkbox" aria-label="粒子开始时预热" checked={form.particlePrewarm??false} onChange={e=>onChange({...form,particlePrewarm:e.target.checked})}/>开始时已有粒子，呈现稳定分布</label>
      <label className="effect-toggle"><input type="checkbox" aria-label="循环持续发射" checked={form.loop} onChange={e=>onChange({...form,loop:e.target.checked})}/>持续发射，直到后续剧情停止或替换</label>
      {!form.loop&&<><label>发射持续毫秒<input type="number" aria-label="粒子发射持续毫秒" min={100} max={30000} step={100} value={form.duration} onChange={e=>onChange({...form,duration:e.target.value})}/></label><label>发射时间结束后<select aria-label="粒子发射结束方式" value={form.particleEnd} onChange={e=>onChange({...form,particleEnd:e.target.value as NonNullable<StageParticleSettings["particleEnd"]>})}><option value="drain">停止新增，让剩余粒子飘完</option><option value="cut">按整层淡出一起结束</option></select></label></>}
      <small>到达在场上限时，新粒子替换最早一片；提高上限或降低频率可避免提前替换。每层最多120片。</small>
    </>}
    {mode!=="legacy"&&value&&<p className="particle-emission-readout">{particleEmissionLabel(value)}<br/>含延迟的试播最多 {(stageEffectLength(value)/1000).toFixed(1)} 秒；可拖动时间取样查看。</p>}
    {mode!=="legacy"&&<small>出现延迟和整层淡入淡出在“调节奏”中调整。自然飘完会为最慢粒子预留尾段；后续剧情的停止或替换仍按同层衔接方式执行。</small>}
  </section>;
}
