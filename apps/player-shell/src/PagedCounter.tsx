import {listStyle, useListLayout, useListPositions} from "./VariableList";
import { useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { NativeAtlasImage } from "./NativeAtlasImage";
import type { PlayerMediaAssetSourceV1 } from "./player-presentation-adapter";
import { deliveryCount, deliveryDue, deliveryUnlocked, isStockCount, currentShelfRoute, activityText, type ActivityBoard, type SharedItem, type WebLayoutVariableValues } from "@world-studio/project-domain";

export type CounterOption = {optionId:string; label:string; disabled?:boolean | undefined; disabledReason?:string | undefined};
export type ShelfPosition = {current:{shelf:string; item:string; before?:ShelfAmounts} | undefined};

type ShelfAmounts = { funds:number|undefined; price:number|undefined; stock:number|undefined; owned:number|undefined; receipt:string|undefined };
function amounts(board:ActivityBoard,id:string,values:WebLayoutVariableValues):ShelfAmounts {
  const good=board.shelfGoods?.[id];
  const number=(key?:string)=>{
    const value=key ? values[key] : undefined;
    return typeof value==="number" ? value : undefined;
  };
  const receipt=board.receiptVariable ? values[board.receiptVariable] : undefined;
  return {funds:number(board.funds),price:number(good?.price),stock:number(good?.stock),owned:number(good?.owned),
    receipt:typeof receipt==="string" ? receipt : undefined};
}
function change(before:number|undefined,after:number) {
  return before!==undefined && before!==after ? `${before} → ${after}` : String(after);
}

export function PagedCounter({board,bonus=0,previewBonus,pageSize,shelf,position,values,prompt,options,picture,menu,style,pick,sharedItems,media,light}:{
  bonus?:number; previewBonus?:((id:string)=>number)|undefined; light:string|undefined;
  sharedItems:readonly SharedItem[]; media:readonly PlayerMediaAssetSourceV1[];
  board:ActivityBoard; pageSize:number; shelf:string; position:ShelfPosition; values:WebLayoutVariableValues;
  prompt:string; options:readonly CounterOption[]; picture:ReactNode; menu:ReactNode; style:CSSProperties | undefined;
  pick:(id:string,input:"keyboard"|"pointer"|"touch",trigger:HTMLButtonElement)=>void;
}) {
  const layout=useListLayout("shelf");
  const columns=layout?.columns ?? 2;
  if(layout)pageSize=columns*layout.rows;
  const grid=layout ? true : board.shelfGrid;
  const stock = options.filter(option=>option.optionId !== board.back);
  const leave = options.find(option=>option.optionId === board.back);
  const lastPurchase=position.current?.shelf===shelf ? position.current : undefined;
  const positions=useListPositions();
  const memoryKey="shelf-"+shelf;
  const saved=layout && positions?.get(memoryKey);
  const [restored]=useState(saved?.id);
  const previousItem=lastPurchase?.item ?? restored;
  const route=currentShelfRoute(board.routeHints,stock,values,board.routePreference ? values[board.routePreference] : undefined);
  const destination=stock.find(option=>option.optionId===route?.optionId);
  const action=board.checkoutDialog && board.checkoutLabel;
  const entry=previousItem ?? destination?.optionId ?? (action ? (stock.find(row=>!row.disabled) ?? stock[0])?.optionId : undefined);
  const [anchor,setAnchor] = useState(entry);
  const [inspected,setInspected] = useState<string | undefined>(entry);
  const locateOnTurn=useRef(false);
  const [armed,setArmed] = useState<string>();
  const root = useRef<HTMLElement>(null);
  const checkout = useRef<HTMLDialogElement>(null);
  const checkoutTrigger = useRef<HTMLButtonElement>(null);
  const checkoutStart = useRef<{x:number;y:number;time:number} | undefined>(undefined);
  const firstOnTurn = useRef(false);
  const pageCount = Math.max(1,Math.ceil(stock.length/pageSize));
  const index=stock.findIndex(item=>item.optionId===anchor);
  const fallbackIndex=Math.max(0,Math.min(stock.length-1,saved?.index ?? 0));
  const page = Math.floor((index<0 && layout ? fallbackIndex : Math.max(0,index))/pageSize);
  const fallbackId=stock[fallbackIndex]?.optionId;
  useLayoutEffect(()=>{
    if(!layout || !positions)return;
    if(index>=0 && anchor)positions.set(memoryKey,{id:anchor,index});
    else if(anchor && fallbackId) {
      setArmed(undefined);
      setAnchor(fallbackId);
      setInspected(fallbackId);
      root.current?.querySelectorAll<HTMLButtonElement>("[data-shelf-item]")[fallbackIndex%pageSize]?.focus({preventScroll:true});
    }
  },[layout,positions,memoryKey,index,anchor,fallbackId,fallbackIndex,pageSize]);
  const visible = stock.slice(page*pageSize,(page+1)*pageSize);
  const item = visible.find(option=>option.optionId === inspected);
  const confirm = item?.optionId === armed && !item?.disabled ? item : undefined;
  const billing = !!(board.checkoutDialog && confirm);
  useLayoutEffect(()=>{
    const dialog = checkout.current;
    if (!billing || !dialog) return;
    dialog.showModal();
    dialog.querySelector<HTMLButtonElement>("[data-pay]")?.focus({preventScroll:true});
    return ()=>{ if (dialog.open) dialog.close(); };
  },[billing]);
  function openCheckout(row:CounterOption,event:React.MouseEvent<HTMLButtonElement>) {
    if (row.disabled || billing) return;
    checkoutTrigger.current=event.currentTarget;
    checkoutStart.current=event.detail ? {x:event.clientX,y:event.clientY,time:event.timeStamp} : undefined;
    setArmed(row.optionId);
  }
  function cancelCheckout() {
    checkout.current?.close();
    setArmed(undefined);
    checkoutTrigger.current?.focus({preventScroll:true});
  }
  const format = (value:string)=>activityText(value,values);
  const [title,...message] = prompt.split("\n");

  // The shelf owns its focus so number keys and arrows address only this page.
  useLayoutEffect(()=>{
    const last=Array.from(root.current?.querySelectorAll<HTMLButtonElement>("[data-shelf-item]") ?? [])
      .find(button=>button.dataset.shelfItem===previousItem);
    (last ?? root.current)?.focus({preventScroll:true});
  },[lastPurchase,previousItem]);
  useLayoutEffect(()=>{
    if (locateOnTurn.current) {
      root.current?.querySelector<HTMLButtonElement>("[data-shopping-goal]")?.focus();
      locateOnTurn.current=false;
    } else if (firstOnTurn.current) root.current?.querySelector<HTMLButtonElement>("[data-shelf-item]")?.focus({preventScroll:true});
    firstOnTurn.current=false;
  },[page]);
  function locateProduct() {
    if (!destination) return;
    setArmed(undefined);
    setAnchor(destination.optionId);
    setInspected(destination.optionId);
    if (visible.includes(destination)) root.current?.querySelector<HTMLButtonElement>("[data-shopping-goal]")?.focus();
    else locateOnTurn.current=true;
  }
  function turn(next:number) {
    if (next === page || next < 0 || next >= pageCount) return;
    firstOnTurn.current=true;
    setArmed(undefined);
    setInspected(undefined);
    setAnchor(stock[next*pageSize]!.optionId);
  }
  function purchase(option:CounterOption,input:"keyboard"|"pointer"|"touch",trigger:HTMLButtonElement) {
    if (option.disabled) return;
    position.current={shelf,item:option.optionId,...(board.shelfGoods ? {before:amounts(board,option.optionId,values)} : {})};
    setAnchor(option.optionId);
    setArmed(undefined);
    pick(option.optionId,input,trigger);
  }
  function keys(e:KeyboardEvent<HTMLElement>) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.nativeEvent.isComposing || e.shiftKey) return;
    const buttons = Array.from(root.current?.querySelectorAll<HTMLButtonElement>("[data-shelf-item]") ?? []);
    const active = buttons.indexOf(e.target as HTMLButtonElement);
    if (destination && e.key.toLowerCase()==="g") {
      if (!e.repeat) locateProduct();
    } else if (grid && ["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key)) {
      // A partial final row has no second cell. Stay on the nearest product.
      let next=active;
      if(active<0)next=Math.max(0,visible.findIndex(row=>row===item));
      else if(e.key==="ArrowLeft" && active%columns)next--;
      else if(e.key==="ArrowRight" && active%columns<columns-1)next++;
      else if(e.key==="ArrowUp" && active>=columns)next-=columns;
      else if(e.key==="ArrowDown" && active-active%columns+columns<buttons.length)next+=columns;
      buttons[Math.min(next,buttons.length-1)]?.focus();
    } else if (e.key==="ArrowLeft" || e.key==="PageUp") turn(page-1);
    else if (e.key==="ArrowRight" || e.key==="PageDown") turn(page+1);
    else if (e.key==="ArrowDown" || e.key==="ArrowUp") {
      const index = active<0 ? (e.key==="ArrowDown" ? 0 : buttons.length-1) : (active+(e.key==="ArrowDown" ? 1 : -1)+buttons.length)%buttons.length;
      buttons[index]?.focus();
    } else if (/^[0-9]$/.test(e.key)) {
      const target=buttons[(Number(e.key)||10)-1];
      if (!e.repeat && target) { target.focus(); target.click(); }
    } else if (e.key==="Escape" && armed) {
      setArmed(undefined);
      buttons.find(button=>button.dataset.shelfItem===armed)?.focus({preventScroll:true});
    } else if (e.key==="Escape" && leave) {
      if (!e.repeat) root.current?.querySelector<HTMLButtonElement>("[data-shelf-back]")?.click();
    } else if ((e.key==="Enter" || e.key===" ") && (e.repeat || e.target===root.current)) {
      if (!e.repeat) (buttons.find(button=>button.hasAttribute("data-shopping-goal")) ?? buttons[0])?.focus();
    } else return;
    e.preventDefault();
    e.stopPropagation();
  }
  const description = item && board.notes[item.optionId];
  const goods=item && board.shelfGoods?.[item.optionId];
  const product = board.shelfArt && goods?.owned ? sharedItems.find(row=>row.stock===goods.owned) : undefined;
  const artwork = product?.image && media.find(asset=>asset.assetId===product.image);
  const current=amounts(board,item?.optionId ?? "",values);
  const before=item && previousItem===item.optionId ? lastPurchase?.before : undefined;
  const reward=confirm ? previewBonus?.(confirm.optionId) ?? 0 : 0;
  const completed=!!before && (["funds","stock","owned","receipt"] as const).some(key=>before[key]!==current[key]);
  const receipt=board.shelfGoods && !completed ? "" : current.receipt;
  const supply=typeof goods?.refill==="string" ? values[goods.refill] : goods?.refill;
  const refill=goods?.delivery && goods.stock ? deliveryCount(goods.delivery,values[goods.stock],supply,values[goods.delivery.day],1,values) : supply;
  const plan=goods?.delivery;
  const restock=board.restock && isStockCount(refill) ? board.restock.label+
    (plan?.unlock && !deliveryUnlocked(plan,values[plan.day],1,values) ? "不补货 · "+plan.unlock.hint :
      plan && !deliveryDue(plan,values[plan.day],1,values) ? "不进货" :
      goods?.refill===goods?.stock || plan?.mode==="add" && refill===current.stock ? "保留余量" :
      (plan?.mode==="replace" ? "重置为 " : "补至 ")+refill) : undefined;
  const soldOut=item?.disabled && current.stock!==undefined && current.stock<=0;
  const shortfall=item?.disabled && current.price!==undefined && current.funds!==undefined ? current.price-current.funds : 0;
  const reason=soldOut ? "已售罄" : shortfall>0 ? `余额还差 ${shortfall} ${board.currency}` : item?.disabled ? item.disabledReason : undefined;
  return <section ref={root} tabIndex={-1} data-select-counter={action ? true : undefined} data-paged-counter="" data-shelf-grid={grid} data-shelf-tags={board.shelfTags || grid} className="player-activity-board" data-layout="counter"
    aria-label={format(title ?? "")} style={style} onKeyDown={keys}>
    <div className="activity-grid">
      <div className="activity-picture" data-shift-light={artwork?undefined:light} data-product-art={artwork ? true : undefined}>
        {artwork && product ? <NativeAtlasImage src={artwork.url} atlas={artwork.atlas}
          canvasSampling={artwork.canvasSampling} alt={product.name}/> : picture}
      </div>
      <article className="activity-note">
        {route && destination && <button type="button" className="shelf-route" aria-keyshortcuts="G"
          aria-label={"定位到"+format(destination.label)+"，"+route.text} onClick={locateProduct}>
          <span>{route.text}</span><b>{action && item===destination ? "已选中" : <>定位 <kbd>G</kbd></>}</b>
        </button>}
        <h2>{format(item?.label ?? title ?? "")}</h2>
        {!item && message.length>0 && <p>{format(message.join("\n"))}</p>}
        {description && <p>{format(description)}</p>}
        {goods && <dl className="activity-shelf-amounts">
          {current.price!==undefined && <div><dt>单价</dt><dd>{current.price} {board.currency}</dd></div>}
          {current.stock!==undefined && <div><dt>货架</dt><dd>{change(before?.stock,current.stock)}</dd></div>}
          {current.owned!==undefined && <div><dt>背包</dt><dd>{change(before?.owned,current.owned)}</dd></div>}
        </dl>}
        {(reason || restock) && !(completed && receipt && soldOut && !restock) &&
          <p className="activity-shelf-outlook">{[reason && format(reason),restock].filter(Boolean).join(" · ")}</p>}
        <p role="status">{typeof receipt==="string" ? receipt : ""}</p>
      </article>
      <div className="activity-shelf">
        <div className="activity-shelf-items" role="group" aria-label="货架商品"
          data-vl-shelf={layout && ""} style={layout ? {...listStyle(layout),
            gridTemplateColumns:"repeat("+columns+",minmax(0,1fr))",gridTemplateRows:"repeat("+layout.rows+",minmax(0,1fr))"}
            : grid ? {gridTemplateRows:"repeat("+Math.ceil(pageSize/2)+",minmax(0,1fr))"} : undefined}>
          {layout && !stock.length && <p role="status">{layout.empty}</p>}
          {visible.map(option=>{
            const quote=(board.shelfTags || grid) && amounts(board,option.optionId,values);
            const tag=quote && (option.disabled && quote.stock!==undefined && quote.stock<=0 ? "售罄"
              : quote.price!==undefined ? quote.price+" "+board.currency : "");
            const owned=board.shelfGoods?.[option.optionId]?.owned;
            const image=grid && board.shelfArt && owned && sharedItems.find(entry=>entry.stock===owned)?.image;
            const thumb=image && media.find(asset=>asset.assetId===image);
            const remaining=grid && quote && quote.stock!==undefined && tag!=="售罄" ? "余 "+quote.stock : "";
            const meta=[tag,remaining].filter(Boolean).join(" · ");
            return <button type="button" key={option.optionId} data-shelf-item={option.optionId}
            data-shopping-goal={option===destination || undefined}
            aria-label={grid || tag || option===destination ? format(option.label) : undefined}
            title={grid ? [format(option.label),meta].filter(Boolean).join(" · ") : undefined}
            aria-description={[meta, option===destination && route?.text].filter(Boolean).join("，") || undefined}
            data-active={item===option || undefined} aria-disabled={option.disabled || undefined}
            aria-pressed={action ? item===option : undefined}
            aria-haspopup={board.checkoutDialog && !action && !option.disabled ? "dialog" : undefined}
            onPointerMove={e=>{
              // Closing a modal can fire pointerenter on the row underneath without any pointer movement.
              if(!action && !armed && e.pointerType!=="touch" && inspected!==option.optionId) setInspected(option.optionId);
            }}
            onFocus={()=>{if(layout)setAnchor(option.optionId);if(armed!==option.optionId)setArmed(undefined);setInspected(option.optionId);}}
            onClick={e=>{
              setInspected(option.optionId);
              if (option.disabled) {setArmed(undefined);return;}
              const input=e.detail===0 ? "keyboard" : (e.nativeEvent as PointerEvent).pointerType==="touch" ? "touch" : "pointer";
              if (board.checkoutDialog) {
                // In select mode a pointer click only pins the preview. A double click still needs confirmation.
                if (!action || input==="keyboard" || (input==="pointer" && e.detail===2)) openCheckout(option,e);
                return;
              }
              if (board.activation==="confirm" && !(input==="pointer" ? e.detail===2 : armed===option.optionId)) {
                setArmed(option.optionId);
                return;
              }
              purchase(option,input,e.currentTarget);
            }}>{grid ? <>
              {thumb && <span className="shelf-thumb" aria-hidden="true"><NativeAtlasImage src={thumb.url} atlas={thumb.atlas}
                canvasSampling={thumb.canvasSampling} hideResourceError alt=""/></span>}
              <span className="shelf-caption"><strong>{item===option ? "✓ " : option===destination ? "◆ " : ""}{format(option.label)}</strong>
                {meta && <small>{meta}</small>}</span>
            </> : <>{action && item===option ? <strong><i aria-hidden="true">✓ </i>{format(option.label)}</strong>
              : option===destination ? <strong><i aria-hidden="true">◆ </i>{format(option.label)}</strong> : format(option.label)}{tag && <span>{tag}</span>}</>}</button>;
          })}
        </div>
        {pageCount>1 && <nav aria-label="货架翻页">
          <button type="button" aria-label="上一页商品" disabled={page===0} onClick={()=>turn(page-1)}>◀</button>
          <output aria-label="货架页码">{page+1} / {pageCount}</output>
          <button type="button" aria-label="下一页商品" disabled={page+1===pageCount} onClick={()=>turn(page+1)}>▶</button>
        </nav>}
      </div>
      <footer>{current.funds!==undefined && <strong>余额　{change(before?.funds,current.funds)} {board.currency}{completed && bonus>0 && <span className="quest-bonus" role="status">任务奖励 +{bonus} {board.currency}</span>}</strong>}
        {leave && <button type="button" data-shelf-back="" onClick={e=>{
          position.current=undefined;
          pick(leave.optionId,e.detail===0 ? "keyboard" : "pointer",e.currentTarget);
        }} disabled={!!leave.disabled}>{format(leave.label)}</button>}
        {action && item && <button type="button" className="activity-confirm" data-select-product=""
          disabled={!!item.disabled} aria-haspopup="dialog" onClick={e=>openCheckout(item,e)}>
          {item.disabled ? soldOut ? "已售罄" : shortfall>0 ? "余额不足" : "暂不可购买" : action}
          <span title={format(item.label)}> · {format(item.label)}</span>
          {!item.disabled && current.price!==undefined && <b>{current.price} {board.currency}</b>}
        </button>}
        {confirm && !billing && <button type="button" className="activity-confirm" onClick={e=>purchase(confirm,e.detail===0?"keyboard":"pointer",e.currentTarget)}>{board.shelfGoods?.[confirm.optionId] ? "购买" : "确认"} · {format(confirm.label)}</button>}
        {menu}
      </footer>
    </div>
    {billing && confirm && <dialog className="activity-checkout" ref={checkout} aria-label={"确认购买 · "+format(confirm.label)}
      onCancel={event=>{event.preventDefault();cancelCheckout();}}
      onKeyDown={event=>{
        event.stopPropagation();
        if (event.repeat && (event.key==="Enter" || event.key===" ")) event.preventDefault();
        if (event.key==="Escape") {event.preventDefault();cancelCheckout();}
      }}>
      <h2>确认购买 · {format(confirm.label)}</h2>
      {description && <p>{format(description)}</p>}
      <dl>
        {current.price!==undefined && <div><dt>单价</dt><dd>{current.price} {board.currency}</dd></div>}
        {current.funds!==undefined && <div><dt>{current.price===undefined ? "余额" : "预计余额"}</dt>
          <dd>{current.funds}{current.price!==undefined && <> → {Number((current.funds-current.price+reward).toFixed(8))}</>} {board.currency}
            {reward>0 && current.price!==undefined && <small>（含任务奖励 +{reward} {board.currency}）</small>}
          </dd></div>}
        {(current.owned!==undefined || current.stock!==undefined) && <div>
          {current.stock!==undefined && <><dt>货架</dt><dd>{current.stock}</dd></>}
          {current.owned!==undefined && <><dt>背包</dt><dd>{current.owned}</dd></>}
        </div>}
      </dl>
      <div className="checkout-actions">
        <button type="button" data-checkout-back="" onClick={cancelCheckout}>取消 <kbd>Esc</kbd></button>
        <button type="button" data-pay="" onClick={event=>{
          if (!checkout.current?.open || event.detail>1 || !checkoutTrigger.current?.isConnected) return;
          const start=checkoutStart.current;
          if (event.detail && start && event.timeStamp-start.time<450 && Math.hypot(event.clientX-start.x,event.clientY-start.y)<8) return;
          checkout.current.close();
          purchase(confirm,event.detail===0 ? "keyboard" : "pointer",checkoutTrigger.current);
        }}>购买 · {format(confirm.label)}</button>
      </div>
    </dialog>}
  </section>;
}
