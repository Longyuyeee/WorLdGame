import { WEB_READING_STYLE_PART_LABELS, webReadingStylePartApplies, type WebReadingStyleSelection, type WebReadingStylePart, type WebReadingObjectTarget, type WebLayoutVisualState } from "@world-studio/project-domain";
import { LAYOUT_STATE_LABELS } from "./LayoutComponentStyleSettings";
export function ReadingStyleSelectionFields({prefix,value,targets,onChange,includeWindowImages=false,expanded=false}:{includeWindowImages?:boolean;expanded?:boolean;prefix:string;value:WebReadingStyleSelection;targets:readonly WebReadingObjectTarget[];onChange:(value:WebReadingStyleSelection)=>void}) {
 const available=(part:WebReadingStylePart)=>webReadingStylePartApplies(part,targets,includeWindowImages);
 const states:readonly WebLayoutVisualState[]=targets.includes("choice")?["normal","hover","pressed","selected","disabled"]:["normal"],appearance=value.parts.some(part=>available(part) && part !== "stroke" && part !== "shadow");
 const fields = <>
  <fieldset className="reading-group-options reading-style-parts"><legend>只套用这些外观属性</legend>{Object.entries(WEB_READING_STYLE_PART_LABELS).filter(([part])=>available(part as WebReadingStylePart)).map(([key,label])=><label className="reading-text-check" key={key}><input type="checkbox" aria-label={`${prefix}属性：${label}`} checked={value.parts.includes(key as WebReadingStylePart)} onChange={event=>onChange({...value,parts:event.target.checked?[...value.parts,key as WebReadingStylePart]:value.parts.filter(part=>part !== key)})}/>{label}</label>)}</fieldset>
  <fieldset className="reading-group-options reading-style-states" disabled={!appearance}><legend>只套用这些状态</legend>{states.map(state=><label className="reading-text-check" key={state}><input type="checkbox" aria-label={`${prefix}状态：${LAYOUT_STATE_LABELS[state]}`} checked={value.states.includes(state)} onChange={event=>onChange({...value,states:event.target.checked?[...value.states,state]:value.states.filter(row=>row !== state)})}/>{LAYOUT_STATE_LABELS[state]}</label>)}</fieldset>
  <small>状态只影响对象外观；描边和阴影不分状态。窗体基础外观只在选择普通状态时套用；基础布局与排版由上一级类别单独控制。</small>
  <p role="status">外观属性：{value.parts.filter(available).map(part=>WEB_READING_STYLE_PART_LABELS[part]).join("、") || "未选择"}。{appearance?`状态：${value.states.filter(state=>states.includes(state)).map(state=>LAYOUT_STATE_LABELS[state]).join("、") || "未选择"}。`:""}</p>
 </>;
 return expanded ? <section className="reading-style-selection">{fields}</section> :
   <details className="reading-style-selection"><summary>细选外观属性与状态</summary>{fields}</details>;
}
