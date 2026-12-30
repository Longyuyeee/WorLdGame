import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { activityRouteChoices } from "@world-studio/project-domain";

type Route = ReturnType<typeof activityRouteChoices>[number];
const goal = (row:Route)=>row.goal || "默认路线";
const pageSize=4;

export function ActivityGoalPicker({focused,choices,current,preferred,stamp,placeName,costLabel,save,locate}:{
  focused?:boolean;choices:readonly Route[];current:Route;preferred:string;stamp:string;
  placeName:(id:string)=>string;costLabel:(id:string)=>string;save:(goal:string)=>Promise<boolean>;locate:(id:string)=>void;
}) {
  const panel=useRef<HTMLDialogElement>(null);
  const [host,setHost]=useState<Element|null>(null);
  const anchor=useCallback((button:HTMLButtonElement|null)=>setHost(button?.closest(".activity-map") ?? null),[]);
  const busy=useRef(false);
  const [page,setPage]=useState(0);
  const [error,setError]=useState("");
  const pages=Math.ceil(choices.length/pageSize);
  const tracked=preferred===goal(current);
  const title=(row:Route)=>goal(row)+" · "+placeName(row.optionId);
  const focusRow=()=>panel.current?.querySelector<HTMLButtonElement>('[aria-current="true"]')?.focus({preventScroll:true});
  useLayoutEffect(()=>{if(panel.current?.open) focusRow();},[page]);

  async function choose(row?:Route) {
    if (busy.current) return;
    busy.current=true;
    const next=row ? goal(row) : "";
    try {
      if (next!==preferred && !await save(next)) {
        setError("未能保存目标，请重试。");
        return;
      }
      panel.current?.close();
      locate((row ?? choices[0]!).optionId);
    } catch {
      setError("未能保存目标，请重试。");
    } finally {busy.current=false;}
  }

  return <>
    <button ref={anchor} type="button" className="activity-route" aria-haspopup="dialog"
      aria-label={"切换目标 · "+title(current)+" · "+current.text} onClick={()=>{
        setError("");
        setPage(Math.floor(choices.indexOf(current)/pageSize));
        panel.current?.showModal();
        focusRow();
      }}>
      <b>{focused ? goal(current)+"　切换目标 ▾" : title(current)+"　切换 ▾ "+choices.length}</b>
      <span id="activity-route">{current.text}</span>
    </button>
    {host && createPortal(
      <dialog ref={panel} className="activity-goal-picker" aria-label="切换目标"
        onKeyDown={e=>{
          e.stopPropagation();
          if(e.key==="Escape" || e.repeat && (e.key==="Enter" || e.key===" ")) {
            e.preventDefault();
            if(e.key==="Escape" && !busy.current) panel.current?.close();
          }
          if(e.key==="ArrowDown" || e.key==="ArrowUp"){
            e.preventDefault();
            const rows=Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>("[data-goal]"));
            const index=rows.indexOf(document.activeElement as HTMLButtonElement);
            rows[(index+(e.key==="ArrowDown"?1:rows.length-1))%rows.length]?.focus();
          }
        }} onKeyUp={e=>e.stopPropagation()} onCancel={e=>{if(busy.current)e.preventDefault();}}>
        <div className="goal-title"><strong>切换目标</strong><time>{stamp}</time></div>
        <div className="goal-list" data-paged={pages>1 || undefined}>{choices.slice(page*pageSize,(page+1)*pageSize).map(row=>
          <button key={goal(row)} data-goal="" type="button" aria-current={row===current} onClick={()=>void choose(row)}>
            <span><b>{title(row)}</b><span>{row.text} {costLabel(row.optionId)}</span></span>
            <strong>{row===current ? tracked ? "✓ 跟踪中" : "跟踪当前 ›" : "跟踪　›"}</strong>
          </button>)}</div>
        {pages>1 && <div className="goal-pages">
          <button type="button" onClick={()=>setPage((page+pages-1)%pages)}>上一页</button>
          <span aria-live="polite">{page+1} / {pages}</span>
          <button type="button" onClick={()=>setPage((page+1)%pages)}>下一页</button>
        </div>}
        <div className="goal-actions">
          <button type="button" disabled={!preferred} onClick={()=>void choose()}>恢复自动</button>
          <span role="status">{error || (preferred && !tracked ? "原目标暂不可办，已临时指路。" : "只改指引，不会出发。")}</span>
          <button type="button" onClick={()=>{if(!busy.current)panel.current?.close();}}>返回　Esc</button>
        </div>
      </dialog>,host)}
  </>;
}
