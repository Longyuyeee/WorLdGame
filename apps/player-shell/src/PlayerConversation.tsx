import type {WebReadingEventSource} from '@world-studio/project-domain';
import {useConversationPlayback,conversationEntryStyle,conversationAvatarStyle} from './conversation-playback';
import {conversationKeywords,type ConversationReply,conversationDisplayRefs,resolveConversationMotion,conversationReplyAt,conversationTypingText} from '@world-studio/project-domain';
import {useConversationResponseTransition,conversationExitStyle,conversationFeedbackStyle} from './conversation-response-transition';
import './conversation-motion.css';
import {ContactAvatarImage} from './ContactAvatarImage';
import {useEffect,useRef,useState,type CSSProperties,type ReactNode} from 'react';
import {resolveConversationSet,type ResolvedConversationEntry,type WebLayoutComponent,contactAvatarFrame,contactAvatarClip,contactAvatarRadius,contactKnown,conversationUnlocked,conversationView,conversationReplyComponent,type CustomItemContext,type ConversationStyle,type JsonObject} from '@world-studio/project-domain';
import type {PlayerLayoutComponentsProps} from './PlayerLayout';
import type {PlayerMediaAssetSourceV1} from './player-presentation-adapter';
import './player-conversation.css';

export function PlayerConversation(props:{onPerformanceEvent?:((source:WebReadingEventSource,detail?:string)=>void)|undefined;compact?:boolean;context:CustomItemContext|undefined;style:ConversationStyle;components:Pick<PlayerLayoutComponentsProps,'variableValues'|'disabled'|'onVariableAction'|'variableActionEnabled'|'reducedMotion'>;variables:readonly JsonObject[];media:readonly PlayerMediaAssetSourceV1[]}) {
 const item=props.context?.item,values=props.components.variableValues??{};
 if(!item?.conversation)return <p className='player-conversation-empty'>此联系人还没有会话。请从联系人资料进入，或由作者添加聊天内容。</p>;
 if(!contactKnown(item,values))return <p className='player-conversation-empty'>{item.contact!.unknownText}</p>;
 return <ConversationSelection key={item.button.id+':'+item.conversation.stateVariableId} {...props}/>;
}
function ConversationSelection(props:Parameters<typeof PlayerConversation>[0]) {
 const item=props.context!.item,set=item.conversationSet,values=props.components.variableValues??{},resolution=resolveConversationSet(item,values),topics=set?.mode==='topics';
 const [selected,setSelected]=useState<ResolvedConversationEntry|null>(()=>topics?null:resolution.selected);
 if(!selected){if(!topics)return <p role='status' className='player-conversation-empty'>{set?.unavailableText??'现在还没有可以开始的聊天。'}</p>;
  return <section className='player-conversation-topics' aria-label='选择聊天话题'><h3>{set.menuTitle}</h3>{!resolution.entries.length&&<p role='status'>{set.unavailableText}</p>}{resolution.entries.map(entry=>{const target={...item,conversation:entry.conversation},unlocked=conversationUnlocked(target,values);return <div key={entry.id}><button type='button' style={{background:(props.compact?entry.conversation.appearance?.mobileStyle??entry.conversation.appearance?.style:entry.conversation.appearance?.style)?.replyBackground??props.style.replyBackground,color:(props.compact?entry.conversation.appearance?.mobileStyle??entry.conversation.appearance?.style:entry.conversation.appearance?.style)?.replyColor??props.style.replyColor}} disabled={!!props.components.disabled||!unlocked} onClick={()=>setSelected(entry)}>{entry.name}</button>{!unlocked&&<small>{entry.conversation.unlock?.lockedText}</small>}</div>;})}</section>;
 }
 return <PinnedConversation key={selected.id} {...props} entry={selected} onTopics={topics?()=>setSelected(null):undefined}/>;
}
function PinnedConversation({entry,onTopics,...props}:Parameters<typeof PlayerConversation>[0]&{entry:ResolvedConversationEntry;onTopics:(()=>void)|undefined}) {
 const source=props.context!.item,{conversationSet:set,...plain}=source,item={...plain,conversation:entry.conversation},values=props.components.variableValues??{},c=entry.conversation,[restart,setRestart]=useState(0),style=props.compact?c.appearance?.mobileStyle??c.appearance?.style??props.style:c.appearance?.style??props.style;
 const reset:WebLayoutComponent={id:'layout_chat_restart',kind:'button',text:entry.restartLabel,assetId:'',action:'resume',fit:'contain',desktop:item.button.desktop,mobile:null,interaction:{then:'action',operations:[{variableId:c.stateVariableId,operation:'set',value:''}]}};
 const resetEnabled=!props.components.disabled&&!!props.components.onVariableAction&&props.components.variableActionEnabled?.(reset)!==false;
 if(!conversationUnlocked(item,values))return <><p role='status' className='player-conversation-empty'>{c.unlock!.lockedText}</p>{onTopics&&<button type='button' onClick={onTopics}>{set?.backLabel??'返回话题'}</button>}</>;
 const view=conversationView(c,entry.progress==='restart'?{...values,[c.stateVariableId]:''}:values);
 return <div className='player-conversation-entry'>{(set?.showName||onTopics||entry.allowRestart)&&<div className='player-conversation-entry-tools'>{set?.showName&&<strong>{entry.name}</strong>}{onTopics&&<button type='button' style={{background:style.replyBackground,color:style.replyColor}} onClick={onTopics}>{set?.backLabel??'返回话题'}</button>}{entry.allowRestart&&<button type='button' style={{background:style.replyBackground,color:style.replyColor}} disabled={!resetEnabled} onClick={event=>{if(values[c.stateVariableId]===''){setRestart(n=>n+1);return;}props.components.onVariableAction?.(reset,event.currentTarget,event.detail===0?'keyboard':'pointer',()=>setRestart(n=>n+1));}}>{entry.restartLabel}</button>}</div>}{view.ok?<ConversationBody entryId={entry.id} key={c.stateVariableId+':'+restart} {...props} style={style} context={{...props.context!,item}} startFresh={entry.progress==='restart'}/>:<p role='status' className='player-conversation-empty'>{view.reason}</p>}</div>;
}
function ConversationBody({entryId,onPerformanceEvent,compact=false,context,style,components,variables,media,startFresh=false}:Parameters<typeof PlayerConversation>[0]&{entryId:string;startFresh?:boolean}) {
 const item=context!.item,c=item.conversation!,[fresh,setFresh]=useState(startFresh),rawValues=components.variableValues??{},values=fresh?{...rawValues,[c.stateVariableId]:''}:rawValues,view=conversationView(c,values),log=useRef<HTMLDivElement>(null),sent=useRef(false),playback=useConversationPlayback(item.button.id,c,view,!!components.reducedMotion);
 const response=useConversationResponseTransition(playback.key,!!components.disabled,!!components.reducedMotion),latest=useRef(components);latest.current=components;
 const stateKey=values[c.stateVariableId],mail=c.presentation==='mail' || c.presentation==='mail-compose';
 const [historyFor,setHistoryFor]=useState<string|null>(null);
 const history=mail&&historyFor===playback.key;
 useEffect(()=>{const el=log.current;if(el){el.scrollTop=mail&&!history?0:el.scrollHeight;if(sent.current){el.focus({preventScroll:true});sent.current=false;}}},[stateKey,playback.now,item.button.id,mail,history]);
 const refs=conversationDisplayRefs(c,view.path),frame=contactAvatarFrame(item,values,compact),avatar=media.find(m=>m.assetId===item.assetId),name=item.button.text;
 const words=conversationKeywords(view.node);
 const [draft,setDraft]=useState<{key:string;replyId:string}|null>(null);
 const draftId=draft?.key===playback.key ? draft.replyId : null;
 const compose=c.presentation==='mail-compose' && draftId ? view.node?.replies.find(reply=>reply.id===draftId) : undefined;
 const sendButton=useRef<HTMLButtonElement>(null),chosenWord=useRef<HTMLButtonElement|null>(null);
 useEffect(()=>{if(draftId)sendButton.current?.focus({preventScroll:true});},[draftId]);
 function available(reply:ConversationReply) {
  const option=conversationReplyComponent(item,reply,values,variables);
  return {...option,enabled:option.enabled&&!components.disabled&&!!components.onVariableAction&&components.variableActionEnabled?.(option.component)!==false};
 }
 function ready(reply:ConversationReply) {
  const index=view.node!.replies.indexOf(reply);
  return playback.now>=conversationReplyAt(playback.plan.end,index,resolveConversationMotion(c.motion,reply.motion).reply);
 }
 function renderWords(text:string,messageId:string) {
  const parts:ReactNode[]=[];
  let cursor=0;
  for(const span of words.filter(word=>word.messageId===messageId)) {
   const {reply,start,end}=span, option=available(reply);
   parts.push(text.slice(cursor,start));
   parts.push(<button type="button" className="player-mail-keyword" key={reply.id} style={reply.keywordColor?{'--mail-keyword-color':reply.keywordColor} as CSSProperties:undefined} aria-pressed={draftId===reply.id}
    disabled={!ready(reply)||!option.enabled||!!response.pending} title={option.reason||undefined}
    onClick={event=>{chosenWord.current=event.currentTarget;setDraft({key:playback.key,replyId:reply.id});}}>{text.slice(start,end)}</button>);
   cursor=end;
  }
  return parts.length ? [...parts,text.slice(cursor)] : text;
 }
 const cancelDraft=()=>{setDraft(null);requestAnimationFrame(()=>chosenWord.current?.focus({preventScroll:true}));};
 return <section className='player-conversation' data-mail-reader={mail||undefined} data-composing={!!compose||undefined} data-mail-history={history||undefined} aria-label={`${name}的会话`} style={{'--chat-font-size':`${style.fontSize}px`,'--chat-radius':`${style.radius}px`,'--chat-gap':`${style.gap}px`,'--chat-width':`${style.bubbleWidth}%`,'--chat-contact-bg':style.contactBackground,'--chat-contact-color':style.contactColor,'--chat-player-bg':style.playerBackground,'--chat-player-color':style.playerColor,'--chat-note-color':style.noteColor,'--chat-reply-bg':style.replyBackground,'--chat-reply-color':style.replyColor} as CSSProperties}>
  {mail&&<header className="player-mail-header">
   <div><strong>{compose?'回信草稿':history?'往来记录':view.node?'收件':'已发送'}</strong>{!compose&&view.path.length>0&&
    <button type="button" aria-pressed={history} onClick={()=>setHistoryFor(history?null:playback.key)}>{history?'返回邮件':'往来记录'}</button>}</div>
   {!history&&<dl><dt>{compose||!view.node?'收件人':'发件人'}</dt><dd>{name}</dd><dt>主题</dt><dd>{compose && "回复："}{(view.node??c.nodes.find(n=>n.id===refs.at(-1)?.nodeId))?.name}</dd></dl>}
  </header>}
  {compose && <div className="player-mail-outgoing" aria-label="回信正文"><p>{compose.label}</p></div>}
  <div hidden={!!compose} className='player-conversation-log' role='log' aria-label='会话记录' tabIndex={0} ref={log} aria-live='polite'>{view.messages.map((message,i)=>{const row=playback.plan.rows[i]!,current=refs[i]?.nodeId===view.node?.id,retired=refs[i]?.kind==='message'&&!current&&row.motion.exit.effect!=='none'&&!row.motion.exit.retainHistory;if(playback.now<row.at||retired&&!history||mail&&!history&&(view.node?!current:i!==view.messages.length-1))return null;const animate=row.fresh&&!components.reducedMotion&&Number.isFinite(playback.now),exiting=response.pending?.phase==='exit'&&current&&!components.reducedMotion;return <div className='player-conversation-message' data-side={message.side} data-chat-node={refs[i]?.nodeId} data-chat-kind={refs[i]?.kind} data-chat-object={refs[i]?.id} key={`${i}:${message.id}`}>
   {message.side==='contact'&&style.showAvatar&&<span className='player-conversation-avatar' style={{...(frame?{width:frame.chatSize,height:frame.chatSize,borderRadius:contactAvatarRadius(frame),clipPath:contactAvatarClip(frame)}:{}),...(animate?conversationAvatarStyle(row.motion.avatar):{})}} aria-hidden='true'>{avatar?frame?<ContactAvatarImage src={avatar.url} frame={frame}/>:<img src={avatar.url} alt=''/>:name.match(/[\p{L}\p{N}]/u)?.[0]??'◉'}</span>}
   <div className='player-conversation-bubble' style={exiting?conversationExitStyle(row.motion.exit,message.side):animate?conversationEntryStyle(row.motion.bubble,message.side):undefined}>{message.side!=='note'&&style.showNames&&(!mail||history)&&<small>{message.side==='player'?style.playerName:name}</small>}<p>{!history&&current&&refs[i]?.kind==='message' ? renderWords(message.text,message.id) : message.text}</p></div>
  </div>;})}{playback.plan.rows.some((r,i)=>view.messages[i]?.side==='contact'&&playback.now>=r.typingAt&&playback.now<r.at)&&<div className='player-conversation-typing' role='status'>{conversationTypingText(playback.plan.rows.find((r,i)=>view.messages[i]?.side==='contact'&&playback.now>=r.typingAt&&playback.now<r.at)!.motion.arrival,name)}{playback.plan.rows.find((r,i)=>view.messages[i]?.side==='contact'&&playback.now>=r.typingAt&&playback.now<r.at)!.motion.arrival.typingDots!==false&&<><span>●</span><span>●</span><span>●</span></>}</div>}</div>{!compose&&playback.moving&&<button type='button' className='player-conversation-skip' onClick={playback.skip}>立即显示消息</button>}
  {!history&&<div className='player-conversation-replies' aria-label='当前回复'>{playback.now<playback.plan.end?null:view.ended?<p role='status'>{style.finishedText}</p>:<>{!compose && <strong>{draftId?'待发送':style.replyPrompt}</strong>}{view.node!.replies.map((reply,index)=>{const motion=resolveConversationMotion(c.motion,reply.motion);if(playback.now<conversationReplyAt(playback.plan.end,index,motion.reply))return null;const option=available(reply),enabled=!response.pending&&option.enabled,inline=words.some(word=>word.reply.id===reply.id);
    if(inline&&draftId!==reply.id)return option.reason?<small key={reply.id}>{reply.keyword} · {option.reason}</small>:null;
    if(draftId&&draftId!==reply.id)return null;
    return <div className='player-conversation-choice' data-chat-node={view.node!.id} data-chat-kind='reply' data-chat-object={reply.id} key={`${playback.key}:${reply.id}`} style={response.pending?.phase==='exit'&&!components.reducedMotion?conversationExitStyle(motion.exit,'player'):!components.reducedMotion&&Number.isFinite(playback.now)?conversationEntryStyle(motion.reply,'player'):undefined}>{inline&&!compose&&<p className="player-mail-draft">{reply.label}</p>}{inline&&<button type="button" className="player-mail-cancel" data-draft-back={!!compose || undefined} disabled={!!response.pending} onClick={cancelDraft}>改选</button>}<button type='button' ref={inline?sendButton:undefined} disabled={!enabled} style={response.pending?.replyId===reply.id&&response.pending.phase==='feedback'&&!components.reducedMotion?conversationFeedbackStyle(motion.feedback):undefined} onClick={event=>{if(!enabled)return;const trigger=event.currentTarget,source=event.detail===0?'keyboard':'pointer',exitMs=Math.max(0,...view.messages.map((m,i)=>refs[i]?.nodeId===view.node!.id?resolveConversationMotion(c.motion,m.motion).exit:{effect:'none',durationMs:0}).filter(e=>e.effect!=='none').map(e=>e.durationMs),...view.node!.replies.filter((r,i)=>playback.now>=conversationReplyAt(playback.plan.end,i,resolveConversationMotion(c.motion,r.motion).reply)).map(r=>resolveConversationMotion(c.motion,r.motion).exit).filter(e=>e.effect!=='none').map(e=>e.durationMs));response.start(reply.id,motion.feedback.effect==='none'?0:motion.feedback.durationMs,exitMs,done=>{const current=latest.current;if(current.disabled||!current.onVariableAction||current.variableActionEnabled?.(option.component)===false){done();return;}sent.current=true;current.onVariableAction(option.component,trigger,source,()=>{if(context?.origin)onPerformanceEvent?.({kind:'reply',...context.origin,entryId,nodeId:view.node!.id,replyId:reply.id},reply.nextNodeId
       ? '继续会话 · '+(context.item.conversation?.nodes.find(node=>node.id===reply.nextNodeId)?.name??'下一段')
       : '本次会话结束');setFresh(false);done();});});}}>{inline?'发送回复':reply.label}</button>{!option.enabled&&<small>{option.reason}</small>}</div>;})}</>}</div>}
 {response.pending&&<div className='player-conversation-response-status' role='status'><span>{response.pending.phase==='feedback'?'正在回应选择…':response.pending.phase==='exit'?'正在切换会话…':'正在发送回复…'}</span>{response.pending.phase!=='submitting'&&<button type='button' onClick={response.finish}>立即完成回复</button>}</div>}
 </section>;
}
