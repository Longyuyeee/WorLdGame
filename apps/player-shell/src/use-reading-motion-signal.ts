import { useLayoutEffect, useRef, useState } from "react";
import {webReadingMotionContextMatches,type WebReadingMotionTiming,type WebReadingMotionContext} from "@world-studio/project-domain";
import type { LayoutConditionSignal } from "./use-layout-condition-signal";

export interface ReadingMotionState { readonly lineKey: string; readonly ready: boolean; readonly read: boolean; readonly auto: boolean; readonly context?:WebReadingMotionContext;readonly speakerKey?:string; }
export const DEFAULT_READING_MOTION_STATE: ReadingMotionState = { lineKey: "reading", ready: true, read: true, auto: false };
export function readingMotionMatched(timing: WebReadingMotionTiming, state: ReadingMotionState) {
 return webReadingMotionContextMatches(timing.context,state.context ?? "first") && (timing.when === "text-ready" ? state.ready : timing.when === "page-read" ? state.ready && state.read : timing.when === "auto" ? state.auto : true);
}
const empty=()=>({key:"",line:"",matched:false,eligible:false,fired:false,firedLine:"",firedSpeaker:"",open:false,windowLine:"",windowSpeaker:""});
export function useReadingMotionSignal(timing: WebReadingMotionTiming | undefined, state: ReadingMotionState, eligible: boolean, loop: boolean, effectKey: string): LayoutConditionSignal {
 const key=JSON.stringify([timing,effectKey]),matched=!!timing && readingMotionMatched(timing,state),speaker=state.speakerKey ?? "reading",bounded=!!timing?.until && timing.until!=="condition";
 const memory=useRef(empty()),[signal,setSignal]=useState<LayoutConditionSignal>({matched:false,request:null});
 useLayoutEffect(()=>{
  const reset=memory.current.key!==key,previous=reset?empty():memory.current,newLine=previous.line!==state.lineKey;
  const deadline=timing?.until==="text-ready"?state.ready:timing?.until==="page-read"?state.ready && state.read:false;
  const boundary=deadline || timing?.until==="next-line" && previous.windowLine!==state.lineKey || timing?.until==="speaker-change" && previous.windowSpeaker!==speaker;
  let open=previous.open && !boundary;
  const rising=matched && (!previous.matched || newLine && (timing?.replay==="line" || timing?.replay==="speaker" && previous.firedSpeaker!==speaker || !previous.fired) || !previous.eligible && (!previous.fired || timing?.replay==="line" && previous.firedLine!==state.lineKey || timing?.replay==="speaker" && previous.firedSpeaker!==speaker));
  const allowed=timing?.replay==="once"?!previous.fired:timing?.replay==="line"?previous.firedLine!==state.lineKey:timing?.replay==="speaker"?previous.firedSpeaker!==speaker:true;
  const resume=(bounded?open:matched) && loop && previous.fired && eligible && !previous.eligible;
  const fire=!!timing && eligible && !deadline && (rising && allowed || resume);
  if(bounded && fire)open=true;
  const active=bounded?open:matched;
  memory.current={...previous,key,line:state.lineKey,matched,eligible,open,...(fire?{windowLine:state.lineKey,windowSpeaker:speaker}:{})};
  setSignal(current=>{
   if((reset || !active || !eligible || newLine) && current.request)current.request.consumed=true;
   const request=fire?{consumed:false,onPlay:()=>{const live=memory.current;if(live.key===key && live.line===state.lineKey){live.fired=true;live.firedLine=state.lineKey;live.firedSpeaker=speaker;}}}:reset || !active || !eligible || newLine?null:current.request;
   const resumeLoop=active && loop;
   return current.matched===active && current.request===request && current.resumeLoop===resumeLoop?current:{matched:active,request,resumeLoop};
  });
 },[key,matched,state.lineKey,state.ready,state.read,speaker,eligible,loop,bounded]);
 return signal;
}
