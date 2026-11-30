import { storyMotionReactionSteps, type StoryMotion } from "@world-studio/story-language";
import { useMotionViewState } from "./motion-editing-view";
import { characterPhaseSource } from "./character-motion-phases";
import { characterFragmentChanges, characterFragmentPreview } from "./character-motion-fragment-editing";
import { extractCharacterMotionFragment, type CharacterMotionFragment } from "./character-motion-fragments";
import { applyCharacterFragmentSelection, CHARACTER_FRAGMENT_PARTS, type CharacterFragmentPart } from "./character-fragment-selection";
import { CharacterFragmentPreview } from "./CharacterFragmentPreview";

export function CharacterFragmentSelection({motion,previous,fragment,onApply,onPreview}:{motion:StoryMotion;previous:StoryMotion|undefined;fragment:CharacterMotionFragment;onApply:(motion:StoryMotion,preview:boolean)=>void;onPreview:(motion:StoryMotion,label:string)=>void}) {
  const key=`fragment-parts:${fragment.name}`,target=characterPhaseSource(motion,previous,fragment.phase),steps=target?storyMotionReactionSteps(target):[],incoming=storyMotionReactionSteps(fragment.motion);
  const [parts,setParts]=useMotionViewState<readonly CharacterFragmentPart[]>(`${key}:fields`,fragment.phase === "exit"?["scale"]:["rotation"]),[source,setSource]=useMotionViewState(`${key}:source`,"all"),[targets,setTargets]=useMotionViewState<readonly number[]|null>(`${key}:targets`,null),indices=targets ?? steps.map((_,i)=>i);
  let result:StoryMotion|undefined,before:CharacterMotionFragment|undefined,after:CharacterMotionFragment|undefined,error="";
  try{result=applyCharacterFragmentSelection(motion,fragment,{parts,...(source === "all"?{}:{sourceStep:Number(source)}),targets:indices},previous);before=extractCharacterMotionFragment(target!,fragment.phase,fragment.name);after=extractCharacterMotionFragment(result,fragment.phase,fragment.name);}catch(e){error=(e as Error).message;}
  const changes=before && after?characterFragmentChanges(before,after):[];
  return <section className="fragment-selection" aria-label="动作分项取用">
    {fragment.phase === "reaction" && <><label>来源的哪一段<select aria-label="分项来源反应段" value={source} onChange={e=>setSource(e.target.value)}><option value="all">整组 · {incoming.length}段，按勾选目标顺序对应</option>{incoming.map((_,i)=><option value={i} key={i}>只取来源第{i+1}段，可用于多个目标</option>)}</select></label><fieldset className="fragment-part-checks"><legend>修改哪些目标反应</legend>{steps.map((_,i)=><label key={i}><input type="checkbox" aria-label={`取用到第${i+1}段反应`} checked={indices.includes(i)} onChange={e=>setTargets(e.target.checked?[...indices,i]:indices.filter(v=>v !== i))}/>第{i+1}段反应</label>)}<div className="fragment-actions"><button type="button" onClick={()=>setTargets(null)}>选择全部反应</button><button type="button" onClick={()=>setTargets([])}>清空目标选择</button></div></fieldset></>}
    <fieldset className="fragment-part-checks fragment-part-fields"><legend>只取用勾选的参数</legend>{(Object.entries(CHARACTER_FRAGMENT_PARTS) as [CharacterFragmentPart,string][]).filter(([part])=>(fragment.phase !== "exit" || part !== "rotation") && (fragment.phase === "reaction" || !["envelope","poses"].includes(part))).map(([part,label])=><label key={part}><input aria-label={`取用${label}`} type="checkbox" checked={parts.includes(part)} onChange={e=>setParts(e.target.checked?[...parts,part]:parts.filter(v=>v !== part))}/>{label}</label>)}</fieldset>
    <small>动作类型、未勾选参数、循环、阶段延迟、各段间隔与退场参考点保留。</small>
    {(parts.includes("position") || parts.includes("path-timing")) && <small>位移连同单位和整条路径形状取用；只借形状时保留目标路径用时，新增路径用均匀用时。段数不同时需同时勾选路径节奏；来源没有路径时会移除目标路径。</small>}
    <div className="fragment-preview-actions"><button type="button" onClick={()=>onPreview(characterFragmentPreview(fragment),`来源片段 · ${fragment.name}`)}>试看来源片段</button><button type="button" disabled={!after} onClick={()=>after && onPreview(characterFragmentPreview(after),`分项取用结果 · ${fragment.name}`)}>试看取用结果</button></div>
    <small>试看只临时播放，不套入草稿；确认对照后再套用。</small>
    {error?<p role="alert">{error}</p>:<details className="fragment-selection-comparison"><summary>套用前对照 · {changes.length}项更改</summary><div className="fragment-comparison" aria-label="分项套用更改对照"><div className="fragment-selection-pictures"><CharacterFragmentPreview fragment={before!}/><CharacterFragmentPreview fragment={after!}/><small>左：当前阶段　右：取用后；各段独立归一化示意，完整效果请试看。</small></div>{changes.length?changes.map(c=><div key={c.label}><strong>{c.label}</strong><span><small>当前</small>{c.before}</span><span><small>取用后</small>{c.after}</span></div>):<p>勾选参数与当前相同，无需套用。</p>}</div></details>}
    <div className="fragment-actions"><button type="button" disabled={!result || !changes.length} onClick={()=>result && onApply(result,false)}>套入阶段草稿</button><button type="button" disabled={!result || !changes.length} onClick={()=>result && onApply(result,true)}>套入草稿并试看</button></div>
  </section>;
}
