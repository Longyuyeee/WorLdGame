import {useLayoutEffect, useRef, useState} from "react";
import {activityText, activityTime, activityWeekLabels, previewPlannerRoutine,
  type ActivityPlanner, type PlannerActivity, type PlanEdit, type WebLayoutVariableValues} from "@world-studio/project-domain";

export function PlannerRoutineDialog({planner, start, chosenDay, firstSlot, values, busy, closed, date, close, apply}:{
  planner:ActivityPlanner; start:number; chosenDay:number; firstSlot:number; values:WebLayoutVariableValues;
  busy:boolean; closed:(a:PlannerActivity,slot:number)=>boolean; date:(day:number)=>string;
  close:()=>void; apply:(edits:PlanEdit[])=>Promise<boolean>;
}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const [index,setIndex]=useState(0);
  const [replace,setReplace]=useState(false);
  const [error,setError]=useState(false);
  const routine=planner.routines![index]!;
  const days=activityWeekLabels.map((_,i)=>start+i);
  const available=days.filter(d=>d*3+2>=firstSlot);
  const preview=(selected:number[])=>previewPlannerRoutine(planner,routine,selected,firstSlot,replace,values,closed);
  const [selected,setSelected]=useState(()=>{
    const initial=preview([chosenDay]).edits.length ? chosenDay : available.find(day=>preview([day]).edits.length);
    return [initial ?? available[0] ?? chosenDay];
  });
  const {edits,occupied,protectedCount,same}=preview(selected);
  const changed=edits.filter(e=>e.previous).length;
  const all=selected.length===available.length;
  useLayoutEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    return ()=>el.close();
  },[]);
  return <dialog className="planner-routine" ref={dialog} aria-label="套用日程方案"
    onCancel={e=>{e.preventDefault();if(!busy) close();}}
    onKeyDown={e=>{
      e.stopPropagation();
      if(e.key==="Escape"){e.preventDefault();if(!busy) close();}
      if(e.repeat && (e.key==="Enter" || e.key===" ")) e.preventDefault();
    }} onKeyUp={e=>e.stopPropagation()}>
    <header><h2>套用日程方案</h2><small>只改计划，不消耗时间和物品</small></header>
    <div role="group" aria-label="选择方案" className="routine-options">
      {planner.routines!.map((r,i)=><button key={r.name} type="button" disabled={busy} aria-pressed={index===i}
        onClick={()=>{setIndex(i);setError(false);}}>{r.name}</button>)}
    </div>
    <div className="routine-preview">{planner.periods.map((p,i)=>{
      const action=planner.activities.find(a=>a.optionId===routine.slots[i]);
      return <div key={i}><time>{activityTime(p.start)}</time>{p.name}
        <strong>{action ? activityText(action.name,values) : "保留原安排"}</strong></div>;
    })}</div>
    <div className="routine-select"><strong>选择日期</strong>
      <button type="button" disabled={busy} onClick={()=>setSelected(all ? [] : available)}>{all?"取消全选":"全选可用日期"}</button>
    </div>
    <div className="routine-days" role="group" aria-label="选择日期">
      {days.map((day,i)=>{
        const enabled=available.includes(day);
        const count=enabled ? preview([day]).edits.length : 0;
        const checked=selected.includes(day);
        const label=date(day);
        return <button key={day} type="button" disabled={busy||!enabled} aria-pressed={checked} aria-label={label}
          onClick={()=>setSelected(checked ? selected.filter(d=>d!==day) : [...selected,day])}>
          <b>{checked?"✓ ":""}周{activityWeekLabels[i]}</b><span>{label.split(" ")[0]}</span>
          <small>{!enabled?"已过":count ? count+" 项":"无变动"}</small>
        </button>;
      })}
    </div>
    <label><input type="checkbox" checked={replace} disabled={busy} onChange={e=>setReplace(e.target.checked)}/>替换已有安排</label>
    <small>跳过已过时段、剧情预约和未开放时段。空白时段不会清空原安排。</small>
    <p role="status">{error ? "保存失败，请重试。" : !selected.length ? "请选择至少一天。" :
      "新增 "+(edits.length-changed)+" 项 · 替换 "+changed+" 项"+(occupied?" · 保留 "+occupied+" 项":"")+
      (protectedCount?" · 跳过 "+protectedCount+" 项":"")+(same?" · 相同 "+same+" 项":"")}</p>
    <footer><button type="button" disabled={busy} onClick={close}>取消</button>
      <button type="button" disabled={busy||!edits.length} onClick={async()=>{
        setError(false);
        if(!await apply(edits)) setError(true);
      }}>确认安排{edits.length ? " · "+edits.length+" 项" : ""}</button>
    </footer>
  </dialog>;
}
