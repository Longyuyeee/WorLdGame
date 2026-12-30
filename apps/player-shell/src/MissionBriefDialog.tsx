import {useId,useLayoutEffect,useRef} from "react";
import type {MissionInput,MissionReturn,MissionRow} from "./ActivityMissionSheet";
import {ActivityContactPhoto} from "./ActivityContactPhoto";
import "./mission-brief.css";

type Requirement={
  name:string; balance:number|null; required:number|null;
  source:{label:string; locate:()=>void}|undefined;
};
export type MissionBrief={
  where:string; description:string; state:string; complete:boolean;
  stops:readonly {id:string;place:string;time:string;current:boolean}[];
  bring:readonly Requirement[]; costs:readonly Requirement[];
  missing:boolean;
  next:{label:string;use:(input:MissionInput,at:MissionReturn)=>void}|undefined;
};

export function MissionBriefDialog({row,brief,category,stamp,onReturn,onAction,back="返回委托"}:{
  back?:string; row:MissionRow; brief:MissionBrief;category:string;stamp:string;onReturn:()=>void;onAction:(action:()=>void)=>void;
}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const pending=useRef<(()=>void)|undefined>(undefined);
  const heading=useId();
  useLayoutEffect(()=>{dialog.current?.showModal();},[]);
  function leave(action?:()=>void){
    pending.current=action;
    dialog.current?.close();
  }
  function requirements(title:string,rows:readonly Requirement[]){
    if(!rows.length)return null;
    return <section><h3>{title}</h3>{rows.map((r,i)=>{
      const missing=r.balance!==null && r.required!==null ? Math.max(0,r.required-r.balance) : undefined;
      return <div className="mission-brief-requirement" key={i}>
        <strong>{r.name}</strong><span>持有 {r.balance ?? "—"} / 需要 {r.required ?? "—"}</span>
        <small data-short={missing!==0 || undefined}>{missing===undefined ? "待确认" : missing ? "还差 "+missing : "已备齐"}</small>
        {!!missing && r.source && <button type="button" aria-label={"定位来源 · "+r.source.label+" · "+r.name} onClick={()=>leave(r.source!.locate)}>定位 · {r.source.label} ›</button>}
      </div>;
    })}</section>;
  }
  return <dialog ref={dialog} className="mission-brief-dialog" aria-labelledby={heading}
    onKeyDown={e=>e.stopPropagation()} onKeyUp={e=>e.stopPropagation()} onCancel={e=>e.stopPropagation()}
    onClose={e=>{e.stopPropagation();const action=pending.current;if(action)onAction(action);else onReturn();}}>
    <header><ActivityContactPhoto className="mission-brief-portrait" photo={row.photo} name={row.person} zoom={row.zoom} crop={row.crop}/>
      <div><small>{row.person} · {stamp}</small><h2 id={heading}>{row.title}</h2></div></header>
    <div className="mission-brief-body">
      {brief.description && <p>{brief.description}</p>}
      <div className="mission-brief-columns">
        <section><h3>办理地点</h3>{brief.stops.map(stop=><div className="mission-brief-stop" key={stop.id}>
          <strong>{stop.place}</strong><span>{stop.time}</span>{stop.current && <small>当班</small>}</div>)}</section>
        <div>{!brief.complete && requirements("到场携带",brief.bring)}{!brief.complete && requirements("办理时扣除",brief.costs)}</div>
      </div>
    </div>
    <footer><button type="button" onClick={()=>leave()}>‹ {back}</button>
      <span>{brief.state}</span>{!brief.complete && (!brief.missing || brief.next) && <button type="button" className="mission-brief-action" onClick={e=>{
        const input=e.detail===0 ? "keyboard" : (e.nativeEvent as PointerEvent).pointerType==="touch" ? "touch" : "pointer";
        leave(()=>brief.next ? brief.next.use(input,{row:row.id,category,detail:true}) : row.activate(input));
      }}>{brief.next?.label || row.action}</button>}</footer>
  </dialog>;
}
