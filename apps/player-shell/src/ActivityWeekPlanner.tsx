import { Fragment, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { contactWeek, activityDate, activityText, activityTime, activityWeekClosure, activityWeekLabels, plannerEditsToActions, type PlanEdit, comparePlannerForecasts,
  currentPlannerPeriod, plannerSlots, plannerWeekStart, quotePlannerForecast, quoteActivityCosts, reservedPlannerActivity,
  type ActivityBoard, type ActivityCalendar, type ActivityPlanner, type PlannerActivity, type WebLayoutVariableAction,
  type WebLayoutVariableValues } from "@world-studio/project-domain";
import { PlannerRoutineDialog } from "./PlannerRoutineDialog";
import { ActivityContactPhoto } from "./ActivityContactPhoto";
import type { PlayerMediaAssetSourceV1 } from "./player-presentation-adapter";
import "./activity-week-planner.css";

type Place = {optionId:string; label:string; disabled?:boolean|undefined; disabledReason?:string|undefined};
export type PlannerDeparture = {
  owner:string; token:string; week:number; slot:number; optionId:string; name:string; clock:boolean;
  stats:Record<string,number>;
  forecast?:ReturnType<typeof quotePlannerForecast>;
  manual?:true;
};
export type PlannerSession = {trip:{current:PlannerDeparture|null}; token:string; suspended:boolean};
function signed(value:number|null) {
  if (value===null) return "—";
  return (value>0 ? "+" : value<0 ? "−" : "")+Math.abs(value).toLocaleString("zh-CN",{maximumSignificantDigits:12});
}

function ActivityComparison({rows, original, proposed, now}:{
  rows:ReturnType<typeof comparePlannerForecasts>; original:string; proposed:string|undefined; now:boolean;
}) {
  const [page,setPage]=useState(0);
  const pages=Math.ceil(rows.length/4);
  const current=Math.min(page,Math.max(0,pages-1));
  return <aside className="week-comparison" aria-live="polite">
    <div className="week-comparison-heading"><h3>预计变化</h3>
      {pages>1 && <button type="button" onClick={()=>setPage((current+1)%pages)} aria-label="切换属性页">{current+1} / {pages} ›</button>}
      {!now && <small>按现值试算</small>}
    </div>
    {rows.length ? <table>
      <thead><tr><th scope="col">属性</th><th scope="col">现有</th>
        <th scope="col" title={original}>{original}</th>
        {proposed && <th scope="col" title={proposed}>{proposed}</th>}</tr></thead>
      <tbody>{rows.slice(current*4,current*4+4).map(row=><tr key={row.variable}>
        <th scope="row" title={row.label}>{row.label}</th><td>{row.balance ?? "—"}</td>
        <td>{signed(row.original)}</td>{proposed && <td>{signed(row.proposed)}</td>}
      </tr>)}</tbody>
    </table> : <p>该活动没有预估数据。</p>}
  </aside>;
}
export function ActivityWeekPlanner({owner, session, clockAction, needsConfirmation, planner,board,calendar,values,options,media,stamp,locale,save,travel}:{
  owner:string; session:PlannerSession; clockAction:Place | undefined; needsConfirmation:(id:string)=>boolean;
  planner:ActivityPlanner; board:ActivityBoard; calendar:ActivityCalendar; values:WebLayoutVariableValues;
  options:readonly Place[]; media:readonly PlayerMediaAssetSourceV1[]; stamp:string; locale:string;
  save:(actions:readonly WebLayoutVariableAction[])=>Promise<boolean>;
  travel:(id:string,input:"keyboard"|"pointer"|"touch")=>boolean;
}){
  const today=values[calendar.day], hour=values[calendar.hour];
  const ready=typeof today==="number" && Number.isSafeInteger(today) && today>=0 && typeof hour==="number" && hour>=0 && hour<24;
  const day=ready ? today : 0;
  const period=currentPlannerPeriod(planner.periods,ready ? hour : -1);
  const currentSlot=day*3+period, thisWeek=plannerWeekStart(calendar.startDate,day);
  const [selected,setSelected]=useState<number|null>(null),[page,setPage]=useState(0),[message,setMessage]=useState("");
  const [candidateId,setCandidateId]=useState<string|null>(null);
  const candidateButton=useRef<HTMLButtonElement|null>(null);
  const confirmCandidate=useRef<HTMLButtonElement>(null);
  const keyboardPreview=useRef(false);
  const compare=planner.compareActivities;
  const previewEnabled=compare || planner.activities.some(a=>a.forecast?.length || a.includeCosts);
  const [optionPage,setOptionPage]=useState(0);
  const [undo,setUndo]=useState<PlanEdit[]>();
  const [showRoutines,setShowRoutines]=useState(false);
  const allowUndo=compare || !!planner.routines;
  const firstSlot=day*3+Math.max(0,period);
  const [busy,setBusy]=useState(false);
  const focusAfterSave=useRef(false);
  const lock=useRef(false), panel=useRef<HTMLDialogElement>(null), launch=useRef<HTMLButtonElement>(null);
  const [following,setFollowing]=useState(false);
  const [playing,setPlaying]=useState(false);
  const [receipt,setReceipt]=useState<PlannerDeparture|null>(null);
  const [showReceipt,setShowReceipt]=useState(false);
  const departure=useRef<{id:string;input:"keyboard"|"pointer"|"touch"}|null>(null);
  const open=selected!==null;
  useLayoutEffect(()=>{
    if(!open) return;
    panel.current?.showModal();
    const target=panel.current?.querySelector<HTMLButtonElement>('[data-slot][aria-pressed=true]:enabled') ??
      panel.current?.querySelector<HTMLButtonElement>('.week-play:enabled');
    target?.focus({preventScroll:true});
  },[open,page]);
  useLayoutEffect(()=>{
    if(busy || !focusAfterSave.current) return;
    focusAfterSave.current=false;
    panel.current?.querySelector<HTMLButtonElement>('[data-slot][aria-pressed=true]:enabled')?.focus({preventScroll:true});
  },[busy,selected]);
  useLayoutEffect(()=>{
    if(candidateId && keyboardPreview.current) confirmCandidate.current?.focus({preventScroll:true});
    keyboardPreview.current=false;
  },[candidateId]);
  const start=thisWeek+page*7, chosen=selected ?? day*3, chosenDay=Math.floor(chosen/3), index=chosen%3;
  const plans=new Map(planner.activities.map(a=>[a.optionId,new Set(plannerSlots(values[a.variable]))]));
  const booked=(slot:number)=>planner.activities.find(a=>plans.get(a.optionId)?.has(slot));
  const reserved=(slot:number)=>reservedPlannerActivity(planner,Math.floor(slot/3),slot%3,values);
  const fixed=reserved(chosen), personal=booked(chosen), entry=fixed ?? personal, live=options.find(o=>o.optionId===entry?.optionId);
  const candidate=planner.activities.find(a=>a.optionId===candidateId);
  const detail=candidate ?? entry;
  const forecast=quotePlannerForecast(detail,values,board.contacts);
  const note=detail && activityText(board.notes[detail.optionId] ?? "",values);
  const costs=detail ? quoteActivityCosts(board.contacts?.[detail.optionId]?.costs ?? [],values) : [];
  const visibleReceipt=showReceipt ? receipt : null;
  const result=visibleReceipt?.forecast?.length ? visibleReceipt : null;
  function endPreview() {
    setCandidateId(null);
    candidateButton.current?.focus({preventScroll:true});
  }
  const past=chosenDay<day || chosenDay===day && index<period, now=chosen===currentSlot && period>=0;
  const date=(d:number)=>activityDate(calendar.startDate,d,locale==="und" ? "zh-CN" : locale);
  const plannedName=(a:PlannerActivity)=>activityText(a.name,values);
  const imageFor=(a:PlannerActivity)=>media.find(m=>m.assetId===a.image);
  const weeklyClosure=(a:PlannerActivity,slot=chosen)=>{
    if (a.allowedPeriods && !a.allowedPeriods.includes(slot%3)) return "此活动未开放这个时段。";
    const contact=board.contacts?.[a.optionId];
    if(!contact?.weekdays && !contact?.exceptions) return;
    return activityWeekClosure({...contactWeek(contact),startDate:calendar.startDate,day:calendar.day,
      hour:calendar.hour,start:contact.shift?.start ?? "",end:contact.shift?.end ?? ""},
      {...values,[calendar.day]:Math.floor(slot/3),[calendar.hour]:planner.periods[slot%3]!.start},locale==="und"?"zh-CN":locale);
  };
  const resources=new Map(planner.activities.flatMap(a=>quoteActivityCosts(board.contacts?.[a.optionId]?.costs ?? [],values)
    .filter(c=>c.variable!==board.funds).map(c=>[c.variable,c] as const)));
  const alternatives=past || fixed ? [] : planner.activities.filter(a=>!a.reservation && (!compare || a!==entry));
  const visibleOptions=compare ? alternatives.slice(optionPage*4,optionPage*4+4) : alternatives;
  const canUndo=undo && !candidate && !playing && !busy && !showRoutines && undo.every(edit=>
    edit.slot>=firstSlot && !reserved(edit.slot) && booked(edit.slot)?.optionId===edit.assigned?.optionId);
  function selectCell(slot:number) {
    setOptionPage(0);setCandidateId(null);setShowReceipt(false);setSelected(slot);setMessage("");
  }
  function moveCell(event:KeyboardEvent<HTMLDivElement>) {
    if(!compare || busy || playing || event.ctrlKey || event.altKey || event.metaKey) return;
    const buttons=Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("button[data-slot]"));
    const position=buttons.indexOf(event.target as HTMLButtonElement);
    const offsets:Record<string,number>={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7};
    const delta=offsets[event.key];
    if(position<0 || !delta) return;
    event.preventDefault();
    if((delta===1 && position%7===6) || (delta===-1 && position%7===0)) return;
    const destination=buttons[position+delta];
    if(destination && !destination.disabled){destination.focus({preventScroll:true});destination.click();}
  }
  async function commit(edits:PlanEdit[], restoring=false) {
    const first=edits[0];
    if (!first || playing || lock.current || selected===null || edits.some(({slot,previous,assigned})=>
      slot<firstSlot || slot>=(thisWeek+14)*3 || reserved(slot) || booked(slot)!==previous ||
      (!restoring && assigned && weeklyClosure(assigned,slot)))) return false;
    lock.current=true;
    setBusy(true);
    try {
      const ok=await save(plannerEditsToActions(edits,values,thisWeek));
      if(!ok) {
        setMessage("未能保存，请重试。");
        return false;
      }
      setShowRoutines(false);
      setCandidateId(null);
      setShowReceipt(false);
      if(allowUndo){
        setUndo(restoring ? undefined : edits);
        setPage(first.slot>=(thisWeek+7)*3 ? 1 : 0);
        selectCell(first.slot);
        focusAfterSave.current=true;
      }else if(candidate)requestAnimationFrame(()=>candidateButton.current?.focus({preventScroll:true}));
      setMessage(restoring ? "已撤销上次调整" : edits.length>1 ? "已安排 "+edits.length+" 个时段" :
        first.assigned ? "已安排 · "+plannedName(first.assigned) : "已清空这个时段");
      return true;
    } finally {lock.current=false;setBusy(false);}
  }
  function assign(next?:PlannerActivity) {
    if (booked(chosen)!==next) return commit([{slot:chosen,previous:booked(chosen),assigned:next}]);
  }
  function restore() {
    if(undo && canUndo) void commit(undo.map(({slot,previous,assigned})=>({slot,assigned:previous,previous:assigned})),true);
  }
  function turn(to:number){
    setPage(to);
    selectCell(to===0 ? day*3+Math.max(0,period) : (thisWeek+7)*3);
  }
  const replayed=now && !!receipt && !receipt.manual && receipt.slot===currentSlot && receipt.optionId===entry?.optionId;
  const stats=planner.playback?.stats ?? [];
  const originalName=entry ? plannedName(entry) : "空闲";
  const remaining=entry && board.contacts?.[entry.optionId]?.remaining;
  const completed=compare && now && !!remaining && values[remaining]===0 && (!live || live.disabled);
  const candidatePlace=candidate && options.find(o=>o.optionId===candidate.optionId);
  function activityStatus() {
    if(playing) return "正在执行 · "+(entry ? originalName : "检查当前时段");
    if(completed && !candidate && !fixed) return "今日已办完，可安排其他活动。";
    if(message) return message;
    if(candidate) {
      if(!compare) return "原安排 · "+originalName;
      return now && candidatePlace?.disabled ? activityText(candidatePlace.disabledReason || "当前无法前往",values) : "";
    }
    if(past) return "这个时段已过去。";
    if(fixed) return "此时段由剧情预约占用。";
    if(!entry) return "选择活动安排在这个时段。";
    if(!now) return "到这个时段可从行程表前往。";
    if(!live || live.disabled) return activityText(live?.disabledReason || "当前剧情尚未开放这个地点。",values);
    return weeklyClosure(entry) || "现在可以前往。";
  }
  const startTrip=(id:string,name:string,input:"keyboard"|"pointer"|"touch",follow:boolean,clock=false)=>{
    if (!panel.current?.open || lock.current || (follow && session.suspended)) return;
    const expected=quotePlannerForecast(planner.activities.find(a=>a.optionId===id),values,board.contacts);
    const watched=new Set([...stats,...expected].map(stat=>stat.variable));
    session.trip.current=follow || expected.length ? {owner,token:session.token,week:thisWeek,slot:currentSlot,optionId:id,name,clock,
      ...(follow ? {} : {manual:true}), ...(expected.length ? {forecast:expected} : {}),
      stats:Object.fromEntries([...watched].flatMap(id=>typeof values[id]==="number" ? [[id,Number(values[id])]] : []))} : null;
    departure.current={id,input};setPlaying(false);panel.current.close();
  };
  useLayoutEffect(()=>{
    const trip=session.trip.current;
    if(open || !trip || trip.owner!==owner || trip.token===session.token || session.suspended || !ready) return;
    session.trip.current=null;
    setPage(0);setSelected(day*3+Math.max(0,period));setReceipt(trip);setShowReceipt(true);
    const next=!trip.manual && thisWeek===trip.week && currentSlot===trip.slot+1 && period>=0;
    setFollowing(!trip.manual && thisWeek===trip.week);setPlaying(next);setMessage(trip.manual ? "已返回行程表。" : next ? "" : thisWeek!==trip.week ? "本周行程已结束。" :
      currentSlot===trip.slot ? "已返回，当前时段尚未结束。" : "时间已变化，请核对接下来的安排。");
  },[open,session.trip,session.token,session.suspended,owner,ready,day,period,thisWeek,currentSlot]);
  const automatic=useRef<()=>void>(()=>{});
  automatic.current=()=>{
    if (!playing || !now || document.hidden || session.suspended || !panel.current?.open) {setPlaying(false);return;}
    if (replayed){setPlaying(false);setMessage("已执行当前安排，请先结束本时段。");return;}
    if (!entry || fixed || entry.pauseBefore || !live || live.disabled || weeklyClosure(entry) || needsConfirmation(entry.optionId)) {
      setPlaying(false);setMessage(!entry ? "这里还没有安排，选一项活动后可以继续。" :
        !live || live.disabled ? activityText(live?.disabledReason || "这个地点当前未开放。",values) :
        weeklyClosure(entry) || (fixed ? "剧情预约到了，请确认前往。" : "轮到"+plannedName(entry)+"，请确认前往。"));return;
    }
    startTrip(entry.optionId,plannedName(entry),"pointer",true);
  };
  useEffect(()=>{
    if(!playing) return;
    const pause=()=>{if(document.hidden){setPlaying(false);setMessage("行程已暂停。");}};
    document.addEventListener("visibilitychange",pause);
    const timer=window.setTimeout(()=>automatic.current(),1800);
    return ()=>{window.clearTimeout(timer);document.removeEventListener("visibilitychange",pause);};
  },[playing,currentSlot,session.suspended]);
  const waitingForVisit=following && !playing && now && !!entry && !replayed &&
    (fixed || entry.pauseBefore || needsConfirmation(entry.optionId));
  function togglePlay(){
    if(playing){setFollowing(false);setPlaying(false);setMessage("行程已暂停。");return;}
    selectCell(currentSlot);setPage(0);setFollowing(true);setPlaying(true);
  }
  return <><button type="button" className="activity-planner-launch" data-routines={!!planner.routines || undefined} aria-haspopup="dialog" data-contact-launcher="" aria-label={"打开"+planner.title}
    disabled={!ready} ref={launch} onClick={()=>{session.trip.current=null;setFollowing(false);setReceipt(null);turn(0);}}><time>{stamp}</time><span>{planner.title} ›</span></button>
    <dialog ref={panel} className="activity-week-planner" aria-label={planner.title} data-appearance={planner.appearance} data-compare={compare} onCancel={e=>{if(lock.current)e.preventDefault();}}
      onKeyDown={e=>{
        e.stopPropagation();
        if(allowUndo && (e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase()==="z"){
          e.preventDefault();
          if(!e.repeat) restore();
        }
        if(e.key==="Escape"){e.preventDefault();if(!lock.current){if(candidate)endPreview();else panel.current?.close();}}
      }} onKeyUp={e=>e.stopPropagation()} onClose={()=>{
        setShowRoutines(false);setCandidateId(null);setUndo(undefined);setOptionPage(0);setSelected(null);setPlaying(false);setMessage("");const dest=departure.current;departure.current=null;
        if(dest){if(!travel(dest.id,dest.input)) session.trip.current=null;}
        else {session.trip.current=null;launch.current?.focus({preventScroll:true});}
      }}>
      {open && <div className="week-planner-sheet">
        <div className="week-planner-top"><h2>{planner.title}</h2>{planner.playback && <button type="button" className="week-play" disabled={busy || !!candidate || period<0 || !!page || session.suspended || !!waitingForVisit || (!playing && replayed)}
          onClick={togglePlay}>{playing?"Ⅱ 暂停":replayed?"等待结束时段":waitingForVisit?"等待确认":"▶ 执行本周"}</button>}
          {allowUndo && <button type="button" className="week-undo" disabled={!canUndo} aria-keyshortcuts="Control+z Meta+z"
            title={undo ? "撤销上次调整的 "+undo.length+" 个时段" : "撤销上一次调整"}
            onClick={restore}>↶ 撤销</button>}
          {planner.appearance==="fullWeek" && stats.length>0 &&
          <div className="week-planner-badges" aria-label="当前属性">{stats.filter(s=>typeof values[s.variable]==="number").map(s=>
            <span key={s.variable}>{s.label} <b>{values[s.variable]}</b></span>)}</div>}<nav aria-label="切换周次">
          <button type="button" disabled={!page||busy||playing} onClick={()=>turn(0)}>‹ 本周</button>
          <strong>{date(start)} – {date(start+6)}</strong><button type="button" disabled={!!page||busy||playing} onClick={()=>turn(1)}>下周 ›</button>
        </nav><button type="button" disabled={busy} onClick={()=>panel.current?.close()}>返回地图</button></div>
        <div className="week-planner-grid" role="group" aria-label="一周安排" onKeyDown={moveCell}>
          {planner.routines ? <button type="button" className="week-routines-open" aria-label="套用日程方案"
            aria-haspopup="dialog" disabled={busy || playing || !!candidate}
            onClick={()=>setShowRoutines(true)}>方案</button> : <span/>}
          {activityWeekLabels.map((weekday,i)=><strong key={weekday} data-today={start+i===day||undefined}>周{weekday}</strong>)}
          {planner.periods.map((p,i)=><Fragment key={i}><div className="week-period"><b>{p.name}</b><small>{activityTime(p.start)}</small></div>
            {activityWeekLabels.map((weekday,col)=>{
              const d=start+col, slot=d*3+i, story=reserved(slot), activity=story ?? booked(slot);
              const label=activity ? plannedName(activity) : "未安排";
              return <button key={weekday} type="button" data-slot="" disabled={busy||playing||d<0} data-past={(d<day || d===day && i<period)||undefined}
                tabIndex={compare && chosen!==slot ? -1 : undefined}
                data-story={!!story||undefined} aria-pressed={chosen===slot} aria-current={period>=0 && slot===currentSlot?"time":undefined}
                aria-label={date(d)+" "+p.name+" · "+label+(story?" · 剧情预约":"")} onClick={()=>selectCell(slot)}>
                {activity?.accent && <i className="week-activity-accent" style={{backgroundColor:activity.accent}}/>}
                {activity && <ActivityContactPhoto key={activity.image??activity.optionId} className="week-activity-image" photo={imageFor(activity)} name={label}/>}
                <span>{d<0?"—":activity?label:"空闲"}</span>{story&&<small>预约</small>}</button>;
            })}</Fragment>)}
        </div>
        <div className="week-planner-bottom"><div className="week-planner-details">
          <div className="week-detail-heading">
            <h3>{date(chosenDay)} · {planner.periods[index]!.name}</h3>
            {compare && <p role="status">{activityStatus()}</p>}
            {compare && alternatives.length>4 && <button type="button" className="week-option-more" disabled={busy||playing}
              onClick={()=>{setOptionPage((optionPage+1)%Math.ceil(alternatives.length/4));setCandidateId(null);setMessage("");}}>
              其他活动 {optionPage+1}/{Math.ceil(alternatives.length/4)} ›</button>}
          </div>
          {compare && <div className="week-original">
            {entry && <ActivityContactPhoto key={entry.optionId} className="week-current-image" photo={imageFor(entry)} name={originalName}/>}
            <span>{completed ? "已完成" : fixed ? "剧情预约" : "当前安排"}</span><strong>{originalName}</strong>
          </div>}
          <div className="week-detail-footer">
            <div className="week-planner-current">{!compare && <div><small>{candidate?"试排活动":fixed?"剧情预约":"当前安排"}</small><strong>{detail ? plannedName(detail) : "空闲"}</strong></div>}
              {candidate && <><button type="button" ref={confirmCandidate} data-next-action="" disabled={busy} onClick={()=>void assign(candidate)}>
                {compare ? (entry ? "改为" : "安排")+plannedName(candidate) : "安排此活动"}</button>
                <button type="button" disabled={busy} onClick={endPreview}>保留原安排</button></>}
              {!candidate && entry && now && !completed && <button type="button" data-next-action={!!waitingForVisit||undefined} disabled={busy || playing || !live || live.disabled || !!weeklyClosure(entry)} onClick={e=>{
                startTrip(entry.optionId,plannedName(entry),e.detail===0?"keyboard":"pointer",following && !replayed);
              }}>前往{live?.label ?? plannedName(entry)}</button>}
              {!candidate && replayed && clockAction && !clockAction.disabled && <button type="button" data-next-action="" disabled={busy || playing}
                onClick={e=>startTrip(clockAction.optionId,clockAction.label,e.detail===0?"keyboard":"pointer",true,true)}>结束本时段并继续</button>}
              {!candidate && entry && !fixed && !past && <button type="button" disabled={busy||playing} onClick={()=>void assign()}>清空时段</button>}</div>
            <div className="week-summary">
              {note && <p className="week-planner-note">{note}</p>}
              {!!costs.length && <p className="week-planner-costs">办理消耗　{costs.map(c=>c.name+" × "+(c.required ?? "—")).join("　")}</p>}
              {fixed && personal && fixed!==personal && <p className="week-planner-personal">原计划 · {plannedName(personal)}</p>}
            </div>
          </div>
          <div className="week-planner-options" role="group" aria-label="可选活动">{visibleOptions.map(a=>{
            const closure=weeklyClosure(a);
            return <button type="button" key={a.optionId} aria-pressed={detail===a} disabled={busy||playing||!!closure} title={closure}
              onClick={e=>{
                if(!previewEnabled){void assign(a);return;}
                keyboardPreview.current=!!compare && e.detail===0;
                candidateButton.current=e.currentTarget;setShowReceipt(false);setCandidateId(entry===a?null:a.optionId);setMessage("");
              }}><ActivityContactPhoto key={a.image ?? a.optionId} className="week-option-image" photo={imageFor(a)} name={plannedName(a)}/>
                {a.accent && <i className="week-activity-accent" style={{backgroundColor:a.accent}}/>}
                <span>{plannedName(a)}{closure&&<small>{a.allowedPeriods && !a.allowedPeriods.includes(index)?"其他时段":"休息"}</small>}</span></button>;
          })}</div>
          {!compare && <p role="status">{activityStatus()}</p>}
        </div>{compare && !visibleReceipt ? <ActivityComparison key={chosen+":"+candidateId} now={now}
          original={originalName} proposed={candidate && plannedName(candidate)}
          rows={comparePlannerForecasts(entry,candidate,values,stats,board.contacts)}/> :
        (result || !visibleReceipt && forecast.length>0) ? <aside className="week-planner-resources week-planner-forecast" aria-live="polite">
          <h3>{result ? "活动结算" : "预计变化"}</h3>{!result && !now && <small>按当前数值估算</small>}
          {result ? <><small>{result.name}</small><div className="week-forecast-row"><span/><small>预计</small><small>实际</small></div>
            {result.forecast!.map(r=>{
              const before=result.stats[r.variable],after=values[r.variable];
              const actual=typeof before==="number" && typeof after==="number" ? after-before : null;
              return <div className="week-forecast-row" key={r.variable}><span>{r.label}</span><b>{signed(r.delta)}</b><strong data-gain={actual!==null && actual>0}>{signed(actual)}</strong></div>;
            })}
            {stats.filter(s=>!result.forecast!.some(r=>r.variable===s.variable)).map(s=>{
              const before=result.stats[s.variable],after=values[s.variable];
              return typeof before==="number" && typeof after==="number" && after!==before &&
                <div className="week-forecast-row" key={s.variable}><span>{s.label}</span><b>—</b><strong>{signed(after-before)}</strong></div>;
            })}</> : forecast.map(r=><div key={r.variable}><span>{r.label}</span><strong data-gain={r.delta!==null && r.delta>0}>{signed(r.delta)}</strong></div>)}
        </aside> : ((typeof values[board.funds]==="number" && !stats.some(s=>s.variable===board.funds)) ||
          Array.from(resources.keys()).some(id=>!stats.some(s=>s.variable===id)) || stats.length>0 && (visibleReceipt || planner.appearance!=="fullWeek")) && <aside className="week-planner-resources"><h3>{visibleReceipt ? "活动结算" : "现有资源"}</h3>{visibleReceipt && <small>{visibleReceipt.name}</small>}
          {stats.filter(()=>visibleReceipt || planner.appearance!=="fullWeek").map(stat=>{const value=values[stat.variable],before=visibleReceipt?.stats[stat.variable];
            if(typeof value!=="number")return null;
            const diff=before===undefined?0:value-before;
            return <div key={stat.variable}><span>{stat.label}</span><b>{value}{diff!==0 && <em data-positive={diff>0}>{diff>0?"+":""}{diff}</em>}</b></div>;})}
          {typeof values[board.funds]==="number" && !stats.some(s=>s.variable===board.funds) && <div><span>余额</span><b>{values[board.funds]} {board.currency}</b></div>}
          {Array.from(resources.values()).filter(c=>!stats.some(s=>s.variable===c.variable)).map(c=><div key={c.variable}><span>{c.name}</span><b>{c.balance ?? "—"}</b></div>)}
        </aside>}</div>
      </div>}
      {open && showRoutines && <PlannerRoutineDialog planner={planner} start={start} chosenDay={chosenDay} firstSlot={firstSlot}
        values={values} busy={busy} closed={(a,slot)=>!!weeklyClosure(a,slot)} date={date}
        close={()=>setShowRoutines(false)} apply={commit}/>}
    </dialog></>;
}
