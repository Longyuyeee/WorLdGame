import { useLayoutEffect, useRef } from "react";
import { WEB_LAYOUT_MOTION_PHASE_LABELS, type WebReadingObjectPreset } from "@world-studio/project-domain";
import type { ChoiceCombinationInspection } from "./choice-combination-file";

const phases = { ...WEB_LAYOUT_MOTION_PHASE_LABELS, click:"确认" };

function contents(preset: WebReadingObjectPreset) {
  const { appearance, typography, number, choiceButtonStateMotion } = preset.object;
  return [
    ...(appearance || typography ? ["外观与文字装饰"] : []),
    ...(number ? ["编号排版"] : []),
    ...Object.entries(preset.choiceStages ?? {}).map(([phase,cue])=>`${phases[phase as keyof typeof phases]}动效${cue===null?"（关闭）":""}`),
    ...(choiceButtonStateMotion ? ["按钮状态与响应规则"] : []),
  ].join("、");
}

export function ChoiceCombinationImportReview({ inspection, replacements, enabled, onReplace, onConfirm, onCancel }: {
  inspection: ChoiceCombinationInspection;
  replacements: ReadonlyMap<string,string>;
  enabled: boolean;
  onReplace: (id:string, target:string)=>void;
  onConfirm: ()=>void;
  onCancel: ()=>void;
}) {
  const title=useRef<HTMLElement>(null);
  useLayoutEffect(()=>{title.current?.focus();},[]);
  const matched=inspection.references.filter(row=>row.match).length;
  const selected=inspection.references.filter(row=>!row.match && replacements.has(row.id)).length;
  const remaining=inspection.references.length-matched-selected;
  return <section className="choice-combination-import-review" aria-label="选项组合导入检查">
    <strong tabIndex={-1} ref={title}>导入前检查</strong>
    <ul aria-label="文件中的组合">{inspection.presets.map(preset=><li key={preset.id}>
      <strong>{preset.target==="choice"?"按钮":"编号"} · {preset.name}</strong><small>{contents(preset)}</small>
    </li>)}</ul>
    {inspection.references.length>0 ? <>
      <p aria-live="polite">指纹已匹配 {matched} 项 · 已选替代 {selected} 项 · 待对应 {remaining} 项</p>
      <ul aria-label="组合素材对应">{inspection.references.map(row=><li key={row.id}>
        <strong>{row.name} · {row.kind==="image"?"图片":"字体"}</strong>
        {row.match ? <small>已匹配 · {row.match.name}</small> : <label>替代素材<select aria-label={`替代素材：${row.name}`} value={replacements.get(row.id)??""} disabled={!inspection.alternatives[row.kind].length} onChange={event=>onReplace(row.id,event.target.value)}>
          <option value="">{inspection.alternatives[row.kind].length?"选择同类型工程素材":"请先在素材库导入同类型素材"}</option>
          {inspection.alternatives[row.kind].map(asset=><option key={asset.id} value={asset.id}>{asset.name}</option>)}
        </select></label>}
      </li>)}</ul>
    </> : <p>此组合包无需对应素材。</p>}
    <div className="reading-reuse-preview-actions">
      <button type="button" onClick={onCancel}>取消本次导入</button>
      <button type="button" disabled={!enabled || remaining>0} onClick={onConfirm}>加入样式库草稿</button>
    </div>
  </section>;
}
