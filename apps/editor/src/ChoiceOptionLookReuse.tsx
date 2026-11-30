import { useRef, useState } from "react";
import { DEFAULT_WEB_READING_STYLE_SELECTION, WEB_READING_OBJECT_LABELS, type WebChoiceOptionScope, type WebReadingObject, type WebReadingObjectPreset, type WebReadingStyleSelection } from "@world-studio/project-domain";
import { ReadingStyleSelectionFields } from "./ReadingStyleSelectionFields";
import { choiceEffectBranchKey, type ChoiceEffectBranch } from "./choice-option-effects";
import { applyReadingLook, readingLooks } from "./reading-look-presets";

const buttonLooks = readingLooks.map(look=>({id:`builtin:${look.id}`,name:`${look.name}（内置）`,object:applyReadingLook({},"choice",look)}));

export function ChoiceOptionLookReuse({target,scope,branches,presets,onBorrow,onCopy,onSave,message,valid,takeOnly=false,previewing=false,onPreviewBorrow,onClearBorrow}:{
  target:"choice"|"choiceNumber";scope:WebChoiceOptionScope;branches:readonly ChoiceEffectBranch[];presets:readonly WebReadingObjectPreset[];
  onBorrow:(source:WebReadingObject,selection:WebReadingStyleSelection,number:boolean)=>void;onCopy:(scopes:readonly WebChoiceOptionScope[],selection:WebReadingStyleSelection,number:boolean)=>void;onSave:(name:string)=>void;message:string;valid:boolean;
  takeOnly?:boolean;previewing?:boolean;onPreviewBorrow:(source:WebReadingObject,selection:WebReadingStyleSelection,number:boolean)=>void;onClearBorrow:()=>void;
}) {
  const [selection,setSelection]=useState(DEFAULT_WEB_READING_STYLE_SELECTION),[includeNumber,setIncludeNumber]=useState(true);
  const [preset,setPreset]=useState(""),[name,setName]=useState("我的特别选项"),[targets,setTargets]=useState<readonly string[]>([]);
  const [branchKey,setBranchKey]=useState(choiceEffectBranchKey(scope));
  const branch=branches.find(row=>choiceEffectBranchKey(row)===branchKey) ?? branches[0];
  const library=[...presets.filter(row=>row.target === target),...(takeOnly && target === "choice" ? buttonLooks : [])];
  const source=library.find(row=>row.id===preset) ?? library[0];
  const scopes=branch?.options.filter(row=>targets.includes(row.id) && !(branch.sceneId===scope.sceneId && branch.choiceId===scope.choiceId && row.id===scope.optionId)).map(row=>({sceneId:branch.sceneId,choiceId:branch.choiceId,optionId:row.id})) ?? [];
  const active=selection.parts.length>0 && (selection.states.length>0 || selection.parts.some(part=>part === "stroke" || part === "shadow")) || target === "choiceNumber" && includeNumber;
  const borrowNumber=target === "choiceNumber" && includeNumber;
  const previewEntry=useRef<HTMLButtonElement>(null);
  const sourcePicker=<label>来源样式<select aria-label="本项外观来源样式" value={source?.id ?? ""} onChange={event=>{onClearBorrow();setPreset(event.target.value);}}>{!library.length && <option value="">尚未保存此类对象样式</option>}{library.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}</select></label>;
  const borrowActions=<div className="reading-reuse-preview-actions">
    <button ref={previewEntry} type="button" disabled={!valid || !source || !active} onClick={()=>source && onPreviewBorrow(source.object,selection,borrowNumber)}>静音试看本项预设</button>
    {previewing && <button type="button" onClick={()=>{onClearBorrow();previewEntry.current?.focus({preventScroll:true});}}>返回本项当前外观</button>}
    <button type="button" disabled={!valid || !source || !active} onClick={()=>source && onBorrow(source.object,selection,borrowNumber)}>借用所选外观到本项</button>
  </div>;
  return <section className="choice-option-inheritance" aria-label="本项外观复用"><h3>{WEB_READING_OBJECT_LABELS[target]} · 选择要复用的内容</h3>
    {takeOnly && sourcePicker}
    <ReadingStyleSelectionFields prefix="本项复用" value={selection} targets={[target]} onChange={value=>{onClearBorrow();setSelection(value);}}/>
    {target === "choiceNumber" && <label className="reading-text-check"><input type="checkbox" aria-label="复用编号布局" checked={includeNumber} onChange={event=>{onClearBorrow();setIncludeNumber(event.target.checked);}}/>同时取用编号显示、格式、尺寸、间距和位置</label>}
    <small>只复制所选且来源已设置的属性；目标其他设置保持。局部复制保留显式关闭描边／阴影。需要恢复继承时使用编辑页的恢复按钮。</small>
    {takeOnly ? borrowActions : <><details><summary>从对象样式借用外观</summary>{sourcePicker}{borrowActions}<small>不带入来源选项绑定、动效或剧情；只取样式统一部分。</small></details>
    <details><summary>复制到其他选项</summary><label>目标分支<select aria-label="局部外观复制目标分支" value={branch?choiceEffectBranchKey(branch):""} onChange={event=>{setBranchKey(event.target.value);setTargets([]);}}>{branches.map(row=><option key={choiceEffectBranchKey(row)} value={choiceEffectBranchKey(row)}>{row.title} · {row.prompt}</option>)}</select></label>
      <fieldset><legend>目标选项</legend>{branch?.options.map(row=>{const own=branch.sceneId===scope.sceneId && branch.choiceId===scope.choiceId && row.id===scope.optionId;return <label className="reading-text-check" key={row.id}><input aria-label={`外观复制目标：${row.label}`} type="checkbox" disabled={own} checked={!own && targets.includes(row.id)} onChange={event=>setTargets(event.target.checked?[...targets,row.id]:targets.filter(id=>id!==row.id))}/>{row.label}{own?"（当前项）":""}</label>;})}</fieldset>
      <button type="button" disabled={!valid || !scopes.length || !active} onClick={()=>onCopy(scopes,selection,target === "choiceNumber" && includeNumber)}>复制本项覆盖到所选选项</button><small>复制本项实际覆盖的属性；继承部分不冻结。可跨分支，整批写入草稿并可撤销。</small>
    </details>
    <details><summary>保存不带选项绑定的外观样式</summary><label>样式名称<input aria-label="本项外观样式名称" value={name} maxLength={48} onChange={event=>setName(event.target.value)}/></label><button type="button" disabled={!valid || !name.trim() || presets.length>=16 || presets.some(row=>row.name===name.trim())} onClick={()=>onSave(name.trim())}>保存本项外观为对象样式</button><small>保存当前继承合成后的外观与编号快照，不带选项身份或动效。关闭的装饰也会保留。最多16份；采用窗口后再随工程保存。</small>{presets.some(row=>row.name===name.trim()) && <small>名称已存在，请换个名称保存。</small>}{presets.length>=16 && <small>样式库已满，请在对象样式库整理后继续保存。</small>}</details>
    </>}{message && <p role="status">{message}</p>}
  </section>;
}
