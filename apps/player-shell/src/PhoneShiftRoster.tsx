import { useListLayout, VariableList } from "./VariableList";
import {useRef, useState} from "react";
import {activityWeekForPlace, dutyDate, activityMapStatus, activityClockLabel, activityText, activityTime, sharedItemHolding} from "@world-studio/project-domain";
import {RelationshipMeter} from "./RelationshipMeter";
import {ActivityContactPhoto} from "./ActivityContactPhoto";
import {phoneStatus, type PhoneAgenda} from "./ActivityPhoneAgenda";
import {phoneContactStops} from "./ActivityPhoneHome";
import type {PlayerMediaAssetSourceV1} from "./player-presentation-adapter";
import "./phone-shifts.css";

type Stop = ReturnType<typeof phoneContactStops>[number];

function shiftPages(agenda:PhoneAgenda, hour:number, groupAll=false) {
  const first=agenda.board.pageShortcut?.home?.firstCategory;
  const groups=new Map<string,Stop[]>();
  for(const stop of phoneContactStops(agenda,hour)){
    const group=groups.get(stop.key);
    if(group) group.push(stop);
    else groups.set(stop.key,[stop]);
  }
  // The same person can have several unrelated assignments. Only combine identical assignments.
  const assignments=[...groups.values()].map(stops=>{
    stops.sort((a,b)=>a.start-b.start);
    const ready=stops.find(s=>s.available);
    const upcoming=stops.find(s=>!s.complete && !s.appointment && s.start>hour);
    const current=ready ?? stops.find(s=>s.active) ?? upcoming ?? stops[0]!;
    const priority=current.complete ? 3 : first && current.contact.category?.trim()===first ? 0 : ready ? 1 : 2;
    return {stops,current,ready,upcoming,priority};
  }).sort((a,b)=>a.priority-b.priority || Number(!!b.ready)-Number(!!a.ready));
  if(groupAll)return assignments.map(group=>({...group,rows:group.stops}));
  return assignments.flatMap(group=>{
    const pages=[];
    for(let i=0;i<group.stops.length;i+=2)pages.push({...group,rows:group.stops.slice(i,i+2)});
    return pages;
  });
}

type RosterProps = {agenda:PhoneAgenda;media:readonly PlayerMediaAssetSourceV1[];disabled:boolean};
export function PhoneShiftRoster(props:RosterProps) {
  const layout=useListLayout("contacts");
  if (!layout) return <ShiftDetail {...props}/>;
  const {agenda}=props;
  const {hour}=phoneStatus(agenda);
  const pages=shiftPages(agenda,typeof hour==="number" ? hour : NaN,true);
  return <VariableList layout={layout} name={agenda.board.pageShortcut?.home?.contacts || "联系人"} scope="shift-contacts"
    entries={pages.map((page,i)=>{
      const {entry,contact,place,hours,appointment,complete}=page.current;
      const {board,calendar,values}=agenda;
      const special=calendar && contact.exceptions?.length ?
        dutyDate(activityWeekForPlace(board,calendar,place,contact),values)?.exception : undefined;
      const closing=appointment.startsWith("休息中 · ");
      const status=complete ? entry.status : special===false && closing ? "指定日休息" :
        special && !appointment && page.current.available ? "加班 · "+entry.status : entry.status;
      const location=activityText(place.label,values);
      const next=appointment.includes(" · ") ? appointment.split(" · ").slice(1).join(" · ") : hours;
      const photo=props.media.find(image=>image.assetId===contact.portrait);
      return {id:page.current.key, title:entry.title,
        meta:[status+" · "+location,next].filter(Boolean).join("\n"),unavailable:!page.ready,
        icon:<ActivityContactPhoto name={entry.title} photo={photo} className="activity-mission-photo"
          crop={contact.portraitCrop} zoom={contact.portraitZoom}/>,
        detail:<ShiftDetail {...props} selected={i}/>};
    })}/>;
}
function ShiftDetail({agenda,media,disabled,selected}:{
  selected?:number;
  agenda:PhoneAgenda;media:readonly PlayerMediaAssetSourceV1[];disabled:boolean;
}){
  const {date,hour,current:route}=phoneStatus(agenda);
  const {board,options,values,sharedItems}=agenda;
  const title=board.pageShortcut?.home?.contacts;
  const now=typeof hour==="number" ? hour : NaN;
  const pages=shiftPages(agenda,now,selected!==undefined);
  const [index,setIndex]=useState(0);
  const [failed,setFailed]=useState(false);
  const panel=useRef<HTMLElement>(null);
  const pageIndex=Math.min(selected ?? index,pages.length-1);
  const page=pages[pageIndex];
  if(!page)return <section className="activity-phone-home" data-phone-screen="contacts" aria-label={title}>
    <span>地图上暂时没有可查看的联系人。</span>
  </section>;

  const {current,ready,upcoming,rows}=page;
  const {entry,contact}=current;
  const relation=board.relationships?.find(row=>row.person===contact.shift?.person);
  const photo=media.find(row=>row.assetId===contact.portrait);
  // A clock on the map advances to the next world event, not necessarily this person's shift.
  const clock=!ready && upcoming && !page.stops.some(s=>s.active) &&
    options.find(o=>o.optionId===board.clockOption && !o.disabled && o.optionId!==board.back);
  const items=(contact.bring ?? []).flatMap(req=>{
    const item=sharedItems?.find(row=>row.id===req.item);
    if(!item)return [];
    const count=sharedItemHolding(item,values).quantity;
    return [{name:activityText(item.name,values),id:item.id,count,need:req.quantity}];
  });
  const shortage=items.find(item=>item.need>item.count);
  const source=shortage && !current.complete && board.missionPocket?.items.find(row=>row.id===shortage.id)?.source;
  const supplier=source && options.find(o=>o.optionId===source && o.optionId!==board.back && o.optionId!==board.clockOption);
  const supply=supplier && !supplier.disabled ? supplier : undefined;
  const target=supply || (!supplier && ready?.place) || clock;
  const caption=supply ? "定位补货地点 · "+activityText(supply.label,values) :
    ready ? "在地图上查看 · "+activityText(ready.place.label,values) :
    clock ? "定位到地图 · "+activityClockLabel(clock,board.routeFocus ? route : undefined,values) : "";
  const noun=pages.some(p=>p.stops.length>2) ? "页" : "位";
  function flip(step:number){
    if(disabled || pages.length<2)return;
    setIndex((pageIndex+step+pages.length)%pages.length);
    setFailed(false);
    if(panel.current)panel.current.scrollTop=0;
    // Keep keyboard navigation in the phone when the next page has no location action.
    requestAnimationFrame(()=>{
      if(!panel.current?.contains(document.activeElement))panel.current?.querySelector<HTMLButtonElement>("button:enabled")?.focus({preventScroll:true});
    });
  }

  return <section className="activity-phone-home phone-shifts" ref={panel} data-phone-screen="contacts" aria-label={title}
    onKeyDown={e=>{
      if(selected!==undefined || e.altKey || e.ctrlKey || e.metaKey || pages.length<2 || !["ArrowLeft","ArrowRight"].includes(e.key))return;
      e.preventDefault();e.stopPropagation();flip(e.key==="ArrowLeft" ? -1 : 1);
    }}>
    <div className="phone-status"><strong>{contact.category || "联系人"}</strong><time>{date}　{Number.isFinite(now) && activityTime(now)}</time></div>
    <div className="shift-person" aria-live="polite" aria-atomic="true">
      <ActivityContactPhoto key={contact.portrait ?? entry.title} photo={photo} name={entry.title}
        zoom={contact.portraitZoom} crop={contact.portraitCrop} className="shift-face"/>
      <div><strong>{entry.title}</strong><div>{entry.note}</div></div>
    </div>
    {relation && <RelationshipMeter relation={relation} values={values}/>}
    {items.length>0 && <div className="shift-items">{items.map(item=><div key={item.id}>
      <b>{item.name}　{item.count} / {item.need}</b>
      <span>{item.need>item.count ? "还缺 "+(item.need-item.count) : "已备齐"}</span>
    </div>)}</div>}
    {supplier && supplier.disabled && <div className="shift-supplier">
      {activityText(supplier.label,values)} · {activityMapStatus(board.contacts?.[supplier.optionId],true,agenda.calendar,values,agenda.locale)}
    </div>}
    <ol className="shift-times" aria-label={entry.title+"的行程"}>
      {rows.map(stop=>{
        const ended=stop.start<stop.end && stop.end<=now;
        const status=stop.complete ? "已办完" : stop.appointment || (stop.available ? stop.entry.status :
          stop===upcoming ? "下一班" : ended ? "已结束" : stop.start>now ? "" : stop.entry.status);
        return <li key={stop.entry.id} data-highlight={stop.available || (!ready && stop===upcoming) || undefined}>
          <div><b>{stop.hours}</b><span>{status}</span></div>
          {activityText(stop.place.label,values)}
        </li>;
      })}
    </ol>
    {contact.shift && !ready && !upcoming && !current.complete && !current.appointment &&
      page.stops.every(stop=>stop.start<stop.end && stop.end<=now) &&
      <span>今天的班次已结束，过夜后再查看行程。</span>}
    {target && <button type="button" data-phone-action="" data-home-target="" data-shift-target={target.optionId} disabled={disabled}
      onClick={async()=>setFailed(!await agenda.locate(target.optionId,undefined,true))}>
      {caption}
    </button>}
    {failed && <span role="alert">地图已更新，请返回地图查看。</span>}
    {selected===undefined && pages.length>1 && <nav aria-label="切换行程">
      <button type="button" disabled={disabled} onClick={()=>flip(-1)}>‹ 上一{noun}</button>
      <span>{pageIndex+1} / {pages.length}</span>
      <button type="button" disabled={disabled} onClick={()=>flip(1)}>下一{noun} ›</button>
    </nav>}
  </section>;
}
