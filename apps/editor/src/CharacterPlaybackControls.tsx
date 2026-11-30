import "./styles/character-playback-controls.css";
import {useEffect,useRef,useState,type RefObject} from "react";
import {isCharacterPlaybackStatus,type CharacterPlaybackCommand,type CharacterPlaybackStatus} from "@world-studio/player-shell/layout";

export interface CharacterPlaybackPreview {readonly key:string;readonly label:string;readonly seek?:number;readonly onStatus?:((status:CharacterPlaybackStatus)=>void)|undefined;readonly landmarks?:readonly {time:number;label:string}[]|undefined;readonly compact?:boolean;}
export function useCharacterPlaybackControls(options:CharacterPlaybackPreview|undefined,replay:number,frame:RefObject<HTMLIFrameElement|null>,token:RefObject<string>,projectId:RefObject<string>) {
 const command=useRef<CharacterPlaybackCommand>({serial:1,time:0,playing:true,rate:1,loop:false}),ready=useRef(""),revision=useRef(0),latest=useRef<CharacterPlaybackStatus|null>(null),enabled=useRef(!!options);enabled.current=!!options;
 const [status,setStatus]=useState<CharacterPlaybackStatus|null>(null);
 const notify=useRef(options?.onStatus);notify.current=options?.onStatus;
 const send=()=>{if(enabled.current && ready.current===token.current)frame.current?.contentWindow?.postMessage({kind:"world-character-playback-set",token:token.current,projectId:projectId.current,revision:++revision.current,value:command.current},"*");};
 const change=(patch:Partial<Omit<CharacterPlaybackCommand,"serial">>)=>{const old=command.current;command.current={...old,...(latest.current?{time:latest.current.time,playing:latest.current.playing}:{}),...patch,serial:old.serial%1000000+1};latest.current=null;setStatus(v=>v?{...v,serial:command.current.serial,time:Math.min(command.current.time,v.duration),playing:command.current.playing}:null);send();};
 useEffect(()=>{if(options)change({time:options.seek ?? 0,playing:options.seek === undefined});},[options?.key,options?.seek,replay]);
 useEffect(()=>{
  if(!options)return;const receive=(event:MessageEvent)=>{const m=event.data;if(event.source!==frame.current?.contentWindow || m?.token!==token.current || m.projectId!==projectId.current)return;
   if(m.kind==="world-character-playback-ready"){ready.current=m.token;send();}
   if(m.kind==="world-character-playback-status" && isCharacterPlaybackStatus(m.value) && m.value.serial===command.current.serial){latest.current=m.value;setStatus(m.value);notify.current?.(m.value);if(!m.value.playing)command.current={...command.current,time:m.value.time,playing:false};}
  };window.addEventListener("message",receive);return()=>window.removeEventListener("message",receive);
 },[!!options]);
 return {status,command:command.current,change,initial:()=>{ready.current="";latest.current=null;setStatus(null);if(command.current.playing)command.current={...command.current,time:0};return enabled.current?command.current:undefined;}};
}
export function CharacterPlaybackControls({label,transport,landmarks,compact}:{label:string;landmarks?:readonly {time:number;label:string}[]|undefined;transport:ReturnType<typeof useCharacterPlaybackControls>;compact?:boolean|undefined}) {
 const {status,command,change}=transport,ready=!!status?.ready,time=status?.time ?? command.time,duration=status?.duration ?? 0,playing=status?.playing ?? command.playing;
 const timing = ready ? <label className="character-playback-time"><input aria-label="人物动效定位时间（毫秒）" type="number" min={0} max={duration} step={1} value={Math.round(time)}
   onChange={event=>{if(event.target.value!=="" && Number.isFinite(event.target.valueAsNumber))change({time:Math.max(0,Math.min(duration,event.target.valueAsNumber)),playing:false});}}/> / {Math.round(duration)} ms</label>
   : <span>正在载入人物动效…</span>;
 const range = <input aria-label="人物动效预览时间（毫秒）" type="range" min={0} max={Math.max(1,duration)} step={1} value={Math.min(time,duration)} disabled={!ready} onChange={e=>change({time:Number(e.target.value),playing:false})}/>;
 const play = <button type="button" disabled={!ready || compact && duration===0} onClick={()=>change(playing?{playing:false}:{time:time>=duration?0:time,playing:true})}>{playing?"暂停人物动效":"播放人物动效"}</button>;
 const replay = <button type="button" disabled={compact && (!ready || duration===0)} onClick={()=>change({time:0,playing:true})}>{compact?"从头重播":"从头重播人物动效"}</button>;
 if(compact) return <section className="character-playback-controls" data-compact aria-label="人物动效播放控制">
   <header><div>{play}{replay}</div>{timing}</header>{range}
 </section>;
 return <section className="character-playback-controls" aria-label="人物动效播放控制"><header><strong>{label}</strong>{!!landmarks?.length && <label className="character-pose-landmarks">定位姿态<select aria-label="定位人物动作姿态" value="" disabled={!ready} onChange={e=>{if(e.target.value!=="")change({time:Math.min(duration,Number(e.target.value)),playing:false});}}><option value="">选择峰值或重复次数…</option>{landmarks.map((mark,i)=><option key={i} value={mark.time}>{mark.label} · {Math.round(mark.time)}ms</option>)}</select></label>}{timing}</header>
  {range}
  <div>{play}{replay}<button type="button" disabled={!ready || time<=0} onClick={()=>change({time:Math.max(0,time-40),playing:false})}>后退40ms</button><button type="button" disabled={!ready || time>=duration} onClick={()=>change({time:Math.min(duration,time+40),playing:false})}>前进40ms</button><label>速度<select aria-label="人物动效试看速度" value={command.rate} onChange={e=>change({rate:Number(e.target.value)})}>{[0.25,0.5,1,1.5,2].map(rate=><option key={rate} value={rate}>{rate}×</option>)}</select></label><label><input aria-label="循环试看人物动效" type="checkbox" checked={command.loop} onChange={e=>change({loop:e.target.checked})}/>循环</label></div>
  
  <small>速度和循环只用于静音试看；持续循环动作展示一个周期。</small>
 </section>;
}
