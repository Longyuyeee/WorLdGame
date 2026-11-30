import {useContext,useEffect,useId,useRef,useState} from "react";
import type {StoryMotionClip,StoryMotionEnvelopePoint} from "@world-studio/story-language";
import {MotionEditingViewContext} from "./motion-editing-view";
import {CharacterPoseRangeLibraryContext} from "./CharacterPoseRangeLibraryContext";
import {POSE_AXES,POSE_RANGE_BYTES,captureCharacterPoseRange,moveCharacterPoseRange,stretchCharacterPoseRange,editCharacterPoseRange,pasteCharacterPoseRange,exportCharacterPoseRange,importCharacterPoseRange,type CharacterPoseRange,type PoseAxis,type PoseRangePaste} from "./character-pose-ranges";
import "./styles/character-pose-ranges.css";
const number=(v:string)=>v === ""?NaN:Number(v),finite=(v:number)=>Number.isFinite(v)?v:"",round=(v:number)=>Number(v.toFixed(2)),unitName={px:"像素",stage:"舞台%",character:"立绘%"};
export function CharacterPoseRangePanel({prefix,clip,indices,axis,focus,onChange}:{prefix:string;clip:StoryMotionClip;indices:readonly number[];axis:PoseAxis;focus:number;onChange:(clip:StoryMotionClip,indices:readonly number[])=>void}) {
  const context=useContext(MotionEditingViewContext),library=useContext(CharacterPoseRangeLibraryContext),owner=useId(),preview=context?.previewPoseClip;
  const [task,setTask]=useState<"edit"|"paste"|"library">("edit"),[name,setName]=useState("动作区间"),[notice,setNotice]=useState(""),[clipboard,setClipboard]=useState<CharacterPoseRange|null>(()=>context?.values.get("pose-range-clipboard") as CharacterPoseRange ?? null),[source,setSource]=useState("clipboard");
  const [action,setAction]=useState<"move"|"stretch"|"easing"|"mirror"|"delete">("move"),[timeDelta,setTimeDelta]=useState(0),[valueDelta,setValueDelta]=useState(0),[percent,setPercent]=useState(100),[easing,setEasing]=useState<StoryMotionEnvelopePoint["easing"]>("ease-in-out");
  const [options,setOptions]=useState<PoseRangePaste>({mode:"replace",axes:["x","y","rotation","scale"],easing:false,timing:false,start:75,span:20,reinterpretUnit:false});
  const [selectedName,setSelectedName]=useState(""),[query,setQuery]=useState(""),[trash,setTrash]=useState<CharacterPoseRange|null>(null),[busy,setBusy]=useState(false),reading=useRef(0),showing=useRef(false);
  const clearPreview=()=>{if(showing.current){preview?.(null,"",owner);showing.current=false;}};
  useEffect(()=>()=>{reading.current++;if(showing.current)preview?.(null,"",owner);},[preview,owner]);
  useEffect(()=>{clearPreview();},[JSON.stringify(clip),indices.join(","),axis]);
  const cancelRead=()=>{reading.current++;setBusy(false);};
  const navigate=(next:typeof task)=>{cancelRead();clearPreview();setTask(next);setNotice("");};
  const copy=(range:CharacterPoseRange)=>{const value=structuredClone(range);context?.values.set("pose-range-clipboard",value);setClipboard(value);setSource("clipboard");};
  const act=(run:()=>void)=>{try{run();}catch(e){setNotice((e as Error).message);}};
  const patch=(next:Partial<PoseRangePaste>)=>{clearPreview();setOptions(v=>({...v,...next}));};
  const items=library?.items ?? [],selected=items.find(r=>r.name === selectedName),range=source === "clipboard"?clipboard:items.find(r=>`saved:${r.name}` === source);
  let captured:CharacterPoseRange|undefined,captureError="",candidate:{clip:StoryMotionClip;indices:readonly number[]}|undefined,error="";
  try{captured=captureCharacterPoseRange(clip,indices,name);}catch(e){captureError=(e as Error).message;}
  try{
    if(task === "edit")candidate={clip:action === "move"?moveCharacterPoseRange(clip,indices,timeDelta,axis,valueDelta):action === "stretch"?stretchCharacterPoseRange(clip,indices,percent):editCharacterPoseRange(clip,indices,action === "easing"?easing:action),indices:action === "delete"?[]:indices};
    if(task === "paste"){if(!range)throw Error("先复制所选帧、选择工程区间，或导入区间文件。");candidate=pasteCharacterPoseRange(clip,indices,range,{...options,span:range.points.length === 1?0:options.span});}
  }catch(e){error=(e as Error).message;}
  const changed=!!candidate && JSON.stringify(candidate.clip) !== JSON.stringify(clip),differentUnit=!!range && range.unit !== (clip.shape?.unit ?? "px");
  const download=(r:CharacterPoseRange)=>{const text=exportCharacterPoseRange(r),url=URL.createObjectURL(new Blob([text],{type:"application/json"})),a=document.createElement("a");a.href=url;a.download="character-range.worldposerange.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),0);};
  return <section className="pose-range-panel" aria-label={`${prefix}区间编辑与复用`}>
    <nav className="motion-clip-task-nav" aria-label={`${prefix}区间任务`}>{([['edit','批量调整'],['paste','粘贴区间'],['library','常用区间']] as const).map(([id,label])=><button type="button" key={id} aria-pressed={task === id} onClick={()=>navigate(id)}>{label}</button>)}</nav>
    <header><strong>已选{indices.length}帧</strong><span>{captured?`${round(captured.points.at(-1)!.at*clip.duration/100)}ms跨度`:"勾选曲线下方的姿态帧"}</span></header>
    <div className="pose-range-actions"><button type="button" disabled={!captured} onClick={()=>captured && act(()=>{clearPreview();copy(captured);setNotice(`已复制${captured.points.length}帧；可换一段动作后粘贴，或保存为常用区间。`);})}>复制所选帧</button>{clipboard && <small>剪贴板：{clipboard.name} · {clipboard.points.length}帧</small>}</div>
    {task === "edit" && <><label>批量操作<select aria-label={`${prefix}批量操作`} value={action} onChange={e=>{clearPreview();setAction(e.target.value as typeof action);}}><option value="move">整体平移时间与当前维度</option><option value="stretch">缩放所选区间时间</option><option value="easing">统一所选帧缓动</option><option value="mirror">所选姿态左右镜像</option><option value="delete">删除所选帧</option></select></label>
      {action === "move" && <div className="pose-range-fields"><label>时间平移（百分点）<input aria-label={`${prefix}区间时间平移`} type="number" step={.1} value={finite(timeDelta)} onChange={e=>{clearPreview();setTimeDelta(number(e.target.value));}}/></label><label>{POSE_AXES[axis]}增量<input aria-label={`${prefix}区间维度增量`} type="number" step={axis === "scale"?.01:.1} value={finite(valueDelta)} onChange={e=>{clearPreview();setValueDelta(number(e.target.value));}}/></label></div>}
      {action === "stretch" && <label>以所选首帧为起点，时间比例（%）<input aria-label={`${prefix}区间时间比例`} type="number" min={10} max={1000} value={finite(percent)} onChange={e=>{clearPreview();setPercent(number(e.target.value));}}/></label>}
      {action === "easing" && <label>到下一帧的缓动<select aria-label={`${prefix}区间统一缓动`} value={easing} onChange={e=>{clearPreview();setEasing(e.target.value as typeof easing);}}><option value="linear">匀速</option><option value="ease-in">缓入</option><option value="ease-out">缓出</option><option value="ease-in-out">缓入缓出</option></select></label>}
      <small>只改勾选的帧，起止与未选帧保留。整体移动保持相对距离；与未选帧冲突时先调整增量。曲线拖动也会整体移动所选帧。</small>
    </>}
    {task === "paste" && <>
      <label>来源区间<select aria-label={`${prefix}粘贴来源`} value={source} onChange={e=>{clearPreview();setSource(e.target.value);}}><option value="clipboard">{clipboard?`剪贴板 · ${clipboard.name} · ${clipboard.points.length}帧`:"剪贴板为空"}</option>{items.map(r=><option key={r.name} value={`saved:${r.name}`}>{r.name} · {r.points.length}帧</option>)}</select></label>
      {range && <small>来源：{range.points.length}帧 · {unitName[range.unit]} · {round(range.points.at(-1)!.at*range.sourceDuration/100)}ms跨度，保存为独立快照。</small>}
      <label>怎样放入当前动作<select aria-label={`${prefix}粘贴方式`} value={options.mode} onChange={e=>patch({mode:e.target.value as PoseRangePaste["mode"]})}><option value="replace">逐帧取用到勾选目标，保留目标时间</option><option value="insert">插入新区间，保留现有帧</option><option value="overwrite">覆盖这个时间范围内的帧</option></select></label>
      <fieldset className="pose-range-checks"><legend>取用哪些姿态参数</legend>{(Object.entries(POSE_AXES) as [PoseAxis,string][]).map(([id,label])=><label key={id}><input aria-label={`${prefix}粘贴${label}`} type="checkbox" checked={options.axes.includes(id)} onChange={e=>patch({axes:e.target.checked?[...options.axes,id]:options.axes.filter(a=>a !== id)})}/>{label}</label>)}<label><input aria-label={`${prefix}粘贴缓动`} type="checkbox" checked={options.easing} onChange={e=>patch({easing:e.target.checked})}/>节点缓动</label></fieldset>
      <button type="button" onClick={()=>patch({axes:[axis],easing:false,timing:false})}>只取当前曲线维度</button>
      {options.mode === "replace"?<label className="pose-range-check"><input aria-label={`${prefix}粘贴时间分布`} type="checkbox" checked={options.timing} onChange={e=>patch({timing:e.target.checked})}/>同时取用时间分布，适合所选目标的首尾时间</label>:<>
        <div className="pose-range-fields"><label>开始位置（%）<input aria-label={`${prefix}粘贴开始位置`} type="number" min={.01} max={99.99} step={.1} value={finite(options.start)} onChange={e=>patch({start:number(e.target.value)})}/></label><label>区间长度（百分点）<input aria-label={`${prefix}粘贴区间长度`} type="number" min={.01} max={99.99} step={.1} disabled={range?.points.length === 1} value={range?.points.length === 1?0:finite(options.span)} onChange={e=>patch({span:number(e.target.value)})}/></label></div>
        {range && <div className="pose-range-actions"><button type="button" onClick={()=>patch({span:range.points.at(-1)!.at})}>沿用来源时间比例</button><button type="button" onClick={()=>patch({span:round(range.points.at(-1)!.at*range.sourceDuration/clip.duration)})}>保持来源毫秒跨度</button><button type="button" onClick={()=>patch({start:round(Math.min(95,clip.shape?.envelope?.[focus]?.at ?? 75)+.01)})}>从当前帧之后开始</button></div>}
        <small>新增帧的未勾选维度从目标该时刻采样，插入后按新节点连接。覆盖只移除指定时间范围内的中间帧，起止帧固定保留。</small>
      </>}
      {differentUnit && <label className="pose-range-check"><input aria-label={`${prefix}按目标单位解释位移`} type="checkbox" checked={options.reinterpretUnit} onChange={e=>patch({reinterpretUnit:e.target.checked})}/>按目标单位使用来源的位移数值（不做尺寸换算）</label>}
    </>}
    {task !== "library" && <>{error && (task === "edit" && !indices.length?<small>{error}</small>:<p role="alert">{error}</p>)}{candidate && <small>结果共{candidate.clip.shape?.envelope?.length ?? 0}帧；只有点击采用才更新本段草稿。</small>}<div className="pose-range-actions">{preview && <button type="button" disabled={!changed} onClick={()=>candidate && act(()=>{preview(candidate!.clip,"关键帧区间候选 · 仅静音试看",owner);showing.current=true;setNotice("正在试看候选；当前动作未改变。");})}>试看区间结果</button>}{preview && <button type="button" onClick={()=>{clearPreview();setNotice("已返回当前动作。");}}>返回当前动作</button>}<button type="button" disabled={!changed} onClick={()=>candidate && act(()=>{clearPreview();onChange(candidate!.clip,candidate!.indices);if(task === "paste")setTask("edit");setNotice("已采用到本段草稿，可用上方反应编辑历史撤销。");if(task === "edit" && action === "move"){setTimeDelta(0);setValueDelta(0);}if(task === "edit" && action === "stretch")setPercent(100);})}>采用区间更改</button></div></>}
    {task === "library" && <>
      <label>所选帧存为什么区间<input aria-label={`${prefix}区间名称`} maxLength={60} value={name} onChange={e=>setName(e.target.value)}/></label>
      <div className="pose-range-actions"><button type="button" disabled={!captured || !library || !!library.error || items.some(r=>r.name === name.trim())} onClick={()=>captured && act(()=>{library!.save(captured);setSelectedName(captured!.name);setNotice("区间已保存到工程；剧情未改变。");})}>保存所选帧为常用区间</button>{items.some(r=>r.name === name.trim()) && <button type="button" disabled={!captured || !!library?.error} onClick={()=>captured && act(()=>{library!.save(captured,true);setSelectedName(captured!.name);setNotice("已更新同名区间，已粘贴的动作保留。");})}>更新同名区间</button>}</div>
      {captureError && <small>{captureError}</small>}{!library && <small>当前入口仍可复制与导入导出；工程区间库需在项目编辑窗口使用。</small>}
      {items.length>5 && <label>查找常用区间<input aria-label={`${prefix}查找常用区间`} value={query} onChange={e=>setQuery(e.target.value)}/></label>}
      <label>工程中的常用区间<select aria-label={`${prefix}常用区间`} value={selectedName} onChange={e=>setSelectedName(e.target.value)}><option value="">选择区间…</option>{items.filter(r=>r.name.includes(query) || r.name === selectedName).map(r=><option key={r.name} value={r.name}>{r.name} · {r.points.length}帧</option>)}</select></label>
      <div className="pose-range-actions"><button type="button" disabled={!selected} onClick={()=>selected && act(()=>{clearPreview();copy(selected);navigate("paste");})}>用作粘贴来源</button><button type="button" disabled={!selected || !!library?.error} onClick={()=>selected && act(()=>{library!.remove(selected.name);setTrash(selected);setSelectedName("");setNotice("已移出区间，可在本窗口撤销。");})}>移出常用区间</button>{trash && <button type="button" onClick={()=>act(()=>{library!.save(trash);setSelectedName(trash.name);setTrash(null);setNotice("已恢复移出的区间。");})}>撤销移出区间</button>}</div>
      <details><summary>带到其他工程：区间文件</summary><button type="button" disabled={!selected && !captured} onClick={()=>act(()=>{const value=selected ?? captured;if(!value)throw Error("先勾选姿态帧或选择工程区间。");download(value);setNotice(`已导出“${value.name}”，不包含人物素材。`);})}>导出姿态区间</button><small>优先导出库中所选区间，未选时导出当前勾选帧。文件最大16KB。</small>
        <label>导入姿态区间<input aria-label={`${prefix}导入姿态区间`} type="file" accept=".json,.worldposerange.json,application/json" onChange={e=>{const file=e.target.files?.[0];e.target.value="";cancelRead();if(!file)return;if(file.size>POSE_RANGE_BYTES){setNotice("区间文件最大16KB。");return;}const token=++reading.current;setBusy(true);void file.text().then(text=>{if(token !== reading.current)return;const range=importCharacterPoseRange(text);clearPreview();copy(range);cancelRead();setTask("paste");setNotice("区间已载入剪贴板，尚未写入工程或当前动作。");}).catch(e=>{if(token === reading.current)setNotice((e as Error).message);}).finally(()=>{if(token === reading.current)setBusy(false);});}}/></label>{busy && <button type="button" onClick={cancelRead}>取消读取区间</button>}
      </details>
      {library?.error && <p role="alert">{library.error}</p>}
    </>}
    {notice && <p role="status">{notice}</p>}
  </section>;
}
