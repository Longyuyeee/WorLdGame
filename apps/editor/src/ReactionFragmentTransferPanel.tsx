import {useContext,useEffect,useRef,useState} from "react";
import {storyMotionReactionSteps,type StoryMotion} from "@world-studio/story-language";
import {ReactionFragmentLibraryContext,type ReactionDraftPreview} from "./ReactionFragmentLibraryContext";
import {selectReactionFragment,transferReactionFragment,type ReactionFragmentTransfer} from "./reaction-fragment-transfer";
import {extractCharacterMotionFragment,type CharacterMotionFragment} from "./character-motion-fragments";
import {characterFragmentChanges} from "./character-motion-fragment-editing";
import {CharacterFragmentPreview} from "./CharacterFragmentPreview";
import {CHARACTER_FRAGMENT_PARTS,type CharacterFragmentPart} from "./character-fragment-selection";
import {reactionTimelineKey,reactionTimelineSchedule} from "./character-reaction-timeline";

const names:Record<string,string>={nod:"点头",shake:"轻颤",pulse:"强调"};
const numeric=(v:string)=>v===""?NaN:Number(v),value=(v:number)=>Number.isFinite(v)?v:"";
export function ReactionFragmentTransferPanel({motion,selected,onAdopt,onPreview}:{motion:StoryMotion;selected:number;onAdopt:(motion:StoryMotion,index:number)=>void;onPreview?:ReactionDraftPreview|undefined}) {
 const library=useContext(ReactionFragmentLibraryContext),items=library?.items.filter(f=>f.phase==="reaction") ?? [];
 const [sourceName,setSourceName]=useState(items[0]?.name ?? ""),source=items.find(f=>f.name===sourceName);
 const steps=storyMotionReactionSteps(motion),[task,setTask]=useState<"source"|"place"|"review">("source");
 const [request,setRequest]=useState<ReactionFragmentTransfer>({sources:[0],mode:"insert",at:Math.min(selected+1,steps.length),remove:1,before:200,after:steps[selected+1]?.delay ?? 0,gaps:"source",gap:200,targets:[selected],content:"all",parts:["rotation"]});
 const [saveOpen,setSaveOpen]=useState(false),[name,setName]=useState(""),[notice,setNotice]=useState("");
 const edit=(patch:Partial<ReactionFragmentTransfer>)=>{setRequest(v=>({...v,...patch}));setNotice("");};
 const position=(mode:ReactionFragmentTransfer["mode"],at:number,remove=1)=>edit({mode,at,remove,before:at===0?motion.composition?.reactionDelay ?? 0:steps[at]?.delay ?? 200,after:steps[at+(mode==="replace"?remove:0)]?.delay ?? 0});
 let picked:CharacterMotionFragment|undefined,result:ReturnType<typeof transferReactionFragment>|undefined,before:CharacterMotionFragment|undefined,after:CharacterMotionFragment|undefined,error="";
 try{if(!source)throw Error("请先选择来源反应片段。");picked=selectReactionFragment(source,request.sources);result=transferReactionFragment(motion,source,request);before=extractCharacterMotionFragment(motion,"reaction","当前反应");after=extractCharacterMotionFragment(result.motion,"reaction","当前反应");}catch(e){error=(e as Error).message;}
 const changes=before && after?characterFragmentChanges(before,after):[],changed=!!result && reactionTimelineKey(result.motion)!==reactionTimelineKey(motion);
 const signature=reactionTimelineKey(motion)+JSON.stringify({source,request}),previewed=useRef(false),latest=useRef(onPreview);latest.current=onPreview;
 const endPreview=()=>{if(previewed.current){previewed.current=false;latest.current?.(null);}};
 useEffect(()=>()=>{if(previewed.current){previewed.current=false;latest.current?.(null);}},[signature]);
 const preview=(candidate:StoryMotion,label:string)=>{if(!onPreview)return;previewed.current=true;onPreview(candidate,label);};
 const total=(m:StoryMotion)=>`${storyMotionReactionSteps(m).length}段 · ${Math.round((reactionTimelineSchedule(m).at(-1)?.end ?? 0)-(reactionTimelineSchedule(m)[0]?.start ?? 0))}ms`;
 return <section className="reaction-fragment-transfer" aria-label="跨片段反应拼接">
  <header><strong>把常用动作拼成新的回应</strong><small>{source?`来源：${source.name} · 已选${request.sources.length}段`:"先挑选来源子段，再决定位置和取用维度。"}</small></header>
  <nav className="reaction-transfer-nav" aria-label="片段拼接步骤">{([["source","1 挑来源"],["place","2 放到哪里"],["review","3 对照采用"]] as const).map(([id,label])=><button type="button" key={id} aria-pressed={task===id} onClick={()=>setTask(id)}>{label}</button>)}</nav>
  {library?.error?<p role="alert">{library.error}</p>:!items.length?<p role="note">还没有人物反应片段。先在「保存复用 → 动作片段」存一段反应，或从独立阶段另存片段，再回来拼接。</p>:<>
  {task==="source" && <>
   <label>从哪个片段挑动作<select aria-label="拼接来源反应片段" value={sourceName} onChange={e=>{setSourceName(e.target.value);edit({sources:[0]});setSaveOpen(false);}}>{!source && <option value="" disabled>请选择反应片段</option>}{items.map(f=><option key={f.name} value={f.name}>{f.name} · {storyMotionReactionSteps(f.motion).length}段</option>)}</select></label>
   {source && <><fieldset className="reaction-transfer-picks"><legend>只带入勾选的来源段</legend>{storyMotionReactionSteps(source.motion).map((s,i)=><label className="reaction-transfer-check" key={i}><input type="checkbox" aria-label={`拼接来源第${i+1}段`} checked={request.sources.includes(i)} onChange={e=>edit({sources:e.target.checked?[...request.sources,i]:request.sources.filter(n=>n!==i)})}/><span><strong>{i+1} · {names[s.clip.kind]}</strong><small>{s.clip.duration}ms × {s.clip.repeat}次 · 段前{s.delay}ms{s.clip.shape?.path?" · 曲线":""}{s.clip.shape?.pivotX!==undefined?" · 自定中心":""}</small></span></label>)}</fieldset><div className="reaction-transfer-actions"><button type="button" onClick={()=>edit({sources:storyMotionReactionSteps(source.motion).map((_,i)=>i)})}>全选来源段</button><button type="button" onClick={()=>edit({sources:[]})}>清空来源选择</button></div>
   <p>按来源顺序带入。未选段的动作和播放时间不带入；勾选段之间沿用各段自己的段前间隔。来源片段的整组开始延迟不带入。</p>{picked && <CharacterFragmentPreview fragment={picked}/>}
   <button type="button" disabled={!picked} onClick={()=>setTask("place")}>选好来源，设置接收位置 →</button>
   <details open={saveOpen} onToggle={e=>setSaveOpen(e.currentTarget.open)}><summary>把所选来源段另存为片段</summary><label>新片段名称<input aria-label="所选子段新片段名称" maxLength={60} value={name} onChange={e=>setName(e.target.value)}/></label><button type="button" disabled={!picked || !name.trim() || !!library?.error} onClick={()=>{try{library!.save(selectReactionFragment(source!,request.sources,name.trim()));setNotice("所选来源段已另存为动作片段；当前反应草稿保持。 ");setSaveOpen(false);}catch(e){setNotice((e as Error).message);}}}>保存所选子段片段</button></details></>}
  </>}
  {task==="place" && <>
   <label>怎样放入当前回应<select aria-label="反应片段拼接方式" value={request.mode} onChange={e=>{const mode=e.target.value as typeof request.mode;position(mode,mode==="insert"?Math.min(selected+1,steps.length):Math.min(selected,Math.max(0,steps.length-1)));}}><option value="insert">插入新动作段</option><option value="replace">替换一段连续区间</option><option value="borrow">只向现有段借参数</option></select></label>
   {request.mode==="borrow"?<>
    <fieldset className="reaction-transfer-picks"><legend>接收哪些反应段</legend>{steps.map((s,i)=><label className="reaction-transfer-check" key={i}><input type="checkbox" aria-label={`拼接接收第${i+1}段`} checked={request.targets.includes(i)} onChange={e=>edit({targets:e.target.checked?[...request.targets,i]:request.targets.filter(n=>n!==i)})}/><span>第{i+1}段 · {names[s.clip.kind]}</span></label>)}</fieldset>
    <label>取用什么<select aria-label="跨片段取用内容" value={request.content} onChange={e=>edit({content:e.target.value as typeof request.content})}><option value="all">整段动作参数</option><option value="rhythm">仅节奏（时长、缓动、次数与关键帧）</option><option value="shape">仅外观，保留目标类型与节奏</option><option value="parts">自选参数维度</option></select></label>
    {request.content==="parts" && <fieldset className="reaction-transfer-picks"><legend>只取用勾选维度</legend>{(Object.entries(CHARACTER_FRAGMENT_PARTS) as [CharacterFragmentPart,string][]).map(([p,label])=><label className="reaction-transfer-check" key={p}><input type="checkbox" aria-label={`跨片段取用${label}`} checked={request.parts.includes(p)} onChange={e=>edit({parts:e.target.checked?[...request.parts,p]:request.parts.filter(n=>n!==p)})}/><span>{label}</span></label>)}</fieldset>}
    <p>单段来源可用于多个接收段，多段来源按勾选目标顺序一一对应。各位置间隔、整组延迟与未选段保持。</p>
   </>:<>
    <label>{request.mode==="insert"?"插入位置":"从哪里开始替换"}<select aria-label="反应片段接收位置" value={request.at} onChange={e=>position(request.mode,Number(e.target.value))}>{Array.from({length:steps.length+(request.mode==="insert"?1:0)},(_,i)=><option key={i} value={i}>{i===steps.length?"所有反应之后":`第${i+1}段${request.mode==="insert"?"之前":"开始"} · ${names[steps[i]!.clip.kind]}`}</option>)}</select></label>
    {request.mode==="replace" && <label>替换多少段<select aria-label="反应片段替换段数" value={request.remove} onChange={e=>position("replace",request.at,Number(e.target.value))}>{Array.from({length:Math.max(0,steps.length-request.at)},(_,i)=><option key={i} value={i+1}>{i+1}段 · 到第{request.at+i+1}段</option>)}</select></label>}
    <div className="reaction-transfer-gaps"><label>{request.at===0?"整组开始延迟":"新动作前间隔"}（ms）<input aria-label="拼接前间隔" type="number" min={0} max={5000} step={50} value={value(request.before)} onChange={e=>edit({before:numeric(e.target.value)})}/></label>{request.at+(request.mode==="replace"?request.remove:0)<steps.length && <label>接回后续段的间隔（ms）<input aria-label="拼接后间隔" type="number" min={0} max={5000} step={50} value={value(request.after)} onChange={e=>edit({after:numeric(e.target.value)})}/></label>}</div>
    {request.sources.length>1 && <><label>所选来源段之间<select aria-label="拼接内部间隔方式" value={request.gaps} onChange={e=>edit({gaps:e.target.value as typeof request.gaps})}><option value="source">沿用各段的来源间隔</option><option value="custom">统一设置内部间隔</option></select></label>{request.gaps==="custom" && <label>内部间隔（ms）<input aria-label="拼接内部间隔" type="number" min={0} max={5000} step={50} value={value(request.gap)} onChange={e=>edit({gap:numeric(e.target.value)})}/></label>}</>}
    <p>带入所选段的完整动作、路径与中心。后续反应顺延；退场仍按原来的参考点安排。片段来源与其他阶段保持。</p>
   </>}
   <button type="button" disabled={!result} onClick={()=>setTask("review")}>查看拼接结果 →</button>
  </>}
  {task==="review" && <>
   <div className="reaction-transfer-summary"><span>当前<strong>{total(motion)}</strong></span><span>取用后<strong>{result?total(result.motion):"参数待修正"}</strong></span></div>
   {result && <ol className="reaction-transfer-result" aria-label="拼接后的反应顺序">{reactionTimelineSchedule(result.motion).map((s,i)=><li key={i} data-changed={request.mode==="borrow"?request.targets.includes(i):i>=request.at && i<request.at+request.sources.length}><span>{i+1}</span><strong>{names[s.clip.kind]}</strong><small>{Math.round(s.start)}–{Math.round(s.end)}ms · {s.clip.repeat}次</small></li>)}</ol>}
   {!!changes.length && <details className="reaction-transfer-diff"><summary>参数对照 · {changes.length}项</summary>{changes.map(c=><div key={c.label}><strong>{c.label}</strong><small>当前：{c.before}</small><small>取用后：{c.after}</small></div>)}</details>}
   <p>这是候选结果。试看、切换来源和保存子段都不修改当前反应；采用后进入一次反应历史，再应用到剧情或保存方案。</p>
   {onPreview && <div className="reaction-transfer-actions"><button type="button" disabled={!picked} onClick={()=>picked && preview(picked.motion,`来源所选段 · ${source!.name}`)}>静音试看所选来源段</button><button type="button" disabled={!result} onClick={()=>result && preview(result.motion,`跨片段候选 · ${source!.name}`)}>静音试看拼接结果</button><button type="button" onClick={endPreview}>返回当前草稿预览</button></div>}
   <button type="button" className="reaction-transfer-adopt" disabled={!changed || !result} onClick={()=>{if(result){endPreview();onAdopt(result.motion,result.index);}}}>采用到反应草稿</button>
   {result && !changed && <p role="note">所选参数与当前相同，无需采用。</p>}
  </>}
  {!!error && <p role={request.sources.length?"alert":"note"}>{error}</p>}
  </>}
  {notice && <p role="status">{notice}</p>}
 </section>;
}
