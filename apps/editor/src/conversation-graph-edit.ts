import {applyWebLayoutVariableActions,contactKnown,conversationReplyComponent,conversationUnlocked,conversationView,isCustomConversation,readWebPlayerAppearance,webLayoutVariableValues,type CanonicalProject,type ConversationGraphPosition,type ConversationNode,type CustomConversation,type CustomItemOrigin,type WebLayoutVariableValues} from '@world-studio/project-domain';
import {conversationCandidate} from './conversation-library-preview';

export interface ConversationStep {readonly nodeId:string;readonly replyId:string;}
const nextId=(prefix:string,ids:readonly string[])=>{let n=1;while(ids.includes(`${prefix}_${n}`))n++;return `${prefix}_${n}`;};
function checked(c:CustomConversation):CustomConversation {if(!isCustomConversation(c))throw Error('检查段落、消息和回复：连接不能形成循环，也不能引用已移除的段落。');return c;}
export function conversationRoute(c:CustomConversation,targetId:string):readonly ConversationStep[]|null {
 const queue:{id:string;path:readonly ConversationStep[]}[]=[{id:c.startNodeId,path:[]}],seen=new Set<string>();
 for(let i=0;i<queue.length;i++){const row=queue[i]!;if(row.id===targetId)return row.path;if(seen.has(row.id))continue;seen.add(row.id);const node=c.nodes.find(n=>n.id===row.id);for(const reply of node?.replies??[])if(reply.nextNodeId)queue.push({id:reply.nextNodeId,path:[...row.path,{nodeId:row.id,replyId:reply.id}]});}return null;
}
export function conversationRouteEnd(c:CustomConversation,path:readonly ConversationStep[]):string|null {let id=c.startNodeId;for(const step of path){if(step.nodeId!==id)return null;const reply=c.nodes.find(n=>n.id===id)?.replies.find(r=>r.id===step.replyId);if(!reply)return null;id=reply.nextNodeId;}return id;}
export function conversationGraph(c:CustomConversation) {
 const remaining=new Set(c.nodes.map(n=>n.id)),levels=new Map(c.nodes.map(n=>[n.id,0]));
 while(remaining.size){const ready=c.nodes.filter(n=>remaining.has(n.id)&&!c.nodes.some(source=>remaining.has(source.id)&&source.replies.some(r=>r.nextNodeId===n.id)));if(!ready.length)break;for(const n of ready){remaining.delete(n.id);for(const reply of n.replies)if(reply.nextNodeId)levels.set(reply.nextNodeId,Math.max(levels.get(reply.nextNodeId)??0,(levels.get(n.id)??0)+1));}}
 const columns=new Map<number,number>(),boxes=c.nodes.map(node=>{const level=levels.get(node.id)??0,top=columns.get(level)??36,height=152+Math.max(1,node.replies.length)*54;columns.set(level,top+height+38);return {node,x:node.graphPosition?.x??36+level*326,y:node.graphPosition?.y??top,width:268,height,reachable:conversationRoute(c,node.id)!==null};});
 return {boxes,width:Math.max(600,...boxes.map(b=>b.x+b.width+46)),height:Math.max(340,...boxes.map(b=>b.y+b.height+36))};
}
export function connectConversationReply(c:CustomConversation,nodeId:string,replyId:string,target:string):CustomConversation {
 const source=c.nodes.find(n=>n.id===nodeId);if(!source?.replies.some(r=>r.id===replyId))throw Error('请选择有效的来源回复。');return checked({...c,nodes:c.nodes.map(n=>n===source?{...n,replies:n.replies.map(r=>r.id===replyId?{...r,nextNodeId:target}:r)}:n)});
}
export function insertConversationNode(c:CustomConversation,nodeId:string,replyId?:string) {
 const source=c.nodes.find(n=>n.id===nodeId);if(!source)throw Error('请选择来源段落。');if(c.nodes.length>=32)throw Error('每个会话最多32个段落。');if(!replyId&&source.replies.length>=4)throw Error('每段最多4条回复。');const prior=replyId?source.replies.find(r=>r.id===replyId):undefined;if(replyId&&!prior)throw Error('来源回复已不存在。');
 const id=nextId('chat',c.nodes.map(n=>n.id)),replyKey=prior?.id??nextId('reply',source.replies.map(r=>r.id));let name=`${source.name} · 后续`.slice(0,60),suffix=2;while(c.nodes.some(n=>n.name===name))name=`${source.name.slice(0,48)} · 后续${suffix++}`;
 const created:ConversationNode={id,name,messages:[{id:'message_1',side:'contact',text:'接着这条路线，写下新的消息。'}],replies:prior?.nextNodeId?[{id:'reply_1',label:'继续',when:null,effects:[],nextNodeId:prior.nextNodeId,unavailableText:'暂时不能继续。'}]:[]};
 return {nodeId:id,conversation:checked({...c,nodes:[...c.nodes.map(n=>n===source?{...n,replies:prior?n.replies.map(r=>r===prior?{...r,nextNodeId:id}:r):[...n.replies,{id:replyKey,label:'新的回复',when:null,effects:[],nextNodeId:id,unavailableText:'还不能选择这条回复。'}]}:n),created]})};
}
export function duplicateConversationBranch(c:CustomConversation,nodeId:string) {
 const ids=new Set<string>(),queue=[nodeId];for(let i=0;i<queue.length;i++){const id=queue[i]!;if(ids.has(id))continue;const node=c.nodes.find(n=>n.id===id);if(!node)throw Error('来源段落缺失。');ids.add(id);queue.push(...node.replies.map(r=>r.nextNodeId).filter(Boolean));}
 const result=duplicateConversationNodes(c,[...ids],'keep');return {nodeId:result.mapping[nodeId]!,conversation:result.conversation};
}
export function removeConversationNode(c:CustomConversation,nodeId:string,target=''):CustomConversation {
 if(nodeId===c.startNodeId)throw Error('先选择其他开始段落，再移除此段。');if(!c.nodes.some(n=>n.id===nodeId)||target===nodeId)throw Error('请选择有效的移除与改接目标。');return checked({...c,nodes:c.nodes.filter(n=>n.id!==nodeId).map(n=>({...n,replies:n.replies.map(r=>r.nextNodeId===nodeId?{...r,nextNodeId:target}:r)}))});
}

function chosenNodes(c:CustomConversation,ids:readonly string[]):readonly ConversationNode[] {
 if(!ids.length||new Set(ids).size!==ids.length||ids.some(id=>!c.nodes.some(n=>n.id===id)))throw Error('请选择仍然存在且不重复的段落。');return c.nodes.filter(n=>ids.includes(n.id));
}
export function conversationConnectionTargets(c:CustomConversation,nodeId:string,replyId:string) {
 return c.nodes.map(n=>{try{connectConversationReply(c,nodeId,replyId,n.id);return {id:n.id,allowed:true,reason:'可连接'};}catch{return {id:n.id,allowed:false,reason:n.id===nodeId?'不能连接自身':'会形成循环，或当前会话内容尚未有效'};}});
}
export function positionConversationNodes(c:CustomConversation,positions:Readonly<Record<string,ConversationGraphPosition>>) {
 chosenNodes(c,Object.keys(positions));return checked({...c,nodes:c.nodes.map(n=>positions[n.id]?{...n,graphPosition:{...positions[n.id]!}}:n)});
}
export function resetConversationPositions(c:CustomConversation,ids:readonly string[]) {
 chosenNodes(c,ids);return checked({...c,nodes:c.nodes.map(n=>{if(!ids.includes(n.id))return n;const {graphPosition:_,...rest}=n;return rest;})});
}
export function alignConversationNodes(c:CustomConversation,ids:readonly string[],mode:'left'|'top'|'horizontal'|'vertical') {
 if(chosenNodes(c,ids).length<2)throw Error('至少选择两个段落再对齐或分布。');const boxes=conversationGraph(c).boxes.filter(b=>ids.includes(b.node.id)),positions:Record<string,ConversationGraphPosition>={};
 if(mode==='left'||mode==='top'){const value=Math.min(...boxes.map(b=>mode==='left'?b.x:b.y));for(const b of boxes)positions[b.node.id]={x:mode==='left'?value:b.x,y:mode==='top'?value:b.y};}
 else {const horizontal=mode==='horizontal',sorted=[...boxes].sort((a,b)=>(horizontal?a.x-b.x:a.y-b.y)||c.nodes.indexOf(a.node)-c.nodes.indexOf(b.node)),first=sorted[0]!,last=sorted.at(-1)!,start=horizontal?first.x:first.y,end=horizontal?last.x+last.width:last.y+last.height,total=sorted.reduce((sum,b)=>sum+(horizontal?b.width:b.height),0),gap=Math.max(24,(end-start-total)/(sorted.length-1));let at=start;for(const b of sorted){positions[b.node.id]={x:horizontal?Math.round(at):b.x,y:horizontal?b.y:Math.round(at)};at+=(horizontal?b.width:b.height)+gap;}}
 return positionConversationNodes(c,positions);
}
export function duplicateConversationNodes(c:CustomConversation,ids:readonly string[],external:'keep'|'end'='keep') {
 const nodes=chosenNodes(c,ids);if(c.nodes.length+nodes.length>32)throw Error('复制后超过32个段落，请减少选择。');if(!['keep','end'].includes(external))throw Error('请选择有效的外部连接方式。');const allocated=c.nodes.map(n=>n.id),mapping:Record<string,string>={},names=c.nodes.map(n=>n.name),graph=conversationGraph(c),boxes=graph.boxes.filter(b=>ids.includes(b.node.id)),minX=Math.min(...boxes.map(b=>b.x)),minY=Math.min(...boxes.map(b=>b.y)),maxX=Math.max(...graph.boxes.map(b=>b.x+b.width)),offset=maxX+72-minX;
 for(const n of nodes){const id=nextId('chat',allocated);allocated.push(id);mapping[n.id]=id;}
 const copies=nodes.map(n=>{let name=`${n.name.slice(0,54)} · 副本`,suffix=2;while(names.includes(name))name=`${n.name.slice(0,50)} · 副本${suffix++}`;names.push(name);const box=boxes.find(b=>b.node.id===n.id)!;return {...structuredClone(n),id:mapping[n.id]!,name,graphPosition:{x:Math.min(16000,box.x+offset),y:Math.min(16000,box.y-minY+36)},replies:n.replies.map(r=>({...structuredClone(r),nextNodeId:mapping[r.nextNodeId]??(external==='keep'?r.nextNodeId:'')}))};});
 return {conversation:checked({...c,nodes:[...c.nodes,...copies]}),mapping,ids:copies.map(n=>n.id)};
}
export function removeConversationNodes(c:CustomConversation,ids:readonly string[],target:string) {
 chosenNodes(c,ids);if(ids.includes(c.startNodeId))throw Error('所选包含会话开始，请先另设开始段落。');if(ids.includes(target)||target&&!c.nodes.some(n=>n.id===target))throw Error('请选择所选段落以外的有效改接目标。');return checked({...c,nodes:c.nodes.filter(n=>!ids.includes(n.id)).map(n=>({...n,replies:n.replies.map(r=>ids.includes(r.nextNodeId)?{...r,nextNodeId:target}:r)}))});
}
/** A fragment has one explicit entry; external exits are deliberately closed. */
export function conversationSelectionFragment(c:CustomConversation,ids:readonly string[],entryId:string) {
 const nodes=chosenNodes(c,ids);if(!ids.includes(entryId))throw Error('片段入口必须在所选段落中。');const selection=checked({...c,startNodeId:entryId,nodes:nodes.map(n=>({...n,replies:n.replies.map(r=>({...r,nextNodeId:ids.includes(r.nextNodeId)?r.nextNodeId:''}))}))});if(nodes.some(n=>conversationRoute(selection,n.id)===null))throw Error('所选内容无法从同一入口到达。请补选中间段落，或分成多份片段。');return selection;
}
/** Keep an adopted fragment's relative arrangement while placing it beside existing content. */
export function placeConversationFragmentNodes(before:CustomConversation,next:CustomConversation) {
 const added=next.nodes.filter(n=>!before.nodes.some(old=>old.id===n.id));if(!added.some(n=>n.graphPosition))return next;const boxes=conversationGraph(next).boxes.filter(b=>added.some(n=>n.id===b.node.id)),prior=conversationGraph(before).boxes,left=Math.min(...boxes.map(b=>b.x)),top=Math.min(...boxes.map(b=>b.y)),offset=Math.max(...prior.map(b=>b.x+b.width))+72;
 return positionConversationNodes(next,Object.fromEntries(boxes.map(b=>[b.node.id,{x:Math.min(16000,Math.round(offset+b.x-left)),y:Math.min(16000,Math.round(36+b.y-top))}])));
}
export function conversationRouteCandidate(project:CanonicalProject,origin:CustomItemOrigin,c:CustomConversation,path:readonly ConversationStep[],overrides:WebLayoutVariableValues={}) {
 checked(c);if(conversationRouteEnd(c,path)===null)throw Error('路线已改变，请重新选择。');const result=conversationCandidate(project,{origin,conversation:c}),item=readWebPlayerAppearance(result.project)!.skin!.layout!.pages!.find(p=>p.id===origin.pageId)!.lists!.find(l=>l.id===origin.listId)!.items.find(i=>i.button.id===origin.itemId)!;let values=webLayoutVariableValues(project.variables.variables,{...webLayoutVariableValues(project.variables.variables),...overrides});values={...values,[c.stateVariableId]:''};
 if(!contactKnown(item,values))throw Error(item.contact!.unknownText);if(!conversationUnlocked(item,values))throw Error(c.unlock!.lockedText);
 for(const step of path){const view=conversationView(c,values),node=view.node,reply=node?.replies.find(r=>r.id===step.replyId);if(node?.id!==step.nodeId||!reply)throw Error('路线与当前会话不匹配。');const action=conversationReplyComponent(item,reply,values,project.variables.variables);if(!action.enabled)throw Error(`${node.name} · ${reply.label}：${action.reason}`);const applied=applyWebLayoutVariableActions(action.component.interaction!,project.variables.variables,values);if(!applied.ok)throw Error(applied.message);values={...applied.values};}
 return {...result,project:{...result.project,variables:{...result.project.variables,variables:result.project.variables.variables.map(v=>Object.hasOwn(values,String(v.id))?{...v,defaultValue:values[String(v.id)]!}:v)}},values};
}
