import { LayoutMotionPresetVisual,layoutMotionPresetDescription } from "./LayoutMotionPresetVisual";
import { useLayoutMotionReuseView } from "./layout-motion-reuse-view";
import { LayoutMotionReusePreview,type LayoutMotionPreviewContext } from "./LayoutMotionReusePreview";
import { LayoutMotionSelectionFields } from "./LayoutMotionSelectionFields";
import { applyLayoutMotionSelection,layoutMotionSelectionChanges,type LayoutMotionSelection } from "./layout-motion-selection";
import { useEffect, useRef, useState } from "react";
import { WEB_LAYOUT_MOTION_PHASE_LABELS, WEB_LAYOUT_MOTION_TEMPLATE_LIMIT, webLayoutMotionCycleDuration, webLayoutMotionEffects, webLayoutMotionSchedule, type WebLayoutMotionCue, type WebLayoutMotionPhase, type WebLayoutMotionTemplate } from "@world-studio/project-domain";
import { applyMotionPreset, BUILTIN_MOTION_PRESETS, motionPresetUnavailable, saveMotionPreset, type MotionPresetApplyMode } from "./layout-motion-presets";
import { withMotionEffects } from "./layout-motion-composition";
import "./styles/layout-motion-presets.css";

export function LayoutMotionPresetDialog({ phase, cue, effectId, library, onLibraryChange, onApply, onClose,previewContext,viewMemory,viewScope="motion" }: { viewMemory?:Map<string,unknown>|undefined;viewScope?:string|undefined;previewContext?:LayoutMotionPreviewContext|undefined;phase: WebLayoutMotionPhase; cue: WebLayoutMotionCue | undefined; effectId: string | undefined; library: readonly WebLayoutMotionTemplate[]; onLibraryChange?: ((rows: readonly WebLayoutMotionTemplate[]) => void) | undefined; onApply: (cue: WebLayoutMotionCue) => void; onClose: () => void }) {
  const viewKey=(key:string)=>`${viewScope}:${key}`;
  const dialog = useRef<HTMLDialogElement>(null), [task, setTask] = useState(effectId ? "save" : "browse"), [collection, setCollection] = useLayoutMotionReuseView(viewMemory,viewKey("collection"),library.length ? "project" : "builtins");
  const [search, setSearch] = useLayoutMotionReuseView(viewMemory,viewKey("search"),""), [availableOnly, setAvailableOnly] = useLayoutMotionReuseView(viewMemory,viewKey("available"),true), [selection, setSelection] = useLayoutMotionReuseView(viewMemory,viewKey("selection"),""), [name, setName] = useLayoutMotionReuseView(viewMemory,viewKey("name"),""), [sameName, setSameName] = useLayoutMotionReuseView<"copy" | "replace">(viewMemory,viewKey("sameName"),"copy"), [message, setMessage] = useState(""), [error, setError] = useState("");
  const [applyMode, setApplyMode] = useLayoutMotionReuseView<MotionPresetApplyMode|"parts">(viewMemory,viewKey("applyMode"),effectId ? "selected" : "replace");
  const [parts,setParts]=useLayoutMotionReuseView<LayoutMotionSelection>(viewMemory,viewKey("parts"),{fields:["duration"],...(effectId?{targets:[effectId]}:{})});
  const [preview,setPreview]=useState<{cue:WebLayoutMotionCue;phase:WebLayoutMotionPhase;label:string;serial:number}|null>(null);
  const [customOnly,setCustomOnly]=useLayoutMotionReuseView(viewMemory,viewKey("customOnly"),false);
  const effect = cue && effectId ? webLayoutMotionEffects(cue, phase).find(row => row.id === effectId) : undefined, source = cue && effect ? withMotionEffects(cue, [effect]) : cue;
  const entries = collection === "project" ? library : BUILTIN_MOTION_PRESETS;
  const filtered = entries.filter(row => (!availableOnly || applyMode === "parts" || !motionPresetUnavailable(row, phase)) && (!customOnly || webLayoutMotionEffects(row.cue,row.phase).every(item=>item.preset === "custom")) && `${row.name} ${WEB_LAYOUT_MOTION_PHASE_LABELS[row.phase]} ${layoutMotionPresetDescription(row)} ${webLayoutMotionEffects(row.cue,row.phase).map(item=>item.name).join(" ")}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  const selected = filtered.find(row => row.id === selection) ?? filtered[0], reason = selected && applyMode !== "parts" ? motionPresetUnavailable(selected, phase) : "";
  const duplicate = library.some(row => row.name.trim().toLocaleLowerCase() === name.trim().toLocaleLowerCase());
  const onlySingle = selected && webLayoutMotionEffects(selected.cue, selected.phase).length === 1;
  let candidate:WebLayoutMotionCue|undefined,applyError="";
  if(selected)try{candidate=applyMode === "parts"?applyLayoutMotionSelection(cue,phase,selected,parts):applyMotionPreset(cue,phase,selected,applyMode,effectId);}catch(e){applyError=(e as Error).message;}else applyError="请选择一个预设。";
  const changes=candidate?layoutMotionSelectionChanges(cue,candidate,phase):[];
  const showPreview=(value:WebLayoutMotionCue,stage:WebLayoutMotionPhase,label:string)=>{setPreview({cue:value,phase:stage,label,serial:Date.now()});setTask("preview");};
  useEffect(() => { dialog.current?.showModal(); }, []);
  const run = (action: () => void) => { setError(""); try { action(); } catch (error) { setError((error as Error).message); } };
  return <dialog ref={dialog} className="layout-motion-preset-dialog" aria-label="动效预设库" onCancel={event => { event.preventDefault(); onClose(); }}>
    <header><div><small>MOTION LIBRARY</small><h2>把调好的效果继续用起来</h2><p>当前阶段：{WEB_LAYOUT_MOTION_PHASE_LABELS[phase]} · 工程预设 {library.length}/{WEB_LAYOUT_MOTION_TEMPLATE_LIMIT}</p></div><button type="button" onClick={onClose}>关闭动效预设库</button></header>
    <nav aria-label="动效预设任务"><button type="button" aria-pressed={task === "browse"} onClick={() => { setTask("browse"); setError(""); }}>选择与套用</button><button type="button" aria-pressed={task === "save"} disabled={!source || !onLibraryChange} onClick={() => { setTask("save"); setError(""); }}>保存当前{effect ? "效果" : "阶段"}</button>{preview && previewContext && <button type="button" aria-pressed={task === "preview"} onClick={()=>setTask("preview")}>独立静音试看</button>}</nav>
    <div className="layout-motion-preset-body">{task === "preview" && preview && previewContext?<><button type="button" onClick={()=>{setTask("browse");setPreview(null);}}>返回取用设置</button><LayoutMotionReusePreview context={previewContext} phase={preview.phase} cue={preview.cue} label={preview.label} serial={preview.serial}/></>:task === "save" ? <section aria-label="保存动效预设">
      <p>保存{effect ? `“${effect.name}”一个效果` : "当前阶段的全部视觉效果"}，包括名称、启停、顺序与参数。开始、停止和循环由使用它的组件决定。</p>
      <label>预设名称<input aria-label="动效预设名称" maxLength={60} value={name} placeholder={effect?.name ?? `${WEB_LAYOUT_MOTION_PHASE_LABELS[phase]}组合`} onChange={event => setName(event.target.value)} /></label>
      {duplicate && <label>已有同名预设<select aria-label="动效预设同名处理" value={sameName} onChange={event => setSameName(event.target.value as "copy" | "replace")}><option value="copy">另存副本</option><option value="replace">覆盖同名，已套用的组件保持</option></select></label>}
      <button type="button" disabled={!source || !onLibraryChange || !name.trim()} onClick={() => run(() => { const saved = saveMotionPreset(library, phase, source!, name, sameName); onLibraryChange!(saved.library); setSelection(saved.preset.id); setCollection("project"); setSearch(""); setTask("browse"); setMessage(`“${saved.preset.name}”已存入外观草稿，应用外观并保存工程后保留。`); })}>保存为工程动效预设</button>
    </section> : <>
      <nav aria-label="动效预设来源"><button type="button" aria-pressed={collection === "builtins"} onClick={() => { setCollection("builtins"); setSelection(""); }}>内置组合</button><button type="button" aria-pressed={collection === "project"} onClick={() => { setCollection("project"); setSelection(""); }}>我的工程 · {library.length}</button></nav>
      <label>搜索预设<input aria-label="搜索动效预设" type="search" value={search} onChange={event => setSearch(event.target.value)} /></label>
      {applyMode !== "parts" && <label className="layout-motion-preset-check"><input type="checkbox" checked={availableOnly} onChange={event => setAvailableOnly(event.target.checked)} />只显示当前阶段可用项</label>}{applyMode === "parts" && <small>分项可跨阶段借用播放参数，结果按当前阶段校验；只选择自定属性时可借用位移等属性。</small>}
      <label className="layout-motion-preset-check"><input type="checkbox" aria-label="只看可按属性取用的自定预设" checked={customOnly} onChange={e=>{setCustomOnly(e.target.checked);setSelection("");}}/>只看自定属性预设</label>
      <div className="layout-motion-preset-browser"><ul aria-label="动效预设列表">{filtered.map(row => <li key={row.id}><button type="button" aria-label={`选择动效预设：${row.name}`} aria-pressed={row.id === selected?.id} onClick={() => setSelection(row.id)}><LayoutMotionPresetVisual preset={row}/><strong>{row.name}</strong><small>{WEB_LAYOUT_MOTION_PHASE_LABELS[row.phase]} · {webLayoutMotionEffects(row.cue, row.phase).length} 项 · {webLayoutMotionCycleDuration(row.cue, row.phase)} ms</small></button></li>)}</ul>
        <section aria-label="所选动效预设">{selected ? <><h3>{selected.name}</h3><LayoutMotionPresetVisual preset={selected}/><p>{selected.cue.mode === "sequence" ? "依次播放" : "同时播放"} · 一轮 {webLayoutMotionCycleDuration(selected.cue, selected.phase)} ms</p><ol>{webLayoutMotionSchedule(selected.cue, selected.phase).map(row => <li key={row.effect.id}>{row.effect.name} · {row.start === null ? "已停用" : `${row.start}–${row.end} ms`}</li>)}</ol>
          {reason && <p role="status">{reason}</p>}
          <label>套用范围<select aria-label="动效预设套用范围" value={applyMode} onChange={event => {setApplyMode(event.target.value as MotionPresetApplyMode|"parts");setError("");}}><option value="parts">自选参数与目标效果项</option><option value="replace">替换本阶段效果</option><option value="append">追加到本阶段</option><option value="selected" disabled={!effectId || !onlySingle}>仅替换所选效果</option></select></label>
          {applyMode === "parts" && <LayoutMotionSelectionFields target={cue} phase={phase} source={selected} value={parts} onChange={value=>{setParts(value);setError("");}}/>}
          {applyMode !== "parts" && <p>{applyMode === "append" ? "追加后按当前阶段的组合方式播放；原单效果会转为同时播放组合。" : applyMode === "selected" ? "只替换所选项的视觉参数，保留它在当前列表的位置。" : "替换当前阶段的视觉效果。"}目标组件的开始、停止、循环、其他阶段、动作和外观保持。</p>}
          {applyError && !reason && <small role="status">{applyError}</small>}
          {candidate && <details className="layout-motion-reuse-changes"><summary>套用前对照 · {changes.length}项更改</summary><div>{changes.length?changes.map(row=><div key={row.label}><strong>{row.label}</strong><span><small>当前</small>{row.before}</span><span><small>取用后</small>{row.after}</span></div>):<p>所选参数与当前相同。</p>}</div></details>}
          {previewContext && <div className="layout-motion-selection-actions"><button type="button" onClick={()=>showPreview(selected.cue,selected.phase,`来源 · ${selected.name}`)}>静音试看来源动效</button><button type="button" disabled={!candidate} onClick={()=>candidate && showPreview(candidate,phase,`取用结果 · ${selected.name}`)}>静音试看取用结果</button></div>}
          <button type="button" disabled={!candidate || applyMode === "parts" && !changes.length} onClick={() => run(() => { if(candidate){onApply(candidate);onClose();} })}>套用并试播</button>
          {collection === "project" && onLibraryChange && <button type="button" onClick={() => { onLibraryChange(library.filter(row => row.id !== selected.id)); setSelection(""); setMessage("预设已从草稿移除，已套用组件保持。关闭后可撤销外观调整恢复。"); }}>移除所选动效预设</button>}
        </> : <p>没有匹配项。可更换来源、清空搜索，或保存当前阶段。</p>}</section>
      </div>
    </>}</div>
    {message && <p role="status" className="layout-motion-preset-message">{message}</p>}{error && <p role="alert" className="layout-motion-preset-message">{error}</p>}
    <footer>套用进入当前外观草稿，可继续调参、撤销或放弃；预设与组件各自独立。</footer>
  </dialog>;
}
