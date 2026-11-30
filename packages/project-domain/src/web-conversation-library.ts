import type {JsonObject} from './types';
import {isCustomConversation,isConversationStyle,type CustomConversation,type ConversationNode,type ConversationReply,type ConversationStyle,type ConversationAppearance} from './web-custom-conversations';
export const CONVERSATION_FRAGMENT_LIMIT=16,CONVERSATION_STYLE_LIMIT=24,CONVERSATION_FILE_MAX_BYTES=512*1024;
export interface ConversationVariable extends JsonObject {readonly id:string;readonly name:string;readonly type:'number'|'string'|'boolean';}
export interface ConversationFragment extends JsonObject {readonly id:string;readonly name:string;readonly startNodeId:string;readonly nodes:readonly ConversationNode[];readonly variables:readonly ConversationVariable[];}
export interface ConversationStylePreset extends ConversationAppearance {readonly id:string;readonly name:string;}
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const keys=(v:object,names:string[])=>Object.keys(v).sort().join(',')===[...names].sort().join(',');
const name=(v:unknown):v is string=>typeof v==='string'&&!!v.trim()&&v===v.trim()&&v.length<=60;
const unique=(rows:readonly {id:string;name:string}[])=>new Set(rows.map(v=>v.id)).size===rows.length&&new Set(rows.map(v=>v.name.toLocaleLowerCase())).size===rows.length;
const nextId=(prefix:string,ids:readonly string[])=>{let n=1;while(ids.includes(`${prefix}_${n}`))n++;return `${prefix}_${n}`;};
export function conversationVariableUses(nodes:readonly ConversationNode[]):readonly {id:string;type:ConversationVariable['type']}[] {
 const found=new Map<string,ConversationVariable['type']>();const add=(id:string,type:ConversationVariable['type'])=>{if(found.has(id)&&found.get(id)!==type)throw Error(`变量“${id}”被用于不同类型，请修正片段规则。`);found.set(id,type);};
 for(const n of nodes)for(const r of n.replies){for(const rule of r.when?.rules??[])add(rule.variableId,typeof rule.value as ConversationVariable['type']);for(const effect of r.effects)add(effect.variableId,effect.operation==='toggle'?'boolean':effect.operation==='set'?typeof effect.value as ConversationVariable['type']:'number');}
 return [...found].map(([id,type])=>({id,type}));
}
function reachable(nodes:readonly ConversationNode[],starts:readonly string[]):readonly ConversationNode[] {
 const ids=new Set<string>(),queue=[...starts];while(queue.length){const id=queue.shift()!;if(!id||ids.has(id))continue;const node=nodes.find(n=>n.id===id);if(!node)throw Error('来源后续段落缺失。');ids.add(id);queue.push(...node.replies.map(r=>r.nextNodeId).filter(Boolean));}return nodes.filter(n=>ids.has(n.id));
}
function validFragment(v:unknown):v is ConversationFragment {
 if(!object(v)||!keys(v,['id','name','startNodeId','nodes','variables'])||typeof v.id!=='string'||!/^chat_fragment_[A-Za-z0-9_-]{1,36}$/u.test(v.id)||!name(v.name)||!Array.isArray(v.variables)||v.variables.length>64||new Set(v.variables.map(r=>r?.id)).size!==v.variables.length)return false;
 if(!v.variables.every(r=>object(r)&&keys(r,['id','name','type'])&&typeof r.id==='string'&&/^[A-Za-z][A-Za-z0-9_-]{0,127}$/u.test(r.id)&&typeof r.name==='string'&&!!r.name.trim()&&r.name.length<=200&&['number','string','boolean'].includes(String(r.type))))return false;
 const variables=v.variables as ConversationVariable[];let state='fragment_internal_state';while(variables.some(r=>r.id===state))state+='x';
 if(!isCustomConversation({stateVariableId:state,startNodeId:v.startNodeId,nodes:v.nodes}))return false;
 try{const uses=conversationVariableUses(v.nodes as ConversationNode[]);return reachable(v.nodes as ConversationNode[],[String(v.startNodeId)]).length===(v.nodes as ConversationNode[]).length&&uses.length===variables.length&&uses.every(u=>variables.some(r=>r.id===u.id&&r.type===u.type));}catch{return false;}
}
export function isConversationFragments(v:unknown):v is readonly ConversationFragment[] {return Array.isArray(v)&&v.length<=CONVERSATION_FRAGMENT_LIMIT&&v.every(validFragment)&&unique(v);}
export function isConversationStyles(v:unknown):v is readonly ConversationStylePreset[] {return Array.isArray(v)&&v.length<=CONVERSATION_STYLE_LIMIT&&v.every(p=>object(p)&&keys(p,['id','name','style',...(Object.hasOwn(p,'mobileStyle')?['mobileStyle']:[])])&&typeof p.id==='string'&&/^chat_style_[A-Za-z0-9_-]{1,36}$/u.test(p.id)&&name(p.name)&&isConversationStyle(p.style)&&(!Object.hasOwn(p,'mobileStyle')||isConversationStyle(p.mobileStyle)))&&unique(v);}
export function captureConversationFragment(library:readonly ConversationFragment[],label:string,c:CustomConversation,rootId:string,variables:readonly JsonObject[]):readonly ConversationFragment[] {
 if(!isCustomConversation(c))throw Error('先修正会话内容再保存片段。');const nodes=reachable(c.nodes,[rootId]),uses=conversationVariableUses(nodes);if(uses.some(r=>r.id===c.stateVariableId))throw Error('片段不携带来源会话进度；请先移除对进度变量的直接条件引用。');
 const fragment:ConversationFragment={id:nextId('chat_fragment',library.map(r=>r.id)),name:label.trim(),startNodeId:rootId,nodes:structuredClone(nodes),variables:uses.map(u=>{const v=variables.find(v=>v.id===u.id);if(v&&v.type!==u.type)throw Error('来源变量类型已改变，请先修正。');return {...u,name:String(v?.name??u.id)};})};const result=[...library,fragment];if(!isConversationFragments(result))throw Error('片段名称需唯一且不超过60字，最多16份片段、每份64个变量角色。');return result;
}
export const CONVERSATION_FRAGMENT_MODES={branch:'加入整段分支',replies:'追加回复及后续',messages:'插入选中消息',text:'只借回复文案',rules:'只借条件与效果'} as const;
export interface ConversationFragmentOptions {readonly replace?:boolean;readonly mode:keyof typeof CONVERSATION_FRAGMENT_MODES;readonly sourceNodeId:string;readonly messageIds:readonly string[];readonly replyIds:readonly string[];readonly targetNodeId:string;readonly targetReplyId:string;readonly targetMessageId:string;readonly position:'before'|'after'|'start'|'end';readonly attach:'reply'|'start'|'detached';readonly rules:'map'|'strip';readonly mapping:Readonly<Record<string,string>>;}
function sourceSelection(fragment:ConversationFragment,o:ConversationFragmentOptions) {
 if(!validFragment(fragment)||!Object.hasOwn(CONVERSATION_FRAGMENT_MODES,o.mode))throw Error('请选择有效的会话片段及取用方式。');const root=fragment.nodes.find(n=>n.id===o.sourceNodeId);if(!root)throw Error('请选择来源段落。');
 const choose=<T extends {id:string}>(rows:readonly T[],ids:readonly string[],label:string)=>{if(!ids.length||new Set(ids).size!==ids.length||ids.some(id=>!rows.some(r=>r.id===id)))throw Error(`请选择有效的来源${label}。`);return rows.filter(r=>ids.includes(r.id));};
 const replies=o.mode==='messages'?[]:o.mode==='branch'?root.replies:choose(root.replies,o.replyIds,'回复');
 const nodes=o.mode==='branch'?reachable(fragment.nodes,[root.id]):o.mode==='replies'?reachable(fragment.nodes,replies.map(r=>r.nextNodeId).filter(Boolean)):[];
 const messages=o.mode==='messages'?choose(root.messages,o.messageIds,'消息'):[];
 if((o.mode==='text'||o.mode==='rules')&&replies.length!==1)throw Error('局部借用请选择一条来源回复，对应当前目标回复。');return {root,replies,nodes,messages};
}
export function conversationFragmentVariables(fragment:ConversationFragment,o:ConversationFragmentOptions):readonly ConversationVariable[] {
 const s=sourceSelection(fragment,o);if(['messages','text'].includes(o.mode)||o.rules==='strip')return [];const uses=conversationVariableUses(o.mode==='branch'?s.nodes:o.mode==='replies'?[{...s.root,messages:[],replies:s.replies},...s.nodes]:[{...s.root,messages:[],replies:s.replies}]);return fragment.variables.filter(v=>uses.some(u=>u.id===v.id));
}
export function planConversationFragment(target:CustomConversation,fragment:ConversationFragment,o:ConversationFragmentOptions,variables:readonly JsonObject[]) {
 if(!isCustomConversation(target))throw Error('先修正目标会话，再取用片段。');if(!['map','strip'].includes(o.rules))throw Error('请选择规则取用方式。');const s=sourceSelection(fragment,o),references=conversationFragmentVariables(fragment,o),used=new Set<string>();
 for(const ref of references){const id=o.mapping[ref.id],v=variables.find(v=>v.id===id);if(!v||v.type!==ref.type)throw Error(`请为“${ref.name}”对应目标作品的${ref.type==='number'?'数值':ref.type==='boolean'?'开关':'文本'}变量。`);if(id===target.stateVariableId)throw Error('不能把来源规则对应到目标会话的进度变量。');if(used.has(id!))throw Error('不同来源变量需分别对应，不能合并。');used.add(id!);}
 const targetNode=target.nodes.find(n=>n.id===o.targetNodeId);if(!targetNode)throw Error('请选择仍存在的目标段落。');const targetReply=targetNode.replies.find(r=>r.id===o.targetReplyId);
 if(o.replace&&(o.mode!=='branch'||o.attach!=='start'))throw Error('整份替换需从来源起点采用完整分支。');
 const allocated=new Set(o.replace?[]:target.nodes.map(n=>n.id)),ids=new Map<string,string>();for(const node of s.nodes){const id=nextId('chat',[...allocated]);allocated.add(id);ids.set(node.id,id);}
 const rules=(r:ConversationReply):ConversationReply=>({...structuredClone(r),when:o.rules==='strip'?null:r.when?{...r.when,rules:r.when.rules.map(rule=>({...rule,variableId:o.mapping[rule.variableId]!}))}:null,effects:o.rules==='strip'?[]:r.effects.map(effect=>({...effect,variableId:o.mapping[effect.variableId]!}))});
 const nodeNames=new Set(o.replace?[]:target.nodes.map(n=>n.name));const distinctName=(base:string)=>{let label=base,serial=2;if(nodeNames.has(label)){label=base.slice(0,52)+' · 片段';while(nodeNames.has(label))label=base.slice(0,48)+` · 片段${serial++}`;}nodeNames.add(label);return label;};
 const nodes=s.nodes.map(n=>({...structuredClone(n),id:ids.get(n.id)!,name:distinctName(n.name),replies:n.replies.map(r=>({...rules(r),nextNodeId:r.nextNodeId?ids.get(r.nextNodeId)!:''}))}));let result=target,focusNodeId=targetNode.id,focusReplyId='';
 if(o.mode==='branch'){
  const first=ids.get(s.root.id)!;if(o.attach==='reply'&&!targetReply)throw Error('请选择要连接新分支的目标回复。');if(!['reply','start','detached'].includes(o.attach))throw Error('请选择分支连接位置。');
  result={...target,startNodeId:o.attach==='start'?first:target.startNodeId,nodes:[...(o.replace?[]:target.nodes).map(n=>n===targetNode&&o.attach==='reply'?{...n,replies:n.replies.map(r=>r===targetReply?{...r,nextNodeId:first}:r)}:n),...nodes]};focusNodeId=first;
 }else if(o.mode==='messages'){
  if(!['before','after','start','end'].includes(o.position))throw Error('请选择消息插入位置。');const at=targetNode.messages.findIndex(m=>m.id===o.targetMessageId);if(['before','after'].includes(o.position)&&at<0)throw Error('请选择目标消息作为插入参照。');const occupied=new Set(targetNode.messages.map(m=>m.id)),messages=s.messages.map(m=>{const id=nextId('message',[...occupied]);occupied.add(id);return {...structuredClone(m),id};}),position=o.position==='start'?0:o.position==='end'?targetNode.messages.length:at+(o.position==='after'?1:0);
  result={...target,nodes:target.nodes.map(n=>n===targetNode?{...n,messages:[...n.messages.slice(0,position),...messages,...n.messages.slice(position)]}:n)};
 }else if(o.mode==='replies'){
  const occupied=new Set(targetNode.replies.map(r=>r.id)),replies=s.replies.map(r=>{const id=nextId('reply',[...occupied]);occupied.add(id);return {...rules(r),id,nextNodeId:r.nextNodeId?ids.get(r.nextNodeId)!:''};});result={...target,nodes:[...target.nodes.map(n=>n===targetNode?{...n,replies:[...n.replies,...replies]}:n),...nodes]};focusReplyId=replies[0]!.id;
 }else{
  if(!targetReply)throw Error('请选择要局部修改的目标回复。');const source=s.replies[0]!,next=o.mode==='text'?{...targetReply,label:source.label,unavailableText:source.unavailableText}:{...targetReply,when:rules(source).when,effects:rules(source).effects};result={...target,nodes:target.nodes.map(n=>n===targetNode?{...n,replies:n.replies.map(r=>r===targetReply?next:r)}:n)};focusReplyId=targetReply.id;
 }
 if(!isCustomConversation(result))throw Error('采用后超出32段、每段12条消息／4条回复的上限，或规则／引用无效。请减少取用内容。');return {conversation:result,focusNodeId,focusReplyId,addedNodes:nodes.length,changed:JSON.stringify(result)!==JSON.stringify(target)};
}
export function captureConversationStyle(library:readonly ConversationStylePreset[],label:string,appearance:ConversationAppearance):readonly ConversationStylePreset[] {const result=[...library,{id:nextId('chat_style',library.map(r=>r.id)),name:label.trim(),...structuredClone(appearance)}];if(!isConversationStyles(result))throw Error('样式名称需唯一且不超过60字，最多24份样式。');return result;}
export const CONVERSATION_STYLE_GROUPS={all:'整套气泡样式',colors:'只借配色',geometry:'只借尺寸与显示',labels:'只借称呼与提示'} as const;
export function applyConversationStyle(target:ConversationAppearance,source:ConversationAppearance,device:'both'|'desktop'|'mobile',group:keyof typeof CONVERSATION_STYLE_GROUPS):ConversationAppearance {
 if(!Object.hasOwn(CONVERSATION_STYLE_GROUPS,group)||!['both','desktop','mobile'].includes(device)||![target.style,source.style,...(target.mobileStyle?[target.mobileStyle]:[]),...(source.mobileStyle?[source.mobileStyle]:[])].every(isConversationStyle))throw Error('请选择有效的样式、设备及取用范围。');
 const fields:readonly (keyof ConversationStyle)[]=group==='colors'?['contactBackground','contactColor','playerBackground','playerColor','noteColor','replyBackground','replyColor']:group==='geometry'?['fontSize','radius','gap','bubbleWidth','showAvatar','showNames']:group==='labels'?['playerName','replyPrompt','finishedText']:Object.keys(source.style) as (keyof ConversationStyle)[];
 const merge=(to:ConversationStyle,from:ConversationStyle):ConversationStyle=>({...to,...Object.fromEntries(fields.map(key=>[key,from[key]]))} as ConversationStyle);
 const result={...structuredClone(target)};if(device!=='mobile')result.style=merge(target.style,source.style);if(device==='mobile')result.mobileStyle=merge(target.mobileStyle??target.style,source.mobileStyle??source.style);else if(device==='both'){if(source.mobileStyle)result.mobileStyle=merge(target.mobileStyle??target.style,source.mobileStyle);else if(group==='all')delete result.mobileStyle;else if(target.mobileStyle)result.mobileStyle=merge(target.mobileStyle,source.style);}return result;
}
function exportFile(kind:'fragment'|'style',entry:ConversationFragment|ConversationStylePreset):string {if(!(kind==='fragment'?isConversationFragments([entry]):isConversationStyles([entry])))throw Error('请选择有效的会话片段或样式。');const text=JSON.stringify({format:`world-conversation-${kind}`,schemaVersion:1,entry},null,2);if(new TextEncoder().encode(text).length>CONVERSATION_FILE_MAX_BYTES)throw Error('会话片段或样式文件最多512 KB，请缩小保存范围。');return text;}
function readFile(text:string,kind:'fragment'|'style'):unknown {if(new TextEncoder().encode(text).length>CONVERSATION_FILE_MAX_BYTES)throw Error('会话片段或样式文件最多512 KB。');let v:unknown;try{v=JSON.parse(text);}catch{throw Error('文件不是有效的JSON。');}if(!object(v)||!keys(v,['format','schemaVersion','entry'])||v.format!==`world-conversation-${kind}`||v.schemaVersion!==1||!(kind==='fragment'?isConversationFragments([v.entry]):isConversationStyles([v.entry])))throw Error('会话文件格式、版本或内容无效。');return structuredClone(v.entry);}
export const exportConversationFragment=(entry:ConversationFragment)=>exportFile('fragment',entry);
export const readConversationFragment=(text:string)=>readFile(text,'fragment') as ConversationFragment;
export const exportConversationStyle=(entry:ConversationStylePreset)=>exportFile('style',entry);
export const readConversationStyle=(text:string)=>readFile(text,'style') as ConversationStylePreset;
export function renameConversationEntry<T extends ConversationFragment|ConversationStylePreset>(library:readonly T[],id:string,label:string):readonly T[] {if(!library.some(r=>r.id===id))throw Error('来源已移除。');const next=library.map(r=>r.id===id?{...r,name:label.trim()}:r);if(!next.every(r=>name(r.name))||!unique(next))throw Error('名称需唯一且不超过60字。');return next;}
export function importConversationFragment(library:readonly ConversationFragment[],entry:ConversationFragment):readonly ConversationFragment[] {if(!validFragment(entry))throw Error('会话片段无效。');const label=importName(entry.name,library);const result=[...library,{...structuredClone(entry),id:nextId('chat_fragment',library.map(r=>r.id)),name:label}];if(!isConversationFragments(result))throw Error('工程会话片段库已满。');return result;}
export function importConversationStyle(library:readonly ConversationStylePreset[],entry:ConversationStylePreset):readonly ConversationStylePreset[] {if(!isConversationStyles([entry]))throw Error('聊天样式无效。');return captureConversationStyle(library,importName(entry.name,library),{style:entry.style,...(entry.mobileStyle?{mobileStyle:entry.mobileStyle}:{})});}
function importName(base:string,library:readonly {name:string}[]) {let label=base,n=2;while(library.some(r=>r.name.toLocaleLowerCase()===label.toLocaleLowerCase()))label=`${base.slice(0,48)} · 导入${n++}`;return label;}
