import { useEffect, useRef, useState } from "react";
import { WEB_LAYOUT_MOTION_PHASE_LABELS, type WebChoiceOptionMotion, type WebChoiceOptionMotionPhase, type WebLayoutComponentMotion, type WebLayoutMotionCue, type WebPlayerSkin } from "@world-studio/project-domain";
import { BUILTIN_MOTION_BUNDLES } from "./layout-motion-bundles";
import { BUILTIN_MOTION_PRESETS, visualMotionCue } from "./layout-motion-presets";

type Phase = WebChoiceOptionMotionPhase;
type Patch = WebChoiceOptionMotion["phases"];
const labels = { ...WEB_LAYOUT_MOTION_PHASE_LABELS, click: "确认" };

export function ChoiceOptionMotionPresetPanel({ skin, allowed, effective, valid, previewing, onPreview, onReturn, onApply, onSave }: {
  skin: WebPlayerSkin; allowed: readonly Phase[]; effective: WebLayoutComponentMotion; valid: boolean; previewing: boolean;
  onPreview: (patch: Patch, phase: Phase) => void; onReturn: () => void;
  onApply: (patch: Patch, phase: Phase) => void; onSave: (name: string, phases: readonly Phase[]) => void;
}) {
  const [choices, setChoices] = useState<Partial<Record<Phase, string>>>({});
  const [bundleId, setBundleId] = useState("");
  const [name, setName] = useState("");
  const [savePhases, setSavePhases] = useState<readonly Phase[]>(allowed);
  const previewButton = useRef<HTMLButtonElement>(null);
  const bundleSelect = useRef<HTMLSelectElement>(null);
  useEffect(()=>{
    const frame=requestAnimationFrame(()=>bundleSelect.current?.focus());
    return ()=>cancelAnimationFrame(frame);
  },[]);
  const bundles = [...(skin.motionBundles ?? []), ...BUILTIN_MOTION_BUNDLES].filter(bundle=>allowed.some(phase=>bundle.motion[phase]));
  const bundle = bundles.find(row=>row.id===bundleId);
  const presets = [...(skin.motionPresets ?? []), ...BUILTIN_MOTION_PRESETS];
  const sources = (phase: Phase) => [
    ...presets.filter(row=>row.phase===phase).map(row=>({ id: `preset:${row.id}`, name: row.name, cue: row.cue })),
    ...bundles.flatMap(row=>row.motion[phase] ? [{ id: `bundle:${row.id}`, name: `${row.name} · 组合`, cue: row.motion[phase]! }] : []),
  ];
  const patch: Partial<Record<Phase, WebLayoutMotionCue | null>> = {};
  for (const phase of allowed) {
    const choice = choices[phase];
    const cue = sources(phase).find(row=>row.id===choice)?.cue;
    if (choice === "off") patch[phase] = null;
    else if (cue) patch[phase] = visualMotionCue(cue);
  }
  const firstPhase = allowed.find(phase=>Object.hasOwn(patch,phase));
  const saveable = savePhases.filter(phase=>allowed.includes(phase) && effective[phase]);
  return <section className="choice-option-inheritance" aria-label="本项演出预设">
    <label>演出组合<select ref={bundleSelect} aria-label="本项演出组合来源" value={bundleId} onChange={event=>{
      const id=event.target.value;
      onReturn();setBundleId(id);
      const next=bundles.find(row=>row.id===id);
      setChoices(next?Object.fromEntries(allowed.filter(phase=>next.motion[phase]).map(phase=>[phase,`bundle:${next.id}`])):{});
    }}><option value="">逐阶段选择</option>{bundles.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
    <div role="group" aria-label="本项演出阶段取用范围">{allowed.map(phase=><label key={phase}>{labels[phase]}<select aria-label={`本项${labels[phase]}预设`} value={choices[phase] ?? ""} onChange={event=>{
      onReturn();setBundleId("");setChoices({ ...choices, [phase]:event.target.value });
    }}><option value="">保留当前阶段</option><option value="off">关闭本项此阶段</option>{sources(phase).map(row=><option key={row.id} value={row.id}>{row.name}</option>)}</select></label>)}</div>
    <small>{bundle ? "已填入组合提供的阶段。" : "每个阶段可独立保留、替换或关闭。"}试看后可切换阶段，采用才写入本项草稿。</small>
    <div className="reading-reuse-preview-actions">
      <button ref={previewButton} type="button" disabled={!valid || !firstPhase} onClick={()=>firstPhase&&onPreview(patch,firstPhase)}>静音试看本项演出预设</button>
      {previewing && <button type="button" onClick={()=>{onReturn();previewButton.current?.focus({preventScroll:true});}}>返回本项当前演出</button>}
      <button type="button" disabled={!valid || !firstPhase} onClick={()=>firstPhase&&onApply(patch,firstPhase)}>取用到本项演出草稿</button>
    </div>
    <details><summary>将本项阶段存为演出组合</summary>
      <label>组合名称<input aria-label="本项演出组合名称" maxLength={60} value={name} onChange={event=>setName(event.target.value)}/></label>
      <div role="group" aria-label="本项组合保存阶段">{allowed.map(phase=><label key={phase}><input type="checkbox" aria-label={`保存本项${labels[phase]}阶段`} disabled={!effective[phase]} checked={saveable.includes(phase)} onChange={event=>setSavePhases(event.target.checked?[...savePhases,phase]:savePhases.filter(row=>row!==phase))}/>{labels[phase]}</label>)}</div>
      <button type="button" disabled={!valid || !name.trim() || !saveable.length} onClick={()=>onSave(name,saveable)}>保存本项为工程演出组合</button>
    </details>
  </section>;
}
