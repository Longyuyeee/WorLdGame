import type {CustomConversation} from '@world-studio/project-domain';
export interface ReadingEventReplyStep {readonly nodeId:string;readonly replyId:string;}
export interface ReadingEventReplyRoute {readonly id:string;readonly steps:readonly ReadingEventReplyStep[];readonly label:string;}
export function readingEventReplyRouteEnd(c:CustomConversation,path:readonly ReadingEventReplyStep[]):string|null{
 if(path.length>32)return null;let id=c.startNodeId;const visited=new Set<string>();
 for(const step of path){if(step.nodeId!==id||visited.has(id))return null;visited.add(id);const reply=c.nodes.find(n=>n.id===id)?.replies.find(r=>r.id===step.replyId);if(!reply?.nextNodeId)return null;id=reply.nextNodeId;}return c.nodes.some(n=>n.id===id)?id:null;
}
export function readingEventReplyRoute(c:CustomConversation,steps:readonly ReadingEventReplyStep[],index:number):ReadingEventReplyRoute{
 return {id:JSON.stringify(steps),steps,label:steps.length?`路线${index+1} · ${steps.length}次回复 · ${steps.map(s=>c.nodes.find(n=>n.id===s.nodeId)?.replies.find(r=>r.id===s.replyId)?.label.slice(0,24)??'已移除回复').join(' → ').slice(0,220)}`:'直接从会话开始'};
}
/** Bounded route enumeration through a finite authored graph. No conditions are bypassed. */
export function readingEventReplyRoutes(c:CustomConversation,targetId:string,limit=32){
 const max=Math.max(1,Math.min(32,limit)),rows:ReadingEventReplyRoute[]=[],reachable=new Map<string,boolean>();let truncated=false;
 const reaches=(id:string,seen=new Set<string>()):boolean=>{if(id===targetId)return true;if(seen.has(id))return false;if(reachable.has(id))return reachable.get(id)!;const next=new Set([...seen,id]),yes=!!c.nodes.find(n=>n.id===id)?.replies.some(r=>r.nextNodeId&&reaches(r.nextNodeId,next));reachable.set(id,yes);return yes;};
 const walk=(id:string,path:readonly ReadingEventReplyStep[],seen:ReadonlySet<string>)=>{if(truncated||seen.has(id)||!reaches(id))return;if(id===targetId){if(rows.length===max){truncated=true;return;}rows.push(readingEventReplyRoute(c,path,rows.length));return;}const next=new Set([...seen,id]);for(const reply of c.nodes.find(n=>n.id===id)?.replies??[])if(reply.nextNodeId)walk(reply.nextNodeId,[...path,{nodeId:id,replyId:reply.id}],next);};
 if(c.nodes.some(n=>n.id===targetId))walk(c.startNodeId,[],new Set());return {rows,truncated};
}
