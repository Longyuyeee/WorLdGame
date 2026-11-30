import {useEffect,useRef,useState,type CSSProperties} from 'react';
import type {ConversationExitMotion,ConversationFeedbackMotion} from '@world-studio/project-domain';

export function conversationExitStyle(exit:ConversationExitMotion,side:string):CSSProperties {
 const direction=exit.direction==='auto'?(side==='player'?'right':'left'):exit.direction;
 return {'--chat-exit-x':`${direction==='left'?-exit.distance:direction==='right'?exit.distance:0}px`,'--chat-exit-y':`${direction==='up'?-exit.distance:direction==='down'?exit.distance:0}px`,'--chat-exit-scale':Math.max(.3,1-exit.distance/100),animation:exit.effect==='none'||!exit.durationMs?'none':`chat-exit-${exit.effect} ${exit.durationMs}ms ${exit.easing} both`} as CSSProperties;
}
export function conversationFeedbackStyle(feedback:ConversationFeedbackMotion):CSSProperties {
 return {'--chat-feedback-scale':1-feedback.strength/100,'--chat-feedback-grow':1+feedback.strength/100,'--chat-feedback-shift':`${feedback.strength}px`,'--chat-feedback-color':feedback.color,animation:feedback.effect==='none'||!feedback.durationMs?'none':`chat-feedback-${feedback.effect} ${feedback.durationMs}ms ease-in-out both`} as CSSProperties;
}

/** One reply transaction: feedback -> outgoing visuals -> the existing validated action. */
export function useConversationResponseTransition(key:string,disabled:boolean,reduced:boolean) {
 const [state,setState]=useState<{key:string;replyId:string;phase:'feedback'|'exit'|'submitting'}|null>(null);
 const active=useRef<{key:string;replyId:string;timers:ReturnType<typeof setTimeout>[];commit:(done:()=>void)=>void;committed:boolean}|null>(null);
 const clear=()=>{active.current?.timers.forEach(clearTimeout);active.current=null;};
 const finish=()=>{const run=active.current;if(!run||run.committed)return;run.committed=true;run.timers.forEach(clearTimeout);setState({key:run.key,replyId:run.replyId,phase:'submitting'});run.commit(()=>{if(active.current===run){clear();setState(null);}});};
 useEffect(()=>{clear();setState(null);return clear;},[key,disabled]);
 useEffect(()=>{if(reduced)finish();},[reduced]);
 const start=(replyId:string,feedbackMs:number,exitMs:number,commit:(done:()=>void)=>void)=>{
  if(active.current||disabled)return;
  const run={key,replyId,timers:[] as ReturnType<typeof setTimeout>[],commit,committed:false};active.current=run;
  if(reduced||!feedbackMs&&!exitMs){finish();return;}
  setState({key,replyId,phase:feedbackMs?'feedback':'exit'});
  if(feedbackMs&&exitMs)run.timers.push(setTimeout(()=>{if(active.current===run)setState({key,replyId,phase:'exit'});},feedbackMs));
  run.timers.push(setTimeout(()=>{if(active.current===run)finish();},feedbackMs+exitMs));
 };
 return {pending:state?.key===key?state:null,start,finish};
}
