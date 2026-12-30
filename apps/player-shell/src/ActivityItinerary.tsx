import { useLayoutEffect, useRef } from "react";
import { quoteActivityCosts, activityText, activityTime, type ActivityBoard, type activityScheduleChoices, type WebLayoutVariableValues } from "@world-studio/project-domain";
import { ActivityMissionSheet, type MissionInput, type MissionRow } from "./ActivityMissionSheet";
import type { PlayerMediaAssetSourceV1 } from "./player-presentation-adapter";

export function ActivityItinerary({board, places, values, media, picture, stamp, onReturn, onTravel}: {
  board:ActivityBoard; places:ReturnType<typeof activityScheduleChoices>; values:WebLayoutVariableValues;
  media:readonly PlayerMediaAssetSourceV1[]; picture:PlayerMediaAssetSourceV1 | undefined; stamp:string;
  onReturn:()=>void; onTravel:(id:string,input:MissionInput)=>void;
}) {
  const dialog=useRef<HTMLDialogElement>(null);
  useLayoutEffect(()=>{dialog.current?.showModal();},[]);
  const label=(source:string)=>activityText(source,values);
  const title=label(board.itineraryTitle?.trim() || "先去哪里？");
  const hint=board.showFinishTime ? "先比较办完的时刻，以及会错过哪一班。" : "选一个目的地查看详情，办理事项时推进时间。";
  const rows:MissionRow[]=places.map(place=>{
    const {contact}=place;
    const duration="办理 "+place.duration+" 小时";
    const finish=(place.finishHour>=24 ? "次日 " : "")+activityTime(place.finishHour%24)+" 办完";
    const consequence=place.misses.length ? "办完将错过本班的"+[...new Set(place.misses.map(label))].join("、") : "办完仍可赶上另一处";
    return {id:place.optionId, title:label(contact.task), person:label(contact.name),
      categoryImage:media.find(asset=>asset.assetId===board.categoryImages?.[contact.category ?? ""]),
      category:label(contact.category || ""), photo:media.find(asset=>asset.assetId===contact.portrait), zoom:contact.portraitZoom, crop:contact.portraitCrop,
      lines:[label(contact.name)+" · "+activityTime(place.start)+"–"+activityTime(place.end)+(board.showFinishTime ? " · "+duration : ""),
        label(board.notes[place.optionId] ?? "")],
      consequence,
      costs:quoteActivityCosts(contact.costs ?? [],values), action:(contact.costs?.length ? "办理 · " : "去")+label(place.label), caption:board.showFinishTime ? finish : duration, activate:input=>onTravel(place.optionId,input)};
  });
  if(board.itineraryLayout==="missions") return <ActivityMissionSheet overlay={board.missionDisplay==="overlay"} title={title} stamp={stamp} hint={hint} rows={rows}
    accent={board.itineraryAccent} balanceVariable={board.funds} balance={typeof values[board.funds]==="number" ? "余额　"+values[board.funds]+" "+board.currency : ""}
    picture={picture} back="留在地图" close={onReturn}/>;
  return <dialog ref={dialog} className="activity-itinerary" aria-label={title} onClose={onReturn}
    onKeyDown={event=>event.stopPropagation()} onKeyUp={event=>event.stopPropagation()}>
    <div className="activity-itinerary-heading"><time>{stamp}</time><h2>{title}</h2><p>{hint}</p></div>
    <ul>{rows.map(row=><li key={row.id}><div><strong>{row.title}</strong>
      <small>{row.lines[0]} · {row.caption}{row.costs?.map(c=>" · "+c.name+" −"+(c.required ?? "?"))}</small>{row.lines.slice(1).filter(Boolean).map((line,index)=><small key={index}>{line}</small>)}<small className="activity-time-consequence">{row.consequence}</small>
    </div><button type="button" onClick={event=>row.activate(event.detail===0 ? "keyboard" : (event.nativeEvent as PointerEvent).pointerType==="touch" ? "touch" : "pointer")}>{row.action}</button></li>)}</ul>
    <button type="button" className="activity-stay" onClick={()=>dialog.current?.close()}>留在地图</button>
  </dialog>;
}
