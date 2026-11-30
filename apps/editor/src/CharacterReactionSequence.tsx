import {ReactionFragmentTransferPanel} from "./ReactionFragmentTransferPanel";
import type {ReactionDraftPreview} from "./ReactionFragmentLibraryContext";
import {useState} from "react";
import {useMotionViewState} from "./motion-editing-view";
import {STORY_REACTION_LIMIT,STORY_REACTION_MOTIONS,storyMotionReactionSteps,type StoryMotion,type StoryMotionClip} from "@world-studio/story-language";
import {moveCharacterReaction,setCharacterReactionSteps} from "./character-reaction-sequence";
import {CharacterMotionClipFields} from "./CharacterMotionClipFields";
import {CharacterReactionTimeline} from "./CharacterReactionTimeline";
import {reactionTimelineKey,reactionTimelineSchedule,reuseReactionClips} from "./character-reaction-timeline";
import {CHARACTER_FRAGMENT_PARTS,type CharacterFragmentPart} from "./character-fragment-selection";

const names:Partial<Record<StoryMotionClip["kind"],string>>={nod:"点头",shake:"轻颤",pulse:"强调"};
const time=(value:number)=>Number.isFinite(value)?`${Math.round(value)}ms`:"待填写";
const key=reactionTimelineKey;
interface History {before:StoryMotion;after:StoryMotion;beforeIndex:number;afterIndex:number;}
export function CharacterReactionSequence({motion,onChange,onPreview,onCandidatePreview,keepOne=false}:{motion:StoryMotion;onChange:(motion:StoryMotion)=>void;onPreview?:((index:number|null)=>void)|undefined;onCandidatePreview?:ReactionDraftPreview|undefined;keepOne?:boolean}) {
 const [selection,setSelection]=useMotionViewState("reaction-selection",0),[task,setTask]=useMotionViewState<"timeline"|"parameters"|"reuse"|"library">("reaction-edit-task","timeline");
 const [past,setPast]=useState<readonly History[]>([]),[future,setFuture]=useState<readonly History[]>([]),[notice,setNotice]=useState("");
 const [followPreview,setFollowPreview]=useMotionViewState("reaction-preview-follow",true);
 const [source,setSource]=useState(0),[targets,setTargets]=useState<readonly number[]>([]),[content,setContent]=useState<"all"|"rhythm"|"shape"|"parts">("all"),[parts,setParts]=useState<readonly CharacterFragmentPart[]>([]);
 const steps=storyMotionReactionSteps(motion),index=Math.max(0,Math.min(selection,steps.length-1)),selected=steps[index],schedule=reactionTimelineSchedule(motion);
 const change=(next:StoryMotion,nextIndex=index)=>{if(key(next)===key(motion))return;setPast(v=>[...v,{before:structuredClone(motion),after:structuredClone(next),beforeIndex:index,afterIndex:nextIndex}].slice(-40));setFuture([]);onChange(next);setSelection(nextIndex);if(followPreview && nextIndex!==index)onPreview?.(nextIndex);setNotice("");};
 const canUndo=!!past.length && key(past.at(-1)!.after)===key(motion),canRedo=!!future.length && key(future[0]!.before)===key(motion);
 const undo=()=>{if(!canUndo)return;const h=past.at(-1)!;setPast(v=>v.slice(0,-1));setFuture(v=>[h,...v]);onChange(h.before);setSelection(h.beforeIndex);if(followPreview && h.beforeIndex!==index)onPreview?.(h.beforeIndex);setNotice("已撤销一次反应编辑。");};
 const redo=()=>{if(!canRedo)return;const h=future[0]!;setFuture(v=>v.slice(1));setPast(v=>[...v,h]);onChange(h.after);setSelection(h.afterIndex);if(followPreview && h.afterIndex!==index)onPreview?.(h.afterIndex);setNotice("已重做一次反应编辑。");};
 const select=(i:number)=>{setSelection(i);if(followPreview)onPreview?.(i);};
 const edit=(i:number)=>{select(i);setTask("parameters");};
 const changeClip=(clip:StoryMotionClip)=>change(setCharacterReactionSteps(motion,steps.map((step,i)=>i===index?{...step,clip}:step)));
 const changeDelay=(value:number)=>change(index===0?{...motion,composition:{...motion.composition!,reactionDelay:value}}:setCharacterReactionSteps(motion,steps.map((step,i)=>i===index?{...step,delay:value}:step)));
 let borrowed:StoryMotion|undefined,reuseError="";if(task==="reuse")try{borrowed=reuseReactionClips(motion,source,targets,content,parts);}catch(e){reuseError=(e as Error).message;}
 return <section className="character-reaction-sequence" aria-label="连续人物反应">
  <header><strong>连续回应 · {steps.length}段</strong><small>{time(schedule[0]?.start ?? 0)}–{time(schedule.at(-1)?.end ?? 0)}</small></header>
  <nav className="reaction-editor-nav" aria-label="连续反应编辑任务"><button type="button" aria-pressed={task==="timeline"} onClick={()=>setTask("timeline")}>时间轨道</button><button type="button" disabled={!selected} aria-pressed={task==="parameters"} onClick={()=>setTask("parameters")}>段落参数</button><button type="button" disabled={steps.length<2} aria-pressed={task==="reuse"} onClick={()=>{setSource(index);setTargets([]);setTask("reuse");}}>段间取用</button><button type="button" aria-pressed={task==="library"} onClick={()=>{setNotice("");setTask("library");}}>片段拼接</button></nav>
  <div className="reaction-editor-history"><button type="button" disabled={!canUndo} onClick={undo}>撤销反应编辑</button><button type="button" disabled={!canRedo} onClick={redo}>重做反应编辑</button></div>
  {onPreview && task!=="library" && <label className="reaction-preview-follow"><input aria-label="选段时自动静音试看" type="checkbox" checked={followPreview} onChange={e=>setFollowPreview(e.target.checked)}/>选中一段就静音试看，可在右侧暂停、慢放和定位</label>}
  {task==="timeline" && !!steps.length && <CharacterReactionTimeline motion={motion} selected={index} onSelect={select} onChange={change} onEdit={edit}/>}
  {task!=="timeline" && task!=="library" && <div className="reaction-sequence-list" role="group" aria-label="连续反应列表">{schedule.map((step,i)=><button type="button" key={i} aria-label={`编辑第${i+1}段反应：${names[step.clip.kind]}`} aria-pressed={i===index} onClick={()=>edit(i)}><span className="reaction-step-number">{i+1}</span><span><strong>{names[step.clip.kind]}</strong><small>{time(step.start)}–{time(step.end)} · {step.clip.repeat}次{i>0?` · 间隔${time(step.delay)}`:""}</small></span></button>)}</div>}
  {task!=="library" && selected && <div className="reaction-sequence-order" aria-label="整理当前反应">
   <button type="button" disabled={index===0} onClick={()=>change(moveCharacterReaction(motion,index,index-1),index-1)}>上移这一段</button>
   <button type="button" disabled={index===steps.length-1} onClick={()=>change(moveCharacterReaction(motion,index,index+1),index+1)}>下移这一段</button>
   <button type="button" disabled={steps.length>=STORY_REACTION_LIMIT} onClick={()=>{const next=[...steps];next.splice(index+1,0,{clip:structuredClone(selected.clip),delay:200});change(setCharacterReactionSteps(motion,next),index+1);}}>复制这一段</button>
   <button type="button" disabled={keepOne && steps.length===1} onClick={()=>change(setCharacterReactionSteps(motion,steps.filter((_,i)=>i!==index)),Math.max(0,index-1))}>删除这一段</button>
  </div>}
  {task!=="library" && <button type="button" disabled={steps.length>=STORY_REACTION_LIMIT} onClick={()=>change(setCharacterReactionSteps(motion,[...steps,{clip:{kind:"nod",duration:600,strength:1,easing:"ease-in-out",repeat:1},delay:steps.length?200:0}]),steps.length)}>添加一段反应</button>}
  {task==="library" && <ReactionFragmentTransferPanel motion={motion} selected={index} onPreview={onCandidatePreview} onAdopt={(next,at)=>{change(next,at);setTask("timeline");setNotice("跨片段结果已作为一次修改进入反应草稿，可撤销、继续调参或保存。 ");}}/>}
  {task==="parameters" && selected && <fieldset><legend>第{index+1}段 · {names[selected.clip.kind]}</legend>
   <label>反应效果<select aria-label={`第${index+1}段反应效果`} value={selected.clip.kind} onChange={event=>changeClip({...selected.clip,kind:event.target.value as StoryMotionClip["kind"]})}>{STORY_REACTION_MOTIONS.map(kind=><option key={kind} value={kind}>{names[kind]}</option>)}</select></label>
   <label>{index===0?"整组开始延迟":"与上一段间隔"}（毫秒）<input aria-label={index===0?"整组反应开始延迟":`第${index+1}段反应间隔`} type="number" min={0} max={5000} step={50} value={Number.isFinite(index===0?motion.composition!.reactionDelay:selected.delay)?index===0?motion.composition!.reactionDelay:selected.delay:""} onChange={event=>changeDelay(event.target.value===""?NaN:Number(event.target.value))}/></label>
   <CharacterMotionClipFields key={index} prefix={`第${index+1}段反应`} clip={selected.clip} reaction onChange={changeClip}/>
  </fieldset>}
  {task==="reuse" && <div className="reaction-clip-reuse" aria-label="反应段参数局部复用"><label>来源段<select aria-label="反应段取用来源" value={source} onChange={e=>{setSource(Number(e.target.value));setTargets(v=>v.filter(i=>i!==Number(e.target.value)));}}>{steps.map((s,i)=><option key={i} value={i}>第{i+1}段 · {names[s.clip.kind]}</option>)}</select></label>
   <fieldset><legend>复制到哪些段</legend>{steps.map((s,i)=><label className="reaction-reuse-check" key={i}><input type="checkbox" aria-label={`反应段取用目标：第${i+1}段`} disabled={i===source} checked={targets.includes(i)} onChange={e=>setTargets(v=>e.target.checked?[...v,i]:v.filter(n=>n!==i))}/>第{i+1}段 · {names[s.clip.kind]}</label>)}</fieldset>
   <label>取用参数<select aria-label="反应段取用内容" value={content} onChange={e=>setContent(e.target.value as typeof content)}><option value="all">整段动作参数</option><option value="rhythm">仅节奏（时长、缓动、次数与关键帧）</option><option value="shape">仅外观，保留目标类型与节奏</option><option value="parts">自选参数维度</option></select></label>
   {content==="parts" && <fieldset><legend>只取勾选维度</legend>{(Object.entries(CHARACTER_FRAGMENT_PARTS) as [CharacterFragmentPart,string][]).map(([p,label])=><label className="reaction-reuse-check" key={p}><input type="checkbox" aria-label={`反应段取用${label}`} checked={parts.includes(p)} onChange={e=>setParts(v=>e.target.checked?[...v,p]:v.filter(n=>n!==p))}/>{label}</label>)}</fieldset>}
   <p>段前间隔、整组开始时间和未选段保持。采用后更新静音播放器，仍需应用到剧情或保存方案。</p>{reuseError && <p role={targets.length?"alert":"note"}>{reuseError}</p>}<button type="button" disabled={!borrowed || key(borrowed)===key(motion)} onClick={()=>{if(borrowed){change(borrowed);setTask("timeline");setNotice("段落参数已作为一次修改取用，可撤销或继续调整。");}}}>采用段落参数并试看</button>
  </div>}
  {onPreview && task!=="library" && <div className="reaction-sequence-preview"><button type="button" disabled={!selected} onClick={()=>onPreview(index)}>试看这一段</button><button type="button" onClick={()=>onPreview(null)}>预览完整编排</button></div>}
  {notice && <p role="status">{notice}</p>}<small>最多6段、整组最长120秒。顺序调整保留各位置的间隔；引用反应结束的退场会等待整组完成。时间轨道编辑的是当前来源，人物／阶段速度在之后计算。</small>
 </section>;
}
