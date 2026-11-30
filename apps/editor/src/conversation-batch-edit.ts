import {customConversationProgressIds,applyWebPlayerAppearance,applyConversationStyle,conversationFragmentVariables,isCustomConversation,planConversationFragment,type CanonicalProject,type ConversationFragment,type ConversationFragmentOptions,type CustomConversation,type CustomItemOrigin,type JsonObject,type WebCustomListItem,type WebPlayerAppearance,type WebPlayerSkin} from '@world-studio/project-domain';
import {planConversationStart,conversationPageFor} from './custom-conversation-edit';
import {resolveCompositionVariables,type CompositionVariableDrafts} from './custom-composition-variables';
import {suggestLayoutVariableMapping,type LayoutVariableMapping} from './layout-interaction-reuse';

type Appearance=WebPlayerAppearance&{skin:WebPlayerSkin};
export interface ConversationBatchTarget {readonly key:string;readonly origin:CustomItemOrigin;readonly item:WebCustomListItem;readonly pageName:string;readonly listName:string;}
export const CONVERSATION_BATCH_MODES={keep:'保留会话内容',replace:'替换整份会话',branch:'加入分支',replies:'追加回复及后续',messages:'插入消息',text:'只借回复文案',rules:'只借条件与效果'} as const;
export interface ConversationBatchConfig {
 readonly mode:keyof typeof CONVERSATION_BATCH_MODES;readonly nodeId:string;readonly replyId:string;readonly messageId:string;readonly attach:ConversationFragmentOptions['attach'];readonly position:ConversationFragmentOptions['position'];readonly rules:'map'|'strip';readonly mapping:LayoutVariableMapping;readonly drafts:CompositionVariableDrafts;
 readonly style:'keep'|'preset'|'inherit';readonly styleId:string;readonly styleDevice:'both'|'desktop'|'mobile';readonly styleGroup:'all'|'colors'|'geometry'|'labels';
 readonly unlock:'keep'|'clear'|'affinity';readonly threshold:number;readonly lockedText:string;
}
export interface ConversationBatchSource {readonly fragmentId:string;readonly nodeId:string;readonly messageIds:readonly string[];readonly replyIds:readonly string[];}
export const conversationBatchKey=(origin:CustomItemOrigin)=>`${origin.pageId}/${origin.listId}/${origin.itemId}`;
export function conversationBatchTargets(appearance:Appearance):readonly ConversationBatchTarget[] {return (appearance.skin.layout?.pages??[]).flatMap(p=>(p.lists??[]).flatMap(l=>l.items.filter(i=>i.contact||i.conversation).map(item=>{const origin={pageId:p.id,listId:l.id,itemId:item.button.id};return {key:conversationBatchKey(origin),origin,item,pageName:p.name,listName:l.name};})));}
export function defaultConversationBatchConfig(target:ConversationBatchTarget):ConversationBatchConfig {const c=target.item.conversation,n=c?.nodes.find(n=>n.id===c.startNodeId)??c?.nodes[0];return {mode:c?'keep':'replace',nodeId:n?.id??'',replyId:n?.replies[0]?.id??'',messageId:n?.messages[0]?.id??'',attach:'reply',position:'end',rules:'map',mapping:{},drafts:{},style:'keep',styleId:'',styleDevice:'both',styleGroup:'all',unlock:'keep',threshold:30,lockedText:'关系更熟悉后再来聊天吧。'};}
export function batchFragmentOptions(c:CustomConversation|undefined,fragment:ConversationFragment,source:ConversationBatchSource,config:ConversationBatchConfig):ConversationFragmentOptions {
 const root=fragment.nodes.find(n=>n.id===source.nodeId)??fragment.nodes.find(n=>n.id===fragment.startNodeId)!,node=c?.nodes.find(n=>n.id===config.nodeId)??c?.nodes.find(n=>n.id===c.startNodeId),replies=source.replyIds.filter(id=>root.replies.some(r=>r.id===id));
 return {mode:config.mode==='keep'||config.mode==='replace'?'branch':config.mode,sourceNodeId:root.id,messageIds:source.messageIds.filter(id=>root.messages.some(m=>m.id===id)),replyIds:config.mode==='rules'||config.mode==='text'?replies.slice(0,1):replies,targetNodeId:node?.id??'',targetReplyId:node?.replies.find(r=>r.id===config.replyId)?.id??node?.replies[0]?.id??'',targetMessageId:node?.messages.find(m=>m.id===config.messageId)?.id??node?.messages[0]?.id??'',attach:config.attach,position:config.position,rules:config.rules,mapping:config.mapping};
}
/** Only recognized contact roles are rebound automatically; the author can override every role. */
export function suggestConversationBatchMapping(references:readonly {id:string;name:string;type:'number'|'boolean'|'string'}[],target:ConversationBatchTarget,targets:readonly ConversationBatchTarget[],variables:readonly JsonObject[]):LayoutVariableMapping {
 const progress=new Set(targets.flatMap(t=>customConversationProgressIds(t.item))),usable=variables.filter(v=>!progress.has(String(v.id))),result={...suggestLayoutVariableMapping(references,usable)};
 for(const ref of references){if(ref.type==='number'&&target.item.contact&&targets.some(t=>t.item.contact?.affinityVariableId===ref.id))result[ref.id]=target.item.contact.affinityVariableId;else if(ref.type==='boolean'&&target.item.contact&&targets.some(t=>t.item.contact?.knownVariableId===ref.id))result[ref.id]=target.item.contact.knownVariableId;}
 return result;
}
export function planConversationBatch(project:CanonicalProject,value:Appearance,source:ConversationBatchSource,requests:readonly {key:string;config:ConversationBatchConfig}[]) {
 if(!requests.length)throw Error('先选择要配置的联系人。');if(requests.length>32||new Set(requests.map(r=>r.key)).size!==requests.length)throw Error('一次最多选择32个不同目标。');
 const initialTargets=conversationBatchTargets(value),fragment=value.skin.conversationFragments?.find(f=>f.id===source.fragmentId),initialPageCount=value.skin.layout?.pages?.length??0;
 let appearance=value,variables=project.variables;const created:JsonObject[]=[],results:{target:ConversationBatchTarget;conversation:CustomConversation|undefined;before:number;after:number;focusNodeId:string;changed:boolean;newConversation:boolean;newVariables:number;mode:ConversationBatchConfig['mode'];style:ConversationBatchConfig['style'];unlock:ConversationBatchConfig['unlock'];mapping:readonly {source:string;target:string}[]}[]=[];
 for(const request of requests){const target=conversationBatchTargets(appearance).find(t=>t.key===request.key),config=request.config;if(!target)throw Error('所选联系人已不存在，请重新选择。');
  try{
   const before=target.item.conversation;let conversation=before,focus=before?.startNodeId??'',addedForTarget=0,newConversation=false;
   if(!Object.hasOwn(CONVERSATION_BATCH_MODES,config.mode)||!['keep','preset','inherit'].includes(config.style)||!['keep','clear','affinity'].includes(config.unlock))throw Error('配置选项无效。');
   if(!conversation&&config.mode!=='keep'){
    if(config.mode!=='replace')throw Error('此人还没有会话，请选择“替换整份会话”从片段创建。');
    const pages=appearance.skin.layout?.pages??[];let label=`${target.pageName} · 会话`.slice(0,60),n=2;while(pages.some(p=>p.name===label))label=`${target.pageName.slice(0,46)} · 会话${n++}`;
    const start=planConversationStart({...project,variables},appearance,target.origin,{name:label,theme:'violet'});appearance=start.appearance;variables=start.variables;created.push(start.created);addedForTarget++;newConversation=true;conversation=conversationBatchTargets(appearance).find(t=>t.key===target.key)!.item.conversation!;
   }
   let mappedRoles:readonly {source:string;target:string}[]=[];
   if(config.mode!=='keep'){
    if(!fragment)throw Error('先选择来源会话片段。');const options=batchFragmentOptions(conversation,fragment,source,config),references=conversationFragmentVariables(fragment,options),mapping={...suggestConversationBatchMapping(references,target,initialTargets,variables.variables),...config.mapping},resolved=resolveCompositionVariables(references,variables.variables,mapping,config.drafts),progress=new Set(conversationBatchTargets(appearance).flatMap(t=>customConversationProgressIds(t.item)));
    if(references.some(r=>progress.has(mapping[r.id]??'')))throw Error('来源规则不能对应到任何联系人的会话进度变量。');
    const plan=planConversationFragment(conversation!,fragment,{...options,...(config.mode==='replace'?{targetNodeId:conversation!.startNodeId,attach:'start' as const,replace:true}:{}),mapping},resolved.variables);conversation=plan.conversation;focus=plan.focusNodeId;variables={...variables,variables:resolved.variables};created.push(...resolved.created);addedForTarget+=resolved.created.length;
    mappedRoles=references.map(r=>({source:r.name,target:String(variables.variables.find(v=>v.id===mapping[r.id])?.name??mapping[r.id])}));
   }
   if(!conversation&&(config.style!=='keep'||config.unlock!=='keep'))throw Error('此人还没有会话，请先选择片段创建内容。');
   if(conversation){
    if(config.style==='preset'){
     const preset=appearance.skin.conversationStyles?.find(s=>s.id===config.styleId);if(!preset)throw Error('请选择仍存在的聊天样式。');const page=conversationPageFor(appearance.skin.layout?.pages??[],target.item),shared=page?.detailBindings?.conversation,effective=conversation.appearance??(shared?{style:shared.style,...(shared.mobileStyle?{mobileStyle:shared.mobileStyle}:{})}:undefined);if(!effective)throw Error('共用会话页缺失，无法确定保留的样式。');conversation={...conversation,appearance:applyConversationStyle(effective,preset,config.styleDevice,config.styleGroup)};
    }else if(config.style==='inherit'){const {appearance:_,...rest}=conversation;conversation=rest;}
    if(config.unlock==='affinity'){
     const contact=target.item.contact;if(!contact||!variables.variables.some(v=>v.id===contact.affinityVariableId&&v.type==='number'))throw Error('此人没有有效的好感变量，请先配置联系人。');if(!Number.isSafeInteger(config.threshold)||config.threshold<contact.min||config.threshold>contact.max)throw Error('解锁门槛需在此人的好感上下限内。');if(!config.lockedText.trim()||config.lockedText.length>160)throw Error('请填写不超过160字的解锁提示。');conversation={...conversation,unlock:{when:{match:'all',rules:[{variableId:contact.affinityVariableId,operator:'gte',value:config.threshold}]},lockedText:config.lockedText.trim()}};
    }else if(config.unlock==='clear'){const {unlock:_,...rest}=conversation;conversation=rest;}
    if(!isCustomConversation(conversation))throw Error('采用后的会话、样式或解锁条件无效。');
    appearance={...appearance,skin:{...appearance.skin,layout:{...appearance.skin.layout!,pages:appearance.skin.layout!.pages!.map(p=>p.id===target.origin.pageId?{...p,lists:p.lists!.map(l=>l.id===target.origin.listId?{...l,items:l.items.map(i=>i.button.id===target.origin.itemId?{...i,conversation:conversation!}:i)}:l)}:p)}}};
   }
   results.push({target,conversation,before:before?.nodes.length??0,after:conversation?.nodes.length??0,focusNodeId:focus,changed:JSON.stringify(before)!==JSON.stringify(conversation),newConversation,newVariables:addedForTarget,mode:config.mode,style:config.style,unlock:config.unlock,mapping:mappedRoles});
  }catch(e){throw Error(`“${target.item.button.text}”：${(e as Error).message}`);}
 }
 const previewProject=applyWebPlayerAppearance({...project,variables},appearance);
 return {appearance,variables,created,results,previewProject,changedCount:results.filter(r=>r.changed).length,newPages:(appearance.skin.layout?.pages?.length??0)-initialPageCount};
}
