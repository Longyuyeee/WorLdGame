import { MotionViewScope, useMotionTaskScroll, useMotionViewState } from "./motion-editing-view";
import { useEffect, useRef, useState } from "react";
import type { CanonicalProject } from "@world-studio/project-domain";
import { characterMotionComposition, STORY_MOTION_PHASES, storyMotionReactionSteps, type StoryMotion, type StoryMotionPhase } from "@world-studio/story-language";
import { applyCharacterMotionFragment, exportCharacterMotionFragment, extractCharacterMotionFragment, importCharacterMotionFragment, readCharacterMotionFragments, writeCharacterMotionFragments, type CharacterFragmentContent, type CharacterMotionFragment, type CharacterReactionPlacement } from "./character-motion-fragments";
import { CHARACTER_PHASE_LABELS, characterPhaseSource } from "./character-motion-phases";
import { CharacterMotionFragmentEditor } from "./CharacterMotionFragmentEditor";
import { characterFragmentEqual, characterFragmentPreview } from "./character-motion-fragment-editing";
import { CharacterFragmentPreview, characterFragmentDescription } from "./CharacterFragmentPreview";
import { CharacterFragmentSelection } from "./CharacterFragmentSelection";

function copyName(name:string,items:readonly CharacterMotionFragment[]) {
  let next=`${name.slice(0,52)} · 副本`,index=2;
  while(items.some(item=>item.name === next))next=`${name.slice(0,48)} · 副本${index++}`;
  return next;
}
export function CharacterMotionFragmentLibrary({project,motion,previous,phase,onPhase,onProjectChange,onDraft,onPreview,onPreviewMotion,drafts,onDraftsChange}:{project:CanonicalProject;motion:StoryMotion;previous:StoryMotion|undefined;phase:StoryMotionPhase;onPhase:(phase:StoryMotionPhase)=>void;onProjectChange:(project:CanonicalProject)=>void;onDraft:(motion:StoryMotion)=>void;onPreview:()=>void;onPreviewMotion:(motion:StoryMotion,label:string)=>void;drafts:Readonly<Record<string,CharacterMotionFragment>>;onDraftsChange:(drafts:Readonly<Record<string,CharacterMotionFragment>>)=>void}) {
  const [local,setLocal]=useState<{project:CanonicalProject;items:readonly CharacterMotionFragment[]}|null>(null);
  let items:readonly CharacterMotionFragment[]=[],error="";
  try{items=local?.project === project?local.items:readCharacterMotionFragments(project);}catch(e){error=(e as Error).message;}
  const latest=useRef({project,items});latest.current={project,items};
  const [saveOpen,setSaveOpen]=useMotionViewState("fragment-save-open",()=>items.length === 0);
  const [page,setPage]=useMotionViewState<"choose"|"use"|"edit">("fragment-page","choose");
  const [names,setNames]=useMotionViewState<Partial<Record<StoryMotionPhase,string>>>("fragment-names",{}),name=names[phase] ?? `${CHARACTER_PHASE_LABELS[phase]} · 常用片段`;
  const [part,setPart]=useMotionViewState("fragment-part","all"),[selectedName,setSelectedName]=useMotionViewState("fragment-selected",""),[filter,setFilter]=useMotionViewState("fragment-filter","all"),[query,setQuery]=useMotionViewState("fragment-query","");
  const selected=items.find(item=>item.name === selectedName),[content,setContent]=useMotionViewState<CharacterFragmentContent|"custom">("fragment-content","all"),[placement,setPlacement]=useMotionViewState("fragment-placement","replace");
  const [appendDelay,setAppendDelay]=useMotionViewState("fragment-append-delay",200),draft=selected?(drafts[selected.name] ?? selected):undefined;
  const [rename,setRename]=useMotionViewState("fragment-rename",""),[confirmDelete,setConfirmDelete]=useState(false),[notice,setNotice]=useState(""),[failure,setFailure]=useState("");
  const importing=useRef(0),[busy,setBusy]=useState(false);
  const section=useRef<HTMLElement>(null);
  useMotionTaskScroll(section,`fragment-scroll:${page}:${selectedName}`);
  useEffect(()=>()=>{importing.current++;},[]);

  const source=characterPhaseSource(motion,previous,phase),steps=source?storyMotionReactionSteps(characterMotionComposition(source)):[];
  let candidate:CharacterMotionFragment|undefined,sourceError="";
  try{if(!source)throw Error("当前阶段已取消或前序没有动作，可先选择一个片段使用。");candidate=extractCharacterMotionFragment(source,phase,name,phase === "reaction" && part !== "all"?Number(part):undefined);}catch(e){sourceError=(e as Error).message;}
  const write=(next:readonly CharacterMotionFragment[],message:string)=>{
    const destination=latest.current.project;onProjectChange(writeCharacterMotionFragments(destination,next));setLocal({project:destination,items:next});setNotice(message);setFailure("");
  };
  const select=(item:CharacterMotionFragment)=>{setPage("use");setSaveOpen(false);setSelectedName(item.name);setRename(item.name);setPlacement("replace");setContent("all");setConfirmDelete(false);setFailure("");};
  const save=(copy:boolean)=>{
    if(!candidate || error)return;
    try{const value=copy?{...candidate,name:copyName(candidate.name,items)}:candidate;write([...items.filter(item=>item.name !== value.name),value],`“${value.name}”已保存到动作片段库；当前剧情保持。`);select(value);}catch(e){setFailure((e as Error).message);}
  };
  const apply=(preview:boolean,value=selected)=>{
    if(!value || content === "custom")return;
    try{const destination:CharacterReactionPlacement=placement.startsWith("step:")?Number(placement.slice(5)):placement as "replace"|"append";const result=applyCharacterMotionFragment(motion,value,content,destination,previous,appendDelay);onDraft(result);onPhase(value.phase);if(preview)onPreview();setNotice(`已将“${value.name}”套入${CHARACTER_PHASE_LABELS[value.phase]}草稿；其他阶段按原选择处理。确认预览后再应用剧情。`);setFailure("");}catch(e){setFailure((e as Error).message);}
  };
  const editDraft=(value:CharacterMotionFragment)=>{if(!selected)return;const next={...drafts};if(characterFragmentEqual(selected,value))delete next[selected.name];else next[selected.name]=value;onDraftsChange(next);setFailure("");};
  const saveEdit=(copy:boolean)=>{
    if(!selected || !draft || error)return;
    try {
      const currentItems=latest.current.items,value={...draft,name:draft.name.trim()};
      if(copy && currentItems.some(item=>item.name === value.name))value.name=copyName(value.name,currentItems);
      if(!copy && currentItems.some(item=>item.name !== selected.name && item.name === value.name))throw Error("已有同名片段，请换一个名称或另存副本。");
      write(copy?[...currentItems,value]:currentItems.map(item=>item.name === selected.name?value:item),copy?"编辑结果已另存副本，当前剧情保持。":"库中片段已更新，已应用的剧情保持。");
      const next={...drafts};delete next[selected.name];onDraftsChange(next);select(value);setPage("edit");
    }catch(e){setFailure((e as Error).message);}
  };
  const renameSelected=()=>{
    if(!selected)return;
    try{const next={...selected,name:rename.trim()};write(items.map(item=>item === selected?next:item),"片段已重命名，剧情中的副本保持。");const edits={...drafts},pending=edits[selected.name];delete edits[selected.name];if(pending){const value={...pending,name:pending.name === selected.name?next.name:pending.name};if(!characterFragmentEqual(value,next))edits[next.name]=value;}onDraftsChange(edits);select(next);}catch(e){setFailure((e as Error).message);}
  };
  const removeSelected=()=>{
    if(!selected)return;
    try{write(items.filter(item=>item !== selected),"片段已从库移除，当前剧情保持。");const edits={...drafts};delete edits[selected.name];onDraftsChange(edits);setSelectedName("");setPage("choose");setConfirmDelete(false);}catch(e){setFailure((e as Error).message);}
  };
  const target=selected?characterPhaseSource(motion,previous,selected.phase):undefined,targetSteps=target?storyMotionReactionSteps(characterMotionComposition(target)):[];
  const filtered=items.filter(item=>(filter === "all" || item.phase === filter) && `${item.name}${CHARACTER_PHASE_LABELS[item.phase]}${characterFragmentDescription(item)}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  return <section ref={section} className="character-fragment-library" aria-label="动作片段库">
    <nav className="fragment-page-nav" aria-label="动作片段使用步骤"><button type="button" aria-pressed={page === "choose"} onClick={()=>setPage("choose")}>片段库</button><button type="button" aria-pressed={page === "edit"} disabled={!selected} onClick={()=>setPage("edit")}>编辑所选片段</button><button type="button" aria-pressed={page === "use"} disabled={!selected} onClick={()=>setPage("use")}>套用所选片段</button></nav>
    {page === "choose" && <>
    <h3>把一段动作留作下次使用</h3><p>可保存单个阶段、整组反应或指定一段；使用时只修改对应阶段，人物素材与站位由当前作品决定。</p>
    <details className="fragment-save" open={saveOpen} onToggle={event=>setSaveOpen(event.currentTarget.open)}><summary>从当前草稿保存片段</summary>
      <label>来源阶段<select aria-label="片段来源阶段" value={phase} onChange={event=>{onPhase(event.target.value as StoryMotionPhase);setPart("all");}}>{STORY_MOTION_PHASES.map(p=><option value={p} key={p}>{CHARACTER_PHASE_LABELS[p]}</option>)}</select></label>
      {phase === "reaction" && steps.length>1 && <label>保存哪部分<select aria-label="保存反应片段范围" value={part} onChange={event=>setPart(event.target.value)}><option value="all">整组反应 · {steps.length}段</option>{steps.map((_,index)=><option key={index} value={index}>第{index+1}段反应</option>)}</select></label>}
      <label>片段名称<input aria-label="动作片段名称" value={name} maxLength={60} onChange={event=>setNames(values=>({...values,[phase]:event.target.value}))}/></label>
      {sourceError && <small>{sourceError}</small>}
      <div className="fragment-actions">{items.some(item=>item.name === candidate?.name)?<><button type="button" disabled={!candidate || !!error} onClick={()=>save(false)}>更新同名片段</button><button type="button" disabled={!candidate || !!error} onClick={()=>save(true)}>另存动作片段副本</button></>:<button type="button" disabled={!candidate || !!error} onClick={()=>save(false)}>保存动作片段</button>}</div>
      <small>保留阶段从前序人物取参数。单段反应不携带段前等待；整组保留各段间隔。入场接续顺序由使用位置决定。</small>
    </details>
    <div className="fragment-filter-row"><label>查找片段<input aria-label="搜索动作片段" value={query} placeholder="名称、动作或阶段…" onChange={event=>setQuery(event.target.value)}/></label>
    <label>片段类型<select aria-label="动作片段类型" value={filter} onChange={event=>setFilter(event.target.value)}><option value="all">全部阶段 · {items.length}/64</option>{STORY_MOTION_PHASES.map(p=><option key={p} value={p}>{CHARACTER_PHASE_LABELS[p]}</option>)}</select></label></div>
    {error?<p role="alert">{error}</p>:<div className="fragment-list" role="group" aria-label="已保存的动作片段">{filtered.map(item=><button key={item.name} type="button" aria-label={`选择片段：${item.name}`} aria-pressed={selected === item} onClick={()=>select(item)}><CharacterFragmentPreview fragment={item}/><strong>{item.name}{drafts[item.name] && <em>有未保存修改</em>}</strong><small>{CHARACTER_PHASE_LABELS[item.phase]} · {characterFragmentDescription(item)}</small></button>)}{!filtered.length && <p>{items.length?"没有匹配片段。":"片段库还是空的，先把当前阶段存下来。"}</p>}</div>}
    {!!items.length && <small>选择只打开取用设置。示意图按各段独立缩放，不表示实际位移大小、人物姿态或播放时序；可先静音试看来源。</small>}
    </>}
    {page === "use" && selected && <fieldset className="fragment-use"><legend>使用 · {selected.name}</legend>
      <CharacterFragmentPreview fragment={selected}/><small>{characterFragmentDescription(selected)}</small>
      {content !== "custom" && <button type="button" onClick={()=>onPreviewMotion(characterFragmentPreview(selected),`来源片段 · ${selected.name}`)}>试看来源片段</button>}
      <label>套用内容<select aria-label="片段套用内容" value={content} onChange={event=>{setContent(event.target.value as CharacterFragmentContent|"custom");setFailure("");}}><option value="all">全部参数</option><option value="custom">自选参数与目标反应段</option><option value="shape">仅姿态与路径编排，保留目标播放节奏</option><option value="rhythm">仅播放节奏，保留目标姿态与路径编排</option><option value="path-timing">仅路径用时与段内缓动，保留形状和阶段节奏</option></select></label>
      {content === "custom"?<CharacterFragmentSelection key={selected.name} motion={motion} previous={previous} fragment={selected} onPreview={onPreviewMotion} onApply={(result,preview)=>{onDraft(result);onPhase(selected.phase);if(preview)onPreview();setNotice(`已按勾选内容套入“${selected.name}”；未选反应段与参数保持，可继续调参后应用剧情。`);setFailure("");}}/>:<>
      {content === "path-timing" && <p>来源和目标需都启用路径，对应路径段数相同。只复制移动／停留份数和段内缓动；保留目标路径形状、切线模式、阶段总时长、整体缓动、次数与段前等待。毫秒会按目标阶段时长重新换算。</p>}
      {selected.phase === "reaction" && <label>放在哪里<select aria-label="反应片段应用位置" value={placement} onChange={event=>setPlacement(event.target.value)}><option value="replace">替换整组反应</option><option value="append">追加到末尾</option>{storyMotionReactionSteps(selected.motion).length === 1 && targetSteps.map((_,index)=><option key={index} value={`step:${index}`}>替换第{index+1}段，保留该位置间隔</option>)}</select></label>}
      {selected.phase === "reaction" && placement === "append" && <label>追加段前间隔（毫秒）<input aria-label="追加段前间隔" type="number" min={0} max={5000} step={50} value={Number.isFinite(appendDelay)?appendDelay:""} onChange={event=>setAppendDelay(event.target.value === ""?NaN:Number(event.target.value))}/></label>}
      <p>仅更新{CHARACTER_PHASE_LABELS[selected.phase]}；已在局部编辑中设置的其他阶段保留原选择，首次局部套用时其他阶段均沿用前序表现。</p>
      <div className="fragment-actions"><button type="button" onClick={()=>apply(false)}>套入阶段草稿</button><button type="button" onClick={()=>apply(true)}>套入草稿并试看</button></div>
      </>}
      {draft && !characterFragmentEqual(selected,draft) && <p role="note">此处套用库中版本。未保存的修改可到“编辑所选片段”继续，并套入编辑结果。</p>}
      <details><summary>整理与导出片段</summary><label>新名称<input aria-label="片段新名称" maxLength={60} value={rename} onChange={event=>setRename(event.target.value)}/></label>
        <div className="fragment-actions"><button type="button" onClick={renameSelected}>重命名片段</button><button type="button" onClick={()=>{try{const next={...selected,name:copyName(selected.name,items)};write([...items,next],"片段副本已保存，可独立修改。");select(next);}catch(e){setFailure((e as Error).message);}}}>复制动作片段</button></div>
        <button type="button" onClick={()=>{const url=URL.createObjectURL(new Blob([exportCharacterMotionFragment(selected)],{type:"application/json"})),anchor=document.createElement("a");anchor.href=url;anchor.download="character-action.worldmotionfragment.json";anchor.click();setTimeout(()=>URL.revokeObjectURL(url),0);}}>导出动作片段</button>
        {confirmDelete?<div className="fragment-actions"><p>从片段库移除，也丢弃此片段尚未保存的修改；已套用的剧情保持。</p><button type="button" onClick={removeSelected}>确认删除片段</button><button type="button" onClick={()=>setConfirmDelete(false)}>保留片段</button></div>:<button type="button" onClick={()=>setConfirmDelete(true)}>删除片段</button>}
      </details>
    </fieldset>}
    {page === "edit" && selected && draft && <MotionViewScope name={`fragment:${selected.name}`} label={`动作片段 · ${selected.name}`}><CharacterMotionFragmentEditor key={selected.name} original={selected} draft={draft} onChange={editDraft} onSave={saveEdit} onApply={()=>{setContent("all");setPlacement("replace");try{const result=applyCharacterMotionFragment(motion,draft,"all","replace",previous);onDraft(result);onPhase(draft.phase);onPreview();setNotice("编辑结果已套入阶段草稿，可确认后应用剧情；库中版本按原样保留。");setFailure("");}catch(e){setFailure((e as Error).message);}}} onPreview={onPreviewMotion}/></MotionViewScope>}
    {page === "choose" && <details className="motion-transfer"><summary>导入其他作品的动作片段</summary><p>只添加到片段库，选用后再套入当前草稿；同名内容另存副本。</p><label>导入动作片段<input aria-label="导入动作片段" type="file" accept=".json,.worldmotionfragment.json,application/json" disabled={!!error} onChange={event=>{
      const file=event.target.files?.[0];event.target.value="";const token=++importing.current;if(!file)return;
      if(file.size>16384){setFailure("动作片段配置最大16KB。");return;}
      setBusy(true);setFailure("");void file.text().then(text=>{if(token !== importing.current)return;let item=importCharacterMotionFragment(text);const currentItems=latest.current.items;if(currentItems.some(old=>old.name === item.name))item={...item,name:copyName(item.name,currentItems)};write([...currentItems,item],"动作片段已导入库，可先选用与静音试看。");select(item);}).catch(e=>{if(token === importing.current)setFailure((e as Error).message);}).finally(()=>{if(token === importing.current)setBusy(false);});
    }}/></label>{busy && <button type="button" onClick={()=>{importing.current++;setBusy(false);setNotice("已停止读取，原片段库保留。");}}>停止读取片段</button>}</details>}
    {notice && <p role="status">{notice}</p>}{failure && <p role="alert">{failure}</p>}
  </section>;
}
