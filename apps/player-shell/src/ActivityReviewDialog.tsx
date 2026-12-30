import { useId, useLayoutEffect, useRef } from "react";
import type { ActivityReview, activityReviewRows } from "@world-studio/project-domain";

type ReviewRows = ReturnType<typeof activityReviewRows>;
const display = (value:string | boolean | number) => typeof value==="boolean" ? value ? "是" : "否" : value;

type Input = "keyboard"|"pointer"|"touch";
export function ActivityReviewDialog({config, date, description, rows, shortcut, onReturn, onAccept}:{
  config:ActivityReview;
  date:string;
  description:string;
  rows:ReviewRows;
  onReturn:()=>void;
  shortcut:{label:string; choose:(input:Input)=>void} | undefined;
  onAccept:(input:Input)=>void;
}) {
  const title=useId();
  const dialog=useRef<HTMLDialogElement>(null);
  const back=useRef<HTMLButtonElement>(null);
  function activate(action:(input:Input)=>void) {
    return (event:React.MouseEvent<HTMLButtonElement>)=>{
      if (!dialog.current?.open) return;
      dialog.current.close();
      action(event.detail===0 ? "keyboard" : (event.nativeEvent as PointerEvent).pointerType==="touch" ? "touch" : "pointer");
    };
  }
  useLayoutEffect(()=>{
    const element=dialog.current!;
    element.showModal();
    back.current?.focus({preventScroll:true});
    return ()=>element.close();
  },[]);
  function cancel() {
    dialog.current?.close();
    onReturn();
  }
  return <dialog ref={dialog} className="activity-review" aria-labelledby={title}
    onCancel={event=>{event.preventDefault();cancel();}}
    onKeyUp={event=>event.stopPropagation()}
    onKeyDown={event=>{
      event.stopPropagation();
      if (event.repeat && (event.key==="Enter" || event.key===" ")) event.preventDefault();
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key==="ArrowLeft" || event.key==="ArrowRight") {
        event.preventDefault();
        const buttons=Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("footer button:enabled"));
        const at=buttons.indexOf(document.activeElement as HTMLButtonElement);
        buttons[(at+buttons.length+(event.key==="ArrowLeft" ? -1 : 1))%buttons.length]?.focus();
      }
    }}>
    <header><h2 id={title}>{config.title}</h2>{date && <time>{date}</time>}</header>
    <div className="activity-review-body">
      {description && <p>{description}</p>}
      <dl>{rows.map((row,i)=><div key={i} data-missing={row.missing!==undefined || undefined}>
        <dt>{row.label}</dt>
        <dd>{row.next!==undefined && <span>{display(row.current)} → </span>}
          {display(row.next ?? row.current)}{row.target!==undefined && " / "+row.target}{row.unit && " "+row.unit}
          {row.missing!==undefined && <b>还缺 {row.missing}{row.unit && " "+row.unit}</b>}
          {row.met && <b>已达标</b>}
        </dd>
      </div>)}</dl>
    </div>
    <footer>
      <button type="button" ref={back} onClick={cancel}>{config.cancel}</button>
      {shortcut && <button type="button" onClick={activate(shortcut.choose)}>{shortcut.label}</button>}
      <button type="button" onClick={activate(onAccept)}>{config.accept}</button>
    </footer>
  </dialog>;
}
