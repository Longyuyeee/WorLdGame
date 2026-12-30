import { useListLayout, VariableList } from "./VariableList";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { sharedItemHolding, activityContactHours, activityMapStatus, activityWeekLabel, activityCostShortage, quoteActivityCosts, activityText, activityTime, type SharedItem, type ActivityBoard, type ActivityCalendar, type WebLayoutVariableValues } from "@world-studio/project-domain";
import { ActivityMissionSheet, type MissionInput, type MissionRow, type MissionReturn, type PendingMissionReturn } from "./ActivityMissionSheet";
import { ActivityMapPeople } from "./ActivityMapPeople";
import { MissionBriefDialog } from "./MissionBriefDialog";
import { ActivityContactPhoto } from "./ActivityContactPhoto";
import type { PlayerMediaAssetSourceV1 } from "./player-presentation-adapter";

type Place = {optionId:string;label:string;disabled?:boolean|undefined;disabledReason?:string|undefined};
export function ActivityContacts({pocketRuntime,mapField,boardKey,token,missionReturn,board,sharedItems,options,values,hour,calendar,locale,media,locate,picture,stamp,travel,clock,onMissionOpen,consumeEntry,entryReady}:{
  pocketRuntime?:import("./PocketUseDialog").PocketRuntime|undefined;
  mapField:HTMLDivElement|null; boardKey:string;token:string;missionReturn:{current:PendingMissionReturn|null};
  clock:{label:string;use:(input:MissionInput)=>void} | undefined;
  entryReady:boolean; consumeEntry:(flag:string)=>Promise<boolean>;
  board:ActivityBoard; sharedItems:readonly SharedItem[]; options:readonly Place[]; values:WebLayoutVariableValues; hour:number;
  calendar:ActivityCalendar|undefined; locale:string;
  picture:PlayerMediaAssetSourceV1 | undefined; stamp:string; onMissionOpen:(open:boolean)=>void; travel:(id:string,input:MissionInput)=>void;
  media:readonly PlayerMediaAssetSourceV1[]; locate:(id:string)=>void;
}) {
  const modal=useRef<HTMLDialogElement>(null);
  const launcher=useRef<HTMLButtonElement>(null);
  const rows=useRef(new Map<string,HTMLButtonElement>());
  const inspectTrigger=useRef<HTMLButtonElement>(null);
  const back=useRef<HTMLButtonElement>(null);
  const [visit,setVisit]=useState<{id:string;trigger:HTMLButtonElement}>();
  const [detail,setDetail]=useState<string>();
  const [open,setOpen]=useState(false);
  const [entryCategory,setEntryCategory]=useState("");
  const [resume,setResume]=useState<PendingMissionReturn>();
  useLayoutEffect(()=>{
    const at=missionReturn.current;
    if(!entryReady || !at || at.token===token)return;
    missionReturn.current=null;
    if(at.board!==boardKey || at.stamp===stamp || !board.missionBrief)return;
    setResume(at);setEntryCategory(at.category);setDetail(undefined);setOpen(true);
  },[boardKey,stamp,token,missionReturn,entryReady,board.missionBrief]);
  const entryFlag=board.missionEntry?.flag;
  const requested=!!entryFlag && values[entryFlag]===true;
  const consumed=useRef(false);
  useEffect(()=>{
    if(!requested){ consumed.current=false; return; }
    if(consumed.current || !entryFlag || !entryReady) return;
    consumed.current=true;setResume(undefined);
    setEntryCategory(board.missionEntry?.category ?? "");
    setDetail(undefined);
    setOpen(true);
    void consumeEntry(entryFlag);
  },[requested,entryFlag,entryReady,board.missionEntry?.category,consumeEntry]);
  const contactLayout=useListLayout("contacts");
  const missionList=open && board.contactBookLayout==="missions";
  useLayoutEffect(()=>{
    onMissionOpen(missionList);
    if(open && (!missionList || detail)){
      modal.current?.showModal();
      modal.current?.querySelector<HTMLButtonElement>("[data-vl-current]")?.focus({preventScroll:true});
    }
    return ()=>onMissionOpen(false);
  },[open,detail,missionList,onMissionOpen]);
  const target=useRef<string>(undefined);
  const label=(s:string)=>activityText(s,values);
  const title=board.contactBookTitle || "委托手记";
  const entries=options.flatMap(place=>{
    const contact=board.contacts?.[place.optionId];
    if(!contact || place.optionId===board.back) return [];
    const shift=contact.shift;
    const {complete,start,end,duration,appointment,weekly,active}=activityContactHours(contact,calendar,hour,values,locale);
    const ready=!!board.readyMissionsFirst && !complete && !appointment && !place.disabled && (!shift || active) &&
      !(contact.bring ?? []).some(need=>{
        const item=sharedItems.find(row=>row.id===need.item);
        return !item || sharedItemHolding(item,values).quantity<need.quantity;
      }) && quoteActivityCosts(contact.costs ?? [],values).every(cost=>cost.affordable);
    const closesIn=active ? (end>hour ? end-hour : 24-hour+end) : Infinity;
    const key=JSON.stringify(shift ? [shift.person,contact.task,contact.remaining,shift.firstDay] : [place.optionId]);
    return complete && board.hideCompletedContacts ? [] : [{place,contact,complete,key,start,end,duration,active,appointment,weekly,ready,closesIn}];
  });
  const groups=new Map<string,typeof entries>();
  for (const entry of entries) {
    const group=groups.get(entry.key);
    if (group) group.push(entry); else groups.set(entry.key,[entry]);
  }
  const stops=groups.get(detail ?? "")?.slice().sort((a,b)=>a.start-b.start) ?? [];
  const upcoming=stops.find(s=>s.appointment || s.start>hour);
  function pickMissionStop(sorted:typeof entries) {
    const ready=sorted.filter(entry=>entry.ready);
    const firstClosing=ready.length ? ready.reduce((a,b)=>b.closesIn<a.closesIn ? b : a) : undefined;
    return firstClosing ?? sorted.find(s=>s.active && !s.place.disabled) ?? sorted.find(s=>s.active) ??
      sorted.find(s=>s.appointment || s.start>hour) ?? sorted.at(-1);
  }
  const chosen=pickMissionStop(stops);
  useEffect(()=>{if(detail) back.current?.focus({preventScroll:true});},[detail]);
  const goBack=()=>{
    setDetail(undefined);
    if(detail) requestAnimationFrame(()=>{
      const trigger=board.contactBookLayout==="missions" ? inspectTrigger.current :
        modal.current?.querySelector<HTMLButtonElement>("[data-vl-current]") ?? rows.current.get(detail);
      trigger?.focus({preventScroll:true});
    });
  };
  const duty = mapField && board.missionBrief ? entries.filter(entry=>entry.active && !entry.complete && entry.contact.shift) : [];
  const selectedStop = !open && visit ? duty.find(entry=>entry.place.optionId===visit.id) : undefined;
  const missions:MissionRow[]=missionList || selectedStop ? Array.from(groups,([key,group])=>{
    const sorted=group.slice().sort((first,second)=>first.start-second.start);
    // A portrait always describes its own location, even when another stop in the group is ready.
    const stop=selectedStop?.key===key ? selectedStop : pickMissionStop(sorted)!;
    const {contact,place,complete,appointment}=stop;
    const available=!place.disabled && !complete && !appointment && (!contact.shift || stop.active);
    const placeName=label(place.label);
    const hours=contact.shift ? activityTime(stop.start)+"–"+activityTime(stop.end) : label(contact.schedule);
    const timing=[contact.weekdays && activityWeekLabel(contact.weekdays),hours].filter(Boolean).join(" · ");
    const costs=quoteActivityCosts(contact.costs ?? [],values);
    const short=costs.filter(row=>!row.affordable);
    const opening = contact.shift && !stop.active && !appointment && Number.isFinite(stop.start) && hour < stop.start
      ? activityTime(stop.start) + " 开始" : "";
    const dayEnded=!complete && sorted.every(entry=>!entry.appointment && entry.start<entry.end && hour>=entry.end);
    const lastStop=dayEnded ? sorted.reduce((latest,entry)=>entry.end>=latest.end ? entry : latest) : undefined;
    const afterHours=lastStop?.contact.shift?.offerClockAfterClose ? clock : undefined;
    const state=complete ? "已完成" : appointment || (dayEnded ? "今日已收班" : "") || (short.length ? short.map(activityCostShortage).join("、") : opening || (place.disabled ? "尚不可办理" : ""));
    const supplyLink=(id:string|undefined)=>{
      const source=options.find(option=>option.optionId===id && option.optionId!==place.optionId);
      if(!source)return undefined;
      const supplier=board.contacts?.[source.optionId];
      const hours=supplier && activityContactHours(supplier,calendar,hour,values,locale);
      const upcoming=!!hours && !hours.complete && !hours.appointment && !hours.active && hour<hours.start;
      const closed=!!source.disabled || !!hours?.complete || !!hours?.appointment || (!!supplier?.shift && !hours?.active);
      // Paid and confirmation-only destinations must still go through their map preview.
      const direct=!closed && board.activation!=="confirm" && !supplier?.costs?.length && !supplier?.bring?.length;
      return {
        label:label(source.label),upcoming,
        status:activityMapStatus(supplier,closed,calendar,values,locale),
        locate:()=>{setOpen(false);locate(source.optionId);},
        visit:direct ? (input:MissionInput)=>{setOpen(false);travel(source.optionId,input);} : undefined
      };
    };
    const bring=(contact.bring ?? []).flatMap(requirement=>{
      const item=sharedItems.find(i=>i.id===requirement.item);
      if(!item)return [];
      return [{id:item.id,name:label(item.name),required:requirement.quantity,balance:sharedItemHolding(item,values).quantity,
        source:supplyLink(board.missionPocket?.items.find(i=>i.id===item.id)?.source)}];
    });
    const where=[placeName,timing].filter(Boolean).join(" · ");
    const missingBring=bring.filter(requirement=>requirement.balance<requirement.required);
    const payments=costs.map(c=>({...c,source:supplyLink(c.sourcePlace)}));
    const missing=!complete && (missingBring.length>0 || short.length>0);
    const sources=missing ? [...missingBring,...payments.filter(c=>!c.affordable)].flatMap(r=>r.source ? [r.source] : []) : [];
    const supply=sources.find(s=>s.visit) ?? sources.find(s=>s.upcoming) ?? sources[0];
    const waitForOpening=missing ? supply?.upcoming : opening;
    const next=supply?.visit ? {label:"去"+supply.label,use:supply.visit}
      : waitForOpening && !complete && clock ? {label:clock.label,use:(input:MissionInput,at:MissionReturn)=>{
        missionReturn.current={...at,board:boardKey,stamp,token};setOpen(false);clock.use(input);
      }} : undefined;
    const shortage=missingBring.length ? "缺"+missingBring.map(r=>r.name+" ×"+(r.required-r.balance)).join("、") : state;
    const brief=board.missionBrief ? {where,complete,missing,next,description:label(board.notes[place.optionId] || ""),
      state:supply ? [supply.label,supply.status].filter(Boolean).join(" · ") : missing ? shortage :
        state || (available ? "现在可以前往" : label(place.disabledReason || "暂不可办理")),
      stops:sorted.map(s=>({id:s.place.optionId,place:label(s.place.label),time:s.contact.shift ?
        activityTime(s.start)+"–"+activityTime(s.end) : label(s.contact.schedule),current:s.active})),
      bring, costs:payments
    } : undefined;
    const mustPreview=!!selectedStop && board.activation==="confirm" && available;
    const availability=stop.ready ? Number.isFinite(stop.closesIn) ? activityTime(stop.end)+" 收班" : "现在可办"
      : missing ? shortage : state;
    return {...(brief ? {brief} : {}), ready:stop.ready, closesIn:stop.closesIn, id:key, title:label(contact.task), person:label(contact.name), category:label(contact.category || ""),
      photo:media.find(asset=>asset.assetId===contact.portrait), zoom:contact.portraitZoom, crop:contact.portraitCrop,
      lines:[[label(contact.name),timing].filter(Boolean).join(" · "),label(board.notes[place.optionId] || ""),stop.weekly && !complete ? stop.weekly : ""],
      categoryImage:media.find(asset=>asset.assetId===board.categoryImages?.[contact.category ?? ""]),
      sources:short.flatMap(cost=>{
        const source=supplyLink(cost.sourcePlace);
        return source ? [{id:cost.variable,label:cost.name+" · "+source.label,locate:source.locate}] : [];
      }),
      costs:afterHours ? [] : costs, action:afterHours?.label ?? ((available && !mustPreview ? costs.length ? "办理 · " : "去" : "定位 · ")+placeName), caption:board.readyMissionsFirst ? availability || undefined : stop.weekly && !complete && appointment===stop.weekly ? undefined : state || undefined,
      inspect:contact.shift ? trigger=>{inspectTrigger.current=trigger;setDetail(key);} : undefined,
      activate:input=>{setOpen(false);if(afterHours) afterHours.use(input);else if(available && !mustPreview) travel(place.optionId,input);else locate(place.optionId);}};
  }) : [];
  const selectedMission=selectedStop && missions.find(row=>row.id===selectedStop.key);
  const pocket = missionList && board.missionPocket ? {
    title:board.missionPocket.title, includeMissing:board.missionPocket.includeMissing,
    items:board.missionPocket.items.flatMap(entry=>{
      const item=sharedItems.find(row=>row.id===entry.id);
      if (!item) return [];
      const {quantity}=sharedItemHolding(item,values);
      const place=options.find(option=>option.optionId===entry.source);
      return [{id:item.id,name:label(item.name),description:label(item.detail),count:quantity,
        image:media.find(asset=>asset.assetId===item.image), source:place ? label(place.label) : "",
        locate:place ? ()=>{setOpen(false); locate(place.optionId);} : undefined}];
    })
  } : undefined;
  return <><button type="button" data-contact-launcher="" ref={launcher} aria-haspopup="dialog" onClick={()=>{
    target.current=undefined;setResume(undefined);setEntryCategory("");setDetail(undefined);setOpen(true);
  }}>{title}</button>
    {mapField && duty.length>0 && <ActivityMapPeople field={mapField} places={options}
      people={duty.map(({contact,place})=>({
        id:place.optionId, name:label(contact.name), task:label(contact.task), place:label(place.label),
        photo:media.find(m=>m.assetId===contact.portrait), zoom:contact.portraitZoom, crop:contact.portraitCrop,
      }))}
      inspect={(id,trigger)=>setVisit({id,trigger})}/>}
    {selectedMission?.brief && <MissionBriefDialog key={selectedMission.id} row={selectedMission}
      brief={selectedMission.brief} category={selectedMission.category} stamp={stamp} back="返回地图"
      onReturn={()=>{setVisit(undefined);visit?.trigger.focus({preventScroll:true});}}
      onAction={action=>{setVisit(undefined);action();}}/>}
    {missionList && <ActivityMissionSheet overlay={board.missionDisplay==="overlay"} key={resume?.token ?? "open"} resume={resume} initialCategory={entryCategory} readyFirst={board.readyMissionsFirst} title={title} rows={missions} stamp={stamp} picture={picture} accent={board.itineraryAccent}
      balanceVariable={board.funds} balance={typeof values[board.funds]==="number" ? "余额　"+values[board.funds]+" "+board.currency : ""}
      pocketRuntime={pocketRuntime} pocket={pocket} hint={board.missionHint?.trim() ? label(board.missionHint) : missions.some(row=>row.costs?.length) ? "办理会扣除所列资源。定位可查看地点。" : "选择委托前往地点，或先在地图上查看。"} back="返回地图"
      close={()=>{setOpen(false);launcher.current?.focus({preventScroll:true});}}/>}
    {(!missionList || detail) && <dialog className="activity-contacts-dialog" ref={modal} aria-label={missionList && chosen ? label(chosen.contact.task) : title}
      onKeyDown={e=>e.stopPropagation()} onKeyUp={e=>e.stopPropagation()}
      onCancel={e=>{if(detail){e.preventDefault();goBack();}}}
      onClose={()=>{const id=target.current;target.current=undefined;setDetail(undefined);setOpen(false);
        if(id) locate(id);else launcher.current?.focus({preventScroll:true});}}>
      {open && <div className="activity-contacts-screen"><div className="activity-contacts-heading">
        {chosen && <button type="button" ref={back} aria-label="返回联系人列表" onClick={goBack}>‹</button>}
        <h2>{title}</h2><button type="button" aria-label="关闭手记" onClick={()=>modal.current?.close()}>×</button></div>
        <div className="activity-contacts-paper"><div className="activity-contacts-clip" aria-hidden="true"/>
          {chosen ? <div className="activity-contact-detail">
            <div><small>{label(chosen.contact.name)}</small><h3>{label(chosen.contact.task)}</h3>
              <p>{label(board.notes[chosen.place.optionId] ?? "")}</p>
              {chosen.contact.weekdays && <p>开放日　{activityWeekLabel(chosen.contact.weekdays)}</p>}
              {chosen.contact.costs?.length ? <p>办理消耗　{quoteActivityCosts(chosen.contact.costs,values).map(c=>c.icon+" "+c.name+" −"+(c.required ?? "?")).join("　")}</p> : null}
              {chosen.contact.shift ? <>{chosen.appointment && <p className="activity-appointment">{chosen.appointment}</p>}
                <ol className="activity-contact-shifts" aria-label={chosen.appointment?"预约排班":"今日排班"}>
                {stops.map(stop=><li key={stop.place.optionId} data-current={stop.active || undefined}>
                  <time>{activityTime(stop.start)}–{activityTime(stop.end)}</time>
                  <strong>{label(stop.place.label)}{stop.duration>0 && " · 办理 "+stop.duration+" 小时"}</strong></li>)}</ol>
                <p role="status">{chosen.complete ? "已完成" : chosen.appointment ? "可先在地图查看地点" : chosen.active ? (chosen.place.disabled ? label(chosen.place.disabledReason || "暂不可前往") : "现在可以前往") : upcoming ? activityTime(upcoming.start)+" 上岗" : "今日已收班"}</p></> :
              <dl><dt>地点</dt><dd>{label(chosen.place.label)}</dd>
              {chosen.contact.schedule && <><dt>在岗</dt><dd>{label(chosen.contact.schedule)}</dd></>}
              <dt>当前</dt><dd>{chosen.complete ? "已完成" : chosen.appointment || (chosen.place.disabled ? label(chosen.place.disabledReason || "暂不可前往") : "可以前往")}</dd></dl>}
            </div><button type="button" className="activity-locate" onClick={()=>{
              target.current=chosen.place.optionId;modal.current?.close();
            }}>{chosen.contact.shift ? "定位 · "+label(chosen.place.label) : "在地图上定位"}</button>
          </div> : contactLayout ? <VariableList layout={contactLayout} name={title} scope="contact-book"
            onActivate={setDetail} entries={Array.from(groups,([key,group])=>{
              const {contact,appointment,complete}=group[0]!;
              const photo=media.find(m=>m.assetId===contact.portrait), name=label(contact.name);
              return {id:key,title:name,meta:[label(contact.task),complete ? "已完成" : appointment].filter(Boolean).join(" · "),
                unavailable:complete || group.every(stop=>stop.place.disabled),
                icon:<ActivityContactPhoto className="activity-mission-photo" photo={photo} name={name}
                  zoom={contact.portraitZoom} crop={contact.portraitCrop}/>};
            })}/> : <div className="activity-contact-list">
            {Array.from(groups,([key,group])=>{
              const {contact,complete,appointment}=group[0]!;
              const photo=contact.portrait && media.find(m=>m.assetId===contact.portrait), name=label(contact.name);
              return <button type="button" key={key} ref={el=>{if(el) rows.current.set(key,el);else rows.current.delete(key);}}
                onClick={()=>setDetail(key)}><ActivityContactPhoto key={photo ? photo.assetId : name} className="activity-contact-photo"
                  photo={photo || undefined} name={name} zoom={contact.portraitZoom} crop={contact.portraitCrop}/>
                <span><strong>{label(contact.task)}</strong><small>{name}{complete ? " · 已完成" : appointment ? " · "+appointment : ""}</small></span></button>;
            })}
            {!entries.length && <p>当前没有待查看的委托。</p>}
          </div>}
        </div>
      </div>}
    </dialog>}</>;
}
