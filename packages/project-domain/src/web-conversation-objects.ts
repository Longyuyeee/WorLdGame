import type {CustomConversation} from './web-custom-conversations';

export interface ConversationObjectRef {readonly nodeId:string;readonly kind:'message'|'reply';readonly id:string;}
export const conversationObjectKey=(ref:ConversationObjectRef):string=>`${ref.nodeId}:${ref.kind}:${ref.id}`;
export function conversationObjectRefs(c:CustomConversation):readonly ConversationObjectRef[] {
 return c.nodes.flatMap(node=>[...node.messages.map(message=>({nodeId:node.id,kind:'message' as const,id:message.id})),...node.replies.map(reply=>({nodeId:node.id,kind:'reply' as const,id:reply.id}))]);
}
/** Parallel to conversationView.messages, including a sent reply's authored origin. */
export function conversationDisplayRefs(c:CustomConversation,path:readonly string[]):readonly ConversationObjectRef[] {
 let node=c.nodes.find(n=>n.id===c.startNodeId);const result:ConversationObjectRef[]=[];
 const append=()=>{if(node)result.push(...node.messages.map(m=>({nodeId:node!.id,kind:'message' as const,id:m.id})));};append();
 for(const id of path){const reply=node?.replies.find(r=>r.id===id);if(!node||!reply)break;result.push({nodeId:node.id,kind:'reply',id:reply.id});node=c.nodes.find(n=>n.id===reply.nextNodeId);append();}return result;
}
