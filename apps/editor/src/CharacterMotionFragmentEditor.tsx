import { useMotionViewState } from "./motion-editing-view";
import { type StoryMotion } from "@world-studio/story-language";
import { CharacterMotionComposition } from "./CharacterMotionComposition";
import { CharacterExitSettings } from "./CharacterExitSettings";
import { CharacterReactionSequence } from "./CharacterReactionSequence";
import { CHARACTER_PHASE_LABELS } from "./character-motion-phases";
import { characterFragmentChanges, characterFragmentEditingMotion, characterFragmentEqual, characterFragmentPreview, editCharacterMotionFragment } from "./character-motion-fragment-editing";
import { exportCharacterMotionFragment, validateCharacterMotionFragment, type CharacterMotionFragment } from "./character-motion-fragments";

export function CharacterMotionFragmentEditor({original,draft,onChange,onSave,onApply,onPreview}:{
  original:CharacterMotionFragment;draft:CharacterMotionFragment;onChange:(draft:CharacterMotionFragment)=>void;
  onSave:(copy:boolean)=>void;onApply:()=>void;onPreview:(motion:StoryMotion,label:string)=>void;
}) {
  const [task,setTask]=useMotionViewState<"parameters"|"compare">("fragment-editor-task","parameters");
  const motion=characterFragmentEditingMotion(draft),valid=validateCharacterMotionFragment(draft),dirty=!characterFragmentEqual(original,draft),changes=characterFragmentChanges(original,draft);
  const preview=(fragment:CharacterMotionFragment,label:string,index?:number)=>onPreview(characterFragmentPreview(fragment,index),label);
  return <section className="fragment-editor" aria-label="独立编辑动作片段">
    <header><h3>编辑 · {original.name}</h3><span className="fragment-edit-status">{dirty?"尚未存入片段库":"与库中版本一致"}</span></header>
    <p>正在修改{CHARACTER_PHASE_LABELS[draft.phase]}片段。可先调好参数，保存为常用动作，或只套用这次编辑结果。</p>
    <nav className="motion-reuse-task-nav" aria-label="片段编辑任务"><button type="button" aria-pressed={task === "parameters"} onClick={()=>setTask("parameters")}>修改参数</button><button type="button" aria-pressed={task === "compare"} onClick={()=>setTask("compare")}>查看更改 · {changes.length}项</button></nav>
    {task === "parameters"?<>
      <label>片段名称<input aria-label="编辑片段名称" maxLength={60} value={draft.name} onChange={event=>onChange({...draft,name:event.target.value})}/></label>
      {draft.phase === "reaction"?<CharacterReactionSequence motion={motion} onCandidatePreview={(candidate,label)=>onPreview(candidate ?? characterFragmentPreview(draft),label ?? `编辑后片段 · ${draft.name}`)} keepOne onChange={m=>onChange(editCharacterMotionFragment(draft,m))} onPreview={index=>{if(valid)preview(draft,`编辑后片段 · ${draft.name}${index !== null?` · 第${index+1}段`:""}`,index ?? undefined);}}/>:draft.phase === "exit"?<CharacterExitSettings motion={motion} fragment onChange={m=>onChange(editCharacterMotionFragment(draft,m))}/>:<CharacterMotionComposition motion={motion} onlyPhase={draft.phase} onChange={m=>onChange(editCharacterMotionFragment(draft,m))}/>}
    </>:<div className="fragment-comparison" aria-label="片段修改摘要">
      {changes.length?changes.map(change=><div key={change.label}><strong>{change.label}</strong><span><small>库中</small>{change.before}</span><span><small>编辑后</small>{change.after}</span></div>):<p>还没有参数变化。可以先试看原片段，再修改参数。</p>}
      <button type="button" disabled={!dirty} onClick={()=>onChange(original)}>还原库中参数</button>
    </div>}
    {!valid && <p role="alert">请填写1–60字名称，并检查动作、时长、间隔和幅度范围；修正后即可保存、试看或套用。</p>}
    <div className="fragment-preview-actions"><button type="button" onClick={()=>preview(original,`库中原片段 · ${original.name}`)}>试看库中原片段</button><button type="button" disabled={!valid} onClick={()=>preview(draft,`编辑后片段 · ${draft.name}`)}>试看编辑后片段</button></div>
    {draft.phase === "exit" && <small>独立试看只播放该退场与等待。套入剧情后，再按所选阶段结束点安排退场。</small>}
    <div className="fragment-actions"><button type="button" disabled={!valid || !dirty} onClick={()=>onSave(false)}>更新库中片段</button><button type="button" disabled={!valid} onClick={()=>onSave(true)}>将编辑结果另存副本</button><button type="button" disabled={!valid} onClick={onApply}>套入编辑结果并试看</button><button type="button" disabled={!valid} onClick={()=>{const url=URL.createObjectURL(new Blob([exportCharacterMotionFragment(draft)],{type:"application/json"})),anchor=document.createElement("a");anchor.href=url;anchor.download="character-action.worldmotionfragment.json";anchor.click();setTimeout(()=>URL.revokeObjectURL(url),0);}}>导出编辑结果</button></div>
    <small>更新或另存只修改片段库；套入草稿后还需应用到剧情。切换编辑任务会保留本窗口中的未保存片段。</small>
  </section>;
}
