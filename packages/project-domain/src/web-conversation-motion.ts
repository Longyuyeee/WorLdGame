import type {JsonObject} from './types';

export interface ConversationArrival extends JsonObject {readonly delayMs:number;readonly typingMs:number;readonly gapMs:number;readonly typingText?:string;readonly typingDots?:boolean;}
export interface ConversationEntryMotion extends JsonObject {readonly effect:'none'|'fade'|'slide'|'pop';readonly durationMs:number;readonly distance:number;readonly direction:'auto'|'left'|'right'|'up'|'down';readonly easing:'linear'|'ease-out'|'ease-in-out';}
export interface ConversationReplyMotion extends ConversationEntryMotion {readonly staggerMs:number;readonly delayMs?:number;}
export interface ConversationAvatarMotion extends JsonObject {readonly effect:'none'|'nod'|'pulse'|'shake';readonly durationMs:number;readonly strength:number;}
export interface ConversationExitMotion extends ConversationEntryMotion {readonly retainHistory:boolean;}
export interface ConversationFeedbackMotion extends JsonObject {readonly effect:'none'|'press'|'pulse'|'shake'|'glow';readonly durationMs:number;readonly strength:number;readonly color:string;}
/** New stages are optional in stored v1 presets and historical projects. */
export interface ConversationMotion extends JsonObject {readonly arrival:ConversationArrival;readonly bubble:ConversationEntryMotion;readonly reply:ConversationReplyMotion;readonly avatar:ConversationAvatarMotion;readonly exit?:ConversationExitMotion;readonly feedback?:ConversationFeedbackMotion;}
export interface ResolvedConversationMotion extends ConversationMotion {readonly exit:ConversationExitMotion;readonly feedback:ConversationFeedbackMotion;}
export interface ConversationMotionOverrides extends JsonObject {readonly arrival?:ConversationArrival;readonly bubble?:ConversationEntryMotion;readonly reply?:ConversationReplyMotion;readonly avatar?:ConversationAvatarMotion;readonly exit?:ConversationExitMotion;readonly feedback?:ConversationFeedbackMotion;}
export interface ConversationMotionPreset extends JsonObject {readonly id:string;readonly name:string;readonly motion:ConversationMotion;}
export const CONVERSATION_MOTION_STAGES={arrival:'到达与输入',bubble:'气泡进入',reply:'回复出现',avatar:'头像反馈',exit:'气泡与选项退出',feedback:'回复点击反馈'} as const;
export type ConversationMotionStage=keyof typeof CONVERSATION_MOTION_STAGES;
export const defaultConversationMotion=():ResolvedConversationMotion=>({arrival:{delayMs:0,typingMs:0,gapMs:0,typingText:'{name}正在输入',typingDots:true},bubble:{effect:'none',durationMs:300,distance:20,direction:'auto',easing:'ease-out'},reply:{effect:'none',durationMs:250,distance:12,direction:'up',easing:'ease-out',staggerMs:0,delayMs:0},avatar:{effect:'none',durationMs:350,strength:8},exit:{effect:'none',durationMs:200,distance:18,direction:'left',easing:'ease-in-out',retainHistory:true},feedback:{effect:'none',durationMs:180,strength:5,color:'#a78bfa'}});
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const keys=(v:object,names:readonly string[])=>Object.keys(v).sort().join(',')===[...names].sort().join(',');
const optionalKeys=(v:object,required:readonly string[],optional:readonly string[])=>required.every(k=>Object.hasOwn(v,k))&&Object.keys(v).every(k=>required.includes(k)||optional.includes(k));
const int=(v:unknown,min:number,max:number)=>typeof v==='number'&&Number.isInteger(v)&&v>=min&&v<=max;
const entry=(v:Record<string,unknown>)=>['none','fade','slide','pop'].includes(String(v.effect))&&int(v.durationMs,0,2000)&&int(v.distance,0,80)&&['auto','left','right','up','down'].includes(String(v.direction))&&['linear','ease-out','ease-in-out'].includes(String(v.easing));
export function isConversationMotionStage(key:ConversationMotionStage,v:unknown):boolean {
 if(!object(v))return false;
 if(key==='arrival')return optionalKeys(v,['delayMs','typingMs','gapMs'],['typingText','typingDots'])&&int(v.delayMs,0,5000)&&int(v.typingMs,0,5000)&&int(v.gapMs,0,2000)&&(!Object.hasOwn(v,'typingText')||typeof v.typingText==='string'&&v.typingText===v.typingText.trim()&&v.typingText.length>0&&v.typingText.length<=80)&&(!Object.hasOwn(v,'typingDots')||typeof v.typingDots==='boolean');
 if(key==='avatar')return keys(v,['effect','durationMs','strength'])&&['none','nod','pulse','shake'].includes(String(v.effect))&&int(v.durationMs,0,2000)&&int(v.strength,0,40);
 if(key==='feedback')return keys(v,['effect','durationMs','strength','color'])&&['none','press','pulse','shake','glow'].includes(String(v.effect))&&int(v.durationMs,0,1200)&&int(v.strength,0,40)&&typeof v.color==='string'&&/^#[a-f\d]{6}$/iu.test(v.color);
 if(key==='exit')return keys(v,['effect','durationMs','distance','direction','easing','retainHistory'])&&entry(v)&&typeof v.retainHistory==='boolean';
 return optionalKeys(v,['effect','durationMs','distance','direction','easing',...(key==='reply'?['staggerMs']:[])],key==='reply'?['delayMs']:[])&&entry(v)&&(key!=='reply'||int(v.staggerMs,0,2000)&&(!Object.hasOwn(v,'delayMs')||int(v.delayMs,0,5000)));
}
export function isConversationMotion(v:unknown,partial=false):v is ConversationMotion {
 return object(v)&&(partial?Object.keys(v).every(k=>Object.hasOwn(CONVERSATION_MOTION_STAGES,k)):optionalKeys(v,['arrival','bubble','reply','avatar'],['exit','feedback']))&&Object.entries(v).every(([key,value])=>isConversationMotionStage(key as ConversationMotionStage,value));
}
export const resolveConversationMotion=(base:ConversationMotionOverrides|undefined,override?:ConversationMotionOverrides):ResolvedConversationMotion=>{const defaults=defaultConversationMotion(),result={...defaults,...base,...override};return {...result,arrival:{...defaults.arrival,...result.arrival},reply:{...defaults.reply,...result.reply}};};
export const conversationReplyAt=(end:number,index:number,motion:ConversationReplyMotion)=>end+(motion.delayMs??0)+index*motion.staggerMs;
export const conversationTypingText=(arrival:ConversationArrival,name:string)=>(arrival.typingText??'{name}正在输入').replaceAll('{name}',name);
export const builtinConversationMotions=():readonly ConversationMotionPreset[]=>{
 const base=defaultConversationMotion();return [
  {id:'chat_motion_instant',name:'即时显示',motion:base},
  {id:'chat_motion_natural',name:'自然聊天',motion:{...base,arrival:{...base.arrival,delayMs:80,typingMs:650,gapMs:100},bubble:{...base.bubble,effect:'slide',durationMs:280,distance:18},reply:{...base.reply,effect:'fade',staggerMs:90},avatar:{effect:'nod',durationMs:360,strength:7}}},
  {id:'chat_motion_soft',name:'轻柔浮现',motion:{...base,arrival:{...base.arrival,delayMs:80,typingMs:350,gapMs:80},bubble:{...base.bubble,effect:'fade',durationMs:450},reply:{...base.reply,effect:'slide',staggerMs:80},avatar:{effect:'pulse',durationMs:450,strength:6}}},
  {id:'chat_motion_lively',name:'活泼弹入',motion:{...base,arrival:{...base.arrival,delayMs:40,typingMs:450,gapMs:80},bubble:{...base.bubble,effect:'pop',durationMs:340,distance:30},reply:{...base.reply,effect:'pop',staggerMs:120},avatar:{effect:'shake',durationMs:420,strength:10}}},
  {id:'chat_motion_suspense',name:'悬念停顿',motion:{...base,arrival:{...base.arrival,typingMs:1000,typingText:'{name}斟酌着回复'},bubble:{...base.bubble,effect:'fade',durationMs:450},reply:{...base.reply,effect:'fade',delayMs:650,staggerMs:120},feedback:{...base.feedback,effect:'glow',durationMs:350,strength:12,color:'#60a5fa'},exit:{...base.exit,effect:'fade',durationMs:220,retainHistory:false}}},
  {id:'chat_motion_quick_reply',name:'轻快回应',motion:{...base,bubble:{...base.bubble,effect:'slide',durationMs:220},reply:{...base.reply,effect:'pop',staggerMs:70},feedback:{...base.feedback,effect:'press',durationMs:140,strength:5},exit:{...base.exit,effect:'fade',durationMs:120}}}
 ];
};
export function isConversationMotionPresets(v:unknown):v is readonly ConversationMotionPreset[] {
 return Array.isArray(v)&&v.length<=24&&v.every(p=>object(p)&&keys(p,['id','name','motion'])&&typeof p.id==='string'&&/^chat_motion_[A-Za-z0-9_-]{1,36}$/u.test(p.id)&&typeof p.name==='string'&&!!p.name.trim()&&p.name===p.name.trim()&&p.name.length<=60&&isConversationMotion(p.motion))&&new Set(v.map(p=>p.id)).size===v.length&&new Set(v.map(p=>p.name.toLocaleLowerCase())).size===v.length;
}
export function captureConversationMotion(library:readonly ConversationMotionPreset[],name:string,motion:ConversationMotion):readonly ConversationMotionPreset[] {
 let n=1;while(library.some(p=>p.id===`chat_motion_${n}`))n++;const result=[...library,{id:`chat_motion_${n}`,name:name.trim(),motion:structuredClone(motion)}];
 if(!isConversationMotionPresets(result))throw Error('演出名称需唯一且为1–60字，最多24份，参数需有效。');return result;
}
export function exportConversationMotion(preset:ConversationMotionPreset):string {if(!isConversationMotionPresets([preset]))throw Error('演出预设无效。');return JSON.stringify({format:'world-conversation-motion',version:1,preset},null,2);}
export function readConversationMotion(text:string):ConversationMotionPreset {if(new TextEncoder().encode(text).byteLength>65536)throw Error('演出预设文件最多64 KB。');const v:unknown=JSON.parse(text);if(!object(v)||!keys(v,['format','version','preset'])||v.format!=='world-conversation-motion'||v.version!==1||!isConversationMotionPresets([v.preset]))throw Error('不是有效的会话演出文件。');return structuredClone(v.preset) as ConversationMotionPreset;}

/** Historical messages remain instant; only the new tail participates in the schedule. */
export function conversationMotionSchedule(messages:readonly {side:string;motion?:ConversationMotionOverrides}[],start:number,base?:ConversationMotionOverrides) {
 let end=0;const rows=messages.map((message,i)=>{const motion=resolveConversationMotion(base,message.motion);if(i<start)return {at:0,typingAt:0,fresh:false,motion};const typingAt=end+motion.arrival.delayMs,at=typingAt+(message.side==='contact'?motion.arrival.typingMs:0);end=at+(motion.bubble.effect==='none'?0:motion.bubble.durationMs)+motion.arrival.gapMs;return {at,typingAt,fresh:true,motion};});return {rows,end};
}
