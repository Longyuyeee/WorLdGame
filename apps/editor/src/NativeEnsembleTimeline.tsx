import { useEffect,useMemo,useRef,useState,type CSSProperties,type PointerEvent } from "react";
import type { WebPlayerSkin } from "@world-studio/project-domain";
import { snapEnsembleTiming,type EnsembleTimingAlignment } from "./choice-ensemble-timing";
export interface NativeEnsembleTimingRow {readonly member:{readonly key:string;readonly target:string;readonly label:string};readonly start:number;readonly end:number;readonly movable:boolean;readonly loop?:boolean;}
export interface NativeEnsembleTimingAdapter {rows:(skin:WebPlayerSkin)=>readonly NativeEnsembleTimingRow[];shift:(skin:WebPlayerSkin,keys:readonly string[],milliseconds:number)=>WebPlayerSkin;align:(skin:WebPlayerSkin,keys:readonly string[],reference:string,mode:EnsembleTimingAlignment,gap:number)=>WebPlayerSkin;}

interface Gesture {readonly skin:WebPlayerSkin;readonly keys:readonly string[];readonly anchor:string;readonly x:number;readonly width:number;readonly pointerId:number;readonly element:HTMLButtonElement;readonly rows:readonly NativeEnsembleTimingRow[];delta:number;moved:boolean;}
export function NativeEnsembleTimeline({skin,adapter,selected,active,open,disabled=false,onOpenChange,onSelect,onEdit,onCommit}:{
  skin:WebPlayerSkin;adapter:NativeEnsembleTimingAdapter;selected:readonly string[];active:string;disabled?:boolean;
  open:boolean;onOpenChange:(open:boolean)=>void;onSelect:(keys:string[],active:string)=>void;onEdit:(key:string)=>void;onCommit:(skin:WebPlayerSkin)=>void;
}) {
  const gesture=useRef<Gesture|null>(null),[ghost,setGhost]=useState<number|null>(null),[guide,setGuide]=useState<number|undefined>(),[message,setMessage]=useState(""),[snap,setSnap]=useState(true),[step,setStep]=useState(50),[zoom,setZoom]=useState(1),[gap,setGap]=useState("100");
  const baseRows=useMemo(()=>adapter.rows(skin),[skin,adapter]),dragging=ghost!==null,rows=dragging?baseRows.map(row=>row.movable && selected.includes(row.member.key)?{...row,start:row.start+ghost,end:row.end+ghost}:row):baseRows,movable=rows.filter(row=>row.movable && selected.includes(row.member.key)),reference=rows.find(row=>row.member.key===active && row.movable);
  const cancel=()=>{const current=gesture.current;gesture.current=null;if(current?.element.hasPointerCapture?.(current.pointerId))current.element.releasePointerCapture(current.pointerId);setGhost(null);setGuide(undefined);setMessage("已取消拖动，原时间保留。");};
  useEffect(()=>{const stop=()=>{if(gesture.current)cancel();},hide=()=>{if(document.hidden)stop();};window.addEventListener("blur",stop);document.addEventListener("visibilitychange",hide);return ()=>{window.removeEventListener("blur",stop);document.removeEventListener("visibilitychange",hide);};},[]);
  useEffect(()=>{if(gesture.current && (disabled || skin!==gesture.current.skin))cancel();else setMessage("");},[disabled,skin]);
  const select=(key:string,append=false)=>{const keys=append?selected.includes(key)?selected.filter(row=>row!==key):[...selected,key]:[key];if(keys.length>64){setMessage("每次最多选择64个对象。");return;}onSelect(keys,key);setMessage("");};
  const attempt=(action:()=>WebPlayerSkin)=>{try{onCommit(action());setMessage("");return true;}catch(error){setMessage((error as Error).message);return false;}};
  const start=(event:PointerEvent<HTMLButtonElement>,key:string)=>{
    if(disabled || event.button!==0 || gesture.current)return;
    event.preventDefault();event.currentTarget.focus();
    if(event.ctrlKey || event.metaKey || event.shiftKey){select(key,true);return;}
    const keys=selected.includes(key)?[...selected]:[key],track=event.currentTarget.parentElement?.getBoundingClientRect();if(!track?.width)return;
    onSelect(keys,key);setMessage("");gesture.current={skin,keys,anchor:key,x:event.clientX,width:track.width,pointerId:event.pointerId,element:event.currentTarget,rows:baseRows,delta:0,moved:false};
    setGhost(0);event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const move=(event:PointerEvent<HTMLButtonElement>)=>{
    const current=gesture.current;if(!current || event.pointerId!==current.pointerId || !current.moved && Math.abs(event.clientX-current.x)<3)return;
    current.moved=true;
    try{const result=snapEnsembleTiming(current.rows,current.keys,current.anchor,(event.clientX-current.x)/current.width*5000,snap && !event.altKey?step:0,6/current.width*5000);
      current.delta=result.delta;setGhost(result.delta);setGuide(result.guide);setMessage(`所选动作${result.delta>=0?"后移":"前移"} ${Math.abs(result.delta)}ms；松手后播放。`);
    }catch(error){current.delta=0;setGhost(null);setGuide(undefined);setMessage((error as Error).message);}
  };
  const finish=(event:PointerEvent<HTMLButtonElement>)=>{
    const current=gesture.current;if(!current || current.pointerId!==event.pointerId)return;
    gesture.current=null;setGhost(null);setGuide(undefined);
    if(current.element.hasPointerCapture?.(current.pointerId))current.element.releasePointerCapture(current.pointerId);
    if(current.moved && current.delta){if(attempt(()=>adapter.shift(current.skin,current.keys,current.delta)))setMessage(`已整体移动 ${Math.abs(current.delta)}ms，可撤销本次移动。`);}else if(!current.moved)setMessage("");
  };
  const align=(mode:EnsembleTimingAlignment)=>attempt(()=>adapter.align(skin,selected,active,mode,Number(gap)));
  return <details className="choice-ensemble-timeeditor" open={open}>
    <summary onClick={event=>{event.preventDefault();if(open && gesture.current)cancel();onOpenChange(!open);}}>时间图编辑 · {rows.length}对象 <small>拖动 · 多选 · 吸附</small></summary>
    <div className="choice-ensemble-timing-tools">
      <strong>已选 {selected.length} · 可移动 {movable.length}</strong>
      <label><input type="checkbox" aria-label="时间图吸附" checked={snap} onChange={event=>setSnap(event.target.checked)} disabled={dragging}/>吸附</label>
      <select aria-label="时间图吸附间隔" value={step} onChange={event=>setStep(Number(event.target.value))} disabled={dragging}>{[10,50,100].map(value=><option key={value} value={value}>{value}ms</option>)}</select>
      <select aria-label="时间图缩放" value={zoom} onChange={event=>setZoom(Number(event.target.value))} disabled={dragging}>{[1,1.5,2,3].map(value=><option key={value} value={value}>{value*100}%</option>)}</select>
      <button type="button" disabled={disabled || !movable.length || dragging} onClick={()=>attempt(()=>adapter.shift(skin,selected,-50))}>所选前移50ms</button>
      <button type="button" disabled={disabled || !movable.length || dragging} onClick={()=>attempt(()=>adapter.shift(skin,selected,50))}>所选后移50ms</button>
    </div>
    <div className="choice-ensemble-timing-scroll" style={{"--ensemble-track-min":`${260*zoom}px`} as CSSProperties}>
      <div className="choice-ensemble-timing-grid" role="group" aria-label="共同演出可编辑时间图">
        <div className="choice-ensemble-timing-ruler"><span>对象 / 当前阶段</span><div>{[0,1000,2000,3000,4000,5000].map(time=><small key={time} style={{left:`${time/50}%`}}>{time===5000?"5s":`${time/1000}s`}</small>)}</div><span>{rows.some(row=>row.loop)?"开始 — 首轮末":"开始 — 结束"}</span></div>
        {rows.map(row=><div className="choice-ensemble-timing-row" key={row.member.key} data-active={active===row.member.key} data-selected={selected.includes(row.member.key)}>
          <div className="choice-ensemble-timing-label"><input type="checkbox" aria-label={`时间图选择 ${row.member.label}`} checked={selected.includes(row.member.key)} disabled={disabled || dragging || !selected.includes(row.member.key) && selected.length>=64} onChange={()=>select(row.member.key,true)}/><button type="button" title={`调参：${row.member.label}`} aria-label={`时间图调参 ${row.member.label}`} disabled={disabled || dragging} onClick={()=>onEdit(row.member.key)}>{row.member.label}</button></div>
          <div className="choice-ensemble-timing-track">
            {guide!==undefined && <i className="choice-ensemble-timing-guide" style={{left:`${guide/50}%`}}/>}
            {row.movable?<button type="button" className="choice-ensemble-timing-bar" data-target={row.member.target} aria-label={`移动时间条 ${row.member.label}`} aria-pressed={selected.includes(row.member.key)} title="拖动整体平移所选对象；方向键10ms，Shift100ms，Alt1ms；Esc取消" disabled={disabled}
              style={{left:`${row.start/50}%`,width:`${Math.max(.4,(row.end-row.start)/50)}%`}}
              onPointerDown={event=>start(event,row.member.key)} onPointerMove={move} onPointerUp={finish} onPointerCancel={event=>{if(gesture.current?.pointerId===event.pointerId)cancel();}} onLostPointerCapture={event=>{if(gesture.current?.pointerId===event.pointerId)cancel();}}
              onClick={event=>{if(!event.detail)select(row.member.key,event.ctrlKey || event.metaKey || event.shiftKey);}}
              onKeyDown={event=>{if(event.key==="Escape" && gesture.current){event.preventDefault();event.stopPropagation();cancel();return;}if(["ArrowLeft","ArrowRight"].includes(event.key)){event.preventDefault();if(gesture.current)return;const keys=selected.includes(row.member.key)?[...selected]:[row.member.key];onSelect(keys,row.member.key);attempt(()=>adapter.shift(skin,keys,(event.key==="ArrowLeft"?-1:1)*(event.altKey?1:event.shiftKey?100:10)));}}}>↔</button>:<span className="choice-ensemble-timing-static">静止 / 继承关闭</span>}
          </div><small>{row.movable?`${row.start} — ${row.end}ms${row.loop?" ↻":""}`:"静止"}</small>
        </div>)}
      </div>
    </div>
    <details className="choice-ensemble-timing-align"><summary>按参照对齐 / 跟随</summary><div>
      <label>参照对象<select aria-label="时间图对齐参照" value={reference?.member.key ?? ""} disabled={disabled || dragging} onChange={event=>onSelect([...selected],event.target.value)}><option value="">选择有动作的对象</option>{rows.filter(row=>row.movable).map(row=><option key={row.member.key} value={row.member.key}>{row.member.label}</option>)}</select></label>
      <button type="button" disabled={disabled || !reference || !movable.some(row=>row.member.key!==active) || dragging} onClick={()=>align("start")}>所选起点对齐参照</button>
      <button type="button" disabled={disabled || !reference || !movable.some(row=>row.member.key!==active) || dragging} onClick={()=>align("end")}>所选终点对齐参照</button>
      <label>跟随间隔（ms）<input type="number" aria-label="时间图跟随间隔" min={0} max={2000} step={10} value={gap} disabled={dragging} onChange={event=>setGap(event.target.value)}/></label>
      <button type="button" disabled={disabled || !reference || !movable.some(row=>row.member.key!==active) || !gap.trim() || dragging} onClick={()=>align("after")}>所选接在参照之后</button>
    </div><small>参照自身保留；只调整勾选的其他对象。对齐和跟随只计算本次时间，不建立自动绑定。</small></details>
    <p className="choice-ensemble-timing-hint">勾选多项后拖动任一已选时间条，保留相对间隔；Ctrl / Shift点时间条可增减选择。Alt拖动关闭吸附，Esc取消。用上方“重播并看舞台”检查真实效果。</p>
    {message && <p role="status" className="choice-ensemble-timing-status">{message}</p>}
  </details>;
}
