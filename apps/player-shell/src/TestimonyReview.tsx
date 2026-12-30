import { useLayoutEffect, useRef } from "react";
import { visibleTestimonyNote, type TestimonyChoiceDisplay, type TestimonyAction, type WebLayoutVariableValues } from "@world-studio/project-domain";
import type { TestimonyChoiceControl } from "./TestimonyControls";
import "./testimony-review.css";

export type HeardLine={display:TestimonyChoiceDisplay;text:string};
export function TestimonyReview({entries,current,actions,values,close}:{
  entries:readonly HeardLine[];
  current:TestimonyChoiceDisplay;
  actions:ReadonlyMap<TestimonyAction,TestimonyChoiceControl>;
  values:WebLayoutVariableValues;
  close:(action:TestimonyAction|undefined,input:"pointer"|"keyboard")=>void;
}){
  const dialog=useRef<HTMLDialogElement>(null);
  const locked=useRef(false);
  useLayoutEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    el.querySelector<HTMLButtonElement>(".review-actions button")?.focus({preventScroll:true});
    el.querySelector("[aria-current=true]")?.scrollIntoView({block:"nearest"});
    return ()=>el.close();
  },[]);
  function finish(action?:TestimonyAction,input:"pointer"|"keyboard"="keyboard"){
    if (locked.current) return;
    locked.current=true;
    dialog.current?.close();
    close(action,input);
  }
  function button(action:TestimonyAction,label?:string){
    const option=actions.get(action)?.option;
    if (!option || option.disabled) return null;
    return <button type="button" onClick={e=>finish(action,e.detail===0 ? "keyboard" : "pointer")}>{label || option.label}</button>;
  }
  function currentAction(action:"testimonyPress"|"testimonyPresent"){
    if (!current.reviewByLine) return button(action);
    const name=actions.get(action)?.option.label;
    const line="第 "+current.line+" 句";
    const label=name==="追问" ? name+line :
      name==="出示" || name==="出示证物" ? "对"+line+"出示" : name+" · "+line;
    return button(action,label);
  }
  return <dialog ref={dialog} data-line-actions={current.reviewByLine} className="testimony-review" aria-label="回顾证词"
    onClick={e=>e.stopPropagation()} onCancel={e=>{e.preventDefault();finish();}}
    onKeyDown={e=>{
      e.stopPropagation();
      if(e.key==="Escape"){e.preventDefault();finish();}
      if(e.repeat && (e.key==="Enter" || e.key===" "))e.preventDefault();
    }} onKeyUp={e=>e.stopPropagation()}>
    <div className="review-heading"><strong>{current.reviewGroup}　/　{current.speaker}</strong><span>已听 {entries.length} / {current.total} 句</span></div>
    <ol aria-label="已听证词">{entries.map(({display,text})=>{
      const note=visibleTestimonyNote(display.note,values);
      return <li key={display.line} aria-current={display.line===current.line}>
        {current.reviewByLine && display.line===current.line-1 &&
          button("testimonyPrevious","回到第 "+display.line+" 句")}
        <b>第 {display.line} 句{display.line===current.line && "　当前"}{display.revised && "　已修订"}</b>
        <div>{text}</div>
        {note?.original && <small>原话　{note.original}</small>}
        {note && <small>追问所得　{note.text}</small>}
      </li>;
    })}</ol>
    <div className="review-actions">
      <button type="button" onClick={()=>finish()}>返回本句</button>
      {button("testimonyNext","重新听取")}
      {currentAction("testimonyPress")}
      {currentAction("testimonyPresent")}
    </div>
  </dialog>;
}
