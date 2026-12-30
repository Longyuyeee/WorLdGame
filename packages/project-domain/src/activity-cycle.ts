import type {CanonicalProject,JsonObject} from "./types";
import type {ActivityCalendar} from "./activity-board";

export interface StoryStep extends JsonObject {
  title:string;
  sceneId:string;
  alternativeSceneId?:string;
  restrictEntry?:true|"unlock";
  day:number;
  hint:string;
  /** Actions reference the journal's existing choices, never a destination scene. */
  action?:string;
  fallback?:string;
}
export interface StoryChain extends JsonObject {
  title:string;
  progress:string;
  steps:StoryStep[];
  reward?:number;
  endsOn?:number;
  requiresStep?:number;
  allowDecline?:true;
}

export function storyAction<T extends {optionId:string;disabled?:boolean | undefined}>(
  step:StoryStep | undefined, today:number, options:readonly T[]
) {
  if(!step?.action || !(today>=step.day))return;
  const available=(id:string | undefined)=>options.find(o=>o.optionId===id && !o.disabled);
  return available(step.action) ?? (step.fallback ? available(step.fallback) : undefined);
}

export function newStoryProgress(project:CanonicalProject,reserved:readonly string[]=[]) {
  const taken=new Set(project.variables.variables.map(v=>v.id));
  for(const id of reserved)taken.add(id);
  let n=1;
  while(taken.has("story_step_"+n) || taken.has("story_step_"+n+"_declined"))n++;
  return "story_step_"+n;
}

export function storyProblem(project:CanonicalProject, chain:StoryChain, funds:string, day:string, actions?:ReadonlySet<string>) {
  const numeric=(id:string)=>project.variables.variables.some(v=>v.id===id && v.type==="number");
  if (!numeric(day))return "请先为长期任务选择记录已过天数的变量。";
  if (!chain || typeof chain.title!=="string" || !chain.title.trim() || chain.title.length>16 ||
      typeof chain.progress!=="string" || !/^story_step_\d+$/.test(chain.progress) ||
      !Array.isArray(chain.steps) || !chain.steps.length || chain.steps.length>24)return "请填写任务名称和 1 至 24 个阶段。";
  if (chain.progress===day || chain.progress===funds ||
      project.variables.variables.some(v=>v.id===chain.progress && (v.type!=="number" || v.defaultValue!==0)))
    return "任务进度需要独立的数值变量，初始为 0。";
  if(chain.reward!==undefined && (!Number.isSafeInteger(chain.reward) || chain.reward<1 || !numeric(funds)))
    return "奖励应为正整数，并指定余额变量。";
  for (const [i,s] of chain.steps.entries()){
    if(!s || typeof s.title!=="string" || !s.title.trim() || s.title.length>24 || typeof s.hint!=="string" || s.hint.length>100 ||
       typeof s.sceneId!=="string" || !Object.hasOwn(project.scripts,s.sceneId) ||
       !Number.isSafeInteger(s.day) || s.day<(chain.steps[i-1]?.day ?? 1))return "请检查阶段 "+(i+1)+" 的名称、完成场景和起始天数。天数从 1 开始，按顺序递增或相同。";
    if((s.action!==undefined && (typeof s.action!=="string" || !s.action || actions && !actions.has(s.action))) ||
       (s.fallback!==undefined && (typeof s.fallback!=="string" || !s.fallback || !s.action || s.action===s.fallback ||
         actions && !actions.has(s.fallback))))return "请重新选择阶段 "+(i+1)+" 的行动入口和备用入口。";
  }
  return "";
}

export function storyGroupProblem(project:CanonicalProject,chains:StoryChain[],funds:string,day:string,actions?:ReadonlySet<string>,saved=false) {
  if(!chains.length || chains.length>12)return "每本手记可设置一条主线和最多 11 条支线。";
  const used=new Set<string>();
  const guarded=new Set<string>();
  for(const [index,c] of chains.entries()){
    const prefix=index?"支线 "+index+" · ":"主线 · ";
    const issue=storyProblem(project,c,funds,day,actions);
    if(issue)return prefix+issue;
    if(used.has(c.progress))return prefix+"请为每条任务设置独立进度。";
    used.add(c.progress);
    const find=(id:string)=>project.variables.variables.find(v=>v.id===id);
    if(saved && !find(c.progress))return prefix+"任务进度变量已丢失。";
    if(c.allowDecline!==undefined){
      if(!index || c.allowDecline!==true)return prefix+"仅支线可拒绝。";
      const flag=find(c.progress+"_declined");
      if(flag ? flag.type!=="boolean" || flag.defaultValue!==false : saved)return prefix+"拒绝标记需要初始关闭的开关变量。";
    }
    if(c.requiresStep!==undefined && (!index || !Number.isInteger(c.requiresStep) || c.requiresStep<1 || c.requiresStep>chains[0]!.steps.length))
      return prefix+"请重新选择主线前置阶段。";
    if(c.endsOn!==undefined && (!Number.isSafeInteger(c.endsOn) || c.steps.some(s=>s.day>c.endsOn!) ||
      (c.requiresStep && chains[0]!.steps[c.requiresStep-1]!.day>c.endsOn)))return prefix+"截止日不能早于阶段或主线前置的开放日。";
    for(const [n,s] of c.steps.entries()){
      if(s.alternativeSceneId!==undefined && (typeof s.alternativeSceneId!=="string" || !Object.hasOwn(project.scripts,s.alternativeSceneId) || s.alternativeSceneId===s.sceneId))
        return prefix+"阶段 "+(n+1)+" 需要不同的有效替代场景。";
      if(s.restrictEntry!==undefined){
        if(s.restrictEntry!==true && s.restrictEntry!=="unlock")return prefix+"请检查入口限制。";
        for(const id of storyDestinations(s)){
          if(guarded.has(id))return prefix+"同一场景不能由多个阶段限制入口。";
          guarded.add(id);
        }
      }
    }
  }
  return "";
}

export function storyDestinations(step:StoryStep) {
  return step.alternativeSceneId?[step.sceneId,step.alternativeSceneId]:[step.sceneId];
}

export interface StoryGate extends JsonObject {
  title:string; progress:string; index:number; day:string; from:number;
  endsOn?:number; requiredProgress?:string; requiresStep?:number; declined?:string; reopen?:true;
}

export function storyGate(main:StoryChain,c:StoryChain,index:number,day:string):StoryGate {
  return {title:c.title,progress:c.progress,index,day,from:c.steps[index]!.day,
    ...(c.steps[index]!.restrictEntry==="unlock"?{reopen:true as const}:{}),
    ...(c.endsOn ? {endsOn:c.endsOn} : {}),
    ...(c.requiresStep ? {requiredProgress:main.progress,requiresStep:c.requiresStep} : {}),
    ...(c.allowDecline ? {declined:c.progress+"_declined"} : {})};
}

export function storyGateReason(g:StoryGate,values:Readonly<Record<string,unknown>>) {
  const today=Number(values[g.day])+1;
  const progress=Number(values[g.progress]);
  if(progress>g.index)return g.reopen?undefined:"该阶段已完成";
  if(g.declined && values[g.declined]!==false)return "已拒绝";
  if(g.endsOn && today>g.endsOn)return "已过期";
  if(g.requiredProgress && !(Number(values[g.requiredProgress])>=g.requiresStep!))return "先完成主线第 "+g.requiresStep+" 阶段";
  if(progress!==g.index)return "先完成前 "+g.index+" 个阶段";
  if(!(today>=g.from))return "第 "+g.from+" 天开放";
  return undefined;
}

export function ensureStoryProgress(project:CanonicalProject,chain:StoryChain) {
  const variables=[...project.variables.variables];
  if(!variables.some(v=>v.id===chain.progress))
    variables.push({id:chain.progress,name:chain.title+" · 完成阶段数",type:"number",defaultValue:0});
  const id=chain.progress+"_declined";
  if(chain.allowDecline && !variables.some(v=>v.id===id))
    variables.push({id,name:chain.title+" · 已拒绝",type:"boolean",defaultValue:false});
  return {...project,variables:{...project.variables,variables}};
}

export interface DeliveryRule extends JsonObject {
  weekdays:number[];
  mode:"add"|"replace";
  /** Only affects incoming stock. Existing goods can still be bought. */
  unlock?: {variable:string;minimum:number;hint:string};
  limit:number;
}
export interface DeliverySchedule extends DeliveryRule {
  startDate:string;
  day:string;
}
export function validDelivery(value:unknown):value is DeliveryRule {
  const rule=value as DeliveryRule;
  const gate=rule?.unlock;
  return !!rule && (gate===undefined || !!gate && typeof gate.variable==="string" && !!gate.variable.trim() &&
    Number.isSafeInteger(gate.minimum) && gate.minimum>=0 && typeof gate.hint==="string" &&
    !!gate.hint.trim() && gate.hint.length<=16) && ["add","replace"].includes(rule.mode) && Number.isSafeInteger(rule.limit) && rule.limit>=1 &&
    Array.isArray(rule.weekdays) && rule.weekdays.length>0 && rule.weekdays.every(d=>Number.isInteger(d)&&d>=1&&d<=7) &&
    rule.weekdays.length===new Set(rule.weekdays).size;
}

type Scores = Readonly<Record<string,unknown>>;
export function deliveryUnlocked(rule:DeliverySchedule,elapsed:unknown,offset=0,values?:Scores) {
  if(!rule.unlock)return true;
  const {variable,minimum}=rule.unlock;
  const value=variable===rule.day && typeof elapsed==="number" ? elapsed+offset : values?.[variable];
  return typeof value==="number" && Number.isFinite(value) && value>=minimum;
}

export function deliveryDue(rule:DeliverySchedule,elapsed:unknown,offset=0,values?:Scores) {
  if(typeof elapsed!=="number" || !Number.isSafeInteger(elapsed))return false;
  const date=new Date(Date.parse(rule.startDate+"T00:00:00Z")+(elapsed+offset)*86400000);
  return deliveryUnlocked(rule,elapsed,offset,values) && Number.isFinite(date.getTime()) && rule.weekdays.includes(date.getUTCDay() || 7);
}

// The overnight assignment reads the new day. All previews use the same rule
// with offset 1, without changing the inventory or advancing the clock.
export function deliveryCount(rule:DeliverySchedule, stock:unknown, amount:unknown, elapsed:unknown, offset=0, values?:Scores) {
  if(typeof elapsed!=="number" || !Number.isSafeInteger(elapsed) ||
     typeof stock!=="number" || !Number.isSafeInteger(stock) || stock<0 ||
     typeof amount!=="number" || !Number.isSafeInteger(amount) || amount<0)return;
  if(!deliveryDue(rule,elapsed,offset,values))return stock;
  return rule.mode==="add" ? Math.max(stock,Math.min(stock+amount,rule.limit)) : Math.min(amount,rule.limit);
}

export function deliveryProblem(project:CanonicalProject,calendar:ActivityCalendar|undefined,sceneId:string,stock:string,rule?:DeliveryRule) {
  if(!calendar?.day || !project.variables.variables.some(v=>v.id===calendar.day && v.type==="number"))return "动态库存需要作品日历和已过天数。";
  const steps=project.scripts[sceneId]?.statements ?? [];
  const key=rule?.unlock?.variable;
  // Only the calendar tick has a known new value at forecast time.
  if(key && (!project.variables.variables.some(v=>v.id===key && v.type==="number") ||
    key!==calendar.day && steps.some(step=>step.kind==="set" && step.variable===key)))
    return "解锁条件请选择已过天数或补货场景不会改写的数值。";
  const index=steps.findIndex(s=>s.kind==="set" && s.variable===stock);
  const changes=steps.filter(s=>s.kind==="set" && s.variable===calendar.day);
  const tick=changes[0];
  if(!tick || changes.length!==1 || steps.indexOf(tick)>=index || String(tick.expression).replace(/\s/g,"")!==calendar.day+"+1" ||
    steps.slice(0,steps.indexOf(tick)).some(s=>!["set","label","direction","dialogue","comment"].includes(String(s.kind))))
    return "补货场景需要先将已过天数加 1，再设置库存。";
  return "";
}
