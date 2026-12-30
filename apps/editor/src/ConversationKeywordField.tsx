import {conversationKeywords, type ConversationNode, type ConversationReply} from '@world-studio/project-domain';

export function ConversationKeywordField({node,reply,onChange}:{
 node:ConversationNode; reply:ConversationReply; onChange:(value:ConversationReply)=>void;
}) {
 const match = conversationKeywords(node).find(span=>span.reply.id===reply.id);
 const message = match && node.messages.find(row=>row.id===match.messageId);
 function change(word:string) {
  const {keyword,keywordColor,...rest}=reply;
  onChange(word ? {...reply,keyword:word} : rest);
 }
 return <details open={reply.keyword ? true : undefined}>
  <summary>从来信正文选择关键词</summary>
  <label>回复关键词<input maxLength={60} value={reply.keyword??''} onChange={e=>change(e.target.value)} onBlur={e=>{if(e.target.value!==e.target.value.trim())change(e.target.value.trim());}}/></label>
  {reply.keyword&&<label>关键词颜色<input type="color" value={reply.keywordColor??'#126795'} onChange={e=>onChange({...reply,keywordColor:e.target.value})}/></label>}
  <small>{message ? '已绑定来信：'+message.text : reply.keyword ? '当前来信没有可用的匹配位置，玩家会看到普通回复按钮。' : '输入对方消息里的词。玩家点词查看回信，发送后进入这条分支。'}</small>
 </details>;
}
