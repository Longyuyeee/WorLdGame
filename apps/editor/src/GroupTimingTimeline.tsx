import {useEffect, useRef, useState, type KeyboardEvent, type PointerEvent} from "react";
import {STORY_MOTION_PHASES, type StoryMotionPhase} from "@world-studio/story-language";
import type {ArrangementActor} from "./character-arrangement";
import {CHARACTER_PHASE_LABELS} from "./character-motion-phases";
import {type GroupActorTiming, type GroupActorTimings, type GroupPerformanceTiming, type GroupTimingTrack} from "./character-group-timing";
import {editGroupTimingTrack, type GroupTimingSource} from "./group-timing-track-edit";

export interface GroupTimelineResult {readonly slot:string;readonly tracks:readonly GroupTimingTrack[];readonly timingSource?:GroupTimingSource;}
const colors:Record<StoryMotionPhase,string>={entrance:"#a37bd7",idle:"#269c91",reaction:"#ce8a3d",exit:"#d36c96"};
const key=(v:unknown)=>JSON.stringify(v);
interface Gesture {
  pointer:number; x:number; width:number; axis:number; slot:string; phase:StoryMotionPhase; kind:"start"|"duration";
  before:GroupActorTiming|undefined; source:GroupTimingSource; shared:GroupPerformanceTiming; initial:number; context:string; follow:boolean; lastRequested?:number;
}
interface EditHistory {slot:string;before:GroupActorTiming|undefined;after:GroupActorTiming;context:string;applied:boolean;}
export function GroupTimingTimeline({actors,results,shared,personal,onPersonal}:{actors:readonly ArrangementActor[];results:readonly GroupTimelineResult[];shared:GroupPerformanceTiming;personal:GroupActorTimings;onPersonal:(slot:string,value:GroupActorTiming|undefined,preview?:boolean)=>void}) {
  const [follow,setFollow]=useState(true);
  const [selected,setSelected]=useState(actors[0]?.slot ?? ""),[phase,setPhase]=useState<StoryMotionPhase>("reaction");
  const slot=actors.some(a=>a.slot===selected)?selected:actors[0]?.slot ?? "";
  const result=results.find(r=>r.slot===slot),source=result?.timingSource;
  const extent=Math.max(1000,...results.flatMap(r=>r.tracks.map(t=>(t.start ?? 0)+(t.duration ?? 0)+200)));
  const [axis,setAxis]=useState(()=>Math.ceil(extent/500)*500),[active,setActive]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState("");
  const [history,setHistory]=useState<EditHistory|null>(null),gesture=useRef<Gesture|null>(null);
  const context=key([shared,results.map(r=>[r.slot,r.timingSource])]);
  const latest=useRef({onPersonal,context});latest.current={onPersonal,context};
  const cancel=(note="已取消这次拖动，恢复拖动前的节奏。")=>{
    const g=gesture.current;if(!g)return;
    gesture.current=null;setActive(false);latest.current.onPersonal(g.slot,g.before,true);setError("");setMessage(note);
  };
  useEffect(()=>{if(!gesture.current)setAxis(v=>Math.max(v,Math.ceil(extent/500)*500));},[extent,active]);
  useEffect(()=>{if(gesture.current && gesture.current.context!==context)cancel("编排来源已变化，已取消这次拖动。");},[context]);
  useEffect(()=>()=>{const g=gesture.current;if(g){gesture.current=null;latest.current.onPersonal(g.slot,g.before,true);}},[]);
  const remember=(g:Pick<Gesture,"slot"|"before"|"context">,after:GroupActorTiming)=>{
    if(key(g.before)===key(after))return;
    setHistory({slot:g.slot,before:g.before,context:g.context,after,applied:true});
  };
  const describe=(p:StoryMotionPhase,kind:"start"|"duration",actual:number,requested:number)=>`${CHARACTER_PHASE_LABELS[p]}${kind==="start"?"起点":"时长"} ${actual}ms${actual!==requested?`（请求${requested}ms，按整数速度取最近值）`:""}。尚未应用到剧情。`;
  const start=(event:PointerEvent<HTMLButtonElement>,p:StoryMotionPhase,kind:"start"|"duration")=>{
    if(event.button!==0 || !source || gesture.current)return;
    const t=result?.tracks.find(t=>t.phase===p),rail=event.currentTarget.closest(".group-timeline-rail");
    if(!t || t.mode!=="replace" || !shared.phases.includes(p) || !rail)return;
    const width=rail.getBoundingClientRect().width;if(!width)return;
    event.preventDefault();event.stopPropagation();event.currentTarget.focus({preventScroll:true});event.currentTarget.setPointerCapture(event.pointerId);
    gesture.current={pointer:event.pointerId,x:event.clientX,width,axis,slot,phase:p,kind,before:personal[slot],source,shared,initial:kind==="start"?t.start!:t.duration!,context,follow};
    setPhase(p);setActive(true);setError("");setMessage("拖动中；松开保留草稿，Esc取消。按住Alt可精调到1ms。");
  };
  const drag=(event:PointerEvent<HTMLButtonElement>,finish=false)=>{
    const g=gesture.current;if(!g || g.pointer!==event.pointerId)return;
    event.preventDefault();event.stopPropagation();
    const step=event.altKey?1:25,requested=g.initial+Math.round((event.clientX-g.x)/g.width*g.axis/step)*step;
    if(!finish && requested===g.lastRequested)return;
    g.lastRequested=requested;
    try {
      const next=editGroupTimingTrack(g.source,g.shared,g.before,g.phase,{kind:g.kind,value:requested,follow:g.follow});
      if(requested===g.initial){latest.current.onPersonal(g.slot,g.before,true);}else latest.current.onPersonal(g.slot,next.timing,!finish);
      setError("");setMessage(describe(g.phase,g.kind,next.actual,next.requested));
      if(finish){gesture.current=null;setActive(false);if(requested!==g.initial)remember(g,next.timing);}
    } catch(e) {
      const reason=(e as Error).message;setError(reason);
      if(finish){gesture.current=null;setActive(false);latest.current.onPersonal(g.slot,g.before,true);setMessage("拖动终点无效，已恢复本次拖动前的节奏。请调整数值或缩小移动范围。");}
    }
  };
  const keyboard=(event:KeyboardEvent<HTMLButtonElement>,p:StoryMotionPhase,kind:"start"|"duration")=>{
    if(event.key==="Escape" && gesture.current){event.preventDefault();event.stopPropagation();cancel();return;}
    if(gesture.current || !source || !["ArrowLeft","ArrowRight"].includes(event.key))return;
    event.preventDefault();event.stopPropagation();setPhase(p);
    const t=result?.tracks.find(t=>t.phase===p);if(!t)return;
    const value=(kind==="start"?t.start!:t.duration!)+(event.key==="ArrowLeft"?-1:1)*(event.altKey?1:event.shiftKey?100:25);
    try {const before=personal[slot],next=editGroupTimingTrack(source,shared,before,p,{kind,value,follow});onPersonal(slot,next.timing);remember({slot,before,context},next.timing);setError("");setMessage(describe(p,kind,next.actual,next.requested));}catch(e){setError((e as Error).message);}
  };
  const current=result?.tracks.find(t=>t.phase===phase),own=personal[slot];
  const historyMatches=history?.context===context && key(personal[history.slot])===key(history.applied?history.after:history.before);
  const historyAction=(applied:boolean)=>{if(!history || !historyMatches)return;onPersonal(history.slot,applied?history.after:history.before);setHistory({...history,applied});setError("");setMessage(applied?"已重做最近一次轨道调整。":"已撤销最近一次轨道调整。");};
  return <section className="group-timeline" aria-label="可编辑阶段时间轨道">
    <header><h3>直接编排四个阶段</h3><span>拖中间移动 · 拖右边缘变速</span></header>
    <label>正在编排的人物<select aria-label="轨道编排人物" disabled={active} value={slot} onChange={e=>{setSelected(e.target.value);setError("");}}>{actors.map(a=><option key={a.slot} value={a.slot}>{a.label} · {a.slot}</option>)}</select></label>
    <label className="group-timeline-follow"><input type="checkbox" aria-label="移动起点时让引用阶段一起跟随" checked={follow} disabled={active} onChange={e=>setFollow(e.target.checked)}/>移动起点时，引用此阶段的后续动作一起跟随</label>
    <div className="group-timeline-actions"><button type="button" disabled={active} onClick={()=>setAxis(Math.ceil(extent/500)*500)}>适合全部轨道</button><button type="button" disabled={active || !historyMatches || !history?.applied} onClick={()=>historyAction(false)}>撤销轨道调整</button><button type="button" disabled={active || !historyMatches || !!history?.applied} onClick={()=>historyAction(true)}>重做轨道调整</button></div>
    <div className="group-timeline-ruler" aria-hidden="true"><span>0</span><span>{Math.round(axis/2)}ms</span><span>{axis}ms</span></div>
    <div className="group-timeline-tracks">{STORY_MOTION_PHASES.map(p=>{
      const t=result?.tracks.find(t=>t.phase===p),enabled=!!source && t?.mode==="replace" && shared.phases.includes(p) && !!t.duration;
      return <div className={`group-timeline-row${phase===p?" is-selected":""}`} key={p}>
        <header><strong style={{color:colors[p]}}>{CHARACTER_PHASE_LABELS[p]}</strong><small>{!t?"先检查参数":t.mode==="keep"?"沿用原进度":t.mode==="cancel"?"此阶段已取消":`${t.start}–${t.start!+t.duration!}ms${t.loop?" · 循环一周期":""}`}</small></header>
        {t?.mode==="replace"?<div className="group-timeline-rail"><div className="group-timeline-clip" style={{left:`${t.start!/axis*100}%`,width:`${t.duration!/axis*100}%`,background:colors[p]}}>
          {(["start","duration"] as const).map(kind=><button key={kind} type="button" role="slider" className={kind==="start"?"group-timeline-move":"group-timeline-resize"} disabled={!enabled} aria-label={`${kind==="start"?"移动":"调整"}${slot}${CHARACTER_PHASE_LABELS[p]}${kind==="start"?"轨道":"时长"}`} aria-valuemin={kind==="start"?0:100} aria-valuemax={Math.max(axis,t.start!,t.duration!)} aria-valuenow={kind==="start"?t.start:t.duration} aria-valuetext={`${kind==="start"?"起点":"时长"}${kind==="start"?t.start:t.duration}毫秒`} aria-describedby="group-timeline-help" onFocus={()=>setPhase(p)} onPointerDown={e=>start(e,p,kind)} onPointerMove={e=>drag(e)} onPointerUp={e=>drag(e,true)} onPointerCancel={()=>cancel()} onLostPointerCapture={()=>cancel()} onKeyDown={e=>keyboard(e,p,kind)}>{kind==="start"?<span aria-hidden="true">↔</span>:<span aria-hidden="true">Ⅱ</span>}</button>)}
        </div></div>:<div className="group-timeline-rail is-unavailable"/>}
        {t?.mode==="replace" && !enabled && <small>到共同节奏勾选此阶段后即可拖动。</small>}
      </div>;
    })}</div>
    <div className="group-timeline-selection" aria-label="选中轨道参数"><strong>{CHARACTER_PHASE_LABELS[phase]} · {slot || "未选人物"}</strong>{current?.mode==="replace"?<><span>起点 {current.start}ms · 时长 {current.duration}ms</span><small>阶段速度 {own?.phases?.[phase]?.speed ?? own?.speed ?? shared.speed}% · 阶段额外偏移 {own?.phases?.[phase]?.offset ?? 0}ms</small></>:<span>保留与取消的阶段不产生新的时间段。</span>}</div>
    <p id="group-timeline-help">拖动以25ms吸附，Alt精调1ms。选中轨道后，← →微调25ms，Shift为100ms。右边缘调整阶段速度，反应段和间隔一起缩放，循环只调整一周期；Esc取消拖动。</p>
    {error && <p role="alert">{error}</p>}<p role="status">{message || "原人物站位和效果形状保持；调好后用底栏应用，可保存为人物编排方案复用。"}</p>
  </section>;
}
