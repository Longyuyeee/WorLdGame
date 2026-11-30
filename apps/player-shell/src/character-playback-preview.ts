import {useEffect,useRef,type RefObject} from "react";

export interface CharacterPlaybackCommand {readonly serial:number;readonly time:number;readonly playing:boolean;readonly rate:number;readonly loop:boolean;}
export interface CharacterPlaybackStatus {readonly serial:number;readonly time:number;readonly duration:number;readonly playing:boolean;readonly ready:boolean;}
const milliseconds=(v:unknown)=>typeof v==="number" && Number.isFinite(v) && v>=0 && v<=300000;
const serial=(v:unknown)=>Number.isSafeInteger(v) && Number(v)>0 && Number(v)<=1000000;
export function isCharacterPlaybackCommand(v:unknown):v is CharacterPlaybackCommand {
 if(!v || typeof v!=="object" || Array.isArray(v))return false;const r=v as Record<string,unknown>;
 return Object.keys(r).length===5 && serial(r.serial) && milliseconds(r.time) && typeof r.playing==="boolean" && typeof r.loop==="boolean" && [0.25,0.5,1,1.5,2].includes(Number(r.rate)) && typeof r.rate==="number";
}
export function isCharacterPlaybackStatus(v:unknown):v is CharacterPlaybackStatus {
 if(!v || typeof v!=="object" || Array.isArray(v))return false;const r=v as Record<string,unknown>;
 return Object.keys(r).length===5 && serial(r.serial) && milliseconds(r.time) && milliseconds(r.duration) && typeof r.playing==="boolean" && typeof r.ready==="boolean" && Number(r.time)<=Number(r.duration);
}
/** Infinite idle tracks contribute one cycle to the bounded editor inspection range. */
export function characterAnimationDuration(animations:readonly Animation[]) {
 return Math.min(300000,Math.max(0,...animations.map(a=>{const t=a.effect?.getTiming();if(!t || typeof t.duration!=="number")return 0;return Math.max(0,Number(t.delay)+t.duration*(Number.isFinite(t.iterations ?? 1)?(t.iterations ?? 1):1));})));
}
export function characterPlaybackTime(time:number,elapsed:number,duration:number,playing:boolean,rate:number,loop:boolean) {
 const next=Math.max(0,time+(playing?Math.max(0,elapsed)*rate:0));
 return {time:duration>0 && loop && playing?next%duration:Math.min(next,duration),playing:playing && duration>0 && (loop || next<duration)};
}

/** Editor only. Samples the actual CSS/WAAPI tracks; story state and authored motion stay untouched. */
export function useCharacterPlaybackPreview(stage:RefObject<HTMLElement|null>,initial:CharacterPlaybackCommand|undefined,token:string|undefined,projectId:string,hostPaused:boolean) {
 const paused=useRef(hostPaused),wake=useRef<()=>void>(()=>{});paused.current=hostPaused;
 useEffect(()=>wake.current(),[hostPaused]);
 useEffect(()=>{
  if(!token || !isCharacterPlaybackCommand(initial))return;
  let command=initial,time=initial.time,playing=initial.playing,last=performance.now(),frame=0,reported=-Infinity,revision=0,disposed=false;
  const owned=new Map<Animation,{time:CSSNumberish|null;running:boolean}>();
  const animations=()=>Array.from(stage.current?.querySelectorAll<HTMLElement>('[data-portrait-layer="main"] [data-stage-slot]') ?? []).flatMap(el=>el.getAnimations?.() ?? []).filter(a=>(a as CSSAnimation).animationName?.startsWith("story-"));
  const tick=(now:number)=>{
   frame=0;if(disposed)return;const rows=animations(),duration=characterAnimationDuration(rows),ready=!!stage.current?.querySelector('[data-portrait-layer="main"] [data-stage-slot]');
   if(ready){const next=characterPlaybackTime(time,paused.current || document.hidden?0:now-last,duration,playing,command.rate,command.loop);time=next.time;playing=next.playing;}
   last=now;
   const present=new Set(rows);for(const a of owned.keys())if(!present.has(a))owned.delete(a);
   for(const a of rows){if(!owned.has(a))owned.set(a,{time:a.currentTime,running:a.playState==="running"});a.pause();if(a.currentTime!==time)a.currentTime=time;}
   if(!playing)window.dispatchEvent(new Event("world-character-sampled"));
   if(now-reported>=100 || !playing){reported=now;window.parent.postMessage({kind:"world-character-playback-status",token,projectId,value:{serial:command.serial,time:ready?time:0,duration,playing,ready}},"*");}
   if(playing && !paused.current && !document.hidden)frame=requestAnimationFrame(tick);
  };
  const schedule=()=>{if(!frame && !disposed)frame=requestAnimationFrame(tick);};
  const receive=(event:MessageEvent)=>{const m=event.data;if(event.source!==window.parent || m?.kind!=="world-character-playback-set" || m.token!==token || m.projectId!==projectId || !Number.isSafeInteger(m.revision) || m.revision<=revision || !isCharacterPlaybackCommand(m.value))return;revision=m.revision;command=m.value;time=command.time;playing=command.playing;last=performance.now();reported=-Infinity;schedule();};
  const visibility=()=>{last=performance.now();schedule();};
  wake.current=visibility;
  const observer=typeof MutationObserver==="undefined"?undefined:new MutationObserver(schedule);
  if(stage.current)observer?.observe(stage.current,{subtree:true,childList:true,attributes:true,attributeFilter:["class","style"]});
  stage.current?.addEventListener("load",schedule,true);document.addEventListener("visibilitychange",visibility);window.addEventListener("message",receive);
  window.parent.postMessage({kind:"world-character-playback-ready",token,projectId},"*");schedule();
  return ()=>{disposed=true;cancelAnimationFrame(frame);observer?.disconnect();stage.current?.removeEventListener("load",schedule,true);document.removeEventListener("visibilitychange",visibility);window.removeEventListener("message",receive);for(const [a,old] of owned){a.currentTime=old.time;if(old.running)a.play();}};
 },[!!initial,token,projectId]);
}
