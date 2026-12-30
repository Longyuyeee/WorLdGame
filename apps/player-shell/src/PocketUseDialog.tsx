import { useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { pocketOffer, type PocketAction, type WebLayoutVariableAction, type WebLayoutVariableValues } from "@world-studio/project-domain";
import "./pocket-use.css";

export type PocketRuntime = {
  actions: readonly PocketAction[];
  values: WebLayoutVariableValues;
  commit:(changes:readonly WebLayoutVariableAction[])=>Promise<boolean>;
};
type Selection={action:PocketAction;trigger:HTMLButtonElement;host:Element;offer:ReturnType<typeof pocketOffer>};

// Keep the receipt outside the item row. Using the last one may remove that
// row or sort another item into its place before the user dismisses the receipt.
export function usePocketDialog(runtime:PocketRuntime|undefined) {
  const [selected,setSelected]=useState<Selection>();
  const button=(id:string)=>{
    const action=runtime?.actions.find(a=>a.item.id===id);
    if(!runtime || !action)return null;
    const offer=pocketOffer(action,runtime.values);
    const suffix=offer.reason==="已达上限" ? "已满" : offer.reason;
    return <button type="button" data-pocket-use={id} aria-haspopup="dialog"
      title={offer.reason || action.attribute+" +"+action.rule.gain}
      onClick={event=>setSelected({action,offer,trigger:event.currentTarget,host:event.currentTarget.closest(".player-shell") ?? document.body})}>
      {action.rule.label}{suffix ? " · "+suffix : "　›"}
    </button>;
  };
  const modal=selected && runtime && createPortal(
    <UseDialog selection={selected} runtime={runtime} close={()=>setSelected(undefined)}/>,
    selected.host
  );
  return {button,modal};
}

function UseDialog({selection,runtime,close}:{selection:Selection;runtime:PocketRuntime;close:()=>void}) {
  const {action,offer,trigger}=selection;
  const {item,rule,attribute}=action;
  const ref=useRef<HTMLDialogElement>(null);
  const locked=useRef(false);
  const [state,setState]=useState<"preview"|"busy"|"done"|"error">("preview");
  const title=useId(),description=useId();
  const done=state==="done",busy=state==="busy";
  const current=pocketOffer(action,runtime.values);
  const stale=offer.count!==current.count || offer.current!==current.current;
  const reason=done || busy ? "" : state==="error" || stale ? "操作未完成，请返回背包重新查看。" :
    offer.reason==="已达上限" ? attribute+"已达上限，未消耗"+item.name+"。" : offer.reason;
  const confirm=!done && !reason && !!offer.operations;
  useLayoutEffect(()=>{
    const dialog=ref.current!;
    const host=trigger.closest("dialog, .player-activity-board");
    dialog.showModal();
    return ()=>{
      dialog.close();
      const target=trigger.isConnected && !trigger.disabled ? trigger : host?.querySelector<HTMLButtonElement>(".pocket-actions button:enabled, .activity-pocket-stock button:enabled") ?? host?.querySelector<HTMLButtonElement>("button:enabled");
      target?.focus({preventScroll:true});
    };
  },[trigger]);
  useLayoutEffect(()=>{
    if(!busy)ref.current?.querySelector<HTMLButtonElement>("button:last-child:enabled")?.focus({preventScroll:true});
  },[busy,confirm]);
  async function useItem(){
    if(locked.current || !confirm || !offer.operations || stale)return;
    locked.current=true;
    setState("busy");
    try {
      setState(await runtime.commit(offer.operations) ? "done" : "error");
    } catch {setState("error");}
  }
  return <dialog ref={ref} className="pocket-use-dialog" aria-labelledby={title} aria-describedby={description}
    onCancel={event=>{event.stopPropagation();event.preventDefault();if(!busy)close();}}
    onKeyUp={event=>event.stopPropagation()}
    onKeyDown={event=>{
      event.stopPropagation();
      if(event.key==="Escape"){ event.preventDefault();if(!busy && !event.repeat)close(); }
      if(event.repeat && (event.key==="Enter" || event.key===" "))event.preventDefault();
      if(confirm && ["ArrowLeft","ArrowRight"].includes(event.key)){
        event.preventDefault();
        ref.current?.querySelectorAll("button")[event.key==="ArrowRight"?1:0]?.focus();
      }
    }}>
    <h2 id={title}>{done ? "已使用 · "+item.name : rule.label}</h2>
    <div id={description} role="status">
      {offer.operations && <>
        <p><span>{item.name} · 持有量</span><b>{offer.count} → {offer.left}</b></p>
        <p><span>{attribute}</span><b>{offer.current} → {offer.next} / {rule.limit}</b></p>
      </>}
      <div>{reason || (done ? "使用成功，背包数量已更新。" : busy ? "使用中…" : !offer.left ?
        "将用掉最后的"+item.name+"，交付前可能需要补货。" : "将消耗 "+rule.cost+" 份"+item.name+"。")}</div>
    </div>
    <footer>
      <button type="button" disabled={busy} onClick={close}>{confirm ? "取消" : "返回背包"}</button>
      {confirm && <button type="button" disabled={busy} onClick={()=>void useItem()}>确认使用</button>}
    </footer>
  </dialog>;
}
