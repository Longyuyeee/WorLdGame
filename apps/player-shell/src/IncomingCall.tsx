import {useEffect,useLayoutEffect,useRef,useState,type ReactNode,type CSSProperties} from "react";
import {type IncomingCall as Call} from "@world-studio/project-domain";
import {ActivityContactPhoto} from "./ActivityContactPhoto";
import type {PlayerMediaAssetSourceV1} from "./player-presentation-adapter";
import "./incoming-call.css";

export function CallHandset({call,name,photo,children}:{children?:ReactNode;call:Call;name:string;photo:PlayerMediaAssetSourceV1|undefined}){
  if (call.compact) return <div className="call-compact" data-connected={!children || undefined} style={{"--call-case":call.accent} as CSSProperties}>
    <small>{children ? "来电" : "通话中"}</small>
    <ActivityContactPhoto key={photo?.assetId ?? name} photo={photo} zoom={call.photoZoom} name={name} className="call-photo"/>
    <strong>{name}</strong>
    {children && call.brief && <p className="call-brief">{call.brief}</p>}
    {children}
  </div>;
  return <div className="call-handset" aria-hidden="true" style={{"--call-case":call.accent} as CSSProperties}>
    <div className="call-shell"><div className="call-display"><div className="call-reception"><span>▂▄▆</span><span>▰</span></div>
      <ActivityContactPhoto key={photo?.assetId ?? name} photo={photo} zoom={call.photoZoom} name={name} className="call-photo"/>
      <div className="call-name">{name}</div></div><div className="call-hinge"/></div>
    <div className="call-keypad"><i>✉</i><i>ⅰ</i><i>▤</i><i>▧</i></div>
  </div>;
}

type Route={optionId:string;label:string;disabled?:boolean|undefined;disabledReason?:string|undefined};
export function IncomingCallView({call,name,photo,prompt,answer,decline,pick,suspended}:{
  call:Call;name:string;photo:PlayerMediaAssetSourceV1|undefined;prompt:string;answer:Route;decline:Route;suspended:boolean;
  pick:(id:string,input:"keyboard"|"pointer",trigger:HTMLButtonElement)=>void;
}){
  // Decode the caller's portrait while the player is reading the notification.
  // Hold a browser image only while this call is active. The real view owns errors.
  const source = !photo?.atlas ? photo?.url : undefined;
  useEffect(()=>{
    if (!source || typeof Image==="undefined") return;
    const image=new Image();
    image.src=source;
    void image.decode?.().catch(()=>{});
    return ()=>image.removeAttribute("src");
  },[source]);
  const [raised,setRaised]=useState(!!call.openOnRing && !call.delayMs);
  const [ringing,setRinging]=useState(!call.delayMs);
  const line=useRef<HTMLButtonElement>(null);
  useEffect(()=>{
    if(ringing || suspended || raised) return;
    const timer=window.setTimeout(()=>{
      setRinging(true);
      if(call.openOnRing) setRaised(true);
    },call.delayMs ?? 0);
    return ()=>window.clearTimeout(timer);
  },[ringing,suspended,raised,call.delayMs,call.openOnRing]);
  const notice=useRef<HTMLButtonElement>(null),answerKey=useRef<HTMLButtonElement>(null),endKey=useRef<HTMLButtonElement>(null);
  useLayoutEffect(()=>{
    const target=raised ? (answer.disabled ? endKey : answerKey) : notice.current ? notice : line;
    target.current?.focus({preventScroll:true});
  },[raised,answer.disabled]);
  const reveal=()=>{setRinging(true);setRaised(true);};
  const route=(target:Route,e:React.MouseEvent<HTMLButtonElement>)=>{
    if(!target.disabled)pick(target.optionId,e.detail===0?"keyboard":"pointer",e.currentTarget);
  };
  const actions = (
      <div className="call-actions"><button type="button" ref={answerKey} data-call-answer="" disabled={answer.disabled} title={answer.disabledReason}
        onClick={e=>route(answer,e)}>{answer.label} <kbd>Enter</kbd></button>
        <button type="button" ref={endKey} data-call-decline="" disabled={decline.disabled} title={decline.disabledReason}
        onClick={e=>route(decline,e)}>{decline.label} <kbd>Backspace</kbd></button>
        <button type="button" data-call-toggle="" onClick={()=>setRaised(false)}>收起手机</button></div>
  );
  return <div className="incoming-call" role="group" aria-label={name+"来电"} data-raised={raised||undefined}>
    {raised ? call.compact ? <CallHandset call={call} name={name} photo={photo}>{actions}</CallHandset>
    : <><CallHandset call={call} name={name} photo={photo}/>
      <div className="call-bubble" role="status">{name}来电</div>
      {actions}</>
    : <>{ringing && <button type="button" ref={notice} className="call-notice" data-call-toggle="" aria-keyshortcuts="C Z" onClick={reveal}>
      <span aria-hidden="true">☎</span> {name}来电 <kbd>C / Z</kbd></button>}
      <button type="button" ref={line} className="call-line" data-call-decline={call.declineOnRead ? "" : undefined}
        data-call-toggle={!ringing && !call.declineOnRead ? "" : undefined}
        disabled={!!call.declineOnRead && decline.disabled} onClick={e=>call.declineOnRead ? route(decline,e) : reveal()}>
        <span>{prompt}</span><small>{call.declineOnRead
          ? (decline.disabled ? decline.disabledReason || "暂时不能挂断" : decline.label+" ›")
          : "查看来电 ›"}</small></button></>}
  </div>;
}
