import {useEffect,useMemo,useRef,useState,type CSSProperties} from 'react';
import {conversationReplyAt,conversationMotionSchedule,resolveConversationMotion,type ConversationView,type CustomConversation,type ConversationEntryMotion,type ConversationAvatarMotion} from '@world-studio/project-domain';

export function conversationEntryStyle(entry:ConversationEntryMotion,side:string):CSSProperties {
 const direction=entry.direction==='auto'?(side==='player'?'right':'left'):entry.direction;
 return {'--chat-entry-x':`${direction==='left'?-entry.distance:direction==='right'?entry.distance:0}px`,'--chat-entry-y':`${direction==='up'?entry.distance:direction==='down'?-entry.distance:0}px`,'--chat-entry-scale':Math.max(.3,1-entry.distance/100),animation:entry.effect==='none'||!entry.durationMs?'none':`chat-${entry.effect} ${entry.durationMs}ms ${entry.easing} both`} as CSSProperties;
}
export function conversationAvatarStyle(entry:ConversationAvatarMotion):CSSProperties {return {'--chat-avatar-strength':`${entry.strength}px`,'--chat-avatar-scale':1+entry.strength/100,animation:entry.effect==='none'||!entry.durationMs?'none':`chat-avatar-${entry.effect} ${entry.durationMs}ms ease-in-out both`} as CSSProperties;}
export function useConversationPlayback(itemId:string,c:CustomConversation,view:ConversationView,reduced:boolean) {
 const previous=useRef<{itemId:string;path:string;count:number}|null>(null),[elapsed,setElapsed]=useState<{key:string;ms:number}|null>(null),[skipped,setSkipped]=useState('');
 const path=view.path.join('.'),key=JSON.stringify([itemId,c.stateVariableId,path,c.motion,view.messages,view.node?.replies]);
 const plan=useMemo(()=>{const prior=previous.current,same=prior?.itemId===`${itemId}:${c.stateVariableId}`,forward=same&&path!==prior.path&&(!prior.path||path.startsWith(prior.path+'.')),start=forward?Math.min(prior.count,view.messages.length):path?view.messages.length:0;return {...conversationMotionSchedule(view.messages,start,c.motion),instant:!!path&&!forward};},[key]);
 const now=reduced||plan.instant||skipped===key?Infinity:elapsed?.key===key?elapsed.ms:0;
 useEffect(()=>{previous.current={itemId:`${itemId}:${c.stateVariableId}`,path,count:view.messages.length};if(reduced||plan.instant||skipped===key)return;const events=[...new Set([plan.end,...plan.rows.flatMap(r=>[r.at,r.typingAt]),...(view.node?.replies??[]).map((r,i)=>conversationReplyAt(plan.end,i,resolveConversationMotion(c.motion,r.motion).reply))])].filter(n=>Number.isFinite(n)&&n>0).sort((a,b)=>a-b),timers=events.map(ms=>setTimeout(()=>setElapsed({key,ms}),ms));return()=>timers.forEach(clearTimeout);},[key,reduced,skipped]);
 return {plan,now,key,skip:()=>setSkipped(key),moving:now<Math.max(plan.end,...(view.node?.replies??[]).map((r,i)=>conversationReplyAt(plan.end,i,resolveConversationMotion(c.motion,r.motion).reply)))};
}
