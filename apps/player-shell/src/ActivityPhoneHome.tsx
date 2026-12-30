import { ActivityContactPhoto } from "./ActivityContactPhoto";
import type { PlayerMediaAssetSourceV1 } from "./player-presentation-adapter";
import { useListLayout, VariableList } from "./VariableList";
import {useLayoutEffect, useRef, useState} from "react";
import {phoneApps,type PhoneAppId,type PhoneIconId,activityContactHours, activityMapStatus, activityText, activityTime, sharedItemHolding} from "@world-studio/project-domain";
import {usePocketDialog} from "./PocketUseDialog";
import {phoneStatus, type PhoneAgenda} from "./ActivityPhoneAgenda";

const icons:Record<PhoneIconId,string> = {
  clock:"M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M12 6v6l4 2",
  pin:"M19 10q0 5-7 12-7-7-7-12a7 7 0 0 1 14 0 M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  star:"M12 2l3 6.5 7 1-5 5 1 7-6-3.5-6 3.5 1-7-5-5 7-1z",
  note:"M4 3h16v18H4z M8 8h8 M8 12h8 M8 16h5",
  agenda:"M4 5h16v16H4z M4 10h16 M8 3v4 M16 3v4 M9 15l2 2 4-4",
  messages:"M2 5h20v14H2z M3 6l9 7 9-7",
  contacts:"M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M4 21a8 7 0 0 1 16 0",
  items:"M4 8h16l1 13H3z M8 10V7a4 4 0 0 1 8 0v3",
};
export type PhoneApp = "home" | PhoneAppId;

export function phoneLabels(agenda:PhoneAgenda,pageName:string) {
  const home=agenda.board.pageShortcut?.home;
  return {home:home?.title,agenda:agenda.label,messages:pageName,contacts:home?.contacts,items:home?.items};
}

type Entry = {id:string; count?:number; title:string; status:string; note:string; where:string; destination?:string|undefined};

export function phoneContactStops({board,options,calendar,values,locale}:PhoneAgenda,hour:number) {
  return options.flatMap(place=>{
    const contact=board.contacts?.[place.optionId];
    if (!contact || place.optionId===board.back || place.optionId===board.clockOption) return [];
    const {start,end,active,complete,appointment}=activityContactHours(contact,calendar,hour,values,locale);
    if (complete && board.hideCompletedContacts) return [];
    const available=!place.disabled && !complete && !appointment && (!contact.shift || active);
    const hours=contact.shift ? activityTime(start)+"–"+(start>end?"次日 ":"")+activityTime(end) : activityText(contact.schedule,values);
    const status=complete ? "已办完" : available ? (contact.shift ? "当班" : "可前往") :
      activityMapStatus(contact,true,calendar,values,locale) || "未开放";
    const key=contact.shift ? JSON.stringify([contact.shift.person,contact.task,contact.remaining,contact.shift.firstDay]) : place.optionId;
    return [{key,available,active,start,end,complete,appointment,contact,hours,place,entry:{
      id:place.optionId, title:activityText(contact.name,values),status,
      where:[activityText(place.label,values),hours].filter(Boolean).join("　"),
      note:activityText(contact.task,values),destination:available ? place.optionId : undefined,
    }}];
  });
}

function phonePeople(agenda:PhoneAgenda,hour:number): Entry[] {
  const rows=phoneContactStops(agenda,hour);
  // Show the current stop for each assignment, then the nearest upcoming shift.
  rows.sort((a,b)=>Number(b.available)-Number(a.available) || Number(b.active)-Number(a.active) ||
    (a.start-hour+24)%24-(b.start-hour+24)%24);
  const seen=new Set<string>();
  return rows.flatMap(({key,entry})=>{
    if (seen.has(key)) return [];
    seen.add(key);
    return [entry];
  });
}

function phoneItems({board,options,values,sharedItems,calendar,locale}:PhoneAgenda): Entry[] {
  const pocket=board.missionPocket;
  if (!pocket) return [];
  return pocket.items.flatMap(entry=>{
    const item=sharedItems?.find(row=>row.id===entry.id);
    if (!item) return [];
    const count=sharedItemHolding(item,values).quantity;
    if (!count && !pocket.includeMissing) return [];
    const place=options.find(row=>row.optionId===entry.source && row.optionId!==board.back);
    const status=place?.disabled ? activityMapStatus(board.contacts?.[place.optionId],true,calendar,values,locale) : "";
    return [{id:item.id,title:activityText(item.name,values),count,status:count ? "持有 × "+count : "未持有",
      where:place ? "来源 · "+activityText(place.label,values)+(status ? "（"+status+"）" : "") : "",
      note:activityText(item.detail,values),destination:place && !place.disabled ? place.optionId : undefined}];
  }).sort((a,b)=>Number(!!b.count)-Number(!!a.count));
}

export function ActivityPhoneHome({agenda,media,pageName,disabled,app,open,canNavigate,openPage}:{
  media:readonly PlayerMediaAssetSourceV1[];
  canNavigate:(id:string)=>boolean;
  openPage:(id:string,button:HTMLButtonElement,source:"pointer"|"keyboard"|"touch")=>void;
  agenda:PhoneAgenda; pageName:string; disabled:boolean; app:"home"|"contacts"|"items"; open:(app:PhoneApp)=>void;
}) {
  const {board,options,values}=agenda;
  const pocket=usePocketDialog(agenda.pocketRuntime);
  const labels=phoneLabels(agenda,pageName);
  const home=board.pageShortcut?.home;
  const {current,date,hour,balance}=phoneStatus(agenda);
  const shortcuts=home?.shortcuts?.flatMap(link=>{
    if(link.kind==="page")return canNavigate(link.target) ? [{link,locked:false,status:"打开页面"}] : [];
    // Respect story visibility. Disabled map options can explain their schedule,
    // but neither hidden options nor separate time controls become destinations.
    const place=options.find(o=>o.optionId===link.target && link.target!==board.back && link.target!==board.clockOption);
    if(!place)return [];
    const status=place.disabled ? activityMapStatus(board.contacts?.[link.target],true,agenda.calendar,values,agenda.locale) || "暂未开放" : "地图定位";
    return [{link,locked:!!place.disabled,status}];
  }) ?? [];
  const target=current && options.find(row=>row.optionId===current.optionId && !row.disabled);
  const [failed,setFailed]=useState(false);
  const panel=useRef<HTMLElement>(null);
  const [offset,setOffset]=useState(0);
  const [size,setSize]=useState(2);
  useLayoutEffect(()=>{
    const node=panel.current;
    if (!node || app==="home" || typeof ResizeObserver==="undefined") return;
    const observer=new ResizeObserver(([entry])=>{
      if (entry) setSize(entry.contentRect.height<355 || entry.contentRect.width<260 ? 1 : 2);
    });
    observer.observe(node);
    return ()=>observer.disconnect();
  },[app]);
  async function locate(id:string,fromShortcut=false) {
    setFailed(false);
    if (!await agenda.locate(id,undefined,fromShortcut)) setFailed(true);
  }
  const entries=app==="contacts" ? phonePeople(agenda,typeof hour==="number" ? hour : NaN) : app==="items" ? phoneItems(agenda) : [];
  const pages=Math.max(1,Math.ceil(entries.length/size));
  const index=Math.min(pages-1,Math.floor(offset/size));
  function flip(delta:number) {
    setOffset(((index+pages+delta)%pages)*size);
    setFailed(false);
    if (panel.current) panel.current.scrollTop=0;
    requestAnimationFrame(()=>panel.current?.querySelector<HTMLButtonElement>("button:enabled")?.focus({preventScroll:true}));
  }

  const layout=useListLayout(app==="contacts" ? "contacts" : "items");
  function image(row:Entry) {
    const person=app==="contacts" ? board.contacts?.[row.id] : undefined;
    const asset=person?.portrait ?? (app==="items" && agenda.sharedItems?.find(item=>item.id===row.id)?.image);
    const photo=media.find(entry=>entry.assetId===asset);
    return photo && <ActivityContactPhoto name={row.title} photo={photo} className="activity-mission-photo"
      crop={person?.portraitCrop} zoom={person?.portraitZoom}/>;
  }
  if (layout && app!=="home") return <>
    <VariableList name={labels[app] ?? pageName} scope={"phone-"+app} layout={layout} entries={entries.map(row=>({
      id:row.id,title:row.title,meta:row.status,icon:image(row),unavailable:app==="contacts" ? !row.destination : !row.count,
      detail:<>
        {row.where && <p>{row.where}</p>}
        {row.note && <p>{row.note}</p>}
        {app==="items" && !!row.count && pocket.button(row.id)}
        {row.destination && <button type="button" data-phone-action="" disabled={disabled}
          aria-label={"在地图上查看 · "+row.title} onClick={()=>void locate(row.destination!)}>
          {app==="items" ? "定位来源 ›" : "在地图上查看　›"}
        </button>}
        {failed && <p role="status">无法定位，请返回地图查看。</p>}
      </>
    }))}/>
    {pocket.modal}
  </>;
  return <section ref={panel} className="activity-phone-home" data-phone-screen={app} aria-label={labels[app]}
    onKeyDown={event=>{
      if (event.altKey || event.ctrlKey || event.metaKey || !["ArrowLeft","ArrowRight"].includes(event.key)) return;
      const step=event.key==="ArrowRight" ? 1 : -1;
      if (app==="home") {
        const apps=Array.from(panel.current!.querySelectorAll<HTMLButtonElement>("[data-phone-quick]:enabled,[data-phone-app]:enabled"));
        if (!apps.length) return;
        event.preventDefault();
        const i=apps.indexOf(document.activeElement as HTMLButtonElement);
        apps[i<0 ? 0 : (i+step+apps.length)%apps.length]?.focus();
      } else if (pages>1) {
        event.preventDefault();
        flip(step);
      }
    }}>
    {app==="home" ? <>
      <div className="phone-status"><time>{date}　{typeof hour==="number" && activityTime(hour)}</time>
        {typeof balance==="number" && <b>{balance} {board.currency}</b>}</div>
      {current && target && <button type="button" data-phone-action="" data-home-target="" disabled={disabled}
        onClick={()=>void locate(target.optionId)}>
        <small>{current.goal || "当前行动"}　·　定位到地图 ›</small>
        <strong>{activityText(target.label,values)}</strong><span>{current.text}</span>
      </button>}
      {shortcuts.length>0 && <div role="group" className="phone-quick" aria-label="快捷入口">
        {shortcuts.map(({link,locked,status})=>
          <button type="button" key={link.kind+link.target} data-phone-quick={link.target}
            data-phone-page={link.kind==="page" ? link.target : undefined}
            disabled={disabled || locked} onClick={event=>{
              if(link.kind==="place")void locate(link.target,true);
              else openPage(link.target,event.currentTarget,!event.detail ? "keyboard" :
                (event.nativeEvent as PointerEvent).pointerType==="touch" ? "touch":"pointer");
            }}>
            <span><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icons[link.icon]}/></svg>{link.label}</span>
            <small>{status}</small>
          </button>)}
      </div>}
      <div className="phone-app-grid" data-layout={home?.layout}>
        {(home?.order ?? phoneApps).map(name=>{
          const pending=name==="messages" && agenda.pending;
          return labels[name] && <button key={name} type="button" data-phone-app={name} disabled={disabled}
            aria-description={pending ? "有新提醒" : undefined} data-unread={pending || undefined} onClick={()=>open(name)}>
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icons[home?.icons?.[name] ?? name]}/></svg>
            <span>{labels[name]}</span>
          </button>;
        })}
      </div>
    </> : <>
      <div className="phone-entries" aria-live="polite">
        {!entries.length && <p>{app==="contacts" ? "暂时没有可查询的人员。" : "暂无随身物品。"}</p>}
        {entries.slice(index*size,(index+1)*size).map(row=><article key={row.id}>
          <strong>{row.title}<small>{row.status}</small></strong>
          {row.where && <span>{row.where}</span>}
          {row.note && <span>{row.note}</span>}
          <div className="pocket-actions">
            {app==="items" && !!row.count && pocket.button(row.id)}
            {row.destination && <button type="button" data-phone-action="" disabled={disabled}
              aria-label={"在地图上查看 · "+row.title} onClick={()=>void locate(row.destination!)}>
              {app==="items" ? "定位来源 ›" : "在地图上查看　›"}
            </button>}
          </div>
        </article>)}
      </div>
      {pages>1 && <nav aria-label="翻页">
        <button type="button" onClick={()=>flip(-1)}>‹ 上一页</button>
        <span>{index+1} / {pages}</span>
        <button type="button" onClick={()=>flip(1)}>下一页 ›</button>
      </nav>}
    </>}
    {pocket.modal}
    {failed && <p role="status">无法定位，请返回地图查看。</p>}
  </section>;
}
