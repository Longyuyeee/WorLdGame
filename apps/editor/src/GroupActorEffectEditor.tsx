import {useState} from "react";
import {STORY_MOTION_PHASES,type StoryMotionPhase} from "@world-studio/story-language";
import {CharacterMotionComposition} from "./CharacterMotionComposition";
import {MotionEditingViewContext,MotionViewScope,type MotionEditingView} from "./motion-editing-view";
import {CHARACTER_PHASE_LABELS} from "./character-motion-phases";
import {CHARACTER_FRAGMENT_PARTS,type CharacterFragmentPart} from "./character-fragment-selection";
import {characterFragmentEditingMotion,editCharacterMotionFragment} from "./character-motion-fragment-editing";
import {validateCharacterMotionFragment,type CharacterMotionFragment} from "./character-motion-fragments";
import {groupActorPhaseRule,groupActorRecipe,groupPerformanceRules,type CharacterGroupPerformance,type GroupActorEffect,type GroupPhaseRule} from "./character-group-performance";
import {motionParameters,type MotionPreset} from "./motion-presets";

export function GroupActorEffectEditor({slot,recipe,effect,presets,fragments,hasOverrides,stageView,onReactionPreview,onCandidatePreview,onChange,onSaveFragment}:{slot:string;recipe:CharacterGroupPerformance;effect:GroupActorEffect|undefined;presets:readonly MotionPreset[];fragments:readonly CharacterMotionFragment[];hasOverrides?:boolean;stageView?:MotionEditingView|undefined;onReactionPreview?:((index:number|null)=>void)|undefined;onCandidatePreview?:((effect:GroupActorEffect|null,adopt?:readonly StoryMotionPhase[],label?:string)=>void)|undefined;onChange:(effect:GroupActorEffect|undefined,adopt?:readonly StoryMotionPhase[])=>void;onSaveFragment:(fragment:CharacterMotionFragment)=>void}) {
  const [view,setView]=useState<"source"|"phase">("source"),[phase,setPhase]=useState<StoryMotionPhase>("reaction"),[adoptRules,setAdoptRules]=useState(true);
  const [tuneOpen,setTuneOpen]=useState(false);
  const [saving,setSaving]=useState(false),[name,setName]=useState(""),[notice,setNotice]=useState("");
  const own=groupActorRecipe(recipe,effect),rule=own.rules[phase],custom=effect?.rules?.[phase];
  const change=(next:GroupActorEffect|undefined,adopt?:readonly StoryMotionPhase[])=>{onChange(next && Object.keys(next).length?next:undefined,adopt);setNotice("");};
  const setRule=(next:GroupPhaseRule|undefined,adopt=false)=>{
    const rules={...effect?.rules};if(next)rules[phase]=next;else delete rules[phase];
    const {rules:_rules,...base}=effect ?? {};change({...base,...(Object.keys(rules).length?{rules}:{})},adopt?[phase]:undefined);
  };
  let fragment:CharacterMotionFragment|undefined,fragmentError="";
  try{fragment=groupActorPhaseRule(recipe,effect,phase).fragment;}catch(e){fragmentError=(e as Error).message;}
  const signature=effect?.source?JSON.stringify(motionParameters(effect.source)):"";
  const matched=effect?.source?presets.findIndex(p=>JSON.stringify(motionParameters(p.motion))===signature):-1;
  return <section className="group-actor-effects" aria-label={`${slot}独立效果编辑`}>
    <div className="group-actor-effect-summary"><strong>{effect?.source?`独立来源 · ${effect.sourceName ?? "自定义效果"}`:"整套来源跟随共同效果"}</strong><small>{Object.keys(effect?.rules ?? {}).length}个阶段独立取用 · 个人节奏另在时间轨道调整</small></div>
    <nav aria-label="个人效果编辑任务"><button type="button" aria-pressed={view==="source"} onClick={()=>setView("source")}>整套动作来源</button><button type="button" aria-pressed={view==="phase"} onClick={()=>setView("phase")}>阶段片段与参数</button></nav>
    {view==="source"?<>
      <label>此人使用的效果<select aria-label={`${slot}独立效果来源`} value={!effect?.source?"shared":matched>=0?String(matched):"snapshot"} onChange={e=>{
        if(e.target.value==="shared"){const {source:_source,sourceName:_name,...base}=effect ?? {};change(base);return;}
        const p=presets[Number(e.target.value)];if(!p)return;
        change(adoptRules?{source:p.motion,sourceName:p.name,rules:groupPerformanceRules(p.motion)}:{...effect,source:p.motion,sourceName:p.name},adoptRules?STORY_MOTION_PHASES:undefined);
      }}><option value="shared">跟随共同效果来源</option>{effect?.source && matched<0 && <option value="snapshot">当前独立来源 · {effect.sourceName ?? "自定义"}</option>}{presets.map((p,i)=><option key={`${p.name}:${i}`} value={i}>{p.name}</option>)}</select></label>
      <label className="group-actor-effect-check"><input type="checkbox" aria-label="更换个人来源时采用来源阶段规则" checked={adoptRules} onChange={e=>setAdoptRules(e.target.checked)}/>换来源时采用它的四阶段规则，并清除这人的阶段开关覆盖</label>
      <p>采用阶段规则会还原这人的阶段片段自定。个人速度、偏移和其他人物保持。关闭选项可只换整套来源，继续沿用阶段规则；已选片段仍优先于整套来源。</p>
      <button type="button" disabled={!effect && !hasOverrides} onClick={()=>change(undefined,STORY_MOTION_PHASES)}>此人的来源与阶段全部跟随共同设置</button>
      <button type="button" className="motion-next-task" onClick={()=>setView("phase")}>只改一个阶段，选择片段并调参 →</button>
    </>:<>
      <label>编辑哪个阶段<select aria-label={`${slot}独立效果阶段`} value={phase} onChange={e=>{setPhase(e.target.value as StoryMotionPhase);setSaving(false);setNotice("");}}>{STORY_MOTION_PHASES.map(p=><option key={p} value={p}>{CHARACTER_PHASE_LABELS[p]}</option>)}</select></label>
      <label>阶段参数来源<select aria-label={`${slot}阶段取用方式`} value={custom?"custom":"inherit"} onChange={e=>setRule(e.target.value==="inherit"?undefined:groupActorPhaseRule(recipe,effect,phase))}><option value="inherit">沿用这人的整套来源与共同阶段规则</option><option value="custom">为此人独立设置这个阶段</option></select></label>
      {!custom?<p>这个阶段目前沿用{effect?.source?"个人整套来源":"共同来源"}及共同规则。切换为独立设置后，可选片段、只取部分参数，或展开精调。</p>:<>
        <label>选择阶段片段<select aria-label={`${slot}独立阶段片段`} value={custom.fragment?"snapshot":"source"} onChange={e=>{
          const {fragment:_fragment,...base}=custom;
          if(e.target.value==="source"){setRule(base);return;}
          const incoming=fragments[Number(e.target.value)];if(incoming?.phase===phase)setRule({...custom,mode:"replace",fragment:incoming},true);
        }}><option value="source">使用整套来源中的这个阶段</option>{custom.fragment && <option value="snapshot">当前阶段快照 · {custom.fragment.name}</option>}{fragments.map((f,i)=>f.phase===phase?<option key={f.name} value={i}>{f.name}</option>:null)}</select></label>
        <label>从阶段来源取用什么<select aria-label={`${slot}独立阶段取用内容`} value={rule.content} onChange={e=>setRule({...custom,content:e.target.value as GroupPhaseRule["content"]})}><option value="all">全部阶段参数</option><option value="rhythm">仅节奏，保留此人原动作外观</option><option value="shape">仅动作外观，保留此人原节奏</option><option value="parts">自选参数维度</option></select></label>
        {rule.content==="parts" && <fieldset className="group-actor-effect-parts"><legend>只取用勾选参数</legend>{(Object.entries(CHARACTER_FRAGMENT_PARTS) as [CharacterFragmentPart,string][]).filter(([p])=>(phase!=="exit" || p!=="rotation") && (phase === "reaction" || !["envelope","poses"].includes(p))).map(([p,label])=><label key={p}><input type="checkbox" aria-label={`${slot}个人取用${label}`} checked={rule.parts.includes(p)} onChange={e=>setRule({...custom,parts:e.target.checked?[...rule.parts,p]:rule.parts.filter(v=>v!==p)})}/>{label}</label>)}</fieldset>}
        <p>选择片段会替换此阶段，保留其他阶段。片段作为个人快照保存，之后修改或删除片段库不会改变这次演出。</p>
        {fragment?<><details className="group-actor-effect-tune" onToggle={e=>{setTuneOpen(e.currentTarget.open);if(!e.currentTarget.open && tuneOpen)onReactionPreview?.(null);}}><summary>精调这个阶段的动作参数</summary><p>修改的是这人的阶段快照；效果来源参数先调整，再由时间轨道设置的速度和偏移生成最终演出。</p><MotionEditingViewContext.Provider value={tuneOpen?stageView ?? null:null}><MotionViewScope name={phase}><CharacterMotionComposition key={phase} onReactionPreview={onReactionPreview} onCandidatePreview={onCandidatePreview?(m,label)=>onCandidatePreview(m?{...effect,rules:{...effect?.rules,[phase]:{...custom,mode:"replace",fragment:editCharacterMotionFragment(fragment!,m)}}}:null,[phase],label):undefined} motion={characterFragmentEditingMotion(fragment)} onlyPhase={phase} onChange={m=>setRule({...custom,mode:"replace",fragment:editCharacterMotionFragment(fragment!,m)},true)}/></MotionViewScope></MotionEditingViewContext.Provider></details>
          <button type="button" disabled={!validateCharacterMotionFragment(fragment)} onClick={()=>{setName(`${CHARACTER_PHASE_LABELS[phase]}个人动作`);setSaving(true);}}>将此阶段来源另存为动作片段</button>
          {saving && <div className="group-actor-effect-save"><label>新片段名称<input aria-label="个人阶段新片段名称" maxLength={60} value={name} onChange={e=>setName(e.target.value)}/></label><button type="button" disabled={!name.trim() || fragments.some(f=>f.name===name.trim()) || !validateCharacterMotionFragment({...fragment,name:name.trim()})} onClick={()=>{try{onSaveFragment({...fragment!,name:name.trim()});setSaving(false);setNotice("已保存到动作片段库，其他人物可选用；本次演出仍需应用。");}catch(e){setNotice((e as Error).message);}}}>保存个人阶段动作片段</button><button type="button" onClick={()=>setSaving(false)}>取消另存</button>{fragments.some(f=>f.name===name.trim()) && <small>名称已使用，请换一个名称。</small>}</div>}
        </>:<p role="note">{fragmentError || "整套来源没有这一阶段。可先选择已有动作片段，或更换整套来源。"}</p>}
        <button type="button" onClick={()=>setRule(undefined)}>此阶段参数恢复跟随</button>
      </>}
    </>}
    {notice && <p role="status">{notice}</p>}
  </section>;
}
