import { useState } from "react";
import type { CanonicalProject } from "@world-studio/project-domain";
import { DEFAULT_CHARACTER_PLACEMENT, PLACEMENT_FIELDS, PLACEMENT_LIMITS, readCharacterPlacements, validCharacterPlacement, writeCharacterPlacements, type CharacterPlacement, type PlacementMode } from "./character-placement";

export function CharacterPlacementSettings({project,value,original,mode,onMode,keepPicture,onKeepPicture,onChange,onProjectChange}:{project:CanonicalProject;value:CharacterPlacement;original:CharacterPlacement;mode:PlacementMode;onMode:(mode:PlacementMode)=>void;keepPicture:boolean;onKeepPicture:(keep:boolean)=>void;onChange:(value:CharacterPlacement)=>void;onProjectChange:(project:CanonicalProject)=>void}) {
  const [name,setName]=useState(""),[notice,setNotice]=useState(""),[reuse,setReuse]=useState<"all"|"position"|"appearance">("all");
  let library:ReturnType<typeof readCharacterPlacements>=[],error="";try{library=readCharacterPlacements(project);}catch(e){error=(e as Error).message;}
  const labels={x:"站位横向",y:"站位纵向",scale:"人物大小",rotation:"人物旋转",anchorX:"站位水平锚点",anchorY:"站位垂直锚点"};
  return <section className="character-placement-settings" aria-label="人物站位与大小设置">
    <h3>人物站位与大小</h3><p>先摆好人物，再搭配动作。锚点决定立绘哪一点对着站位；各阶段的动作中心仍单独设置。</p>
    <label>画面操作<select aria-label="人物画面操作" value={mode} onChange={e=>onMode(e.target.value as PlacementMode)}><option value="position">移动站位</option><option value="scale">调整大小</option><option value="rotation">旋转立绘</option><option value="anchor">定位锚点</option></select></label>
    {mode === "anchor" && <label className="placement-check"><input type="checkbox" aria-label="换锚点时保持画面位置" checked={keepPicture} onChange={e=>onKeepPicture(e.target.checked)}/>拖动锚点时保持画面位置</label>}
    <div className="motion-shape-fields">{PLACEMENT_FIELDS.map(key=><label key={key}>{labels[key]}{key === "x" || key === "y"?"（%）":key === "rotation"?"（°）":""}<input aria-label={labels[key]} type="number" min={PLACEMENT_LIMITS[key][0]} max={PLACEMENT_LIMITS[key][1]} step="any" value={Number.isFinite(value[key])?value[key]:""} onChange={e=>onChange({...value,[key]:e.target.value === ""?NaN:Number(e.target.value)})}/></label>)}</div>
    {!validCharacterPlacement(value) && <p role="alert">位置0–100%，大小0.1–4，旋转−360–360°，锚点0–1；请补齐有效数值。</p>}
    <div className="placement-align" role="group" aria-label="人物快速站位">{[[20,"左侧"],[50,"居中"],[80,"右侧"]].map(([x,label])=><button type="button" key={x} onClick={()=>onChange({...value,x:Number(x)})}>{label}</button>)}<button type="button" onClick={()=>onChange({...value,y:100,anchorY:1})}>脚底对齐舞台底部</button></div>
    <div className="placement-align"><button type="button" onClick={()=>onChange(original)}>还原本次站位修改</button><button type="button" onClick={()=>onChange({...DEFAULT_CHARACTER_PLACEMENT})}>默认站位与大小</button></div>
    <details className="placement-library"><summary>保存与复用站位方案</summary><p>只保存位置、大小、旋转与锚点。套用时保留当前人物、表情、动作阶段和路径。</p>
      <label>方案名称<input aria-label="站位方案名称" maxLength={60} value={name} onChange={e=>setName(e.target.value)}/></label>
      <button type="button" disabled={!!error || !name.trim() || !validCharacterPlacement(value)} onClick={()=>{try{const entry={name:name.trim(),geometry:{...value}};onProjectChange(writeCharacterPlacements(project,[...library.filter(p=>p.name !== entry.name),entry]));setNotice(`已${library.some(p=>p.name === entry.name)?"更新":"保存"}站位方案“${entry.name}”，保存工程后可复用。`);}catch(e){setNotice((e as Error).message);}}}>{library.some(p=>p.name === name.trim())?"更新同名站位方案":"保存站位方案"}</button>
      <label>套用内容<select aria-label="站位方案套用内容" value={reuse} onChange={e=>setReuse(e.target.value as typeof reuse)}><option value="all">全部站位参数</option><option value="position">只借用位置</option><option value="appearance">只借用大小、旋转与锚点</option></select></label>
      <ul>{library.map(p=><li key={p.name}><span>{p.name}</span><button type="button" aria-label={`套用站位方案：${p.name}`} onClick={()=>{onChange(reuse === "position"?{...value,x:p.geometry.x,y:p.geometry.y}:reuse === "appearance"?{...value,scale:p.geometry.scale,rotation:p.geometry.rotation,anchorX:p.geometry.anchorX,anchorY:p.geometry.anchorY}:{...p.geometry});setNotice(`已将“${p.name}”载入当前人物草稿，可预览后应用。`);}}>套用</button><button type="button" aria-label={`删除站位方案：${p.name}`} onClick={()=>{onProjectChange(writeCharacterPlacements(project,library.filter(v=>v.name !== p.name)));setNotice("方案已从库中删除，已应用的剧情保留。");}}>删除</button></li>)}</ul>
      {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
    </details>
  </section>;
}
