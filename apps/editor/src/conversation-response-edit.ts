import {applyWebPlayerAppearance,readWebPlayerAppearance,type CanonicalProject,type CustomConversation,type CustomItemOrigin,type JsonObject,type WebPlayerSkin,type WebReadingEvent} from '@world-studio/project-domain';
import {conversationSetItem,withConversationEntry,withConversationSetItem} from './conversation-set-edit';
import {findReadingEventSource} from './reading-event-source-edit';

/** Materialize only this entry's unsaved content, preserving the real topic identity. */
export function conversationResponseProject(project:CanonicalProject,origin:CustomItemOrigin,entryId:string,conversation:CustomConversation,created:readonly JsonObject[]=[],skin:Partial<Pick<WebPlayerSkin,'readingEvents'|'conversationFragments'>>={}){
 const appearance=readWebPlayerAppearance(project);if(!appearance?.skin)throw Error('请先打开带有会话页面的工程。');
 const value={...appearance,skin:{...appearance.skin,...skin}},item=conversationSetItem(value,origin);if(!item)throw Error('来源条目已不存在，请重新打开。');
 if(new Set(created.map(v=>v.id)).size!==created.length||created.some(v=>project.variables.variables.some(old=>old.id===v.id)))throw Error('草稿新变量编号重复，请重新打开。');
 return applyWebPlayerAppearance({...project,variables:{...project.variables,variables:[...project.variables.variables,...created]}},withConversationSetItem(value,origin,withConversationEntry(item,entryId,conversation)));
}
export function conversationResponseRules(rules:readonly WebReadingEvent[],origin:CustomItemOrigin,entryId?:string,nodeId?:string,replyId?:string){
 return rules.filter(r=>r.event?.kind==='reply'&&r.event.pageId===origin.pageId&&r.event.listId===origin.listId&&r.event.itemId===origin.itemId&&(entryId===undefined||r.event.entryId===entryId)&&(nodeId===undefined||r.event.nodeId===nodeId)&&(replyId===undefined||r.event.replyId===replyId));
}
export function missingConversationResponses(project:CanonicalProject,origin:CustomItemOrigin,entryId?:string){const skin=readWebPlayerAppearance(project)?.skin;return skin?conversationResponseRules(skin.readingEvents??[],origin,entryId).filter(r=>r.event&&!findReadingEventSource(skin,r.event)):[];}
