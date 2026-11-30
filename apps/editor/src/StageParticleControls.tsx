import type {ParticleBurstAssets} from "./ParticleBurstExtrasFields";
import type {ParticleBurstStageBinding} from "./particle-burst-stage";
import {StageParticleSpaceControls} from "./StageParticleSpaceControls";
import {particleSpaceError} from "./stage-particle-space";
import type {StageParticleTargetPreview,StageParticleLifePreview,StageParticleBurstPreview} from "@world-studio/player-shell/stage-effects";
import type {StageEffectPreset} from "./stage-effect-authoring";
import type {StageEffectSettings,StageParticleTarget} from "@world-studio/story-core";
import {StageParticleLifeControls} from "./StageParticleLifeControls";
import {particleLifeErrors} from "./stage-particle-life";
import {StageParticleRotationControls} from "./StageParticleRotationControls";
import {StageParticleForceControls} from "./StageParticleForceControls";
import {StageParticleEmissionControls} from "./StageParticleEmissionControls";
import {particleEmissionError} from "./stage-particle-emission";
import {particleBehaviorErrors} from "./stage-particle-behavior";
import {useEffect,useRef,useState} from "react";
import {STAGE_PARTICLE_STARTERS} from "./stage-effect-authoring";
import {type StageEffectForm} from "./stage-effect-form";
const bounds={particleTravelDuration:[100,60000],particleDirection:[-180,180],particleDistance:[0,300],emitterX:[0,100],emitterY:[0,100],emitterWidth:[1,200],emitterHeight:[1,200],particleSizeMin:[10,300],particleSizeMax:[10,300],particleSpeedMin:[10,300],particleSpeedMax:[10,300],seed:[0,9999]} as const;
export function StageParticleControls({pendingDraft=false,assets,form,onChange,onPreviewRegion,onPreviewLife,showRegion,onShowRegion,targets=[],lifePresets=[],lifePreview,onLifePreview,canCompareLife,onTargetPreview,onPreviewEmission,onBurstSeek,burstPreview,onBurstPreview,onStageEdit,onSaveBurstFragment,onFragmentEditing}:{pendingDraft?:boolean;assets?:ParticleBurstAssets|undefined;onFragmentEditing?:((editing:boolean)=>void)|undefined;onSaveBurstFragment?:((preset:StageEffectPreset)=>void)|undefined;onStageEdit:(v:ParticleBurstStageBinding|null)=>void;burstPreview:StageParticleBurstPreview|null;onBurstPreview:(p:StageParticleBurstPreview|null)=>void;onPreviewEmission:(v:Partial<StageEffectSettings>|null)=>void;onBurstSeek:(at:number,phase?:number)=>void;onTargetPreview:(v:StageParticleTargetPreview|null)=>void;targets?:readonly StageParticleTarget[];lifePreview:StageParticleLifePreview|null;onLifePreview:(v:StageParticleLifePreview|null)=>void;canCompareLife:boolean;form:StageEffectForm;onChange:(f:StageEffectForm)=>void;onPreviewRegion:(v:Partial<StageEffectSettings>|null)=>void;onPreviewLife:(v:Partial<StageEffectSettings>|null)=>void;showRegion:boolean;onShowRegion:(v:boolean)=>void;lifePresets?:readonly StageEffectPreset[]}){
  const [page,setPage]=useState<"motion"|"emission"|"region"|"variation"|"rotation"|"forces"|"life">("motion"),custom=form.particleMotion==="custom";
  const lifeCallback=useRef(onLifePreview);lifeCallback.current=onLifePreview;
  useEffect(()=>{if(page!=="life"||!custom)lifeCallback.current(null);},[page,custom]);
  const field=(key:keyof typeof bounds,label:string,step=1)=>{const [min,max]=bounds[key];return <label key={key}>{label}<input type="number" aria-label={label} value={form[key]} min={min} max={max} step={step} onChange={e=>onChange({...form,[key]:e.target.value})}/></label>;};
  const valid=(key:keyof typeof bounds)=>{const n=form[key].trim()?Number(form[key]):NaN;return Number.isFinite(n)&&n>=bounds[key][0]&&n<=bounds[key][1];};
  const behaviorErrors=particleBehaviorErrors(form);
  const errors={life:Object.values(particleLifeErrors(form)).some(Boolean),emission:particleEmissionError(form),rotation:behaviorErrors.rotation,forces:behaviorErrors.sway||behaviorErrors.wind,motion:!["particleTravelDuration","particleDirection","particleDistance"].every(k=>valid(k as keyof typeof bounds)),region:particleSpaceError(form)||!["emitterX","emitterY","emitterWidth","emitterHeight"].every(k=>valid(k as keyof typeof bounds)),variation:!["particleSizeMin","particleSizeMax","particleSpeedMin","particleSpeedMax","seed"].every(k=>valid(k as keyof typeof bounds))||Number(form.particleSizeMin)>Number(form.particleSizeMax)||Number(form.particleSpeedMin)>Number(form.particleSpeedMax)||!Number.isInteger(Number(form.seed))};
  const pages=[["motion","运动"],["emission","发射"],["region","范围"],["variation","随机"],["life","生命"],["rotation","旋转"],["forces","风摆"]] as const;

  return <section className="stage-particle-controls" aria-label="粒子运动与发射控制">{(!custom||page==="motion")&&<><h3>让粒子按你的方式运动</h3><label className="effect-toggle"><input type="checkbox" aria-label="启用独立粒子运动" checked={custom} onChange={e=>onChange({...form,particleMotion:e.target.checked?"custom":"legacy"})}/>启用独立粒子运动</label><small>{custom?"移动用时决定粒子速度；“调节奏”只控制整层持续多久、何时淡入淡出。":"当前沿用旧版全屏运动，保持原来的画面。选择起点或打开独立运动后，可自定义发射与速度；停用时保留已填参数。"}</small>
    <details className="particle-starter-picker" open={!custom}><summary>选一个运动起点，继续调整</summary><div className="particle-motion-starters">{STAGE_PARTICLE_STARTERS.map((p,i)=><button type="button" key={p.name} aria-label={`粒子起点：${p.name}`} onClick={()=>{onChange({...form,particleMotion:"custom",...Object.fromEntries(Object.entries(p.settings).map(([k,v])=>[k,String(v)]))});setPage("motion");}}><span style={{color:["#8870cf","#428ca3","#be6f98","#a48739","#d47f52","#687fc4"][i]}}>{p.icon}</span>{p.name}</button>)}</div><small>起点只设置运动、发射和随机范围，保留图片、颜色、密度、基础大小与整层节奏。</small></details></>}
    {custom&&<><nav className="particle-control-tabs particle-control-tabs--seven" aria-label="粒子控制分类">{pages.map(([id,label])=><button type="button" key={id} aria-label={`粒子${label}`} disabled={pendingDraft} aria-pressed={page===id} onClick={()=>setPage(id)}>{label}{errors[id]?" ·!":""}</button>)}</nav>
      <label className="particle-control-mobile">粒子控制<select aria-label="选择粒子控制分类" disabled={pendingDraft} value={page} onChange={e=>setPage(e.target.value as typeof page)}>{pages.map(([id,label])=><option value={id} key={id}>{label}{errors[id]?" · 需修正":""}</option>)}</select></label>
      {page==="life"&&<StageParticleLifeControls lifePreview={lifePreview} onLifePreview={onLifePreview} canCompareLife={canCompareLife} form={form} onChange={onChange} onPreview={onPreviewLife} presets={lifePresets}/>}
      {page==="emission"&&<StageParticleEmissionControls onSaveBurstFragment={onSaveBurstFragment} onFragmentEditing={onFragmentEditing} pendingDraft={pendingDraft} assets={assets} onStageEdit={onStageEdit} burstPreview={burstPreview} onBurstPreview={onBurstPreview} form={form} onChange={onChange} onPreview={onPreviewEmission} onSeek={onBurstSeek} presets={lifePresets}/>}
      {page==="motion"&&<><h4>方向、速度与移动距离</h4><div className="effect-values">{field("particleTravelDuration","粒子移动用时毫秒",100)}{field("particleDirection","粒子方向角度",1)}{field("particleDistance","粒子移动距离百分比",1)}</div><p>0°向下，90°向右，−90°向左，180°向上。移动距离以舞台高度为100%；距离为0时保留散点淡入淡出。</p><small>每个粒子从发射范围内出生，按指定方向行进。移动用时越短越快，速度随机范围以这个用时为基准；到“发射”选择持续补发或单次爆发。</small></>}
      {page==="region"&&<StageParticleSpaceControls form={form} targets={targets} onChange={onChange} onPreview={onPreviewRegion} showRegion={showRegion} onShowRegion={onShowRegion} onTargetPreview={onTargetPreview}/>}
      {page==="variation"&&<><h4>让每一片都有差异</h4><div className="effect-values">{field("particleSizeMin","粒子最小大小百分比")}{field("particleSizeMax","粒子最大大小百分比")}{field("particleSpeedMin","粒子最低速度百分比")}{field("particleSpeedMax","粒子最高速度百分比")}{field("seed","粒子布局种子")}</div><small>100%为基础大小和基础速度。最小值不超过最大值；设成相同数值可统一大小或速度。相同种子会复现同一组分布，不影响游戏随机数。</small></>}
      {page==="rotation"&&<StageParticleRotationControls form={form} onChange={onChange}/>}
      {page==="forces"&&<StageParticleForceControls form={form} onChange={onChange}/>}
      {Object.values(errors).some(Boolean)&&<p role="alert">请修正标有“!”的粒子分类；大小、速度、旋转和自转的最小值不能大于最大值，种子、发射数量与上限需为整数。</p>}
    </>}
  </section>;
}
