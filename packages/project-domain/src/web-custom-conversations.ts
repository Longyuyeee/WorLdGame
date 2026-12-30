import {isConversationMotion,type ConversationMotionOverrides} from './web-conversation-motion';
import type {JsonObject} from './types';
import type {WebCustomListItem} from './web-custom-page-lists';
import type {WebLayoutComponent} from './web-player-layout';
import {evaluateWebLayoutCondition,isWebLayoutConditionGroup,type WebLayoutConditionGroup,type WebLayoutVariableValues} from './web-layout-component-conditions';
import {applyWebLayoutVariableActions,isWebLayoutInteraction,type WebLayoutVariableAction} from './web-layout-variable-actions';
import {contactActionAvailability,contactActionInteraction,contactKnown} from './web-custom-contacts';

export interface ConversationMessage extends JsonObject {readonly motion?:ConversationMotionOverrides;readonly id:string;readonly side:'contact'|'player'|'note';readonly text:string;}
export interface ConversationReply extends JsonObject {readonly keyword?:string;readonly keywordColor?:string;readonly motion?:ConversationMotionOverrides;readonly id:string;readonly label:string;readonly when:WebLayoutConditionGroup|null;readonly effects:readonly WebLayoutVariableAction[];readonly nextNodeId:string;readonly unavailableText:string;}
export interface ConversationGraphPosition extends JsonObject {readonly x:number;readonly y:number;}
export interface ConversationNode extends JsonObject {readonly graphPosition?:ConversationGraphPosition;readonly id:string;readonly name:string;readonly messages:readonly ConversationMessage[];readonly replies:readonly ConversationReply[];}

/** Text edits or overlapping words leave the unmatched reply available as a regular button. */
export function conversationKeywords(node: ConversationNode | undefined) {
 const spans: {messageId:string; start:number; end:number; reply:ConversationReply}[] = [];
 if (!node) return spans;
 for (const reply of node.replies) {
  if (!reply.keyword) continue;
  for (const message of node.messages) {
   if (message.side !== 'contact') continue;
   let start = message.text.indexOf(reply.keyword);
   while (start !== -1) {
    const end = start + reply.keyword.length;
    if (!spans.some(span => span.messageId === message.id && span.start < end && start < span.end)) {
     spans.push({messageId:message.id, start, end, reply});
     break;
    }
    start = message.text.indexOf(reply.keyword, start + 1);
   }
   if (start !== -1) break;
  }
 }
 return spans.sort((a,b) => a.start - b.start);
}
export interface ConversationAppearance extends JsonObject {readonly style:ConversationStyle;readonly mobileStyle?:ConversationStyle;}
export interface ConversationUnlock extends JsonObject {readonly when:WebLayoutConditionGroup;readonly lockedText:string;}
export interface CustomConversation extends JsonObject {readonly presentation?:"mail"|"mail-compose";readonly motion?:ConversationMotionOverrides;readonly appearance?:ConversationAppearance;readonly unlock?:ConversationUnlock;readonly stateVariableId:string;readonly startNodeId:string;readonly nodes:readonly ConversationNode[];}
export interface ConversationStyle extends JsonObject {
 readonly fontSize:number;readonly radius:number;readonly gap:number;readonly bubbleWidth:number;readonly showNames:boolean;readonly showAvatar:boolean;
 readonly contactBackground:string;readonly contactColor:string;readonly playerBackground:string;readonly playerColor:string;readonly noteColor:string;readonly replyBackground:string;readonly replyColor:string;
 readonly playerName:string;readonly replyPrompt:string;readonly finishedText:string;
}
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const keys=(v:Record<string,unknown>,names:string[])=>Object.keys(v).sort().join(',')===[...names].sort().join(',');
const text=(v:unknown,max:number,empty=false)=>typeof v==='string'&&(empty||!!v.trim())&&v.length<=max;
const variable=(v:unknown)=>typeof v==='string'&&/^[A-Za-z][A-Za-z0-9_-]{0,127}$/u.test(v);
const id=(v:unknown,prefix:string)=>typeof v==='string'&&new RegExp(`^${prefix}_[A-Za-z0-9_-]{1,24}$`,'u').test(v);
const unique=(rows:readonly {id:string}[])=>new Set(rows.map(v=>v.id)).size===rows.length;
export function isConversationGraphPosition(v:unknown):v is ConversationGraphPosition {return object(v)&&keys(v,['x','y'])&&['x','y'].every(key=>typeof v[key]==='number'&&Number.isInteger(v[key])&&Number(v[key])>=0&&Number(v[key])<=16000);}
export function isCustomConversation(v:unknown):v is CustomConversation {
 if(!object(v)||!keys(v,['stateVariableId','startNodeId','nodes',...(Object.hasOwn(v,'presentation')?['presentation']:[]),...(Object.hasOwn(v,'motion')?['motion']:[]),...(Object.hasOwn(v,'appearance')?['appearance']:[]),...(Object.hasOwn(v,'unlock')?['unlock']:[])])||Object.hasOwn(v,'presentation')&&v.presentation!=='mail'&&v.presentation!=='mail-compose'||Object.hasOwn(v,'motion')&&!isConversationMotion(v.motion,true)||Object.hasOwn(v,'appearance')&&!isConversationAppearance(v.appearance)||Object.hasOwn(v,'unlock')&&(!object(v.unlock)||!keys(v.unlock,['when','lockedText'])||!isWebLayoutConditionGroup(v.unlock.when)||!text(v.unlock.lockedText,160))||!variable(v.stateVariableId)||!id(v.startNodeId,'chat')||!Array.isArray(v.nodes)||!v.nodes.length||v.nodes.length>32)return false;
 const nodes=v.nodes as ConversationNode[];
 if(!nodes.every(n=>object(n)&&keys(n,['id','name','messages','replies',...(Object.hasOwn(n,'graphPosition')?['graphPosition']:[])])&&(!Object.hasOwn(n,'graphPosition')||isConversationGraphPosition(n.graphPosition))&&id(n.id,'chat')&&text(n.name,60)&&Array.isArray(n.messages)&&n.messages.length<=12&&n.messages.every(m=>object(m)&&keys(m,['id','side','text',...(Object.hasOwn(m,'motion')?['motion']:[])])&&(!Object.hasOwn(m,'motion')||isConversationMotion(m.motion,true))&&id(m.id,'message')&&['contact','player','note'].includes(String(m.side))&&text(m.text,2000))&&unique(n.messages)&&Array.isArray(n.replies)&&n.replies.length<=4&&n.replies.every(r=>object(r)&&keys(r,['id','label','when','effects','nextNodeId','unavailableText',...(Object.hasOwn(r,'keywordColor')?['keywordColor']:[]),...(Object.hasOwn(r,'keyword')?['keyword']:[]),...(Object.hasOwn(r,'motion')?['motion']:[])])&&(!Object.hasOwn(r,'keywordColor')||typeof r.keyword==='string'&&typeof r.keywordColor==='string'&&/^#[a-f0-9]{6}$/iu.test(r.keywordColor))&&(!Object.hasOwn(r,'keyword')||text(r.keyword,60)&&r.keyword===String(r.keyword).trim())&&(!Object.hasOwn(r,'motion')||isConversationMotion(r.motion,true))&&typeof r.id==='string'&&/^reply_[1-9][0-9]{0,2}$/u.test(r.id)&&text(r.label,160)&&(r.when===null||isWebLayoutConditionGroup(r.when))&&Array.isArray(r.effects)&&r.effects.length<=7&&(!r.effects.length||isWebLayoutInteraction({then:'none',operations:r.effects}))&&!r.effects.some(op=>op.variableId===v.stateVariableId)&&(r.nextNodeId===''||id(r.nextNodeId,'chat'))&&text(r.unavailableText,120))&&unique(n.replies))||!unique(nodes)||!nodes.some(n=>n.id===v.startNodeId)||nodes.some(n=>n.replies.some(r=>r.nextNodeId&&!nodes.some(target=>target.id===r.nextNodeId))))return false;
 // Finite authored branches keep progress bounded and make history unambiguous.
 const visited=new Set<string>(),active=new Set<string>();
 const walk=(key:string):boolean=>{if(active.has(key))return false;if(visited.has(key))return true;active.add(key);for(const r of nodes.find(n=>n.id===key)!.replies)if(r.nextNodeId&&!walk(r.nextNodeId))return false;active.delete(key);visited.add(key);return true;};
 return nodes.every(n=>walk(n.id));
}
export const defaultConversationStyle=():ConversationStyle=>({fontSize:18,radius:18,gap:12,bubbleWidth:82,showNames:true,showAvatar:true,contactBackground:'#ffffff',contactColor:'#25334c',playerBackground:'#6b58b5',playerColor:'#ffffff',noteColor:'#786d89',replyBackground:'#f0ebff',replyColor:'#4d397e',playerName:'我',replyPrompt:'选择回复',finishedText:'本次会话已结束。'});
export function isConversationStyle(v:unknown):v is ConversationStyle {
 if(!object(v)||!keys(v,Object.keys(defaultConversationStyle())))return false;
 return (['fontSize','radius','gap','bubbleWidth'] as const).every((key,i)=>typeof v[key]==='number'&&Number.isInteger(v[key])&&Number(v[key])>=[12,0,4,40][i]!&&Number(v[key])<=[28,32,28,100][i]!)&&typeof v.showNames==='boolean'&&typeof v.showAvatar==='boolean'&&['contactBackground','contactColor','playerBackground','playerColor','noteColor','replyBackground','replyColor'].every(key=>typeof v[key]==='string'&&/^#[a-f0-9]{6}$/iu.test(String(v[key])))&&text(v.playerName,40)&&text(v.replyPrompt,80)&&text(v.finishedText,120);
}
export function isConversationAppearance(v:unknown):v is ConversationAppearance {return object(v)&&keys(v,['style',...(Object.hasOwn(v,'mobileStyle')?['mobileStyle']:[])])&&isConversationStyle(v.style)&&(!Object.hasOwn(v,'mobileStyle')||isConversationStyle(v.mobileStyle));}
export function conversationUnlocked(item:WebCustomListItem,values:WebLayoutVariableValues):boolean {return !item.conversation?.unlock||evaluateWebLayoutCondition(item.conversation.unlock.when,values)===true;}
export interface ConversationView {readonly ok:boolean;readonly reason:string;readonly path:readonly string[];readonly messages:readonly ConversationMessage[];readonly node:ConversationNode|undefined;readonly ended:boolean;}
export function conversationView(conversation:CustomConversation,values:WebLayoutVariableValues):ConversationView {
 const fail=(reason:string):ConversationView=>({ok:false,reason,path:[],messages:[],node:undefined,ended:false});
 const raw=values[conversation.stateVariableId];if(typeof raw!=='string')return fail('会话进度变量缺失或类型不符，请作者检查绑定。');
 let path:string[]=[];
 if(raw){if(raw.length>200||!/^v1:[0-9a-z]{1,2}(\.[0-9a-z]{1,2}){0,31}$/u.test(raw))return fail('会话进度格式不正确，请作者检查变量初始值。');const codes=raw.slice(3).split('.');if(codes.some(code=>{const n=parseInt(code,36);return n<1||n>999||n.toString(36)!==code;}))return fail('会话进度格式不正确。');path=codes.map(code=>`reply_${parseInt(code,36)}`);}
 let node=conversation.nodes.find(n=>n.id===conversation.startNodeId);const messages:ConversationMessage[]=[...(node?.messages??[])];
 for(const choice of path){const reply=node?.replies.find(r=>r.id===choice);if(!reply)return fail('会话内容已调整，已有回复进度与当前内容不匹配。');messages.push({id:`sent_${messages.length}`,side:'player',text:reply.label,...(reply.motion?{motion:reply.motion}:{})});node=reply.nextNodeId?conversation.nodes.find(n=>n.id===reply.nextNodeId):undefined;if(node)messages.push(...node.messages);}
 return {ok:true,reason:'',path:path as string[],messages,node,ended:!node?.replies.length};
}
export function conversationReplyComponent(item:WebCustomListItem,reply:ConversationReply,values:WebLayoutVariableValues,variables:readonly JsonObject[]) {
 const conversation=item.conversation!,view=conversationView(conversation,values),effects:readonly WebLayoutVariableAction[]=[...reply.effects,{variableId:conversation.stateVariableId,operation:'set',value:'v1:'+ [...view.path,reply.id].map(id=>Number(id.slice(6)).toString(36)).join('.')}];
 const action={id:'item_action_1',label:reply.label,when:reply.when,effects,successText:'回复已发送。',unavailableText:reply.unavailableText};
 const interaction=item.contact?contactActionInteraction(item,action,values):{then:'action' as const,operations:effects};
 const component:WebLayoutComponent={id:`layout_chat_${reply.id}`,kind:'button',text:reply.label,assetId:'',fit:'contain',action:'resume',desktop:item.button.desktop,mobile:null,interaction};
 let enabled=false,reason='';
 if(!contactKnown(item,values))reason=item.contact!.unknownText;
 else if(!conversationUnlocked(item,values))reason=conversation.unlock!.lockedText;
 else if(!view.ok)reason=view.reason;
 else if(!view.node?.replies.some(r=>r.id===reply.id))reason='这条回复已不属于当前会话。';
 else if(item.contact)({enabled,reason}=contactActionAvailability(item,action,values,variables));
 else if(!evaluateWebLayoutCondition(reply.when??undefined,values))reason=reply.unavailableText;
 else {const result=applyWebLayoutVariableActions(interaction,variables,values);enabled=result.ok;reason=result.ok?'':result.message;}
 return {component,enabled,reason};
}
export function conversationExperimentComponents(item:WebCustomListItem):readonly WebLayoutComponent[] {
 const c=item.conversation;if(!c)return [];const {conversationSet:collection,...plain}=item;
 const extra=collection?.variants.flatMap((v,index)=>[{...item.button,id:`layout_chat_select_${index}`,name:`${v.name} · 触发条件`.slice(0,60),conditions:{enabled:v.when}},...conversationExperimentComponents({...plain,conversation:v.conversation}).map(component=>({...component,id:`layout_variant_${index}_${component.id}`,name:`${v.name} · ${component.name??component.text}`.slice(0,60)}))])??[];
 return [...extra,...(c.unlock?[{...item.button,id:'layout_chat_unlock',name:`${item.button.text} · 会话解锁`.slice(0,60),conditions:{enabled:c.unlock.when}}]:[]),{...item.button,id:'layout_chat_progress',name:`${item.button.text} · 会话进度`.slice(0,60),textBinding:{type:'string',variableId:c.stateVariableId,prefix:'',suffix:''}},...c.nodes.flatMap((node,i)=>node.replies.map((r,j)=>({...item.button,id:`layout_chat_trial_${i}_${j}`,name:`${node.name} · ${r.label}`.slice(0,60),...(r.effects.length?{interaction:{then:'none' as const,operations:r.effects}}:{}),conditions:r.when?{enabled:r.when}:{}})))];
}
export function createCustomConversation(stateVariableId:string):CustomConversation {return {stateVariableId,startNodeId:'chat_1',nodes:[
 {id:'chat_1',name:'约定出发',messages:[{id:'message_1',side:'note',text:'今天 · 18:30'},{id:'message_2',side:'contact',text:'你到车站了吗？要不要一起坐最后一班车？'}],replies:[{id:'reply_1',label:'好啊，一起出发吧。',when:null,effects:[],nextNodeId:'chat_2',unavailableText:'现在还不能选择这条回复。'},{id:'reply_2',label:'我想先在附近逛逛。',when:null,effects:[],nextNodeId:'chat_3',unavailableText:'现在还不能选择这条回复。'}]},
 {id:'chat_2',name:'同行约定',messages:[{id:'message_1',side:'contact',text:'那我在站台等你。路上见！'}],replies:[]},
 {id:'chat_3',name:'稍后再会',messages:[{id:'message_1',side:'contact',text:'没关系，准备好了再来找我。'}],replies:[]}
 ]};}
