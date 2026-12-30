import { useListLayout, VariableList } from "./VariableList";
import { useLayoutEffect, useRef, useState } from "react";
import {
  activityDate, activityRouteChoices, activityText, activityTime, quoteActivityCosts,
  type SharedItem, type ActivityBoard, type ActivityCalendar, type WebLayoutVariableValues
} from "@world-studio/project-domain";
import "./activity-phone-agenda.css";

type Place = {optionId:string; label:string; disabled?:boolean | undefined};
export type PhoneAgenda = {
  pocketRuntime?:import("./PocketUseDialog").PocketRuntime|undefined;
  label:string;
  pending:boolean;
  sharedItems?:readonly SharedItem[];
  board:ActivityBoard;
  calendar:ActivityCalendar | undefined;
  values:WebLayoutVariableValues;
  options:readonly Place[];
  locale:string;
  locate:(id:string,track?:string,fromShortcut?:boolean)=>Promise<boolean>;
};

// Read the same enabled steps and persisted preference as the map. The phone
// may focus a clock or a paid destination, but it must never dispatch its choice.
export function phoneStatus(agenda:PhoneAgenda) {
  const {board,options,calendar,values,locale}=agenda;
  const routes=activityRouteChoices(board.routeHints,options.filter(o=>o.optionId!==board.back),values);
  const preferred=board.routePreference && values[board.routePreference];
  const current=routes.find(r=>(r.goal || "默认路线")===preferred) ?? routes[0];
  const ordered=current ? [current,...routes.filter(r=>r!==current)] : [];
  const day=values[calendar?.day ?? board.day];
  const hour=calendar && values[calendar.hour];
  const date=typeof day==="number" ? activityDate(calendar?.startDate ?? board.startDate,day,locale==="und"?"zh-CN":locale) : "";
  const balance=values[board.funds];

  return {ordered,current,date,hour,balance};
}

export function ActivityPhoneAgenda({agenda,disabled}:{agenda:PhoneAgenda;disabled:boolean}) {
  const {board,options,values}=agenda;
  const [failed,setFailed]=useState(false);
  const panel=useRef<HTMLElement>(null);
  const [pageSize,setPageSize]=useState(2);
  const [page,setPage]=useState(0);
  useLayoutEffect(()=>{
    const node=panel.current;
    if(!node || typeof ResizeObserver==="undefined")return;
    const observer=new ResizeObserver(([entry])=>{
      if(!entry)return;
      const size=entry.contentRect.height<365 || entry.contentRect.width<260 ? 1 : 2;
      setPageSize(previous=>previous===size ? previous : size);
    });
    observer.observe(node);
    return ()=>observer.disconnect();
  },[]);
  const {ordered,current,date,hour,balance}=phoneStatus(agenda);
  const pages=Math.max(1,Math.ceil(ordered.length/pageSize));
  const index=Math.min(page,pages-1);
  function flip(step:number){
    setPage((index+step+pages)%pages);
    setFailed(false);
    if(panel.current)panel.current.scrollTop=0;
    requestAnimationFrame(()=>panel.current?.querySelector<HTMLButtonElement>("button[data-phone-action]")?.focus({preventScroll:true}));
  }
  const layout=useListLayout("tasks");
  const routeButton=(route:typeof ordered[number])=>{
      const id=route.optionId;
      const place=options.find(o=>o.optionId===id)!;
      const goal=route.goal || "默认路线";
      const track=board.routePreference && route!==current ? goal : undefined;
      const costs=quoteActivityCosts(board.contacts?.[id]?.costs ?? [],values);
      const name=activityText(place.label,values);
      const action=track ? "追踪并定位" : "定位到地图";
      const note=ordered.length===1 && board.notes[id] ? activityText(board.notes[id],values) : "";
      return <button key={goal} data-phone-action="" type="button" data-current={route===current || undefined}
        disabled={disabled} aria-label={action+" · "+goal+" · "+name}
        onClick={async e=>{
          const control=e.currentTarget;
          setFailed(false);
          const ok=await agenda.locate(id,track);
          if(control.isConnected)setFailed(!ok);
        }}>
        {!layout && <><small>{goal}{route===current && " · 当前"}</small>
          <strong>{name}</strong></>}
        <span>{route.text}</span>
        {note && note!==route.text && <span className="phone-stop-note">{note}</span>}
        {costs.length>0 && <span>{costs.map(c=>c.name+" −"+(c.required ?? "?")).join("　")}</span>}
        <b>{action}　›</b>
      </button>;
    };
  if(layout) return <VariableList layout={layout} scope="phone-tasks" name={agenda.label}
    entries={ordered.map(route=>({
      id:JSON.stringify([route.optionId,route.goal]),
      title:activityText(options.find(option=>option.optionId===route.optionId)!.label,values),
      meta:(route.goal || "默认路线")+(route===current?" · 当前":""),
      detail:<><p>{date}　{typeof hour==="number" && activityTime(hour)}</p>{routeButton(route)}
        {failed && <p role="status">没有切换目标，请重新选择。</p>}</>
    }))}/>;
  return <section ref={panel} className="activity-phone-agenda" aria-label={agenda.label} onKeyDown={e=>{
    if(pages<=1 || e.altKey || e.metaKey || e.ctrlKey || (e.key!=="ArrowLeft" && e.key!=="ArrowRight"))return;
    e.preventDefault();
    flip(e.key==="ArrowLeft" ? -1 : 1);
  }}>
    <div><time>{date}　{typeof hour==="number" && activityTime(hour)}</time>
      {typeof balance==="number" && <strong>{balance} {board.currency}</strong>}</div>
    {failed && <p role="status">没有切换目标，请重新选择。</p>}
    {!ordered.length && <p>当前没有可追踪的行动。可以查看消息，或收起手机回到地图。</p>}
    {ordered.slice(index*pageSize,(index+1)*pageSize).map(routeButton)}
    {pages>1 && <nav aria-label="行动翻页">
      <button type="button" onClick={()=>flip(-1)}>‹ 上一页</button>
      <span aria-live="polite">{index+1} / {pages}</span>
      <button type="button" onClick={()=>flip(1)}>下一页 ›</button>
    </nav>}
  </section>;
}
