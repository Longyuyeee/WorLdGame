import {StoryProgress} from "./StoryProgress";
import "./shift-acting.css";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { RelationshipMeter } from "./RelationshipMeter";
import {activityVisit, sceneActionPlacements, type sceneActionBox} from "@world-studio/project-domain";
import {MapVisitDialog} from "./MapVisitDialog";
import { ActivityReviewDialog } from "./ActivityReviewDialog";
import { ActivityItinerary } from "./ActivityItinerary";
import { ActivityWeekPlanner, type PlannerDeparture, type PlannerSession } from "./ActivityWeekPlanner";
import type { ActivityRelationship, SharedItem, WebLayoutVariableAction } from "@world-studio/project-domain";
import type { PendingMissionReturn } from "./ActivityMissionSheet";
import { ActivityContacts } from "./ActivityContacts";
import {usePocketDialog, type PocketRuntime} from "./PocketUseDialog";
import { PagedCounter, type ShelfPosition } from "./PagedCounter";
import { quoteActivityCosts, activityReviewRows, activitySummaryRows, activityDate, activityText, activityTime, activityMapPlacement, activityScheduleChoices, defaultActivityPoint, type ActivityCalendar, type ActivityBoard as Board, type WebLayoutVariableValues } from "@world-studio/project-domain";
import { NativeAtlasImage } from "./NativeAtlasImage";
import type { PlayerMediaAssetSourceV1 } from "./player-presentation-adapter";
import "./activity-board.css";
import { ActivityGoalPicker } from "./ActivityGoalPicker";
import { activityClockLabel, activityMapStatus, activityRouteChoices, currentActivityRoute, currentActivityScenery } from "@world-studio/project-domain";
import "./activity-guidance.css";
import "./scene-actions.css";

type Option = {optionId:string; label:string; disabled?:boolean | undefined; disabledReason?:string | undefined};
export function ActivityBoardView({board,bonus=0,previewBonus, pocketRuntime, captureBoard, linkedPerson, phoneShortcutPin, plannerSession, missionReturn, sharedItems, calendar, values, prompt, options, picture:fallbackPicture, media, locale, selected, menu, pageEntry, shelf, shelfPosition, bind, focus, pick, savePlan}: {
  pocketRuntime?:PocketRuntime|undefined;
  captureBoard?:((element:HTMLElement|null)=>void | (()=>void)) | undefined;
  linkedPerson?:{relation:ActivityRelationship;name:string} | undefined;
  missionReturn:{current:PendingMissionReturn|null}; board:Board; plannerSession:PlannerSession; sharedItems:readonly SharedItem[]; values:WebLayoutVariableValues; prompt:string; options:readonly Option[];
  calendar:ActivityCalendar | undefined;
  media:readonly PlayerMediaAssetSourceV1[];
  picture:PlayerMediaAssetSourceV1 | undefined; locale:string; selected:number | null; menu:ReactNode;
  pageEntry?: ReactNode;
  bonus?:number; previewBonus?:((id:string)=>number)|undefined;
  savePlan:(actions:readonly WebLayoutVariableAction[])=>Promise<boolean>;
  shelf:string; shelfPosition:ShelfPosition;
  phoneShortcutPin?: {current:HTMLButtonElement|null};
  bind:(index:number, element:HTMLButtonElement|null)=>void; focus:(index:number)=>void;
  pick:(id:string, input:"keyboard"|"touch"|"pointer", trigger:HTMLButtonElement)=>void;
}) {
  const pocket=usePocketDialog(pocketRuntime);
  const [hovered,setHovered] = useState<string>();
  const [previewId,setPreviewId] = useState<string>();
  const [listMode,setListMode]=useState(false);
  const switchFocus=useRef(false);
  const progress=useRef<HTMLDialogElement>(null);
  const backButton=useRef<HTMLButtonElement>(null);
  const [reviewTrigger,setReviewTrigger]=useState<{id:string;button:HTMLButtonElement}>();
  const [visitRequest,setVisitRequest]=useState<{id:string;trigger:HTMLButtonElement}>();
  const visiting=visitRequest?.id;
  const [pinFocus,setPinFocus] = useState<string>();
  const [foldedMap,setFoldedMap] = useState<string>();
  const [mapField,setMapField]=useState<HTMLDivElement|null>(null);
  const [missionBookOpen,setMissionBookOpen]=useState(false);
  const clockButton=useRef<HTMLButtonElement>(null);
  const journalButtons=useRef(new Map<string,HTMLButtonElement>());
  const pins=useRef(new Map<string,HTMLButtonElement>());
  const [departure,setDeparture]=useState<{id:string;trigger:HTMLButtonElement;trip?:PlannerDeparture|null}>();
  const scene=currentActivityScenery(board.scenery,calendar,values);
  const picture=(scene?.background && media.find(m=>m.assetId===scene.background)) || fallbackPicture;
  const actor=scene?.portrait && media.find(m=>m.assetId===scene.portrait);
  const stageArt=<>{picture && <NativeAtlasImage src={picture.url} atlas={picture.atlas} canvasSampling={picture.canvasSampling} alt=""/>}
    {actor && scene && <span className="activity-shift-actor" key={scene.name+"-"+scene.portrait}
      data-shift-entry={scene.entrance} style={{
      "--shift-duration":(scene.duration ?? 520)+"ms","--shift-delay":(scene.delay ?? 0)+"ms",
      left:(scene.x ?? (board.scenePanel==="left"?72:board.scenePanel==="right"?28:50))+"%",
      height:(scene.height ?? 96)+"%",transform:"translateX(-50%)"+(scene.mirror?" scaleX(-1)":"")
    } as CSSProperties}><NativeAtlasImage src={actor.url} atlas={actor.atlas} canvasSampling={actor.canvasSampling} alt=""/></span>}</>;
  const preview = options.find(option => option.optionId === previewId);
  const suggested=board.layout==="journal" ? currentActivityRoute(board.routeHints,options,values) : undefined;
  const first = options.find(o => o.optionId !== board.back && (!board.scenePanel || !o.disabled));
  const current = options.find(o => o.optionId === hovered) ?? preview ?? options[selected ?? -1] ?? first;
  const explain = (current && board.notes[current.optionId]) || "";
  const day = calendar?.day ?? board.day;
  const date = typeof values[day] === "number" ? activityDate(calendar?.startDate ?? board.startDate, Number(values[day]), locale === "und" ? "zh-CN" : locale) : "";
  const hour = calendar && values[calendar.hour];
  const clock = typeof hour === "number" && hour >= 0 && hour < 24 ? activityTime(hour) : "";
  const stamp = [date,clock].filter(Boolean).join("　");
  const detail = activityText(explain,values);
  const review=board.summary?.review;
  const reviewRows=review && options.some(o=>o.optionId===review.optionId && !o.disabled)
    ? activityReviewRows(board.summary,values,review.optionId) : [];
  const reviewId=reviewRows.length ? review?.optionId : undefined;
  const button = (option:Option,index:number,box?:ReturnType<typeof sceneActionBox>) => <button key={option.optionId}
    aria-label={box ? activityText(option.label,values) : undefined}
    data-scene-action={box ? option.optionId : undefined}
    style={box ? {left:box.x+"%",top:box.y+"%",width:box.width+"%",height:box.height+"%","--pin-x":box.x+"cqw"} as CSSProperties : undefined} type="button" ref={el=>{
      if(board.storyChain){
        if(el)journalButtons.current.set(option.optionId,el);
        else journalButtons.current.delete(option.optionId);
      }
      if (option.optionId===board.back) backButton.current=el;
      bind(index,el);
    }}
    aria-describedby={suggested?.optionId===option.optionId ? "activity-next-step" : undefined}
    aria-disabled={option.disabled || undefined} data-active={current === option || undefined}
    aria-haspopup={reviewId===option.optionId ? "dialog" : undefined}
    data-preview-choice={reviewId===option.optionId || board.activation === "confirm" && option.optionId !== board.back || undefined}
    onPointerEnter={()=>setHovered(option.optionId)} onPointerLeave={()=>setHovered(undefined)}
    onFocus={()=>{setHovered(undefined);setPreviewId(undefined);focus(index);}}
    onClick={event=>{
      if (option.disabled) {
        // A touch on a locked pin must keep its reason in the dock after pointerleave.
        if (box) event.currentTarget.focus({preventScroll:true});
        return;
      }
      const input = event.detail === 0 ? "keyboard" : (event.nativeEvent as PointerEvent).pointerType === "touch" ? "touch" : "pointer";
      if (reviewId===option.optionId) {
        setReviewTrigger({id:option.optionId,button:event.currentTarget});
        return;
      }
      const confirmed = input === "pointer" ? event.detail === 2 : previewId === option.optionId;
      if (board.activation === "confirm" && option.optionId !== board.back && !confirmed) {
        setPreviewId(option.optionId);
        return;
      }
      pick(option.optionId,input,event.currentTarget);
    }}>
    {box ? <span className="scene-action-name" data-next={suggested?.optionId===option.optionId || undefined}>
      {activityText(option.label,values)}</span> : activityText(option.label,values)}
    {!box && suggested?.optionId===option.optionId && <span className="activity-next-badge" aria-hidden="true">下一步</span>}
    {!box && option.disabled && <small>{activityText(option.disabledReason || "暂不可选",values)}</small>}
  </button>;
  const back = options.findIndex(o=>o.optionId === board.back);
  const colors = board.colors;
  const style = colors && {"--activity-bg":colors.surface,"--activity-ink":colors.text,"--activity-accent":colors.accent} as CSSProperties;
  const variable=board.layout==="map" ? board.routePreference : undefined;
  const saved=variable && values[variable];
  const preferred=typeof saved==="string" ? saved : "";
  const choices=board.layout==="map" ? activityRouteChoices(board.routeHints,options.filter(o=>o.optionId!==board.back),values) : [];
  const tracked=preferred ? choices.find(row=>(row.goal || "默认路线")===preferred) : undefined;
  const route=tracked ?? choices[0];
  const choose=variable && (choices.length>1 || !!preferred);
  // This view is keyed by scene and choice. An index from the map can mean
  // “end day” in the journal. Start on the suggested action or first usable row.
  const initialId = board.layout==="journal" ? suggested?.optionId ?? first?.optionId
    : board.routeFocus ? route?.optionId : tracked?.optionId;
  const initialIndex = initialId ? options.findIndex(o=>o.optionId===initialId) : -1;
  useEffect(()=>{
    if (initialIndex>=0) focus(initialIndex);
  },[initialIndex,initialId,focus]);

  if (board.layout === "map") {
    const clockIndex=options.findIndex(o=>o.optionId===board.clockOption && o.optionId!==board.back);
    const clockAction=options[clockIndex];
    const places = options.filter(o=>o.optionId !== board.back && o!==clockAction);
    const signs = board.mapMarkers === "building" && board.mapSigns;
    const showSigns = signs && foldedMap !== shelf;
    const locate=(id:string)=>{
      setPreviewId(undefined);
      const control=id===board.clockOption ? clockButton.current : pins.current.get(id);
      control?.focus({preventScroll:true});
    };
    const destination = route && options.find(p=>p.optionId===route.optionId);
    const compare=(id:string)=>activityScheduleChoices(board,places,values,typeof hour==="number"?hour:NaN,id);
    const travel=(id:string,input:"keyboard"|"pointer"|"touch",trigger:HTMLButtonElement)=>{
      setPinFocus(undefined);
      if (compare(id).length) setDeparture({id,trigger});
      else pick(id,input,trigger);
    };
    const direct = destination && destination!==clockAction && !destination.disabled && board.activation!=="confirm" &&
      !board.contacts?.[destination.optionId]?.costs?.length && route?.travelLabel;
    const target = options[selected ?? -1] ?? destination ?? places[0];
    const active = target?.optionId === board.back || target===clockAction ? undefined : target;
    const costs=quoteActivityCosts(board.contacts?.[active?.optionId ?? ""]?.costs ?? [],values);
    // A deliberate shortcut selection may redirect the action, but hovering another pin cannot.
    const chosen = direct && active && active !== destination && active.optionId === pinFocus && !active.disabled &&
      !costs.length && board.pageShortcut?.home?.shortcuts?.some(link=>link.kind==="place" && link.target===pinFocus)
      ? active : undefined;
    const focused=!!board.routeFocus && !!route;
    const label = (text:string)=>activityText(text,values);
    const clockLabel=clockAction && activityClockLabel(clockAction,focused ? route : undefined,values);
    const wait=clockAction && !clockAction.disabled && clockLabel ? {id:clockAction.optionId,label:clockLabel} : undefined;
    const visits=new Map(places.map(place=>[place.optionId,
      activityVisit(board,places,place,values,calendar,locale,sharedItems,wait)]));
    const guide=visiting && visits.get(visiting);
    const previewInDialog=active && !!visits.get(active.optionId) && previewId!==active.optionId;
    const showDetail=!previewInDialog && (focused ? !!active && (active!==destination || board.activation==="confirm" || costs.length>0)
      : !(choose && active && active===destination && costs.length>0));
    const directTarget=chosen ?? destination;
    const clockControl=clockAction && <button type="button" className="activity-clock-action" aria-disabled={clockAction.disabled || undefined}
          data-destination={clockAction===destination || undefined} aria-describedby={clockAction===destination ? "activity-route" : undefined}
          title={clockAction.disabled ? label(clockAction.disabledReason || "暂不可用") : clockLabel}
          ref={el=>{clockButton.current=el;bind(clockIndex,el);}} onFocus={()=>focus(clockIndex)} onKeyDown={e=>{if(e.repeat && (e.key===" " || e.key==="Enter"))e.preventDefault();}} onClick={e=>{
            if (!clockAction.disabled) pick(clockAction.optionId,e.detail===0?"keyboard":"pointer",e.currentTarget);
          }}><span aria-hidden="true">↻ </span>{clockLabel}</button>;
    const [heading,...description] = prompt.split("\n");
    return <section ref={captureBoard} className="player-activity-board activity-map" data-markers={board.mapMarkers} data-signs={showSigns || undefined} data-guided-map={!!board.routeHints?.length || undefined} data-goal-focus={focused || undefined} style={style} aria-label={label(heading ?? "")}>
      <header><h2>{label(heading ?? "")}</h2>{board.planner && calendar ? <ActivityWeekPlanner planner={board.planner} board={board} calendar={calendar} stamp={stamp} locale={locale}
        session={plannerSession} owner={shelf} clockAction={clockAction} needsConfirmation={id=>board.activation==="confirm" || !!board.contacts?.[id]?.costs?.length || compare(id).length>0}
        options={places} values={values} media={media} save={savePlan} travel={(id,input)=>{
          if(clockAction && id===clockAction.optionId && !clockAction.disabled && clockButton.current){
            pick(id,input,clockButton.current);return true;
          }
          const pin=pins.current.get(id), dest=places.find(p=>p.optionId===id);
          if(!pin || !dest || dest.disabled) return false;
          if(compare(id).length){
            setDeparture({id,trigger:pin,trip:plannerSession.trip.current});
            return false;
          }
          pick(id,input,pin);return true;
        }}/> : stamp && <time>{stamp}</time>}
        {!focused && clockControl}
        {typeof values[board.funds] === "number" && <span>余额　{values[board.funds]} {board.currency}</span>}
        {pageEntry}{board.contacts && Object.keys(board.contacts).length>0 && <ActivityContacts pocketRuntime={pocketRuntime} mapField={showSigns && board.mapPeople ? mapField : null} missionReturn={missionReturn} boardKey={shelf} token={plannerSession.token} board={board} sharedItems={sharedItems} options={places} values={values} hour={typeof hour==="number"?hour:NaN} calendar={calendar} locale={locale} media={media}
          clock={clockAction && !clockAction.disabled ? {label:label(clockAction.label),use:input=>{
            if(clockButton.current) pick(clockAction.optionId,input,clockButton.current);
          }} : undefined}
          picture={picture} stamp={stamp} onMissionOpen={setMissionBookOpen} entryReady={!plannerSession.suspended} consumeEntry={flag=>savePlan([{variableId:flag,operation:"set",value:false}])}
          travel={(id,input)=>{const pin=pins.current.get(id);if(pin) travel(id,input,pin);}}
          locate={id=>{setPreviewId(undefined);pins.current.get(id)?.focus({preventScroll:true});}}/>}{menu}</header>
      <div ref={setMapField} className="activity-map-field" data-shift-light={scene?.light} role="group" aria-label="地图地点">
        {picture && (board.missionDisplay==="overlay" || !missionBookOpen && !(departure && board.itineraryLayout==="missions")) && <NativeAtlasImage src={picture.url} atlas={picture.atlas} canvasSampling={picture.canvasSampling} alt=""/>}
        {places.map((option,i)=>{
          const index = options.indexOf(option);
          const contact = board.contacts?.[option.optionId];
          const status = signs === "schedule" ? activityMapStatus(contact, !!option.disabled, calendar, values, locale)
            : option.disabled && (quoteActivityCosts(contact?.costs ?? [],values).some(cost=>!cost.affordable) ? "资源不足" : "未开放");
          const visit=visits.get(option.optionId);
          const point = board.places?.[option.optionId] ?? defaultActivityPoint(i,places.length);
          return <button type="button" key={option.optionId} ref={el=>{
            bind(index,el);if(el) pins.current.set(option.optionId,el);else pins.current.delete(option.optionId);
          }}
            className="activity-map-pin" data-map-place={option.optionId} data-preview-choice="" data-active={active === option || undefined}
            data-destination={option===destination || undefined}
            aria-disabled={(!visit && option.disabled) || undefined}
            data-visit={!!visit || undefined} data-closed={visit && option.disabled || undefined}
            aria-haspopup={visit ? "dialog" : undefined}
            aria-describedby={[option===destination && "activity-route",showDetail && active === option && "activity-map-detail"].filter(Boolean).join(" ") || undefined}
            style={activityMapPlacement(point,board.mapMarkers === "building")}
            onPointerMove={e=>{
              // Closing a dialog over a pin fires pointerenter even with a stationary mouse.
              if (e.pointerType!=="touch" && selected!==index && !previewId && !chosen) focus(index);
            }}
            onFocus={e=>{
              focus(index);
              setPinFocus(phoneShortcutPin?.current===e.currentTarget ? option.optionId : undefined);
              if(phoneShortcutPin)phoneShortcutPin.current=null;
              if(previewId!==option.optionId)setPreviewId(undefined);
            }} onClick={e=>{
              focus(index);
              if(visit && previewId!==option.optionId){
                setVisitRequest({id:option.optionId,trigger:e.currentTarget});
                return;
              }
              if(option.disabled) return;
              if((board.activation === "confirm" || board.contacts?.[option.optionId]?.costs?.length) && previewId !== option.optionId){setPreviewId(option.optionId);return;}
              travel(option.optionId,e.detail === 0 ? "keyboard" : (e.nativeEvent as PointerEvent).pointerType === "touch" ? "touch":"pointer",e.currentTarget);
            }}><span>{label(option.label)}{status && <small aria-hidden={!option.disabled || undefined}>{status}</small>}</span></button>;
        })}
      </div>
      <footer>
        {route && destination && (choose && variable
          ? <ActivityGoalPicker focused={focused} stamp={stamp} choices={choices} current={route} preferred={preferred}
              placeName={id=>label(options.find(o=>o.optionId===id)?.label ?? "")}
              costLabel={id=>quoteActivityCosts(board.contacts?.[id]?.costs ?? [],values)
                .map(c=>c.name+" −"+(c.required ?? "?")).join("　")}
              locate={locate} save={value=>savePlan([{variableId:variable,operation:"set",value}])}/>
          : <button type="button" className="activity-route" aria-label={"定位到"+label(destination.label)+" · "+route.text}
              onClick={()=>locate(route.optionId)}>
          <b>{direct ? "当前目标" : "定位"} · {label(destination.label)} ›</b>
          <span id="activity-route">{route.text}</span>
        </button>)}
        {direct && destination && <button type="button" className="activity-route-go" aria-describedby={chosen ? "activity-map-detail" : "activity-route"}
          onKeyDown={event=>{if ((event.key==="Enter" || event.key===" ") && event.repeat) event.preventDefault();}}
          aria-haspopup={directTarget && visits.get(directTarget.optionId) ? "dialog" : undefined}
          onClick={e=>{
            const target=chosen ?? destination;
            if(visits.get(target.optionId)){
              setVisitRequest({id:target.optionId,trigger:e.currentTarget});
              return;
            }
            travel(target.optionId,e.detail===0 ? "keyboard" : (e.nativeEvent as PointerEvent).pointerType==="touch" ? "touch":"pointer",e.currentTarget);
          }}>
          {chosen ? "前往"+label(chosen.label) : label(direct)}<span aria-hidden="true"> ›</span>
        </button>}
        {showDetail && <div id="activity-map-detail" aria-live="polite">
        {active && active!==destination && <strong>{route && "正在查看 · "}{label(active.label)}</strong>}
        <span>{label(target && target===clockAction && target.disabled ? target.disabledReason || "暂不可用" : active ? (active.disabled && active.disabledReason || board.notes[active.optionId] || description.join(" ")) : description.join(" "))}</span>
        {!active && !(target===clockAction && target?.disabled) && showSigns && board.mapPeople && <span className="activity-duty-hint">点人像查看委托，点地名前往。</span>}
      </div>}
        {focused && clockControl}
        {signs && <button type="button" className="activity-sign-toggle" aria-pressed={!!showSigns}
          onClick={()=>setFoldedMap(showSigns ? shelf : undefined)}>{showSigns ? "收起地名" : "显示地名"}</button>}
        {!signs && !route && board.mapMarkers === "building" && board.activation !== "confirm" && <span className="activity-map-hint">选择建筑前往</span>}
        {!previewInDialog && costs.length>0 && <span className="activity-map-cost">办理消耗　{costs.map(c=>c.icon+" "+c.name+" −"+(c.required ?? "?")).join("　")}</span>}
        {back >= 0 && button(options[back]!,back)}
        {!previewInDialog && (board.activation === "confirm" || costs.length>0) && active && <button type="button" className="activity-map-travel" disabled={!!active.disabled}
          onClick={e=>{if (!active.disabled) travel(active.optionId,e.detail === 0 ? "keyboard":"pointer",e.currentTarget);}}>
          {active.disabled ? "暂不可前往" : costs.length ? "办理 · "+label(active.label) : "前往 · "+label(active.label)+" →"}</button>}</footer>
      {guide && visiting && <MapVisitDialog guide={guide} stamp={stamp} close={(action,input)=>{
        setVisitRequest(undefined);
        if(!action){
          if(visitRequest?.trigger.isConnected)visitRequest.trigger.focus({preventScroll:true});
          else locate(visiting);
          return;
        }
        if(action.kind==="wait"){
          if(clockAction && !clockAction.disabled && clockAction.optionId===action.id && clockButton.current)
            pick(action.id,input ?? "keyboard",clockButton.current);
          return;
        }
        const pin=pins.current.get(action.id);
        const target=places.find(p=>p.optionId===action.id);
        if(!pin || !target || target.disabled)return;
        if(action.kind==="locate"){
          locate(action.id);
          if(board.activation==="confirm" || board.contacts?.[action.id]?.costs?.length)setPreviewId(action.id);
        }else travel(action.id,input ?? "keyboard",pin);
      }}/>}
      {departure && <ActivityItinerary board={board} places={compare(departure.id)} values={values} picture={picture} media={media} stamp={stamp}
        onReturn={()=>{setDeparture(undefined);departure.trigger.focus({preventScroll:true});}}
        onTravel={(id,input)=>{
          const trip=departure.trip;
          if(trip && trip.optionId===id && trip.token===plannerSession.token) plannerSession.trip.current=trip;
          setDeparture(undefined);pick(id,input,pins.current.get(id) ?? departure.trigger);
        }}/>}
    </section>;
  }
  if (board.layout==="counter" && board.pageSize) return <PagedCounter previewBonus={previewBonus} bonus={bonus} board={board} pageSize={board.pageSize} shelf={shelf} position={shelfPosition} sharedItems={sharedItems} media={media}
    values={values} prompt={prompt} options={options} style={style} menu={menu} pick={pick}
    picture={stageArt} light={scene?.light}/>;
  const balance = typeof values[board.funds] === "number" && <strong>余额　{values[board.funds]} {board.currency}{bonus>0 && <span className="quest-bonus" role="status">任务奖励 +{bonus} {board.currency}</span>}</strong>;
  const summary = board.summary;
  const alternative = review?.includeBack ? options[back] : undefined;
  const rows = summary && activitySummaryRows(summary,values);
  const summaryDate = summary?.tomorrow && date
    ? activityDate(calendar?.startDate ?? board.startDate, Number(values[day])+1, locale==="und" ? "zh-CN" : locale) : date;
  const display = (value: string | number | boolean) => typeof value==="boolean" ? (value ? "是" : "否") : value;
  const chain=board.storyChain && <StoryProgress chain={board.storyChain} sides={board.sideStories ?? []} save={savePlan} values={values} day={day} currency={board.currency}
    options={options.filter(o=>o.optionId!==board.back && o.optionId!==board.clockOption)} activate={id=>{
      // Reuse the original button, including preview, confirmation and focus return.
      const target=journalButtons.current.get(id);
      if(!target?.isConnected || target.getAttribute("aria-disabled")==="true")return;
      target.focus({preventScroll:true});
      target.click();
    }}/>;
  const scenery = <div className="activity-picture" data-await-scenery={scene?.background && picture?.assetId!==scene.background ? "" : undefined} data-shift-light={scene?.light} data-shift={scene?.name}>{stageArt}</div>;
  const summaryContent=summary && !!rows?.length && <>
      {summary.ticket && <div className="activity-ticket-line">{activityText(summary.ticket,values)}</div>}
      <dl>{rows.map((row,i)=><div key={i} data-met={row.met}><dt>{row.label}</dt><dd>
        {row.next!==undefined && <span>{display(row.current)} → </span>}
        {row.met && <span aria-label="已达标">✓ </span>}
        <b>{display(row.next ?? row.current)}{row.target !== undefined && " / "+row.target}</b>{row.unit && " "+row.unit}
      </dd></div>)}</dl>
  </>;
  const footerActions=<>
        {back >= 0 && button(options[back]!,back)}
        {board.activation === "confirm" && <button type="button" className="activity-confirm" disabled={!preview || preview.disabled}
          onClick={event=>preview && !preview.disabled && pick(preview.optionId,event.detail === 0 ? "keyboard" : "pointer",event.currentTarget)}>
          {preview ? "确认 · "+activityText(preview.label,values) : "确认选择"}</button>}
          </>;
  // Only lay out currently visible story choices. Never add a second command
  // or change the indexes bound to the player's input controller.
  const pinsByIndex=sceneActionPlacements(board,options.map(o=>o.optionId));
  const canPlace=board.layout==="journal" && board.scenePanel && !!picture && pinsByIndex.some(Boolean);
  const loose=options.flatMap((_,i)=>i!==back && !pinsByIndex[i] ? [i] : []);
  const room=canPlace && !listMode && loose.length<=2;
  const toggle=canPlace && loose.length<=2 && <button type="button" className="scene-layout-switch"
    ref={node=>{
      if(node && switchFocus.current){
        switchFocus.current=false;
        node.focus({preventScroll:true});
      }
    }}
    onClick={()=>{
      switchFocus.current=true;
      setHovered(undefined);
      setPreviewId(undefined);
      setListMode(!!room);
    }}>{room ? "列表" : "场景"}</button>;
  return <section ref={board.scenePanel ? captureBoard : undefined} className="player-activity-board" data-layout={board.layout} data-scene-panel={board.scenePanel} style={style} aria-label={activityText(prompt.split("\n")[0] ?? "",values)}>
    {board.scenePanel && scenery}
    {room ? <div className="scene-actions">
      <header className="activity-scene-meta">
        <h2>{activityText(prompt.split("\n")[0] ?? "",values)}</h2>
        {stamp && <time>{stamp}</time>}{balance}
        <nav>{chain}{summaryContent && summary && <button type="button" aria-haspopup="dialog"
          onClick={()=>progress.current?.showModal()}>{summary.title}</button>}{toggle}</nav>
      </header>
      {summary && summaryContent && <dialog ref={progress} className="scene-progress activity-summary"
        aria-label={summary.title} onKeyDown={e=>e.stopPropagation()}
        onClick={e=>{if(e.target===e.currentTarget) progress.current?.close();}}>
        <div><footer><strong>{summary.title}</strong><time>{summaryDate}</time>
          <button type="button" onClick={()=>progress.current?.close()}>关闭 ×</button></footer>{summaryContent}</div>
      </dialog>}
      <div role="group" aria-label="场景行动">
        {pinsByIndex.map((box,i)=>box && button(options[i]!,i,box))}
      </div>
      <footer className="scene-action-dock">
        <div>
          <p id={suggested ? "activity-next-step" : undefined}>{suggested && <b>下一步</b>}
            {suggested?.text ?? activityText(prompt.split("\n").slice(1).join("\n"),values)}</p>
          {linkedPerson && <RelationshipMeter {...linkedPerson} values={values}/>}
          <div aria-live="polite">{current?.disabled ? activityText(current.disabledReason || "暂不可选",values) : detail}</div>
        </div>
        {loose.map(i=>button(options[i]!,i))}
        {board.pocketLink && pocket.button(board.pocketLink.itemId)}
        {footerActions}{menu}
      </footer>
    </div> : <>
    {board.scenePanel && summary && !!rows?.length && <details key={summary.title} open className="activity-summary" data-ticket={!!summary.ticket || undefined}>
      <summary onKeyDown={event=>{if (event.key==="Enter" || event.key===" ") event.stopPropagation();}}>
        <strong>{summary.title}</strong>{summaryDate && <time>{summaryDate}</time>}</summary>
      {summaryContent}
    </details>}
    <div className="activity-grid">
      {!board.scenePanel && scenery}
      {board.scenePanel && <header className="activity-scene-meta">{stamp && <time>{stamp}</time>}{balance}</header>}
      <article className="activity-note">{!board.scenePanel && stamp && <time>{stamp}</time>}
        <h2>{activityText(prompt.split("\n")[0] ?? "",values)}</h2>
        <p id={suggested ? "activity-next-step" : undefined}>{suggested?.text ?? activityText(prompt.split("\n").slice(1).join("\n"),values)}</p>
        {linkedPerson && <RelationshipMeter {...linkedPerson} values={values}/>}
        {!board.scenePanel && detail && <p className="activity-detail">{detail}</p>}
      </article>
      <div className="activity-list" role="group" aria-label="可选行动" data-long-list={options.length - Number(back >= 0) >= 5 || undefined}>
        {options.map((option,i)=>i !== back && button(option,i))}
        {board.pocketLink && pocket.button(board.pocketLink.itemId)}
      </div>
      {board.scenePanel && <div className="activity-scene-tip" aria-live="polite">{detail}</div>}
      <footer>{!board.scenePanel && balance}
        {chain}{footerActions}{toggle}{menu}</footer>
    </div>
    </>}
    {pocket.modal}
    {review && reviewTrigger && reviewTrigger.id===reviewId && <ActivityReviewDialog
      config={review} date={summaryDate} rows={reviewRows}
      description={activityText(review.hint || prompt.split("\n").slice(1).join("\n"),values)}
      shortcut={alternative && !alternative.disabled ? {
        label:activityText(alternative.label,values),
        choose:input=>{
          setReviewTrigger(undefined);
          pick(alternative.optionId,input,backButton.current ?? reviewTrigger.button);
        },
      } : undefined}
      onReturn={()=>{
        setReviewTrigger(undefined);
        reviewTrigger.button.focus({preventScroll:true});
      }}
      onAccept={input=>{
        setReviewTrigger(undefined);
        pick(reviewTrigger.id,input,reviewTrigger.button);
      }}/>}
  </section>;
}
