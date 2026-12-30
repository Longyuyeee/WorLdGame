import { useState } from "react";
import { ActivityPlannerSettings } from "./ActivityPlannerSettings";
import { ActivityRelationshipSettings } from "./ActivityRelationshipSettings";
import { ActivityRouteSettings } from "./ActivityRouteSettings";
import { SceneActionSettings } from "./SceneActionSettings";
import { ActivityScenerySettings } from "./ActivityScenerySettings";
import { ActivitySummarySettings } from "./ActivitySummarySettings";
import {ChainSettings} from "./StoryChainDialog";
import {ExceptionSettings} from "./ActivityCycleSettings";
import { storyGroupProblem, validShiftDates, activityPortraitStyle, supportsMapPeople, sceneryProblem, activitySummaryProblem, supportsActivitySummary, activityRouteProblem } from "@world-studio/project-domain";
import { JournalPocketSettings, MissionPocketSettings } from "./MissionPocketSettings";
import { plannerSlots, validActivityPlanner, validPlannerRoutines, missionPocketProblem, readSharedInventory } from "@world-studio/project-domain";
import { ActivityCostFields } from "./ActivityCostFields";
import { phoneApps, phoneIcons, phoneShortcutLimit, type PhoneShortcut, type ActivityPhoneScreen, type PhoneIconId, activityWeekLabels, activityCostProblem, activityBoardColors, activityMapPlacement, activityShiftProblem, activityTime, defaultActivityPoint, readActivityCalendar, validActivityDate, webPlayerCoverAssets, type ShelfGood, type ActivityBoard, type ActivityCalendar, type ActivityContact, type CanonicalProject, type JsonObject } from "@world-studio/project-domain";
import { useWipeArtwork } from "./WipeRegionDialog";
import type { AssetLibraryReader } from "./asset-library-card";
import { ActivityRosterDialog } from "./ActivityRosterDialog";
import { WorkspaceDialog } from "./WorkspaceDialog";
import { missionBringProblem, readWebPlayerAppearance } from "@world-studio/project-domain";

import { ShelfRestockSettings, restockRows } from "./ShelfRestockSettings";
import type { ShelfRestockEdits } from "@world-studio/project-domain";

const defaults:ActivityBoard = {layout:"journal",day:"",funds:"",currency:"元",startDate:"2026-01-01",notes:{},back:""};

export function ActivityBoardDialog({initial,project,reader,variables,options,onApply,onClose}:{
  project:CanonicalProject; reader:AssetLibraryReader|null;
  initial:ActivityBoard|undefined; variables:readonly {id:string;name:string}[]; options:readonly {id:string;label:string}[];
  onApply:(value:ActivityBoard|undefined,calendar:ActivityCalendar|undefined,openingEdits:Readonly<Record<number,string>>,restockEdits:ShelfRestockEdits)=>void; onClose:()=>void;
}) {
  const [enabled,setEnabled]=useState(!!initial);
  const [board,setBoard]=useState<ActivityBoard>(()=>initial ?? (readActivityCalendar(project) ? {...defaults,sharedCalendar:true} : defaults));
  const [calendar,setCalendar]=useState<ActivityCalendar>(()=>readActivityCalendar(project) ?? {startDate:board.startDate,day:board.day,hour:""});
  const [openingEdits,setOpeningEdits]=useState<Record<number,string>>({});
  const opening:Record<number,string>={};
  for(const a of board.planner?.activities ?? []) {
    const variable=project.variables.variables.find(v=>v.id===a.variable);
    for(const slot of plannerSlots(variable?.defaultValue)) opening[slot]=a.optionId;
  }
  const linked = !!board.sharedCalendar;
  const dateFields = linked ? calendar : board;
  const [roster,setRoster]=useState(false);
  const rosterReady=linked && !!calendar.day && !!calendar.hour && validActivityDate(calendar.startDate);
  const [selected,setSelected]=useState<string>();
  const places=options.filter(o=>o.id !== board.back && o.id !== board.clockOption);
  const reviewActions=options.filter(o=>o.id!==board.back);
  const journal=board.layout==="journal";
  const targets=journal ? options : options.filter(o=>o.id!==board.back);
  const shotProblem=sceneryProblem(project,board.scenery ?? [],linked ? calendar : undefined,board.layout==="map");
  const chainIssue=journal && board.storyChain ? storyGroupProblem(project,[board.storyChain,...board.sideStories ?? []],board.funds,dateFields.day,new Set(places.map(o=>o.id))) : "";
  const summaryProblem = supportsActivitySummary(board) && board.summary ? activitySummaryProblem(project,board.summary,reviewActions.map(row=>row.id)) : "";
  const shelfGuidance=board.layout==="counter" && !!board.pageSize;
  const [applyError,setApplyError]=useState("");
  const [stockChanges,setStockChanges]=useState<ShelfRestockEdits>({});
  const restock=shelfGuidance ? restockRows(project,board,places,stockChanges) : undefined;
  const routeProblem=(journal || board.layout==="map" || shelfGuidance) && board.routeHints ? activityRouteProblem(project,targets.map(p=>p.id),board.routeHints) : "";
  const placeName=(place:{id:string;label:string})=>{
    if (!places.some(other=>other.id!==place.id && other.label===place.label)) return place.label;
    const entry=board.contacts?.[place.id];
    const name=place.label+" · "+(entry?.task || place.id);
    if (!entry?.shift || !places.some(other=>other.id!==place.id && other.label===place.label && board.contacts?.[other.id]?.task===entry.task)) return name;
    const clockName=(source:string)=>variables.find(v=>v.id===source)?.name ?? activityTime(Number(source));
    return name+"（"+clockName(entry.shift.start)+"–"+clockName(entry.shift.end)+"）";
  };
  const selectedPlace=places.find(o=>o.id===selected) ?? places[0];
  const contact=selectedPlace && board.contacts?.[selectedPlace.id];
  const samePerson=contact?.shift?.person && contact.exceptions?.length ? places.filter(place=>{
    const other=board.contacts?.[place.id];
    return place.id!==selectedPlace?.id && other?.shift?.person===contact.shift?.person &&
      contact.exceptions?.some(d=>!other?.exceptions?.some(r=>r.date===d.date && r.open===d.open));
  }):[];
  function copyExceptions(){
    const days=contact?.exceptions;
    if(!days || !validShiftDates(days))return;
    const contacts={...board.contacts};
    for(const place of samePerson){
      const other=contacts[place.id]!;
      const retained=other.exceptions?.filter(r=>!days.some(d=>d.date===r.date)) ?? [];
      contacts[place.id]={...other,exceptions:[...retained,...days].sort((a,b)=>a.date.localeCompare(b.date))};
    }
    setBoard({...board,contacts});
  }
  const editContact=(next:ActivityContact|undefined)=>{
    if(!selectedPlace) return;
    setBoard(current=>{
      const contacts={...current.contacts};
      if(next) contacts[selectedPlace.id]=next;
      else delete contacts[selectedPlace.id];
      return {...current,contacts};
    });
  };
  const pocketProblem = board.missionPocket && board.layout === "map" ? missionPocketProblem(project, board.missionPocket, places.map(place=>place.id)) : "";
  const costProblem=places.map(place=>activityCostProblem(project,board.contacts?.[place.id]?.costs ?? [])).find(Boolean);
  const items=readSharedInventory(project).items;
  const bringProblem=places.map(place=>missionBringProblem(project,board.contacts?.[place.id]?.bring)).find(Boolean);
  const invalidContact=places.some(place=>{
    const entry=board.contacts?.[place.id];
    return entry && (!entry.name.trim() || !entry.task.trim());
  });
  const plannerProblem=enabled && board.layout==="map" && board.planner && (
    !linked || !calendar.day || !calendar.hour ? "周计划需要作品日历、已过天数和当前小时。" :
    board.planner.routines && !validPlannerRoutines(board.planner.routines,board.planner.activities) ?
      "请为日程方案填写不同的名称，每套至少选一个可用时段。标有「请重新选择」的时段需要调整。" :
    !validActivityPlanner(board.planner) || board.planner.activities.some(a=>!places.some(p=>p.id===a.optionId)) ? "请为周计划选择地点，填写活动名称、按顺序设置三个起始时刻，并补全预约条件。" : "");
  const scheduleProblem=board.uniqueShifts && !rosterReady ? "单地点当班需要完整的作品日历。请检查日期、小时和已过天数。" : places.flatMap(place=>{
    const dates=board.contacts?.[place.id]?.exceptions;
    if(dates && (!linked || !calendar.day || !validShiftDates(dates)))return [place.label+" · 需要作品日历，例外日期不能重复或留空。"];
    if (board.contacts?.[place.id]?.weekdays && (!linked || !calendar.day)) return [place.label+" · 每周开放日需要作品日历和已过天数。"];
    const shift=board.contacts?.[place.id]?.shift;
    if (!shift) return [];
    if (shift.firstDay && (!linked || !calendar.day)) return [place.label+" · 请在作品日历中选择已过天数。"];
    const problem=linked && calendar.hour ? activityShiftProblem(project,shift) : "请启用作品日历并选择当前小时。";
    return problem ? [place.label+" · "+problem] : [];
  })[0];
  const images=webPlayerCoverAssets(project);
  const pages=readWebPlayerAppearance(project)?.skin?.layout?.pages?.filter(page=>page.layout.enabled) ?? [];
  const picture=images.find(row=>(row.assetId ?? row.id)===board.mapImage);
  const preview=useWipeArtwork(picture?.source as JsonObject|undefined,reader);
  const portrait=images.find(row=>(row.assetId ?? row.id)===contact?.portrait);
  const portraitPreview=useWipeArtwork(portrait?.source as JsonObject|undefined,reader);
  const pointAt=(i:number)=>board.places?.[places[i]!.id] ?? defaultActivityPoint(i,places.length);
  const point=selectedPlace && pointAt(places.indexOf(selectedPlace));
  const adjustPoint=(patch:Partial<Pick<NonNullable<typeof point>,"x"|"y"|"width"|"height">>)=>{
    if(selectedPlace && point) setBoard(current=>({...current,places:{...current.places,[selectedPlace.id]:{...point,...patch}}}));
  };
  const percent=(v:number,min=0)=>Math.max(min,Math.min(100,Math.round(v)));
  const move=(x:number,y:number)=>adjustPoint({x:percent(x),y:percent(y)});
  const change=(patch:Partial<Pick<ActivityBoard,"layout"|"startDate"|"day"|"funds"|"currency"|"back"|"notes"|"colors"|"mapImage"|"checkoutLabel">>)=>
    setBoard(current=>({...current,...patch}));
  const vars=variables.map(v=><option key={v.id} value={v.id}>{v.name}</option>);
  const phoneProblem=board.layout==="map" && board.pageShortcut?.agendaLabel!==undefined &&
    (!board.pageShortcut.agendaLabel.trim() || !!board.pageShortcut.home && !board.pageShortcut.home.title.trim());
  return <WorkspaceDialog className="activity-board-dialog" title="日程与货架" onClose={onClose} footer={<footer>
    {applyError && <span role="alert">{applyError}</span>}
    <button type="button" onClick={onClose}>取消</button>
    <button type="button" className="studio-primary" disabled={enabled && (!!chainIssue || !!restock?.problem || phoneProblem || !!shotProblem || !!summaryProblem || !!routeProblem || (linked || !!board.day) && !validActivityDate(dateFields.startDate) || board.layout==="map" && (invalidContact || !!bringProblem || !!costProblem || !!scheduleProblem || !!plannerProblem || !!pocketProblem))}
      onClick={()=>{
        try {onApply(enabled ? board : undefined,enabled && linked ? calendar : undefined,openingEdits,enabled ? restock?.edits ?? {} : {});onClose();}
        catch (error) {setApplyError(error instanceof Error ? error.message : String(error));}
      }}>应用布局</button>
  </footer>}>
    <div className="stage-question-settings activity-board-settings"><label>画面布局<select value={enabled ? board.layout : "off"} onChange={e=>{
      const mode=e.currentTarget.value;setEnabled(mode !== "off");if(mode === "journal" || mode === "counter" || mode === "map") change({layout:mode});
    }}><option value="off">使用作品的选择界面</option><option value="journal">日程手记 · 场景或列表</option><option value="counter">商店货架 · 左景右单</option><option value="map">地点地图 · 在图上选择目的地</option></select></label>
    {enabled && <><div className="stage-question-settings-grid">
      {board.layout!=="map" && !(board.layout==="counter" && board.pageSize) && <label>场景与行动面板<select value={board.scenePanel ?? ""} onChange={e=>{
        const {scenePanel,...rest}=board;
        const side=e.target.value;
        setBoard(side==="left" || side==="right" ? {...rest,scenePanel:side} : rest);
      }}><option value="">分栏显示</option><option value="left">全景 · 列表靠左</option><option value="right">全景 · 列表靠右</option></select></label>}
      <label><input type="checkbox" checked={linked} onChange={e=>{
        const {sharedCalendar,...rest}=board;setBoard(e.target.checked ? {...rest,sharedCalendar:true} : rest);
      }}/>使用作品日历</label>
      {linked && <label>当前小时（0–23）<select value={calendar.hour} onChange={e=>setCalendar({...calendar,hour:e.target.value})}><option value="">隐藏时钟</option>{vars}</select></label>}
      <label>已过天数<select value={dateFields.day} onChange={e=>linked ? setCalendar({...calendar,day:e.target.value}) : change({day:e.target.value})}><option value="">隐藏日期</option>{vars}</select></label>
      <label>第零天的日期<input type="date" disabled={!dateFields.day} value={dateFields.startDate} onChange={e=>linked ? setCalendar({...calendar,startDate:e.target.value}) : change({startDate:e.target.value})}/></label>
      <label>余额变量<select value={board.funds} onChange={e=>change({funds:e.target.value})}><option value="">隐藏余额</option>{vars}</select></label>
      <label>货币单位<input value={board.currency} onChange={e=>change({currency:e.target.value})}/></label>
      <label>选项操作<select aria-label="选项操作" value={board.layout==="counter" && board.pageSize && board.checkoutDialog ? (board.checkoutLabel!==undefined ? "select" : "checkout") : board.activation ?? "direct"} onChange={e=>{
        const {activation,checkoutDialog,checkoutLabel,...rest}=board;
        setBoard(e.target.value==="select" ? {...rest,activation:"confirm",checkoutDialog:true,checkoutLabel:"选购"} :
          e.target.value==="checkout" ? {...rest,activation:"confirm",checkoutDialog:true} :
          e.target.value==="confirm" ? {...rest,activation:"confirm"} : rest);
      }}><option value="direct">直接执行</option><option value="confirm">先查看，再确认（鼠标可双击）</option>
        {board.layout==="counter" && board.pageSize && <>
          <option value="checkout">弹窗确认购买（禁止双击直购）</option>
          <option value="select">先选商品，底栏确认</option>
        </>}</select></label>
      {board.layout==="counter" && board.pageSize && board.checkoutDialog && board.checkoutLabel!==undefined &&
        <label>选购按钮文字<input maxLength={12} value={board.checkoutLabel} placeholder="选购"
          onChange={e=>change({checkoutLabel:e.target.value})} onBlur={()=>change({checkoutLabel:board.checkoutLabel?.trim() || "选购"})}/></label>}
      <label>底栏独立操作<select value={board.back} onChange={e=>change({back:e.target.value})}><option value="">全部留在列表</option>{options.map(o=><option key={o.id} value={o.id}>{o.label}</option>)}</select></label>
      {board.layout === "counter" && <label>货架每页商品数<select aria-label="货架每页商品数" value={board.pageSize ?? ""} onChange={e=>{
        const {pageSize,...rest}=board;
        setBoard(e.target.value ? {...rest,pageSize:Number(e.target.value)} : rest);
      }}><option value="">连续列表</option>{Array.from({length:10},(_,i)=><option key={i} value={i+1}>{i+1} 件</option>)}</select></label>}
      {shelfGuidance && <label>货架陈列<select value={board.shelfGrid ? "grid" : "list"} onChange={e=>{
        const {shelfGrid,...rest}=board;
        setBoard(e.target.value==="grid" ? {...rest,shelfGrid:true} : rest);
      }}>
        <option value="list">列表</option><option value="grid">双列商品格 · 显示余量</option>
      </select><small>在下方配置商品单价、库存和物品图。方向键选择商品，Page Up / Down 翻页。</small></label>}
      {board.layout === "counter" && board.pageSize && <label>购买回执<select aria-label="购买回执" value={board.receiptVariable ?? ""} onChange={e=>{
        const {receiptVariable,...rest}=board;
        setBoard(e.target.value ? {...rest,receiptVariable:e.target.value} : rest);
      }}><option value="">无</option>{project.variables.variables.filter(v=>v.type==="string").map(v=><option key={String(v.id)} value={String(v.id)}>{String(v.name ?? v.id)}</option>)}</select></label>}
    </div>
    {board.layout==="counter" && board.pageSize && board.checkoutDialog && board.checkoutLabel!==undefined &&
      <p>单击锁定商品。底栏显示商品名和单价，点击底栏按钮、双击商品或按回车打开确认窗。</p>}
    {linked && <p>起始日期、天数和小时会同步到使用作品日历的所有画面。</p>}
    {board.layout==="map" && <div className="roster-entry">
      <button type="button" aria-haspopup="dialog" disabled={!rosterReady || !places.some(p=>board.contacts?.[p.id])}
        onClick={()=>setRoster(true)}>人物排班</button>
      <small>{!rosterReady ? "请启用作品日历，设置日期、天数和小时。" : !places.some(p=>board.contacts?.[p.id]) ?
        "请先在下方为地点添加联系人。" : "统一编辑每周班次和日期例外，检查转岗和冲突。"}</small>
    </div> }
    {board.layout==="counter" && board.pageSize && selectedPlace && <details><summary>商品单价、库存与持有数</summary>
      <label><input type="checkbox" checked={!!board.shelfTags} onChange={e=>{
        const {shelfTags,...rest}=board;
        setBoard(e.target.checked ? {...rest,shelfTags:true} : rest);
      }}/>在货架列表显示单价和售罄标记</label>
      <label><input type="checkbox" checked={!!board.shelfArt} onChange={e=>{
        const {shelfArt,...rest}=board;
        setBoard(e.target.checked ? {...rest,shelfArt:true} : rest);
      }}/>选中商品时展示共享道具插画（按背包数量变量匹配）</label>
      {board.checkoutDialog && <p>弹窗按扣除一次单价预估余额。购买、扣款与入包仍由商品对应的剧情执行。</p>}
      <label>编辑商品<select aria-label="编辑商品" value={selectedPlace.id} onChange={e=>setSelected(e.target.value)}>{places.map(o=><option key={o.id} value={o.id}>{o.label}</option>)}</select></label>
      <div className="stage-question-settings-grid">{([["price","单价"],["stock","货架库存"],["owned","背包数量"]] as const).map(([key,label])=>
        <label key={key}>{label}<select aria-label={label} value={board.shelfGoods?.[selectedPlace.id]?.[key] ?? ""} onChange={e=>{
          const binding=e.target.value;
          setBoard(current=>{
            const goods={...current.shelfGoods}, row:ShelfGood={...goods[selectedPlace.id]};
            if (binding) row[key]=binding;
            else delete row[key];
            if (Object.keys(row).length) goods[selectedPlace.id]=row;
            else delete goods[selectedPlace.id];
            return {...current,shelfGoods:goods};
          });
        }}><option value="">隐藏</option>{vars}</select></label>)}</div>
      <small>选择购买剧情实际修改的变量。玩家买入后会看到货架与背包数量的变化。</small>
    </details>}
    {restock && <ShelfRestockSettings project={project} link={board.restock} model={restock}
      calendar={calendar} selected={selectedPlace && board.shelfGoods?.[selectedPlace.id]?.stock}
      change={(link,edits)=>{
        if (edits || link?.sceneId!==board.restock?.sceneId) setStockChanges(edits ?? {});
        const {restock:previous,...rest}=board;
        setBoard(link ? {...rest,restock:link} : rest);
      }}/> }
    {(linked || !!board.scenery?.length) && <ActivityScenerySettings board={board} project={project} reader={reader} problem={shotProblem}
      onChange={next=>{const {scenery,...rest}=board;setBoard(next.length ? {...rest,scenery:next} : rest);}}/>}
    {journal && <ChainSettings project={project} actions={places} board={board} day={dateFields.day} problem={chainIssue} update={([main,...sides])=>{
      const {storyChain,sideStories,...rest}=board;
      setBoard(main ? {...rest,storyChain:main,...(sides.length?{sideStories:sides}:{})} : rest);
    }}/>}
    {journal && board.scenePanel && <SceneActionSettings board={board} project={project} reader={reader}
      options={reviewActions} update={setBoard}/>}
    {supportsActivitySummary(board) && <ActivitySummarySettings actions={reviewActions} backLabel={options.find(o=>o.id===board.back)?.label} project={project} summary={board.summary} problem={summaryProblem}
      change={next=>{const {summary,...rest}=board;setBoard(next ? {...rest,summary:next} : rest);}}/>}
    {board.layout==="map" && <label><input type="checkbox" checked={!!board.routeFocus}
      onChange={event=>{
        const {routeFocus,...rest}=board;
        setBoard(event.target.checked ? {...rest,routeFocus:true} : rest);
      }}/>集中显示当前目标和行动</label>}
    <ActivityRelationshipSettings board={board} initial={initial} project={project} update={setBoard}/>
    {(journal || board.layout==="map" || shelfGuidance) && <ActivityRouteSettings journal={journal}
      focusClock={board.layout==="map" && board.routeFocus ? board.clockOption : undefined} shelf={shelfGuidance} project={project}
      preference={journal ? undefined : board.routePreference} setPreference={key=>{
        const {routePreference,...rest}=board;
        setBoard(key ? {...rest,routePreference:key} : rest);
      }}
      canTravel={id=>board.activation!=="confirm" && id!==board.clockOption && !board.contacts?.[id]?.costs?.length}
      places={targets.map(p=>({id:p.id,label:shelfGuidance || journal ? p.label : p.id===board.clockOption ? "时间操作 · "+p.label : placeName(p)}))}
      hints={board.routeHints ?? []} problem={routeProblem} change={routeHints=>setBoard({...board,routeHints})}/>}
    {board.layout === "map" && <fieldset><legend>地点位置</legend>
      <label>地图顶栏页面<select value={board.pageShortcut?.pageId ?? ""} onChange={e=>{
        const {pageShortcut,...rest}=board;
        const page=pages.find(p=>p.id===e.target.value);
        const {agendaLabel,home,...options}=pageShortcut ?? {};
        setBoard(page ? {...rest,pageShortcut:{...options,pageId:page.id,
          ...(agendaLabel && (page.headerMode==="keypad" || page.headerMode==="phone") ? {agendaLabel,...(home ? {home} : {})} : {})}} : rest);
      }}><option value="">无</option>{pages.map(page=><option key={page.id} value={page.id}>{page.name}</option>)}</select></label>
      {board.pageShortcut && pages.some(p=>p.id===board.pageShortcut?.pageId && (p.headerMode==="keypad" || p.headerMode==="phone")) && <>
        <label><input type="checkbox" checked={board.pageShortcut.agendaLabel!==undefined} onChange={e=>{
          const {agendaLabel,home,...shortcut}=board.pageShortcut!;
          setBoard({...board,pageShortcut:e.target.checked ? {...shortcut,agendaLabel:"今日行动"} : shortcut});
        }}/>在手机中显示地图行动</label>
        {board.pageShortcut.agendaLabel!==undefined && <label>行动页签名称<input maxLength={12} value={board.pageShortcut.agendaLabel}
          onChange={e=>setBoard({...board,pageShortcut:{...board.pageShortcut!,agendaLabel:e.target.value}})}/>
          <small>沿用地图行动引导，可定位或切换追踪。未启用首页时，有新提醒会先打开原页面。</small>
        </label>}
        {board.pageShortcut.agendaLabel!==undefined && <fieldset className="activity-phone-settings">
          <legend>手机导航</legend>
          <label><input type="checkbox" checked={!!board.pageShortcut.home} onChange={e=>{
            const {home,...shortcut}=board.pageShortcut!;
            setBoard({...board,pageShortcut:e.target.checked ? {...shortcut,home:{title:"我的手机",contacts:"当班人员",items:"随身物品"}} : shortcut});
          }}/>启用手机首页</label>
          {board.pageShortcut.home && <>
            <small>首页显示日期、余额、追踪行动和原页面的提醒。查看人员或物品后可以定位到地图，不会直接前往或消费。</small>
            {(["title","contacts","items"] as const).map(key=><label key={key}>
              {{title:"首页标题",contacts:"人员入口名称",items:"物品入口名称"}[key]}
              <input maxLength={12} value={board.pageShortcut!.home![key] ?? ""} placeholder={key==="title" ? "我的手机" : "留空隐藏入口"}
                onChange={e=>{
                  const shortcut=board.pageShortcut!, home={...shortcut.home!};
                  if(key!=="title" && !e.target.value.trim()) delete home[key];
                  else home[key]=e.target.value;
                  setBoard({...board,pageShortcut:{...shortcut,home}});
                }}/>
            </label>)}
            <small>人员来自地图联系人，物品来自委托随身栏。入口名称留空即可隐藏相应应用。</small>
            {board.pageShortcut.home.contacts && <>
              <label>人员显示<select value={board.pageShortcut.home.contactView ?? "list"} onChange={e=>{
                const shortcut=board.pageShortcut!, home={...shortcut.home!};
                if(e.target.value==="shifts")home.contactView="shifts";
                else {delete home.contactView;delete home.firstCategory;}
                setBoard({...board,pageShortcut:{...shortcut,home}});
              }}>
                <option value="list">联系人列表</option><option value="shifts">按人物看班次</option>
              </select></label>
              {board.pageShortcut.home.contactView==="shifts" && <>
                <label>优先显示分类<select value={board.pageShortcut.home.firstCategory ?? ""} onChange={e=>{
                  const shortcut=board.pageShortcut!, home={...shortcut.home!};
                  if(e.target.value)home.firstCategory=e.target.value;
                  else delete home.firstCategory;
                  setBoard({...board,pageShortcut:{...shortcut,home}});
                }}>
                  <option value="">自动 · 可前往优先</option>
                  {[...new Set([board.pageShortcut.home.firstCategory,...Object.values(board.contacts ?? {}).map(c=>c.category?.trim())])]
                    .map(category=>category && <option key={category} value={category}>{category}</option>)}
                </select></label>
                <small>同一人物编号、同一委托的换岗地点会一起显示。定位只返回地图，不推进时间。</small>
              </>}
            </>}
            <PhoneHomeSettings
              places={places.map(place=>({id:place.id,label:placeName(place)}))}
              pages={pages.filter(page=>page.id!==board.pageShortcut?.pageId && !page.detailBindings).map(page=>({id:page.id,label:page.name}))}
              home={board.pageShortcut.home} agenda={board.pageShortcut.agendaLabel}
              messages={pages.find(p=>p.id===board.pageShortcut?.pageId)?.name ?? "消息"}
              update={home=>setBoard({...board,pageShortcut:{...board.pageShortcut!,home}})}/>
          </>}
          {phoneProblem && <small role="alert">请填写行动页签名称和已启用的首页标题。</small>}
        </fieldset>}
      </>}
      {board.pageShortcut && <label>入口提醒<select value={board.pageShortcut.pendingVariable ?? ""} onChange={e=>{
        const {pendingVariable,...shortcut}=board.pageShortcut!;
        setBoard({...board,pageShortcut:e.target.value ? {...shortcut,pendingVariable:e.target.value} : shortcut});
      }}><option value="">无</option>{project.variables.variables.filter(v=>v.type==="boolean").map(v=><option key={String(v.id)} value={String(v.id)}>{String(v.name ?? v.id)}</option>)}</select>
        <small>开关开启时在入口显示圆点。可用回复或剧情动作清除提醒。</small></label>}
      {board.pageShortcut && <label>页面快捷键<select aria-label="页面快捷键" value={board.pageShortcut.key ?? ""} onChange={e=>{
        const {key,...shortcut}=board.pageShortcut!, next=e.target.value;
        setBoard({...board,pageShortcut:next==="c" || next==="z" || next==="cz" ? {...shortcut,key:next} : shortcut});
      }}><option value="">仅按钮</option><option value="cz">C 或 Z</option><option value="c">C</option><option value="z">Z</option></select></label>}
      <label>地图时钟操作<select aria-label="地图时钟操作" value={board.clockOption ?? ""} onChange={e=>{
        const {clockOption,...rest}=board;
        setBoard(e.target.value ? {...rest,clockOption:e.target.value} : rest);
      }}><option value="">仅显示时间</option>{options.filter(o=>o.id!==board.back).map(o=><option key={o.id} value={o.id}>{o.label}</option>)}</select></label>
      <label>地点提示<select aria-label="地点提示" value={board.visitGuide ?? ""} onChange={event=>{
        const {visitGuide,...rest}=board;
        const mode=event.target.value;
        setBoard(mode==="contacts" || mode==="blocked" ? {...rest,visitGuide:mode} : rest);
      }}>
        <option value="">关闭</option>
        <option value="blocked">仅遇到阻碍时</option>
        <option value="contacts">每次拜访联系人前</option>
      </select></label>
      {board.visitGuide && <p>点击未开放或缺少物品的地点时，提示当班地点、补货来源或下一时段。使用已有的排班、背包和地图时钟，玩家确认后才行动。</p>}
      <label>地点入口<select value={board.mapMarkers ?? "label"} onChange={e=>{
        const {mapMarkers,...rest}=board;setBoard(e.target.value==="building" ? {...rest,mapMarkers:"building"} : rest);
      }}><option value="label">常驻地名</option><option value="building">点击建筑范围</option></select></label>
      {board.mapMarkers==="building" && <label>建筑地名
        <select aria-label="建筑地名" value={board.mapSigns ?? ""} onChange={e=>{
          const {mapSigns,...rest}=board;
          const next=e.target.value;
          setBoard(next==="names" || next==="schedule" ? {...rest,mapSigns:next} : rest);
        }}>
          <option value="">指向建筑时显示</option>
          <option value="names">常显地名，玩家可收起</option>
          <option value="schedule">常显地名与营业状态，玩家可收起</option>
        </select></label>}
      {board.mapSigns==="schedule" && board.mapMarkers==="building" && <p>根据联系人排班、剩余次数和办理消耗自动标注。没有排班的地点只显示地名或不可用原因。</p>}
      {board.mapSigns==="schedule" && board.mapMarkers==="building" && <>
        <label><input type="checkbox" checked={supportsMapPeople(board) && !!board.mapPeople}
          disabled={!supportsMapPeople(board)} onChange={e=>{
            const {mapPeople,...rest}=board;
            setBoard(e.target.checked ? {...rest,mapPeople:true} : rest);
          }}/>地图上的当班人</label>
        <small>{supportsMapPeople(board)
          ? "设置地点排班后，玩家可点人像查看当班委托，点建筑前往。收起地名时同步隐藏人像。"
          : "请先为联系人选择横屏任务列表版式，并开启委托详情。"}</small>
      </>}
      <label>地图底图<select value={board.mapImage ?? ""} onChange={e=>change({mapImage:e.target.value})}><option value="">沿用场景背景</option>{images.map(row=><option key={String(row.assetId ?? row.id)} value={String(row.assetId ?? row.id)}>{String(row.displayName ?? row.assetId ?? row.id)}</option>)}</select></label>
      {selectedPlace && point && <><label>正在定位<select aria-label="正在定位" value={selectedPlace.id} onChange={e=>setSelected(e.target.value)}>{places.map(o=><option key={o.id} value={o.id}>{placeName(o)}</option>)}</select></label>
        <p>选中地点后，在图上点一下放置标记，或输入坐标。为联系人设置排班，可以让同一角色在不同时段出现在不同地点。</p>
        <div className="activity-map-editor" onClick={e=>{const r=e.currentTarget.getBoundingClientRect();move((e.clientX-r.left)*100/r.width,(e.clientY-r.top)*100/r.height);}}>
          {preview && <img alt="" src={preview}/>}
          {places.map((o,i)=>{const p=pointAt(i);return <button type="button" key={o.id} aria-pressed={o===selectedPlace}
            style={{...activityMapPlacement(p,board.mapMarkers==="building"),
              ...(board.mapMarkers==="building" ? {maxWidth:"none",backgroundColor:o===selectedPlace?"#ffe09cc0":"#14272c80"} : {})}}
            onClick={e=>{e.stopPropagation();setSelected(o.id);}}>{o.label}</button>;})}
        </div><div className="stage-question-settings-grid">
          <label>横向位置（%）<input type="number" min="0" max="100" value={point.x} onChange={e=>move(Number(e.target.value),point.y)}/></label>
          <label>纵向位置（%）<input type="number" min="0" max="100" value={point.y} onChange={e=>move(point.x,Number(e.target.value))}/></label>
          {board.mapMarkers==="building" && <><label>点击区宽度（%）<input type="number" min="1" max="100" value={point.width ?? 16} onChange={e=>adjustPoint({width:percent(Number(e.target.value),1)})}/></label>
            <label>点击区高度（%）<input type="number" min="1" max="100" value={point.height ?? 18} onChange={e=>adjustPoint({height:percent(Number(e.target.value),1)})}/></label></>}
        </div>
        <label><input type="checkbox" checked={!!contact} onChange={e=>editContact(e.target.checked ? {name:selectedPlace.label,task:selectedPlace.label,schedule:"",remaining:""} : undefined)}/>在手记中显示此地点的联系人</label>
        {contact && <div className="stage-question-settings-grid">
          <label>手记版式<select aria-label="手记版式" value={board.contactBookLayout ?? "notebook"} onChange={e=>{
            const {contactBookLayout,...rest}=board;
            setBoard(e.target.value==="missions" ? {...rest,contactBookLayout:"missions"} : rest);
          }}><option value="notebook">联系人手记</option><option value="missions">横屏任务列表 · 可直接前往</option></select></label>
          <label>手记入口名称<input value={board.contactBookTitle ?? "委托手记"} onChange={e=>setBoard({...board,contactBookTitle:e.target.value})}/></label>
              {(board.contactBookLayout==="missions" || board.itineraryLayout==="missions") && <>
                <label>此委托的分类<input value={contact.category ?? ""} placeholder="例如 站务" onChange={e=>editContact({...contact,category:e.target.value})}/></label>
                {contact.category?.trim() && <label>此分类的配图<select aria-label="此分类的配图" value={board.categoryImages?.[contact.category.trim()] ?? ""} onChange={event=>{
                  const name=contact.category!.trim();
                  const categoryImages={...board.categoryImages};
                  if(event.currentTarget.value) categoryImages[name]=event.currentTarget.value;
                  else delete categoryImages[name];
                  setBoard({...board,categoryImages});
                }}><option value="">仅显示分类名</option>{images.map(image=>{
                  const id=String(image.assetId ?? image.id);
                  return <option key={id} value={id}>{String(image.displayName ?? id)}</option>;
                })}</select></label>}
                {board.missionDisplay!=="overlay" && <label>选中分类的颜色<input type="color" value={board.itineraryAccent ?? "#a82e44"} onChange={e=>setBoard({...board,itineraryAccent:e.target.value})}/></label>}
              </>}
          <label>联系人<input value={contact.name} required onChange={e=>editContact({...contact,name:e.target.value})}/></label>
          <label>联系人头像<select aria-label="联系人头像" value={contact.portrait ?? ""} onChange={e=>editContact({...contact,portrait:e.target.value})}><option value="">使用姓名首字</option>{images.map(row=><option key={String(row.assetId ?? row.id)} value={String(row.assetId ?? row.id)}>{String(row.displayName ?? row.assetId ?? row.id)}</option>)}</select></label>
          {contact.portrait && <div className="activity-contact-frame" role="group" aria-label="头像取景">
            <div><strong>头像取景</strong><button type="button" onClick={()=>{
              const {portraitZoom,portraitCrop,...rest}=contact;
              editContact(rest);
            }}>重置取景</button></div>
            <div className="activity-contact-crop">
              <span>{portraitPreview ? <img alt="手记头像预览" src={portraitPreview}
                style={activityPortraitStyle(contact.portraitZoom,contact.portraitCrop)}/> : contact.name.slice(0,1)}</span>
              <label>放大倍率<input type="range" aria-label="头像放大倍率" min="1" max="3" step="0.1" value={contact.portraitZoom ?? 1}
                onChange={e=>editContact({...contact,portraitZoom:e.currentTarget.valueAsNumber})}/>
                <output>{contact.portraitZoom ?? 1}×</output></label>
              {(["x","y"] as const).map(axis=>{
                const crop=contact.portraitCrop ?? {x:50,y:0};
                const name=axis==="x" ? "水平取景" : "垂直取景";
                return <label key={axis}>{name}<input type="range" min="0" max="100" aria-label={name} value={crop[axis]}
                  onChange={e=>editContact({...contact,portraitCrop:{...crop,[axis]:e.currentTarget.valueAsNumber}})}/>
                  <output>{crop[axis]}%</output></label>;
              })}
            </div>
          </div>}
          {board.layout==="map" && (linked && calendar.day || contact.weekdays) && <fieldset className="activity-week-settings"><legend>每周开放日</legend>
            <div>{activityWeekLabels.map((name,index)=>{
              const day=index+1, selected=contact.weekdays ?? [1,2,3,4,5,6,7];
              const checked=selected.includes(day);
              return <button key={day} type="button" aria-label={"周"+name} aria-pressed={checked} disabled={checked && selected.length===1}
                onClick={()=>{
                  const days=checked ? selected.filter(value=>value!==day) : [...selected,day].sort((a,b)=>a-b);
                  const {weekdays,...rest}=contact;
                  editContact(days.length===7 ? rest : {...rest,weekdays:days});
                }}>{name}</button>;
            })}</div><small>跨午夜的班次按上岗那天计算。</small>
          </fieldset>}
          {board.layout==="map" && (linked && calendar.day || contact.exceptions) && <ExceptionSettings contact={contact} change={editContact} copyCount={samePerson.length} copy={copyExceptions}/>}
          <label>委托名称<input value={contact.task} required onChange={e=>editContact({...contact,task:e.target.value})}/></label>
          <label><input type="checkbox" checked={!!contact.shift} onChange={e=>{
            const {shift,...rest}=contact;
            editContact(e.target.checked ? {...rest,shift:{person:String(project.characters.characters[0]?.id ?? ""),start:"9",end:"17"}} : rest);
          }}/>按角色排班开放地点</label>
          {contact.shift ? <fieldset className="activity-shift-settings"><legend>地点排班</legend>
            <label>排班角色<select aria-label="排班角色" value={contact.shift.person} onChange={e=>editContact({...contact,shift:{...contact.shift!,person:e.target.value}})}>
              <option value="">选择角色</option>{project.characters.characters.map(c=><option key={String(c.id)} value={String(c.id)}>{String(c.displayName ?? c.id)}</option>)}</select></label>
            {([["start","上岗小时"],["end","离岗小时"]] as const).map(([key,title])=>{
              const source=contact.shift![key];
              return <label key={key}>{title}<select aria-label={title} value={/^\d{1,2}$/.test(source) ? String(Number(source)) : source}
                onChange={e=>editContact({...contact,shift:{...contact.shift!,[key]:e.target.value}})}>
                <optgroup label="固定钟点">{Array.from({length:key==="end"?25:24},(_,hour)=><option key={hour} value={hour}>{activityTime(hour)}</option>)}</optgroup>
                <optgroup label="跟随作品变量">{vars}</optgroup>
              </select></label>;
            })}
            <small>离岗时关闭入口。离岗早于上岗时，班次跨过午夜。</small>
            {board.clockOption && board.contactBookLayout==="missions" && <label><input type="checkbox" checked={!!contact.shift.offerClockAfterClose}
              onChange={e=>{
                const {offerClockAfterClose,...shift}=contact.shift!;
                editContact({...contact,shift:e.target.checked ? {...shift,offerClockAfterClose:true} : shift});
              }}/>最后一班结束后，可在委托手记使用地图时钟</label>}
            <label>办理时长<select aria-label="办理时长" value={contact.shift.durationHours ?? ""} onChange={e=>{
              const {durationHours,...rest}=contact.shift!;
              editContact({...contact,shift:e.target.value ? {...rest,durationHours:e.target.value} : rest});
            }}><option value="">不比较行程</option>
              <optgroup label="固定时长">{Array.from({length:24},(_,i)=><option key={i} value={String(i+1)}>{i+1} 小时</option>)}</optgroup>
              <optgroup label="跟随作品变量">{vars}</optgroup>
            </select></label><small>当两个委托来不及都办时，地图会在出发前提示。请与完成委托时推进时钟的小时数保持一致。</small>
            {contact.shift.durationHours && <>
              <label>地图行程比较标题<input value={board.itineraryTitle ?? ""} placeholder="先去哪里？"
                onChange={e=>setBoard({...board,itineraryTitle:e.target.value})}/></label>
              <label><input type="checkbox" checked={!!board.showFinishTime} onChange={e=>{
                const {showFinishTime,...rest}=board;
                setBoard(e.target.checked ? {...rest,showFinishTime:true} : rest);
              }}/>行程比较显示预计办完的时刻</label>
              <label>地图行程版式<select aria-label="地图行程版式" value={board.itineraryLayout ?? "compact"} onChange={e=>{
                const {itineraryLayout,...rest}=board;setBoard(e.target.value==="missions" ? {...rest,itineraryLayout:"missions"} : rest);
              }}><option value="compact">简洁弹窗</option><option value="missions">横屏任务列表</option></select></label>

            </>}
            <label>首次赴约日期<select aria-label="首次赴约日期" value={contact.shift.firstDay ?? ""} onChange={e=>{
              const {firstDay,...rest}=contact.shift!;
              editContact({...contact,shift:e.target.value ? {...rest,firstDay:e.target.value} : rest});
            }}><option value="">从当天开放</option>{vars}</select></label>
            {contact.shift.firstDay && <small>所选变量记录距作品起始日的天数。手记会提前显示约定，到期后按排班开放。</small>}
          </fieldset> : <label>在岗时间<input value={contact.schedule} placeholder="例如 {shop_open}:00–{shop_close}:00" onChange={e=>editContact({...contact,schedule:e.target.value})}/></label>}
          {board.missionBrief && board.contactBookLayout==="missions" && <details><summary>到场携带的道具{contact.bring?.length ? " · "+contact.bring.length+" 项" : ""}</summary>
            <small>玩家可以先查持有量。前往地点时保留道具，交付或使用由地点剧情决定。获取地点沿用委托背包的配置。</small>
            {(contact.bring ?? []).map(row=><div key={row.item}><label>{items.find(i=>i.id===row.item)?.name ?? row.item}所需数量
              <input type="number" min={1} step={1} value={row.quantity || ""} onChange={e=>editContact({...contact,
                bring:contact.bring!.map(r=>r.item===row.item ? {...r,quantity:e.currentTarget.valueAsNumber || 0} : r)})}/></label>
              <button type="button" onClick={()=>{
                const {bring,...rest}=contact, next=bring!.filter(r=>r.item!==row.item);editContact(next.length ? {...rest,bring:next} : rest);
              }}>移除{items.find(i=>i.id===row.item)?.name ?? row.item}</button></div>)}
            <label>添加携带道具<select value="" onChange={e=>{
              if(e.target.value)editContact({...contact,bring:[...(contact.bring ?? []),{item:e.target.value,quantity:1}]});
            }}><option value="">选择共享道具</option>{items.filter(i=>!contact.bring?.some(r=>r.item===i.id)).map(i=><option key={i.id} value={i.id}>{i.name}</option>)}</select></label>
          </details>}
          <ActivityCostFields key={selectedPlace.id} places={places.filter(place=>place.id!==selectedPlace.id).map(place=>({id:place.id,label:placeName(place)}))} costs={contact.costs ?? []} variables={variables} onChange={costs=>{
            const {costs:previous,...other}=contact;
            editContact(costs.length ? {...other,costs} : other);
          }}/>
          <label>完成状态<select aria-label="完成状态" value={contact.remaining} onChange={e=>editContact({...contact,remaining:e.target.value})}><option value="">跟随地点的可选条件</option>{vars}</select><small>所选变量为零时显示「已完成」。任务详情沿用下方的地点说明。</small></label>
          <label><input type="checkbox" checked={!!board.hideCompletedContacts} onChange={e=>{
            const {hideCompletedContacts,...rest}=board;setBoard(e.target.checked?{...rest,hideCompletedContacts:true}:rest);
          }}/>手记隐藏已完成的委托</label>
        </div>}</>}
      {bringProblem && <p role="alert">{bringProblem}</p>}
      {costProblem && <p role="alert">{costProblem}</p>}
      {scheduleProblem && <p role="alert">{scheduleProblem}</p>}
    </fieldset>}
    {board.layout === "map" && board.contactBookLayout === "missions" && <fieldset>
      <legend>从剧情直达委托</legend>
      <label>打开委托的开关<select value={board.missionEntry?.flag ?? ""} onChange={event => {
        const flag = event.target.value;
        const {missionEntry, ...rest} = board;
        setBoard(flag ? {...rest, missionEntry:{flag, category:missionEntry?.category ?? ""}} : rest);
      }}><option value="">仅手动打开</option>{project.variables.variables.filter(v => v.type === "boolean").map(v =>
        <option key={String(v.id)} value={String(v.id)}>{String(v.name ?? v.id)}</option>)}</select></label>
      {board.missionEntry && <><label>抵达时显示<select value={board.missionEntry.category} onChange={event =>
        setBoard({...board, missionEntry:{flag:board.missionEntry!.flag, category:event.target.value}})}>
        <option value="">全部委托</option>{Array.from(new Set(Object.values(board.contacts ?? {}).map(c => c.category).filter((c): c is string => !!c)))
          .map(category => <option key={category}>{category}</option>)}</select></label>
        <small>在剧情里打开这个开关，再跳转到地图。进入委托时会自动关掉开关。</small></>}
    </fieldset>}
    {board.layout==="journal" && <JournalPocketSettings project={project} board={board} onChange={setBoard}/>}
    {board.layout==="map" && (board.contactBookLayout==="missions" || board.itineraryLayout==="missions") &&
      <label>任务列表显示<select aria-label="任务列表显示" value={board.missionDisplay ?? "full"} onChange={e=>{
        const {missionDisplay,...rest}=board;
        setBoard(e.target.value==="overlay" ? {...rest,missionDisplay:"overlay"} : rest);
      }}>
        <option value="full">全屏 · 使用分类颜色</option>
        <option value="overlay">场景弹窗 · 沿用地图配色</option>
      </select></label>}
    {board.layout==="map" && board.contactBookLayout==="missions" && <MissionPocketSettings board={board} numbers={variables}
      items={items} places={places.map(p=>({...p,label:placeName(p)}))} onChange={setBoard}/>}
    {pocketProblem && <p role="alert">{pocketProblem}</p>}
    {board.layout==="map" && <ActivityPlannerSettings planner={board.planner} places={places.map(p=>({...p,label:placeName(p),hasCosts:!!board.contacts?.[p.id]?.costs?.length}))}
      images={images.map(a=>({id:String(a.assetId??a.id),name:String(a.displayName??a.id)}))} numbers={variables}
      opening={{...opening,...openingEdits}} startDate={calendar.startDate}
      setOpening={(slot,id)=>setOpeningEdits(previous=>({...previous,[slot]:id}))}
      calendarReady={linked && !!calendar.day && !!calendar.hour} change={planner=>{const {planner:old,...rest}=board;setBoard(planner?{...rest,planner}:rest);}}/>}
    {plannerProblem && <p role="alert">{plannerProblem}</p>}
    <details><summary>画面配色</summary><div className="stage-question-settings-grid">
      {([["surface","底色"],["text","文字"],["accent","强调色"]] as const).map(([key,label])=><label key={key}>{label}
        <input aria-label={label} type="color" value={(board.colors ?? activityBoardColors)[key]}
          onChange={e=>change({colors:{...(board.colors ?? activityBoardColors),[key]:e.target.value}})}/></label>)}
    </div></details><p>选项说明会在{board.layout==="counter" && board.pageSize && board.checkoutLabel!==undefined ? "选择商品" : "指向或聚焦"}时显示。用花括号插入变量，如 {variables[0] ? "{"+variables[0].id+"}" : "{coins}"}。</p>
    {options.map(o=><label key={o.id}>{board.layout==="map" ? placeName(o) : o.label} · 说明<textarea rows={2} value={board.notes[o.id] ?? ""} onChange={e=>change({notes:{...board.notes,[o.id]:e.target.value}})}/></label>)}</>}
    </div>
    {roster && <ActivityRosterDialog project={project} initial={board} places={places} selected={selectedPlace?.id}
      calendar={calendar} onClose={()=>setRoster(false)} onApply={next=>{setBoard(next);setRoster(false);}}/>}
  </WorkspaceDialog>;
}

type ShortcutTarget = {id:string;label:string};
function PhoneHomeSettings({home,agenda,messages,update,places,pages}:{
  places:ShortcutTarget[];pages:ShortcutTarget[];
  home:ActivityPhoneScreen; agenda:string; messages:string; update:(value:ActivityPhoneScreen)=>void;
}) {
  const links=home.shortcuts ?? [];
  const sources={place:places,page:pages};
  const available=(kind:PhoneShortcut["kind"],target:string)=>!links.some(link=>link.kind===kind && link.target===target);
  function saveLinks(shortcuts:PhoneShortcut[]) {
    const {shortcuts:_old,...base}=home;
    update(shortcuts.length ? {...base,shortcuts} : base);
  }
  function patchLink(index:number,patch:Partial<PhoneShortcut>) {
    saveLinks(links.map((link,i)=>i===index ? {...link,...patch} : link));
  }
  function swap(index:number,other:number) {
    const copy=[...links];
    if(!copy[index] || !copy[other])return;
    [copy[index],copy[other]]=[copy[other],copy[index]];
    saveLinks(copy);
  }
  const order=home.order ?? phoneApps;
  const labels={agenda,messages,contacts:home.contacts,items:home.items};
  const visible=order.filter(id=>labels[id]);
  function move(index:number,step:number) {
    const next=[...order];
    const a=visible[index], b=visible[index+step];
    if(!a || !b)return;
    next[order.indexOf(a)]=b;
    next[order.indexOf(b)]=a;
    update({...home,order:next});
  }
  return <details className="phone-home-settings">
    <summary>首页外观与顺序</summary>
    <div className="phone-look-selects">
      <label>布局<select value={home.layout ?? "grid"} onChange={e=>update({...home,layout:e.target.value==="list"?"list":"grid"})}>
        <option value="grid">双列宫格</option><option value="list">纵向列表</option>
      </select></label>
      <label>配色<select value={home.theme ?? "light"} onChange={e=>update({...home,theme:e.target.value as NonNullable<ActivityPhoneScreen["theme"]>})}>
        <option value="light">浅色</option><option value="night">夜航</option><option value="paper">暖纸</option>
      </select></label>
      <label>页面过渡<select value={home.motion ?? "none"} onChange={e=>update({...home,motion:e.target.value as NonNullable<ActivityPhoneScreen["motion"]>})}>
        <option value="none">关闭</option><option value="slide">轻推</option><option value="fade">淡入</option>
      </select></label>
    </div>
    <div className="phone-quick-editor">
      <strong>快捷入口　{links.length} / {phoneShortcutLimit}</strong>
      <small>地点只定位到地图，沿用营业时间和开放条件。页面会直接打开，请只选允许随时查看的独立页面。</small>
      {links.map((link,i)=>{
        const targets=sources[link.kind];
        const valid=targets.some(row=>row.id===link.target);
        return <div key={i} className="phone-quick-row" role="group" aria-label={"快捷入口 "+(i+1)}>
          <label>名称<input maxLength={6} value={link.label} onChange={e=>patchLink(i,{label:e.target.value})}/></label>
          <label>图标<select value={link.icon} onChange={e=>patchLink(i,{icon:e.target.value as PhoneIconId})}>
            {Object.entries(phoneIcons).map(([id,name])=><option key={id} value={id}>{name}</option>)}
          </select></label>
          <label>{link.kind==="place" ? "定位地点" : "打开页面"}<select value={link.target} onChange={e=>patchLink(i,{target:e.target.value})}>
            {!valid && <option value={link.target}>请重新选择</option>}
            {targets.map(row=><option key={row.id} value={row.id} disabled={row.id!==link.target && !available(link.kind,row.id)}>{row.label}</option>)}
          </select></label>
          <div><button type="button" disabled={!i} onClick={()=>swap(i,i-1)}>上移</button>
            <button type="button" disabled={i===links.length-1} onClick={()=>swap(i,i+1)}>下移</button>
            <button type="button" onClick={()=>saveLinks(links.filter((_,n)=>i!==n))}>移除</button></div>
          {(!valid || !link.label.trim()) && <small role="alert">请补全名称和目标，或移除这个入口。</small>}
        </div>;
      })}
      <div>{(["place","page"] as const).map(kind=>{
        const next=sources[kind].find(row=>available(kind,row.id));
        return <button type="button" key={kind} disabled={!next || links.length>=phoneShortcutLimit}
          onClick={()=>next && saveLinks([...links,{kind,target:next.id,label:next.label.slice(0,6),icon:kind==="place" ? "pin" : "star"}])}>
          {kind==="place" ? "添加地点" : "添加页面"}
        </button>;
      })}</div>
    </div>
    <ol>{visible.map((id,index)=><li key={id}>
      <strong>{labels[id]}</strong>
      <select aria-label={labels[id]+"图标"} value={home.icons?.[id] ?? id}
        onChange={e=>update({...home,icons:{...home.icons,[id]:e.target.value as PhoneIconId}})}>
        {Object.entries(phoneIcons).map(([icon,name])=><option value={icon} key={icon}>{name}</option>)}
      </select>
      <button type="button" aria-label={"上移"+labels[id]} disabled={!index} onClick={()=>move(index,-1)}>上移</button>
      <button type="button" aria-label={"下移"+labels[id]} disabled={index===visible.length-1} onClick={()=>move(index,1)}>下移</button>
    </li>)}</ol>
    <small>按这里的顺序显示入口。玩家启用减少动效或减少闪烁时，直接切换页面。</small>
  </details>;
}
