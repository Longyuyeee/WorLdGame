import type { CanonicalProject, JsonObject } from "./types";
import { quoteActivityCosts, type ActivityCost } from "./activity-cost";

export interface PlannerPeriod extends JsonObject { name:string; start:number }
export interface PlannerForecast extends JsonObject {
  variable:string; label:string; operation:"gain"|"spend"|"set"; amount:number|string;
}
export interface PlannerActivity extends JsonObject {
  optionId:string; name:string; variable:string; image?:string;
  accent?:string;
  includeCosts?:true;
  forecast?: readonly PlannerForecast[];
  pauseBefore?: true;
  allowedPeriods?: readonly number[];
  reservation?: { day:string; period:number; gate?:string; equals?:number };
}
export interface PlannerRoutine extends JsonObject {
  name:string;
  /** Option id per period. An empty string leaves that period untouched. */
  slots:readonly string[];
}
export interface ActivityPlanner extends JsonObject {
  routines?:readonly PlannerRoutine[];
  title:string;
  appearance?: "fullWeek";
  compareActivities?: true;
  playback?: { stats: readonly {variable:string; label:string}[] };
  periods:readonly PlannerPeriod[];
  activities:readonly PlannerActivity[];
}
export const defaultPlannerPeriods:readonly PlannerPeriod[]=[
  {name:"上午",start:8},{name:"午后",start:12},{name:"晚间",start:18}
];
type Values=Readonly<Record<string,unknown>>;
const object=(value:unknown):value is Record<string,unknown>=>!!value && typeof value==="object" && !Array.isArray(value);
const name=(v:unknown):v is string=>typeof v==="string" && !!v.trim();

function validForecast(rows:unknown) {
  if (!Array.isArray(rows) || rows.length>4) return false;
  const variables=new Set<string>();
  for (const row of rows) {
    if (!object(row) || !name(row.variable) || !name(row.label) || variables.has(row.variable) ||
        (row.operation!=="gain" && row.operation!=="spend" && row.operation!=="set") ||
        !(name(row.amount) || typeof row.amount==="number" && Number.isFinite(row.amount) &&
          (row.operation==="set" || row.amount>=0))) return false;
    variables.add(row.variable);
  }
  return true;
}

type PlannerContacts=Readonly<Record<string,{costs?:readonly ActivityCost[]}>>;

export function quotePlannerForecast(activity:PlannerActivity|undefined, values:Values, contacts?:PlannerContacts) {
  const rows=(activity?.forecast ?? []).map(({variable,label,operation,amount})=>{
    const quantity=typeof amount==="string" ? values[amount] : amount;
    const before=values[variable];
    const known=typeof quantity==="number" && Number.isFinite(quantity) && typeof before==="number" && Number.isFinite(before);
    let delta:number|null=null;
    if (known && (operation==="set" || quantity>=0)) {
      delta=operation==="set" ? quantity-before : operation==="spend" ? -quantity : quantity;
    }
    return {variable,label,delta};
  });
  if(activity?.includeCosts) {
    for(const cost of quoteActivityCosts(contacts?.[activity.optionId]?.costs ?? [],values)){
      const row=rows.find(r=>r.variable===cost.variable);
      if(!row){
        rows.push({variable:cost.variable,label:cost.name,delta:cost.required===null ? null : -cost.required});
      }else if(!activity.forecast?.some(r=>r.variable===cost.variable && r.operation==="set")){
        // Costs are paid before the destination runs. An explicit final value supersedes them.
        row.delta=row.delta===null || cost.required===null ? null : row.delta-cost.required;
      }
    }
  }
  return rows;
}

// Compare independent alternatives against the same snapshot. Missing forecasts are unknown, not zero.
export function comparePlannerForecasts(current:PlannerActivity|undefined, candidate:PlannerActivity|undefined,
  values:Values, stats:readonly {variable:string;label:string}[], contacts?:PlannerContacts) {
  const original=quotePlannerForecast(current,values,contacts);
  const proposed=quotePlannerForecast(candidate,values,contacts);
  const labels=new Map([...original,...proposed,...stats].map(row=>[row.variable,row.label]));
  return Array.from(labels,([variable,label])=>{
    const balance=values[variable];
    return {
      variable,label,
      balance:typeof balance==="number" && Number.isFinite(balance) ? balance : null,
      original:original.find(row=>row.variable===variable)?.delta ?? null,
      proposed:proposed.find(row=>row.variable===variable)?.delta ?? null,
    };
  });
}

export function validActivityPlanner(v:unknown):v is ActivityPlanner {
  if (!object(v) || !name(v.title) || !Array.isArray(v.periods) || v.periods.length!==3 ||
      !Array.isArray(v.activities) || !v.activities.length) return false;
  if (v.appearance !== undefined && v.appearance!=="fullWeek") return false;
  if (v.compareActivities !== undefined && v.compareActivities!==true) return false;
  if (v.playback !== undefined) {
    if (!object(v.playback) || !Array.isArray(v.playback.stats) || v.playback.stats.length > 4) return false;
    const stats=new Set<string>();
    for (const stat of v.playback.stats) {
      if (!object(stat) || !name(stat.variable) || !name(stat.label) || stats.has(stat.variable)) return false;
      stats.add(stat.variable);
    }
  }
  let previous=-1;
  for(const p of v.periods){
    if(!object(p) || !name(p.name) || typeof p.start!=="number" || !Number.isInteger(p.start) || p.start<=previous || p.start>23) return false;
    previous=p.start;
  }
  const ids=new Set<string>(), stores=new Set<string>();
  for(const a of v.activities){
    if(!object(a) || !name(a.optionId) || !name(a.name) || !name(a.variable) || !/^plan_[a-zA-Z0-9_]+$/.test(a.variable) ||
       ids.has(a.optionId) || stores.has(a.variable) || a.image!==undefined && !name(a.image)) return false;
    if (a.forecast!==undefined && !validForecast(a.forecast)) return false;
    if (a.includeCosts!==undefined && a.includeCosts!==true) return false;
    if (a.accent!==undefined && (typeof a.accent!=="string" || !/^#[0-9a-f]{6}$/i.test(a.accent))) return false;
    if (a.pauseBefore !== undefined && a.pauseBefore !== true) return false;
    if (a.allowedPeriods !== undefined && (!Array.isArray(a.allowedPeriods) || !a.allowedPeriods.length ||
        a.allowedPeriods.some(p=>![0,1,2].includes(p)) || new Set(a.allowedPeriods).size!==a.allowedPeriods.length)) return false;
    if(a.reservation!==undefined){
      const b=a.reservation;
      if(!object(b) || !name(b.day) || ![0,1,2].includes(Number(b.period)) || typeof b.period!=="number" ||
        (b.gate!==undefined || b.equals!==undefined) && (!name(b.gate) || !Number.isSafeInteger(b.equals))) return false;
    }
    ids.add(a.optionId);stores.add(a.variable);
  }
  return v.routines===undefined || validPlannerRoutines(v.routines,v.activities as PlannerActivity[]);
}

export function validPlannerRoutines(input:unknown, activities:readonly PlannerActivity[]) {
  if (!Array.isArray(input) || !input.length || input.length>4) return false;
  const names=new Set<string>();
  for (const row of input) {
    if (!object(row) || !name(row.name) || row.name.length>14 || names.has(row.name.trim()) ||
        !Array.isArray(row.slots) || row.slots.length!==3 || !row.slots.some(Boolean)) return false;
    names.add(row.name.trim());
    for (const [period,id] of row.slots.entries()) {
      if (id!=="" && !activities.some(a=>a.optionId===id && !a.reservation &&
        (!a.allowedPeriods || a.allowedPeriods.includes(period)))) return false;
    }
  }
  return true;
}
export function plannerWeekStart(startDate:string, day:number):number {
  const weekday=new Date(startDate+"T00:00:00Z").getUTCDay();
  return day-(weekday+6+day)%7;
}
export function currentPlannerPeriod(periods:readonly PlannerPeriod[],hour:number):number {
  return periods.reduce((index,p,i)=>p.start<=hour ? i : index,-1);
}
export function reservedPlannerActivity(planner:ActivityPlanner,day:number,period:number,values:Values){
  return planner.activities.find(a=>a.reservation && values[a.reservation.day]===day && a.reservation.period===period &&
    (!a.reservation.gate || values[a.reservation.gate]===a.reservation.equals));
}
// Each activity owns its dated cells. Relative indices keep a two-week schedule within the text-action limit.
export function plannerSlots(stored:unknown):number[] {
  if(typeof stored!=="string" || !stored) return [];
  try {
    const data:unknown=JSON.parse(stored);
    if(!Array.isArray(data) || data.length!==2 || !Number.isSafeInteger(data[0]) || !Array.isArray(data[1])) return [];
    return data[1].filter((n):n is number=>Number.isInteger(n) && n>=0 && n<42).map(n=>data[0]*3+n);
  } catch { return []; }
}
export function changePlannerSlot(stored:unknown,weekStart:number,slot:number,include:boolean):string {
  const cells=new Set(plannerSlots(stored).filter(n=>n>=weekStart*3 && n<(weekStart+14)*3));
  if(include) cells.add(slot); else cells.delete(slot);
  const indices=[...cells].sort((a,b)=>a-b).map(n=>n-weekStart*3);
  return indices.length ? JSON.stringify([weekStart,indices]) : "";
}
export function applyPlannerOpeningEdits(project:CanonicalProject, planner:ActivityPlanner, startDate:string,
  edits:Readonly<Record<number,string>>):CanonicalProject {
  const changed=Object.entries(edits);
  if(!Number.isFinite(plannerWeekStart(startDate,0))) throw Error("请选择有效的起始日期。");
  const week=plannerWeekStart(startDate,0);
  const variables=project.variables.variables.map(v=>{
    const activity=planner.activities.find(a=>a.variable===v.id);
    if(!activity) return v;
    let stored=typeof v.defaultValue==="string" ? v.defaultValue : "";
    for(const slot of plannerSlots(stored)){
      if(slot>=0 && slot<21 && (activity.reservation || activity.allowedPeriods && !activity.allowedPeriods.includes(slot%3)))
        stored=changePlannerSlot(stored,week,slot,false);
    }
    for(const [key,id] of changed){
      const slot=Number(key);
      if(!Number.isInteger(slot) || slot<0 || slot>=21) throw Error("开局安排仅支持前七天。");
      const include=id===activity.optionId && !activity.reservation && (activity.allowedPeriods?.includes(slot%3) ?? true);
      if(plannerSlots(stored).includes(slot)!==include) stored=changePlannerSlot(stored,week,slot,include);
    }
    return stored===v.defaultValue ? v : {...v,defaultValue:stored};
  });
  return {...project,variables:{...project.variables,variables}};
}

export function ensurePlannerVariables(project:CanonicalProject,planner:ActivityPlanner):CanonicalProject {
  const vars=[...project.variables.variables];
  for (const stat of planner.playback?.stats ?? []) {
    if (!vars.some(v=>v.id===stat.variable && v.type==="number")) throw Error("活动结算需要有效的数值变量。");
  }
  for(const a of planner.activities){
    for (const row of a.forecast ?? []) {
      const ids=typeof row.amount==="string" ? [row.variable,row.amount] : [row.variable];
      if (ids.some(id=>!vars.some(v=>v.id===id && v.type==="number"))) throw Error("预计变化的属性和数值来源需要选择有效的数值变量。");
    }
    const existing=vars.find(v=>v.id===a.variable);
    if(existing && existing.type!=="string") throw Error("行程存储需要文本变量。");
    for(const id of [a.reservation?.day,a.reservation?.gate]){
      if(id && !vars.some(v=>v.id===id && v.type==="number")) throw Error("剧情预约需要有效的数值变量。");
    }
    if(!existing) vars.push({id:a.variable,name:planner.title+" · "+a.name,type:"string",defaultValue:""});
  }
  return {...project,variables:{...project.variables,variables:vars}};
}

export interface PlanEdit {
  slot:number;
  previous:PlannerActivity|undefined;
  assigned:PlannerActivity|undefined;
}

/** Only schedule edits here. Actual travel, inventory and income are resolved on arrival. */
export function previewPlannerRoutine(planner:ActivityPlanner, routine:PlannerRoutine, days:readonly number[],
  firstSlot:number, replace:boolean, values:Values, closed:(activity:PlannerActivity,slot:number)=>boolean) {
  const bookings=new Map<number,PlannerActivity>();
  for (const activity of planner.activities) {
    for (const slot of plannerSlots(values[activity.variable])) bookings.set(slot,activity);
  }
  const edits:PlanEdit[]=[];
  let protectedCount=0,occupied=0,same=0;
  for (const day of new Set(days)) {
    for (const [period,id] of routine.slots.entries()) {
      if (!id) continue;
      const slot=day*3+period;
      const assigned=planner.activities.find(a=>a.optionId===id);
      if (slot<firstSlot || !assigned || assigned.reservation ||
          reservedPlannerActivity(planner,day,period,values) ||
          (assigned.allowedPeriods && !assigned.allowedPeriods.includes(period)) || closed(assigned,slot)) {
        protectedCount++;
        continue;
      }
      const previous=bookings.get(slot);
      if (previous===assigned) same++;
      else if (previous && !replace) occupied++;
      else edits.push({slot,previous,assigned});
    }
  }
  return {edits,protectedCount,occupied,same};
}

/** Accumulate all changes to a variable before saving, even when one activity spans many days. */
export function plannerEditsToActions(edits:readonly PlanEdit[], values:Values, weekStart:number) {
  const next=new Map<string,string>();
  function update(variable:string, slot:number, include:boolean) {
    next.set(variable,changePlannerSlot(next.get(variable) ?? values[variable],weekStart,slot,include));
  }
  for (const edit of edits) {
    if (edit.previous) update(edit.previous.variable,edit.slot,false);
    if (edit.assigned) update(edit.assigned.variable,edit.slot,true);
  }
  return Array.from(next,([variableId,value])=>({variableId,operation:"set" as const,value}));
}
