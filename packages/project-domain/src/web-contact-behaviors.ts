import type {JsonObject} from './types';
import {isCustomContact,type CustomContactAction} from './web-custom-contacts';
import {createCustomConversation,isCustomConversation,type ConversationUnlock} from './web-custom-conversations';
import type {ContactIdentityState} from './web-contact-identity';
import {isContactRelationshipTemplate,type ContactRelationshipTemplate} from './web-contact-presets';
import type {WebLayoutConditionGroup} from './web-layout-component-conditions';
import type {WebLayoutVariableAction} from './web-layout-variable-actions';

export interface ContactBehaviorVariable extends JsonObject {readonly id:string;readonly name:string;readonly type:'boolean'|'number'|'string';}
export interface ContactBehaviorImage extends JsonObject {readonly id:string;readonly name:string;readonly projectId:string;readonly assetId:string;}
/** State avatar IDs refer to image slots, never directly to another project's assets. */
export interface ContactBehaviorPreset extends JsonObject {
 readonly id:string;readonly name:string;readonly knownVariableId:string;readonly affinityVariableId:string;
 readonly variables:readonly ContactBehaviorVariable[];readonly images:readonly ContactBehaviorImage[];
 readonly relationship:ContactRelationshipTemplate;readonly lockedMode:'hide'|'show';readonly unknownText:string;
 readonly actions:readonly CustomContactAction[];readonly states:readonly ContactIdentityState[];readonly unlock:ConversationUnlock|null;
}
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const keys=(v:object,names:readonly string[])=>Object.keys(v).sort().join(',')===[...names].sort().join(',');
const text=(v:unknown,max:number):v is string=>typeof v==='string'&&!!v.trim()&&v.length<=max;
const id=(v:unknown)=>typeof v==='string'&&/^[A-Za-z][A-Za-z0-9_-]{0,127}$/u.test(v);
export function contactBehaviorRuleVariables(groups:readonly (WebLayoutConditionGroup|null|undefined)[],effects:readonly WebLayoutVariableAction[]=[]):ReadonlyMap<string,ContactBehaviorVariable['type']>{
 const found=new Map<string,ContactBehaviorVariable['type']>();const add=(id:string,type:ContactBehaviorVariable['type'])=>{if(found.has(id)&&found.get(id)!==type)throw Error(`变量“${id}”被用于不同类型。`);found.set(id,type);};
 for(const group of groups)for(const rule of group?.rules??[])add(rule.variableId,typeof rule.value as ContactBehaviorVariable['type']);
 for(const op of effects)add(op.variableId,op.operation==='toggle'?'boolean':op.operation==='set'?typeof op.value as ContactBehaviorVariable['type']:'number');return found;
}
export function isContactBehaviorPreset(v:unknown):v is ContactBehaviorPreset {
 if(!object(v)||!keys(v,['id','name','knownVariableId','affinityVariableId','variables','images','relationship','lockedMode','unknownText','actions','states','unlock'])||typeof v.id!=='string'||!/^contact_behavior_[A-Za-z0-9_-]{1,36}$/u.test(v.id)||!text(v.name,60)||v.name!==v.name.trim()||!id(v.knownVariableId)||!id(v.affinityVariableId)||v.knownVariableId===v.affinityVariableId||!Array.isArray(v.variables)||v.variables.length>64||new Set(v.variables.map(r=>r?.id)).size!==v.variables.length||!v.variables.every(r=>object(r)&&keys(r,['id','name','type'])&&id(r.id)&&text(r.name,200)&&['boolean','number','string'].includes(String(r.type)))||!Array.isArray(v.images)||v.images.length>8||new Set(v.images.map(r=>r?.id)).size!==v.images.length||!v.images.every(r=>object(r)&&keys(r,['id','name','projectId','assetId'])&&typeof r.id==='string'&&/^behavior_image_[1-9][0-9]{0,2}$/u.test(r.id)&&text(r.name,200)&&text(r.projectId,128)&&text(r.assetId,128))||!isContactRelationshipTemplate(v.relationship))return false;
 const p=v as unknown as ContactBehaviorPreset;
 if(!isCustomContact({...p.relationship,knownVariableId:p.knownVariableId,affinityVariableId:p.affinityVariableId,affinityFieldId:'',relationshipFieldId:'',lockedMode:p.lockedMode,unknownText:p.unknownText,actions:p.actions,identity:{characterId:'',projectId:'',characterName:'',nameSource:'item',avatarSource:'item',avatarAssetId:'',states:p.states}})||p.unlock!==null&&!isCustomConversation({...createCustomConversation('behavior_preview_progress'),unlock:p.unlock})||!p.variables.some(r=>r.id===p.knownVariableId&&r.type==='boolean')||!p.variables.some(r=>r.id===p.affinityVariableId&&r.type==='number')||p.states.some(s=>s.avatarAssetId!==null&&s.avatarAssetId!==''&&!p.images.some(i=>i.id===s.avatarAssetId)))return false;
 try{const uses=contactBehaviorRuleVariables([...p.actions.map(a=>a.when),...p.states.map(s=>s.when),p.unlock?.when],p.actions.flatMap(a=>a.effects));return [...uses].every(([id,type])=>p.variables.some(r=>r.id===id&&r.type===type));}catch{return false;}
}
export function isContactBehaviorPresets(v:unknown):v is readonly ContactBehaviorPreset[]{return Array.isArray(v)&&v.length<=16&&v.every(isContactBehaviorPreset)&&new Set(v.map(r=>r.id)).size===v.length&&new Set(v.map(r=>r.name.toLocaleLowerCase())).size===v.length;}
export function captureContactBehaviorPreset(library:readonly ContactBehaviorPreset[],name:string,preset:ContactBehaviorPreset){let n=1;while(library.some(p=>p.id===`contact_behavior_${n}`))n++;const next=[...library,{...structuredClone(preset),id:`contact_behavior_${n}`,name:name.trim()}];if(!isContactBehaviorPresets(next))throw Error('关系事件模板无效，名称需唯一且为1–60字，最多16份。');return next;}
export function exportContactBehaviorPreset(preset:ContactBehaviorPreset){if(!isContactBehaviorPreset(preset))throw Error('先修正模板中的条件、效果或图片角色。');return JSON.stringify({format:'world-contact-behavior',version:1,preset},null,2);}
export function readContactBehaviorPreset(text:string):ContactBehaviorPreset {if(new TextEncoder().encode(text).byteLength>262144)throw Error('关系事件模板最多256 KB。');const v:unknown=JSON.parse(text);if(!object(v)||!keys(v,['format','version','preset'])||v.format!=='world-contact-behavior'||v.version!==1||!isContactBehaviorPreset(v.preset))throw Error('不是有效的关系事件模板文件。');return structuredClone(v.preset);}
export function builtinContactBehaviorPresets():readonly ContactBehaviorPreset[]{
 const knownVariableId='behavior_known',affinityVariableId='behavior_affinity',flag='behavior_promise',gift='behavior_gift',variables:readonly ContactBehaviorVariable[]=[{id:knownVariableId,name:'此人是否认识',type:'boolean'},{id:affinityVariableId,name:'此人的好感',type:'number'}],relationship:ContactRelationshipTemplate={min:0,max:100,boundary:'clamp',tiers:[{id:'relation_1',from:0,label:'初识'},{id:'relation_2',from:30,label:'熟悉'},{id:'relation_3',from:70,label:'信赖'}]},base={knownVariableId,affinityVariableId,variables,images:[],relationship,lockedMode:'hide' as const,unknownText:'尚未认识'},gate=(value:number):WebLayoutConditionGroup=>({match:'all',rules:[{variableId:affinityVariableId,operator:'gte',value}]}),look=(when:WebLayoutConditionGroup,name:string):ContactIdentityState=>({id:'contact_look_1',name,when,nameOverride:`{name} · ${name}`,avatarAssetId:null});
 const promise:WebLayoutConditionGroup={match:'all',rules:[{variableId:flag,operator:'eq',value:true}]};
 return [{...base,id:'contact_behavior_promise',name:'一次性邀请与同行约定',variables:[...variables,{id:flag,name:'同行约定完成',type:'boolean'}],actions:[{id:'item_action_1',label:'约定同行',when:{...gate(35),rules:[...gate(35).rules,{variableId:flag,operator:'eq',value:false}]},effects:[{variableId:affinityVariableId,operation:'add',value:5},{variableId:flag,operation:'set',value:true}],successText:'你和{name}约好了下一段旅程。',unavailableText:'好感达到35且尚未约定时可用。'}],states:[look(promise,'同行伙伴')],unlock:{when:promise,lockedText:'先与对方约定同行，再开启这段聊天。'}},
 {...base,id:'contact_behavior_gift',name:'赠礼与关系提升',variables:[...variables,{id:gift,name:'可赠送的礼物数量',type:'number'}],actions:[{id:'item_action_1',label:'送出礼物',when:{match:'all',rules:[{variableId:gift,operator:'gte',value:1}]},effects:[{variableId:gift,operation:'subtract',value:1},{variableId:affinityVariableId,operation:'add',value:10}],successText:'{name}收下了礼物，你们更熟悉了。',unavailableText:'需要至少一份礼物。'}],states:[look(gate(50),'熟络的朋友')],unlock:{when:gate(50),lockedText:'好感达到50后，可以聊聊更多事情。'}},
 {...base,id:'contact_behavior_chat',name:'日常闲聊与熟悉称呼',actions:[{id:'item_action_1',label:'聊聊近况',when:null,effects:[{variableId:affinityVariableId,operation:'add',value:3}],successText:'你和{name}聊了一会儿近况。',unavailableText:'现在不方便交谈。'}],states:[look(gate(30),'熟悉的朋友')],unlock:{when:gate(30),lockedText:'好感达到30后，再来聊聊吧。'}}];
}
