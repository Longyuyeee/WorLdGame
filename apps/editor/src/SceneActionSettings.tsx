import {useRef, useState} from "react";
import {sceneActionsOverlap, sceneActionBox, webPlayerCoverAssets, type ActivityBoard, type ActivityMapPoint, type CanonicalProject, type JsonObject} from "@world-studio/project-domain";
import type {AssetLibraryReader} from "./asset-library-card";
import {useWipeArtwork} from "./WipeRegionDialog";
import "./styles/scene-actions.css";

// Keep partial numbers local. Clamping "2" while the author is typing
// "29.5" would replace the first digit with the edge of the safe area.
function SceneCoordinate({value,min,max,commit}:{
  value:number;min:number;max:number;commit:(value:number)=>void;
}) {
  const [draft,setDraft]=useState<string>();
  return <input type="number" min={min} max={max} step="0.5" value={draft ?? value}
    onChange={event=>setDraft(event.currentTarget.value)}
    onBlur={event=>{
      const next=event.currentTarget.valueAsNumber;
      if(Number.isFinite(next) && next!==value)commit(next);
      setDraft(undefined);
    }}
    onKeyDown={event=>{
      if(event.key==="Enter" && !event.nativeEvent.isComposing) {
        event.preventDefault();
        event.currentTarget.blur();
      } else if(event.key==="Escape" && draft!==undefined) {
        event.stopPropagation();
        event.preventDefault();
        setDraft(undefined);
      }
    }}/>;
}

export function SceneActionSettings({board, options, project, reader, update}:{
  board:ActivityBoard; options:readonly {id:string;label:string}[];
  project:CanonicalProject; reader:AssetLibraryReader|null; update:(board:ActivityBoard)=>void;
}) {
  const [selected,setSelected]=useState("");
  function select(id:string){
    if(id!==current?.id){setSwapTarget("");setNotice("");}
    setSelected(id);
  }
  const [swapTarget,setSwapTarget]=useState("");
  const [notice,setNotice]=useState("");
  const [shift,setShift]=useState(0);
  const [open,setOpen]=useState(false);
  const drag=useRef<{id:string;dx:number;dy:number;pointer:number} | null>(null);
  const current=options.find(o=>o.id===selected) ?? options[0];
  const targets=board.sceneActions ?? {};
  const placed=options.filter(o=>Object.hasOwn(targets,o.id));
  const point=current && targets[current.id];
  const partners=placed.filter(o=>o!==current);
  const partner=partners.find(o=>o.id===swapTarget);
  function swap(){
    if(!current || !point || !partner)return;
    update({...board,sceneActions:{...targets,[current.id]:targets[partner.id]!,[partner.id]:point}});
    setNotice("已互换位置和大小，再次互换可还原。");
  }
  const shot=board.scenery?.[shift] ?? board.scenery?.[0];
  const image=webPlayerCoverAssets(project).find(a=>(a.assetId ?? a.id)===shot?.background);
  const src=useWipeArtwork(open ? image?.source as JsonObject|undefined : undefined,reader);
  if(!current)return null;
  function replace(id:string,next?:ActivityMapPoint) {
    setNotice("");
    const {sceneActions,...rest}=board;
    const points={...sceneActions};
    if(next)points[id]=sceneActionBox(next);
    else delete points[id];
    update(Object.keys(points).length ? {...rest,sceneActions:points} : rest);
  }
  function position(event:React.PointerEvent<HTMLDivElement>) {
    const rect=event.currentTarget.getBoundingClientRect();
    return {x:100*(event.clientX-rect.left)/rect.width,y:100*(event.clientY-rect.top)/rect.height};
  }
  const overlaps=point && placed.filter(o=>o!==current && sceneActionsOverlap(point,targets[o.id]!));
  return <details className="scene-action-settings" onToggle={e=>{
    const panel=e.currentTarget;
    setOpen(panel.open);
    if(panel.open)panel.scrollIntoView({block:"nearest"});
  }}>
    <summary>场景行动 · 已放置 {placed.length} / {options.length}</summary>
    <p>选行动，在图上点一下放置，拖动色块可微调。所有时段共用位置。未放置的行动留在底栏，超过两个同时可见时自动用列表。</p>
    <div className="scene-tools">
      <label>定位行动<select aria-label="定位行动" value={current.id} onChange={e=>select(e.target.value)}>
        {options.map(o=><option key={o.id} value={o.id}>{o.label}{targets[o.id] ? " · 已放置" : ""}</option>)}
      </select></label>
      {!!board.scenery?.length && <label>预览时段<select aria-label="预览时段" value={board.scenery.indexOf(shot!)} onChange={e=>setShift(Number(e.target.value))}>
        {board.scenery.map((row,i)=><option key={i} value={i}>{row.name}</option>)}
      </select></label>}
      <button type="button" disabled={!point} onClick={()=>replace(current.id)}>移回列表</button>
    </div>
    <div className="scene-placement" onPointerDown={event=>{
      if(event.button!==0 || !event.isPrimary)return;
      const {x,y}=position(event);
      const id=(event.target as Element).closest("button")?.dataset.actionId;
      const from=id ? targets[id] : undefined;
      if(id && from) {
        select(id);
        drag.current={id,dx:x-from.x,dy:y-from.y,pointer:event.pointerId};
        event.currentTarget.setPointerCapture(event.pointerId);
      } else replace(current.id,{...point,x:Math.round(x),y:Math.round(y)});
    }} onPointerMove={event=>{
      const moving=drag.current;
      if(!moving || moving.pointer!==event.pointerId)return;
      const {x,y}=position(event);
      replace(moving.id,{...targets[moving.id],x:Math.round(x-moving.dx),y:Math.round(y-moving.dy)});
    }} onLostPointerCapture={()=>{drag.current=null;}}>
      {src ? <img src={src} draggable={false} alt="时段背景"/> : <small>在「时段画面」设置底图，或按比例定位</small>}
      {placed.map(o=>{
        const box=sceneActionBox(targets[o.id]!);
        return <button type="button" key={o.id} data-action-id={o.id} aria-pressed={o===current}
          title={o.label} onClick={()=>select(o.id)} style={{left:box.x+"%",top:box.y+"%",width:box.width+"%",height:box.height+"%"}}>
          <span>{o.label}</span>
        </button>;
      })}
    </div>
    {point && partners.length>0 && <div className="scene-tools scene-swap">
      <label>互换对象<select aria-label="互换对象" value={partner?.id ?? ""} onChange={event=>{
        setSwapTarget(event.target.value);setNotice("");
      }}>
        <option value="">选择另一个已放置的行动</option>
        {partners.map(o=><option key={o.id} value={o.id}>{o.label}</option>)}
      </select></label>
      <button type="button" disabled={!partner} onClick={swap}>互换位置</button>
      <small role="status">{notice || "互换两个热区的位置和大小，保留各自的条件与说明。"}</small>
    </div>}
    {point ? <div className="scene-coordinates">
      {(["x","y","width","height"] as const).map((key,i)=><label key={key}>
        {["行动横向","行动纵向","热区宽度","热区高度"][i]}（%）
        <SceneCoordinate key={current.id} min={i<2?0:i===2?4:5} max={i<2?100:32}
          value={sceneActionBox(point)[key]} commit={value=>replace(current.id,{...point,[key]:value})}/>
      </label>)}
    </div> : <button type="button" onClick={()=>replace(current.id,{x:50,y:50})}>放到画面中央</button>}
    {!!overlaps?.length && <small role="status">与{overlaps.map(o=>"「"+o.label+"」").join("、")}重叠。同时出现时，靠后的行动会移到底栏。</small>}
  </details>;
}
