import {useId, useLayoutEffect, useRef} from "react";
import type {VisitGuide} from "@world-studio/project-domain";
import "./map-visit.css";

type Action = NonNullable<VisitGuide["action"]>;

export function MapVisitDialog({guide,stamp,close}:{
  guide:VisitGuide;
  stamp:string;
  close:(action?:Action,input?:"keyboard"|"pointer"|"touch")=>void;
}) {
  const ref=useRef<HTMLDialogElement>(null);
  const title=useId(), reason=useId();
  const leaving=useRef(false);
  useLayoutEffect(()=>{
    const dialog=ref.current!;
    dialog.showModal();
    dialog.querySelector<HTMLButtonElement>("button:last-child")?.focus({preventScroll:true});
    return ()=>dialog.close();
  },[]);
  function leave(action?:Action,event?:React.MouseEvent){
    if(leaving.current)return;
    leaving.current=true;
    ref.current?.close();
    const input=!event?.detail ? "keyboard" : (event.nativeEvent as PointerEvent).pointerType==="touch" ? "touch" : "pointer";
    close(action,input);
  }
  return <dialog ref={ref} className="map-visit" aria-labelledby={title} aria-describedby={reason}
    onCancel={e=>{e.preventDefault();e.stopPropagation();leave();}}
    onKeyUp={e=>e.stopPropagation()}
    onKeyDown={e=>{
      e.stopPropagation();
      if(e.repeat && ["Enter"," ","Escape"].includes(e.key))e.preventDefault();
      if(e.altKey || e.ctrlKey || e.metaKey || !["ArrowLeft","ArrowRight"].includes(e.key))return;
      e.preventDefault();
      const buttons=Array.from(e.currentTarget.querySelectorAll("button"));
      const at=buttons.indexOf(document.activeElement as HTMLButtonElement);
      buttons[(at+buttons.length+(e.key==="ArrowLeft"?-1:1))%buttons.length]?.focus();
    }}>
    <div className="visit-info">
      <small>{[stamp,guide.person].filter(Boolean).join("　·　")}</small>
      <h2 id={title}>{guide.title}</h2>
      <strong id={reason}>{guide.headline}</strong>
      {guide.detail && <p>{guide.detail}</p>}
      {guide.lines.map((line,index)=><div className="visit-line" key={index} data-short={line.missing || undefined}>
        <span>{line.name}</span><b>{line.value}</b></div>)}
    </div>
    <div className="visit-actions">
      <button type="button" onClick={()=>leave()}>返回地图</button>
      {guide.alternative && <button type="button" onClick={e=>leave(guide.alternative,e)}>{guide.alternative.label}</button>}
      {guide.action && <button type="button" data-visit-action={guide.action.kind}
        onClick={e=>leave(guide.action,e)}>{guide.action.label}</button>}
    </div>
  </dialog>;
}
