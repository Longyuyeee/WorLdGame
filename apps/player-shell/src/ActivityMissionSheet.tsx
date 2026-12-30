import { useListLayout, VariableList } from "./VariableList";
import { useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import "./mission-overlay.css";
import { ActivityContactPhoto } from "./ActivityContactPhoto";
import {usePocketDialog,type PocketRuntime} from "./PocketUseDialog";
import { MissionBriefDialog, type MissionBrief } from "./MissionBriefDialog";
import { NativeAtlasImage } from "./NativeAtlasImage";
import type { PlayerMediaAssetSourceV1 } from "./player-presentation-adapter";

import { type ActivityPortraitCrop, activityCostShortage, type ActivityCostQuote } from "@world-studio/project-domain";

export type MissionInput = "keyboard" | "pointer" | "touch";
export type MissionReturn={row:string;category:string;detail:boolean};
export type PendingMissionReturn=MissionReturn & {board:string;stamp:string;token:string};
export type MissionRow = {
  id: string; title: string; person: string; category: string; lines: string[];
  photo?: PlayerMediaAssetSourceV1 | undefined; zoom?: number | undefined; crop?:ActivityPortraitCrop|undefined;
  costs?: readonly ActivityCostQuote[];
  categoryImage?: PlayerMediaAssetSourceV1 | undefined;
  sources?: readonly {id:string; label:string; locate:()=>void}[];
  consequence?: string;
  ready?: boolean;
  closesIn?: number;
  brief?:MissionBrief;
  action: string; caption?: string | undefined;
  activate: (input: MissionInput) => void;
  inspect?: ((trigger: HTMLButtonElement) => void) | undefined;
};

type Pocket = {
  title:string; includeMissing:boolean;
  items: {id:string; name:string; description:string; count:number; image:PlayerMediaAssetSourceV1|undefined;
    source:string; locate:(()=>void)|undefined}[];
};

export function ActivityMissionSheet({overlay,pocketRuntime,resume,initialCategory,readyFirst,pocket, title, stamp, hint, accent, balance, balanceVariable, picture, rows, back, close}: {
  overlay?:boolean;
  pocketRuntime?:PocketRuntime|undefined;
  readyFirst?:boolean|undefined;
  resume?:MissionReturn|undefined; initialCategory?:string; pocket?:Pocket | undefined; title: string; stamp: string; hint: string; accent: string | undefined; balance: string; balanceVariable: string;
  picture: PlayerMediaAssetSourceV1 | undefined; rows: MissionRow[]; back: string; close: () => void;
}) {
  const actions=usePocketDialog(pocketRuntime);
  const sheetId = useId();
  const [briefId,setBriefId]=useState<string>();
  const briefTrigger=useRef<HTMLButtonElement|null>(null);
  const briefRow=rows.find(row=>row.id===briefId);
  const [inPocket, setInPocket] = useState(false);
  const [heldOnly, setHeldOnly] = useState(false);
  const [pocketPage, setPocketPage] = useState(0);
  const missionTab = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const afterClose = useRef<(() => void) | undefined>(undefined);
  const [category, setCategory] = useState(() => rows.some(row => row.category === initialCategory) ? initialCategory ?? "" : "");
  const [readyOnly,setReadyOnly]=useState(false);
  const readyFilterButton=useRef<HTMLButtonElement>(null);
  const categoryRows=rows.filter(row=>!category || row.category===category);
  const available=categoryRows.filter(row=>row.ready);
  if (readyFirst) available.sort((a,b)=>a.closesIn===b.closesIn ? 0 : (a.closesIn ?? Infinity)-(b.closesIn ?? Infinity));
  const filtered=readyFirst ? readyOnly ? available : [...available,...categoryRows.filter(row=>!row.ready)] : categoryRows;
  const [page, setPage] = useState(()=>{
    const index=filtered.findIndex(r=>r.id===resume?.row);
    return Math.max(0,Math.floor(index/2));
  });
  useLayoutEffect(() => {
    dialog.current?.showModal();
    const buttons=dialog.current?.querySelectorAll<HTMLButtonElement>("[data-mission-row], [data-vl-id]");
    const selected=resume && Array.from(buttons ?? []).find(button=>(button.dataset.missionRow ?? button.dataset.vlId)===resume.row);
    if (selected && resume?.detail){
      briefTrigger.current=selected;setBriefId(resume.row);
    }else if (initialCategory || selected || dialog.current?.querySelector("[data-vl-current]")){
      (selected ?? dialog.current?.querySelector<HTMLButtonElement>("[data-vl-current], .activity-mission-travel"))?.focus({preventScroll:true});
    }
  }, [initialCategory,resume]);
  const finish = (action:()=>void) => {
    afterClose.current=action;
    dialog.current?.close();
  };
  const categoryImages=new Map(rows.filter(row=>row.categoryImage).map(row=>[row.category,row]));
  const categories = [...new Set(rows.map(row => row.category).filter(Boolean))];
  const balances=new Map(rows.flatMap(row=>(row.costs ?? []).map(cost=>[cost.variable,cost] as const)));
  const held = pocket?.items.filter(item=>item.count>0) ?? [];
  const goods = pocket?.includeMissing && !heldOnly ? pocket.items : held;
  const bag = inPocket && pocket;
  const pages = Math.max(1, Math.ceil((bag ? goods.length : filtered.length) / 2));
  const current = Math.min(bag ? pocketPage : page, pages - 1);
  const setCurrent = bag ? setPocketPage : setPage;
  const categoryBrief=category && categoryRows.length===1 ? categoryRows[0]?.brief : undefined;
  const headingHint=categoryBrief?.missing ? categoryBrief.state :
    categoryBrief ? [categoryBrief.where,categoryBrief.state].filter(Boolean).join(" · ") : hint;
  function toggleReady() {
    setReadyOnly(!readyOnly);
    setPage(0);
  }
  function openBrief(row:MissionRow,trigger:HTMLButtonElement) {
    briefTrigger.current=trigger;
    setBriefId(row.id);
  }
  function actionButton(row:MissionRow,index:number) {
    const brief=row.brief;
    const missing=brief?.missing;
    const opensBrief=missing || brief?.complete;
    const action=brief?.complete ? "查看已完成委托" : missing ? "查看所缺物品" : brief?.next?.label ?? row.action;
    return <button type="button" className="activity-mission-travel" data-supply-step={missing && !!brief?.next || undefined} data-mission-row={row.id} aria-label={action} aria-haspopup={opensBrief ? "dialog" : undefined}
      aria-describedby={[row.consequence && sheetId+"-effect-"+index,row.caption && sheetId+"-time-"+index].filter(Boolean).join(" ") || undefined}
      onClick={event=>{
        if(opensBrief){openBrief(row,event.currentTarget);return;}
        const input=event.detail===0 ? "keyboard" : (event.nativeEvent as PointerEvent).pointerType==="touch" ? "touch" : "pointer";
        finish(()=>brief?.next ? brief.next.use(input,{row:row.id,category,detail:false}) : row.activate(input));
      }}>{action}{row.costs?.length && !opensBrief ? <span className="activity-payment" aria-label="办理消耗">{row.costs.map(cost=>
        <small key={cost.variable} data-short={!cost.affordable || undefined} title={cost.name+" · "+(cost.affordable ? "持有 "+cost.balance : activityCostShortage(cost))}>
          {cost.icon} {cost.name} −{cost.required ?? "?"}</small>)}</span> : null}{row.caption && <small id={sheetId+"-time-"+index}>{row.caption}</small>}</button>;
  }
  const taskLayout=useListLayout("tasks");
  const bagLayout=useListLayout("items");
  const listLayout=bag ? bagLayout : taskLayout;
  const listScope=bag ? "bag-"+heldOnly : JSON.stringify(["missions",category,readyOnly]);
  const single=!!listLayout || overlay && !bag && filtered.length-current*2===1;
  const backButton=<button type="button" className="activity-stay" aria-label={back} onClick={()=>dialog.current?.close()}>{back}</button>;
  const tabs=pocket && <nav className={overlay ? "journal-tabs" : "activity-phone-rail"} aria-label="手记页面">
    <button type="button" title={pocket.title} aria-label={pocket.title} aria-pressed={inPocket}
      onClick={()=>setInPocket(true)}>{!overlay && <i className="mission-bag-icon" aria-hidden="true"/>}<span>{pocket.title}</span></button>
    <button type="button" title={title} aria-label={title} aria-pressed={!inPocket} ref={missionTab}
      onClick={()=>setInPocket(false)}>{!overlay && <i className="mission-list-icon" aria-hidden="true"/>}<span>{title}</span></button>
  </nav>;
  const readyButton=readyFirst && !bag && <button type="button" ref={readyFilterButton} className="activity-mission-ready"
    aria-pressed={readyOnly} aria-label={`只看现在可办（${available.length} 项）`} onClick={toggleReady}>只看现在可办 <b>{available.length}</b></button>;
  function detailsButton(row:MissionRow) {
    if(row.brief) return !row.brief.missing && !row.brief.complete &&
      <button type="button" className="activity-mission-details" aria-haspopup="dialog"
        aria-label={"查看委托详情 · "+row.title} onClick={e=>openBrief(row,e.currentTarget)}>委托详情 ›</button>;
    return row.inspect && <button type="button" className="activity-mission-details" onClick={event=>row.inspect?.(event.currentTarget)}
      aria-label={"查看排班 · "+row.title}>查看排班 ›</button>;
  }
  const itemActions=(item:typeof goods[number])=><>
        {item.count>0 && actions.button(item.id)}
        {item.locate && <button type="button" aria-label={"定位来源 · "+item.source+" · "+item.name}
          onClick={()=>{if (item.locate) finish(item.locate);}}>{item.source} ›</button>}
  </>;
  const missionContent=(row:MissionRow,index:number)=><>
      <div className="mission-info">{!listLayout && overlay && row.brief && <small>{row.person}</small>}{!listLayout && <strong>{row.title}</strong>}{(row.brief ? [row.brief.where] : row.lines).filter(Boolean).map((line,index) => <small key={index}>{line}</small>)}
        {row.consequence && <small id={sheetId+"-effect-"+index} className="activity-time-consequence">{row.consequence}</small>}
        {!row.brief && row.sources && row.sources.length>0 && <div className="activity-supply-links" role="group" aria-label="资源来源">
          {row.sources.map(source=><button type="button" key={source.id} onClick={()=>finish(source.locate)}
            aria-label={"定位来源 · "+source.label}>{source.label} ›</button>)}</div>}
        {row.brief?.missing && (overlay || !categoryBrief) && row.brief.state!==row.caption && <small>{row.brief.state}</small>}
        {single && row.brief && !row.brief.complete && <>
          {row.brief.bring.map((need,i)=><small className="mission-need" key={i}>
            {need.name}　{need.balance ?? "—"} / {need.required ?? "—"}{"　"}
            {need.required!==null && need.balance!==null &&
              (need.balance>=need.required ? "✓ 已备齐" : "还差 "+(need.required-need.balance))}
          </small>)}
          {!row.brief.bring.length && row.brief.description && <small>{row.brief.description}</small>}
        </>}
        {!single && detailsButton(row)}
      </div>{single ? <div className="journal-action">{detailsButton(row)}{actionButton(row,index)}</div> : actionButton(row,index)}
  </>;
  return <dialog ref={dialog} className="activity-itinerary" data-missions={overlay ? undefined : ""}
    data-journal={overlay || undefined} data-pocket-nav={!overlay && pocket ? true : undefined} aria-label={title}
    onCancel={event=>{
      if(event.target!==event.currentTarget)return;
      const back=event.currentTarget.querySelector<HTMLButtonElement>("[data-vl-back]");
      if(back){event.preventDefault();back.click();return;}
      if (bag) {event.preventDefault();setInPocket(false);missionTab.current?.focus({preventScroll:true});}
    }}
    style={{"--mission-accent":accent} as CSSProperties} onClose={event => {
      if(event.target!==event.currentTarget)return;
      const action=afterClose.current;
      afterClose.current=undefined;
      if(action) action(); else close();
    }}
    onKeyDown={event => {
      event.stopPropagation();
      if(listLayout || !overlay || (event.target as Element).closest("dialog")!==dialog.current)return;
      if(event.key==="PageDown" || event.key==="PageUp"){
        event.preventDefault();
        const next=current+(event.key==="PageDown" ? 1 : -1);
        if(next>=0 && next<pages) {
          setCurrent(next);
          requestAnimationFrame(()=>dialog.current?.querySelector<HTMLButtonElement>("ul button:enabled")?.focus());
        }
      }
    }} onKeyUp={event => event.stopPropagation()}>
    {overlay ? <>
      <div className="journal-bar">
        <time>{stamp}</time>
        <div className="journal-funds">{!bag && Array.from(balances.values(),cost=>cost.variable!==balanceVariable &&
          <span key={cost.variable}>{cost.name} {cost.balance ?? "—"}</span>)}<strong>{balance}</strong></div>
        {tabs}{backButton}
      </div>
      <div className="journal-heading">
        <h2>{bag ? bag.title : category || title}</h2>
        {!bag && !categoryBrief && hint && <p>{hint}</p>}{readyButton}
      </div>
    </> : <>
      {picture && <div className="activity-itinerary-scenery" aria-hidden="true">
        <NativeAtlasImage src={picture.url} atlas={picture.atlas} canvasSampling={picture.canvasSampling} alt=""/>
      </div>}
      <div className="activity-itinerary-heading"><time>{stamp}</time><h2>{bag ? bag.title : category || title}</h2><p>{bag ? balance : headingHint}</p>
        {readyButton}
      </div>
      {tabs}
    </>}
    {listLayout ? <VariableList key={listScope} scope={listScope} layout={listLayout} name={bag ? bag.title : title}
      initialId={!bag && resume?.category===category ? resume.row : undefined}
      emptyAction={!bag && readyOnly && <button type="button" onClick={()=>{toggleReady();readyFilterButton.current?.focus({preventScroll:true});}}>查看全部状态</button>}
      entries={bag ? goods.map(item=>({
        id:item.id,title:item.name,meta:"持有 "+item.count,unavailable:!item.count,
        icon:<ActivityContactPhoto className="activity-mission-photo" photo={item.image} name={item.name}/>,
        detail:<><p>{item.description}</p>{itemActions(item)}</>
      })) : filtered.map((row,index)=>({
        id:row.id,title:row.title,meta:[row.person,row.caption].filter(Boolean).join(" · "),unavailable:!!readyFirst && row.ready===false,
        icon:<ActivityContactPhoto className="activity-mission-photo" photo={row.photo} name={row.person} zoom={row.zoom} crop={row.crop}/>,
        detail:missionContent(row,index)
      }))}/> : bag ? <ul className="activity-pocket-items" aria-label={bag.title}>{goods.slice(current * 2, current * 2 + 2).map(item=><li key={item.id}>
      <ActivityContactPhoto className="activity-mission-photo" photo={item.image} name={item.name}/>
      <div><strong>{item.name}</strong><small>{item.description}</small></div>
      <div className="activity-pocket-stock"><strong>持有 {item.count}</strong>
        {itemActions(item)}</div>
    </li>)}{!goods.length && <li className="activity-mission-empty">还没有持有的物品。</li>}</ul> : <ul aria-label={title}>{filtered.slice(current * 2, current * 2 + 2).map((row,index) => <li key={row.id} data-featured={single || undefined}>
      <ActivityContactPhoto className="activity-mission-photo" photo={row.photo} name={row.person} zoom={row.zoom} crop={row.crop}/>
      {missionContent(row,index)}
    </li>)}{!filtered.length && <li className="activity-mission-empty">{readyFirst && readyOnly ? <>当前分类暂无可办委托。<button type="button" className="activity-mission-details"
        onClick={()=>{toggleReady();readyFilterButton.current?.focus({preventScroll:true});}}>查看全部状态</button></> : "当前没有委托。"}</li>}</ul>}
    <div className={overlay ? "journal-rail" : "activity-mission-rail"}>{bag ? <>
      {!overlay && <strong>{bag.title}</strong>}<nav aria-label="背包筛选">
        {bag.includeMissing && <button type="button" aria-pressed={!heldOnly}
          onClick={()=>{setHeldOnly(false);setPocketPage(0);}}>物品清单<span>{bag.items.length}</span></button>}
        <button type="button" aria-pressed={heldOnly || !bag.includeMissing}
          onClick={()=>{setHeldOnly(true);setPocketPage(0);}}>已持有<span>{held.length}</span></button>
      </nav></> : <>{!overlay && <>{balance && !balances.has(balanceVariable) && <strong>{balance}</strong>}
      {balances.size>0 && <div className="activity-resource-totals" aria-label="现有资源">{Array.from(balances.values(),cost=>
        <span key={cost.variable}>{cost.icon} {cost.variable === balanceVariable && balance ? balance : cost.name+" "+(cost.balance ?? "—")}</span>)}</div>}
</>}
      <nav aria-label="委托分类">{["", ...categories].map(name => <button type="button" key={name}
        aria-pressed={name === category} onClick={() => {setCategory(name); setPage(0);}}>
        {categoryImages.get(name) && <ActivityContactPhoto className="activity-category-image" photo={categoryImages.get(name)?.categoryImage} zoom={categoryImages.get(name)?.categoryImage?.assetId===categoryImages.get(name)?.photo?.assetId ? categoryImages.get(name)?.zoom : 1}
          crop={categoryImages.get(name)?.categoryImage?.assetId===categoryImages.get(name)?.photo?.assetId ? categoryImages.get(name)?.crop : undefined} name={name}/>}
        {name || "全部委托"}<span>{name ? rows.filter(row => row.category === name).length : rows.length}</span></button>)}</nav></>}
      {!listLayout && pages > 1 && <div className="activity-mission-pages">
        <button type="button" aria-label="上一页" disabled={!current} onClick={() => setCurrent(current - 1)}>‹</button>
        <output aria-live="polite">{current + 1} / {pages}</output>
        <button type="button" aria-label="下一页" disabled={current + 1 === pages} onClick={() => setCurrent(current + 1)}>›</button>
      </div>}
      {!overlay && backButton}
    </div>
    {actions.modal}
    {briefRow?.brief && <MissionBriefDialog row={briefRow} brief={briefRow.brief} category={category} stamp={stamp} onReturn={()=>{
      setBriefId(undefined);briefTrigger.current?.focus({preventScroll:true});
    }} onAction={action=>{setBriefId(undefined);finish(action);}}/>}
  </dialog>;
}
