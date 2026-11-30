import type {JsonObject} from './types';
import type {WebCustomListItem} from './web-custom-page-lists';
import {isCustomConversation,type CustomConversation} from './web-custom-conversations';
import {evaluateWebLayoutCondition,isWebLayoutConditionGroup,type WebLayoutConditionGroup,type WebLayoutVariableValues} from './web-layout-component-conditions';

export interface ConversationEntryOptions extends JsonObject {readonly name:string;readonly progress:'resume'|'restart';readonly allowRestart:boolean;readonly restartLabel:string;}
export interface ConversationVariant extends ConversationEntryOptions {readonly id:string;readonly enabled:boolean;readonly when:WebLayoutConditionGroup;readonly conversation:CustomConversation;}
export interface CustomConversationSet extends JsonObject {
 readonly base:ConversationEntryOptions;readonly mode:'automatic'|'topics';readonly fallback:'base'|'none';readonly showName:boolean;
 readonly menuTitle:string;readonly backLabel:string;readonly unavailableText:string;readonly variants:readonly ConversationVariant[];
}
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const keys=(v:object,names:readonly string[])=>Object.keys(v).sort().join(',')===[...names].sort().join(',');
const text=(v:unknown,max:number):v is string=>typeof v==='string'&&!!v.trim()&&v===v.trim()&&v.length<=max;
export function isConversationEntryOptions(v:unknown):v is ConversationEntryOptions{return object(v)&&text(v.name,48)&&['resume','restart'].includes(String(v.progress))&&typeof v.allowRestart==='boolean'&&text(v.restartLabel,40);}
export const defaultConversationEntry=(name='日常聊天'):ConversationEntryOptions=>({name,progress:'resume',allowRestart:false,restartLabel:'重新开始这段聊天'});
export const defaultCustomConversationSet=():CustomConversationSet=>({base:defaultConversationEntry(),mode:'automatic',fallback:'base',showName:false,menuTitle:'想聊些什么？',backLabel:'返回话题',unavailableText:'现在还没有可以开始的聊天。',variants:[]});
export function customItemConversations(item:Pick<WebCustomListItem,'conversation'|'conversationSet'>):readonly CustomConversation[]{return [...(item.conversation?[item.conversation]:[]),...(item.conversationSet?.variants.map(v=>v.conversation)??[])];}
export const customConversationProgressIds=(item:Pick<WebCustomListItem,'conversation'|'conversationSet'>)=>customItemConversations(item).map(c=>c.stateVariableId);
export function isCustomConversationSet(v:unknown,base:CustomConversation|undefined):v is CustomConversationSet {
 if(!base||!isCustomConversation(base)||!object(v)||!keys(v,['base','mode','fallback','showName','menuTitle','backLabel','unavailableText','variants'])||!object(v.base)||!keys(v.base,['name','progress','allowRestart','restartLabel'])||!isConversationEntryOptions(v.base)||!['automatic','topics'].includes(String(v.mode))||!['base','none'].includes(String(v.fallback))||typeof v.showName!=='boolean'||!text(v.menuTitle,80)||!text(v.backLabel,40)||!text(v.unavailableText,160)||!Array.isArray(v.variants)||v.variants.length>8||!v.variants.every(e=>object(e)&&keys(e,['id','name','progress','allowRestart','restartLabel','enabled','when','conversation'])&&typeof e.id==='string'&&/^chat_variant_[1-9][0-9]{0,2}$/u.test(e.id)&&isConversationEntryOptions(e)&&typeof e.enabled==='boolean'&&isWebLayoutConditionGroup(e.when)&&isCustomConversation(e.conversation)))return false;
 const set=v as unknown as CustomConversationSet,all=[base,...set.variants.map(e=>e.conversation)],progress=all.map(c=>c.stateVariableId);
 return new Set(set.variants.map(e=>e.id)).size===set.variants.length&&new Set([set.base.name,...set.variants.map(e=>e.name)].map(n=>n.toLocaleLowerCase())).size===set.variants.length+1&&new Set(progress).size===all.length&&!all.some(c=>c.nodes.some(n=>n.replies.some(r=>r.effects.some(op=>progress.includes(op.variableId)))))&&!set.variants.some(e=>e.when.rules.some(r=>progress.includes(r.variableId)));
}
export interface ResolvedConversationEntry extends ConversationEntryOptions {readonly id:string;readonly conversation:CustomConversation;}
export interface ConversationResolution {readonly selected:ResolvedConversationEntry|null;readonly entries:readonly ResolvedConversationEntry[];readonly rows:readonly {id:string;name:string;enabled:boolean;matches:boolean|null}[];readonly reason:'missing'|'invalid'|'none'|'variant'|'base';}
/** First match wins in automatic mode. The runtime pins that choice until this chat is left. */
export function resolveConversationSet(item:Pick<WebCustomListItem,'conversation'|'conversationSet'>,values:WebLayoutVariableValues):ConversationResolution {
 if(!item.conversation)return {selected:null,entries:[],rows:[],reason:'missing'};
 const set=item.conversationSet??defaultCustomConversationSet(),base={...set.base,id:'$base',conversation:item.conversation},rows=set.variants.map(v=>({id:v.id,name:v.name,enabled:v.enabled,matches:v.enabled?evaluateWebLayoutCondition(v.when,values):false})),entries:ResolvedConversationEntry[]=set.variants.filter(v=>rows.find(r=>r.id===v.id)?.matches===true).map(v=>({id:v.id,name:v.name,progress:v.progress,allowRestart:v.allowRestart,restartLabel:v.restartLabel,conversation:v.conversation}));if(set.fallback==='base')entries.push(base);
 for(const row of rows){if(!row.enabled)continue;if(row.matches===null)return {selected:null,entries,rows,reason:'invalid'};if(row.matches)return {selected:entries.find(e=>e.id===row.id)!,entries,rows,reason:'variant'};}
 return {selected:set.fallback==='base'?base:null,entries,rows,reason:set.fallback==='base'?'base':'none'};
}
export function remapCustomConversationVariables(c:CustomConversation,map:(id:string)=>string):CustomConversation {return {...c,stateVariableId:map(c.stateVariableId),...(c.unlock?{unlock:{...c.unlock,when:{...c.unlock.when,rules:c.unlock.when.rules.map(r=>({...r,variableId:map(r.variableId)}))}}}:{}),nodes:c.nodes.map(n=>({...n,replies:n.replies.map(r=>({...r,when:r.when?{...r.when,rules:r.when.rules.map(rule=>({...rule,variableId:map(rule.variableId)}))}:null,effects:r.effects.map(op=>({...op,variableId:map(op.variableId)}))}))}))};}
export function remapConversationSet(set:CustomConversationSet,map:(id:string)=>string):CustomConversationSet{return {...set,variants:set.variants.map(v=>({...v,when:{...v.when,rules:v.when.rules.map(r=>({...r,variableId:map(r.variableId)}))},conversation:remapCustomConversationVariables(v.conversation,map)}))};}
