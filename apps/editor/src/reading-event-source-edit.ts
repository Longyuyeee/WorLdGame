import {
  applyWebLayoutVariableActions, contactActionAvailability, contactActionComponent, conversationReplyComponent, conversationView,
  inventoryActionAvailability, inventoryActionInteraction, planWebLayoutInteraction, resolveConversationSet, resolveWebLayoutConditions,
  WEB_LAYOUT_ACTION_LABELS,
  sameReadingEventSource, webLayoutConditionVariableIds, webLayoutVariableActionIds,
  type CanonicalProject, type CustomConversation, type WebCustomListItem, type WebLayoutComponent, type WebLayoutVariableValues,
  type WebPlayerSkin, type WebReadingEventSource,
} from '@world-studio/project-domain';
import {readingEventReplyRouteEnd,type ReadingEventReplyStep} from './reading-event-reply-routes';

export interface ReadingEventSourceRow {
  readonly source:WebReadingEventSource;
  readonly label:string;
  readonly path:string;
  readonly item?:WebCustomListItem;
  readonly button?:WebLayoutComponent;
  readonly conversation?:CustomConversation;
  readonly entryName?:string;
  readonly nodeName?:string;
}
export function readingEventSources(skin:WebPlayerSkin):readonly ReadingEventSourceRow[]{
  const layout=skin.layout, pages=layout?.pages??[];
  const buttons=[
    ...(layout?.reading.enabled?[{id:'reading',name:'阅读界面',components:layout.reading.components,bound:[]}]:[]),
    ...pages.filter(page=>page.layout.enabled).map(page=>({
      id:page.id,name:page.name,components:page.layout.components,
      bound:(page.detailBindings?.actions??[]).map(action=>action.componentId),
    })),
  ].flatMap(page=>page.components.filter(button=>button.kind==='button'&&!page.bound.includes(button.id)).map(button=>({
    source:{kind:'button' as const,pageId:page.id,componentId:button.id},label:button.text,path:page.name,button,
  })));
  return [...buttons,...pages.flatMap(page=>(page.lists??[]).flatMap(list=>list.items.flatMap(item=>{
    const origin={pageId:page.id,listId:list.id,itemId:item.button.id},path=[page.name,list.name,item.button.text].join(' › ');
    const operations:ReadingEventSourceRow[]=[
      ...(item.contact?.actions??[]).map(action=>({source:{kind:'contact' as const,...origin,actionId:action.id},label:[item.button.text,action.label].join(' · '),path,item})),
      ...(item.inventory?.actions??[]).map(action=>({source:{kind:'inventory' as const,...origin,actionId:action.id},label:action.label,path,item})),
    ];
    const conversations=[...(item.conversation?[{id:'$base',name:item.conversationSet?.base.name??'日常聊天',conversation:item.conversation}]:[]),...(item.conversationSet?.variants??[])];
    return [...operations,...conversations.flatMap(entry=>entry.conversation.nodes.flatMap(node=>node.replies.map(reply=>({
      source:{kind:'reply' as const,...origin,entryId:entry.id,nodeId:node.id,replyId:reply.id},
      label:[item.button.text,entry.name,node.name,reply.label].join(' · '),path,item,conversation:entry.conversation,entryName:entry.name,nodeName:node.name,
    }))))];
  })))];
}
export function findReadingEventSource(skin:WebPlayerSkin,source:WebReadingEventSource){
  return readingEventSources(skin).find(row=>sameReadingEventSource(row.source,source));
}
export function readingEventSourceVariableIds(row:ReadingEventSourceRow|undefined):readonly string[]{
  if(!row)return [];
  const {item,source,conversation:c,button}=row;
  if(button)return [...new Set([...webLayoutConditionVariableIds(button.conditions),...webLayoutVariableActionIds(button.interaction)])];
  if(!item)return [];
  const action=source.kind==='contact'?item.contact?.actions.find(a=>a.id===source.actionId)
    :source.kind==='inventory'?item.inventory?.actions.find(a=>a.id===source.actionId):undefined;
  return [...new Set([item.contact?.knownVariableId,item.contact?.affinityVariableId,item.inventory?.quantityVariableId,c?.stateVariableId,
    ...(action?.effects??[]).map(o=>o.variableId),...(action?.when?.rules??[]).map(r=>r.variableId),...(c?.unlock?.when.rules??[]).map(r=>r.variableId),
    ...(c?.nodes??[]).flatMap(n=>n.replies.flatMap(r=>[...r.effects.map(o=>o.variableId),...(r.when?.rules??[]).map(v=>v.variableId)])),
    ...(item.conversationSet?.variants??[]).flatMap(v=>v.when.rules.map(r=>r.variableId))].filter((v):v is string=>!!v))];
}
export function simulateReadingEventSource(project:CanonicalProject,skin:WebPlayerSkin,source:WebReadingEventSource,values:WebLayoutVariableValues){
  const row=findReadingEventSource(skin,source);if(!row)throw Error('来源已移除，请重新选择当前对象。');
  const variables=project.variables.variables;
  const changes=(after:WebLayoutVariableValues,destination:string)=>({
    values:after,destination,changes:Object.entries(after).filter(([id,value])=>value!==values[id]).map(([id,value])=>({
      id,name:String(variables.find(variable=>variable.id===id)?.name??id),before:values[id],after:value,
    })),
  });
  if(source.kind==='button' && row.button){
    const button=row.button,condition=resolveWebLayoutConditions(button.conditions,values);
    if(button.hidden||!condition.visible||!condition.enabled)throw Error('当前值下此按钮隐藏或禁用，请调整测试值。');
    const plan=button.interaction&&planWebLayoutInteraction(button.interaction,variables,values);
    if(plan&&!plan.ok)throw Error(plan.message);
    if(plan&&!plan.sequence.operations.length&&plan.sequence.then==='none')throw Error('当前分支只停留原处，没有执行可触发演出的动作。');
    const navigation=button.navigation,target=navigation?.kind==='page'?navigation.pageId:undefined;
    if(target&&(!plan||plan.sequence.then==='action')&&!skin.layout?.pages?.some(p=>p.id===target&&p.layout.enabled))throw Error('目标页面当前不可打开。');
    const destination=plan&&plan.sequence.then==='none'?'停留原处'
      :target?skin.layout?.pages?.find(p=>p.id===target)?.name??'目标页面'
      :navigation?.kind==='back'?'返回上一页':button.action==='resume'?'停留原处':WEB_LAYOUT_ACTION_LABELS[button.action];
    return changes(plan?plan.values:values,destination);
  }
  const item=row.item;if(!item)throw Error('来源操作已移除，请重新选择。');
  let interaction,destination='停留在详情页';
  if(source.kind==='contact'){
    const action=item.contact!.actions.find(a=>a.id===source.actionId)!,available=contactActionAvailability(item,action,values,variables);
    if(!available.enabled)throw Error(available.reason);
    interaction=contactActionComponent(item,action,item.button,values).interaction;
  }else if(source.kind==='inventory'){
    const action=item.inventory!.actions.find(a=>a.id===source.actionId)!,available=inventoryActionAvailability(item,action,values,variables);
    if(!available.enabled)throw Error(available.reason);
    interaction=inventoryActionInteraction(item,action);
  }else if(source.kind==='reply'){
    const thread={...item,conversation:row.conversation!},view=conversationView(thread.conversation,values);
    if(!view.path.length&&!resolveConversationSet(item,values).entries.some(e=>e.id===source.entryId))throw Error('当前测试值下，此话题尚未开放，请先调整话题条件。');
    if(view.node?.id!==source.nodeId)throw Error('当前测试进度尚未到这段回复；先“走到来源段落”，或在真实会话中沿路线试玩。');
    const reply=view.node.replies.find(r=>r.id===source.replyId)!,option=conversationReplyComponent(thread,reply,values,variables);
    if(!option.enabled)throw Error(option.reason);
    destination=reply.nextNodeId?'继续会话 · '+(thread.conversation.nodes.find(node=>node.id===reply.nextNodeId)?.name??'下一段'):'本次会话结束';
    interaction=option.component.interaction;
  }
  if(!interaction)throw Error('来源动作没有可用的运行配置。');
  const result=applyWebLayoutVariableActions(interaction,variables,values);if(!result.ok)throw Error(result.message);
  return changes(result.values,destination);
}

/** Explicit author-only rehearsal of a real branch path; never writes project defaults. */
export function prepareReadingEventReply(project:CanonicalProject,skin:WebPlayerSkin,source:WebReadingEventSource,values:WebLayoutVariableValues,chosen?:readonly ReadingEventReplyStep[]){
 const row=findReadingEventSource(skin,source);if(!row||source.kind!=='reply'||!row.conversation)throw Error('先选择一条实际会话回复。');
 const c=row.conversation,queue=[{nodeId:c.startNodeId,path:[] as string[]}],visited=new Set<string>();let path:readonly string[]|undefined;
 if(chosen){if(readingEventReplyRouteEnd(c,chosen)!==source.nodeId)throw Error('所选来路已改变或不通往这条回复，请重新选择。');path=chosen.map(s=>s.replyId);}
 while(!path&&queue.length){const next=queue.shift()!;if(visited.has(next.nodeId))continue;visited.add(next.nodeId);if(next.nodeId===source.nodeId){path=next.path;break;}for(const r of c.nodes.find(n=>n.id===next.nodeId)?.replies??[])if(r.nextNodeId)queue.push({nodeId:r.nextNodeId,path:[...next.path,r.id]});}
 if(!path)throw Error('这段回复无法从会话起点到达，请先连接分支。');
 let next={...values,[c.stateVariableId]:''} as WebLayoutVariableValues;
 for(const replyId of path){const node=conversationView(c,next).node!,reply=node.replies.find(r=>r.id===replyId);try{next=simulateReadingEventSource(project,skin,{...source,nodeId:node.id,replyId},next).values;}catch(e){throw Error(`${node.name} · ${reply?.label??'回复'}：${(e as Error).message}`);}}
 return next;
}
