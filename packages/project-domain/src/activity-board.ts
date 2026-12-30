import {storyGroupProblem,ensureStoryProgress,validDelivery,deliveryProblem,deliveryCount,type DeliverySchedule,type StoryChain} from "./activity-cycle";
import type { CanonicalProject, JsonObject, JsonValue } from "./types";
import { evaluateWebLayoutCondition, isWebLayoutConditionGroup, type WebLayoutConditionGroup, type WebLayoutVariableValues } from "./web-layout-component-conditions";
import { relationshipUnlocks, relationshipProblem, resolveRelationship, removedRelationshipReference, type ActivityRelationship, type RelationshipSource } from "./activity-relationship";
import { quoteActivityCosts, activityCostProblem, isActivityCostList, type ActivityCost } from "./activity-cost";
import { isWebCustomPageId } from "./web-custom-pages";
import { isStockCount, shelfRestockSources, type ShelfRestock } from "./shelf-restock";
import { pocketUseProblem, resolvePocketLink, validatePocketLinks, type PocketUse, type PocketLink } from "./activity-pocket-use";
import { readSharedInventory } from "./shared-items";
import { readWebPlayerAppearance, webPlayerCoverAssets } from "./web-player-appearance";

import { ensurePlannerVariables, validActivityPlanner, type ActivityPlanner } from "./activity-planner";

export const phoneApps = ["agenda","messages","contacts","items"] as const;
export type PhoneAppId = typeof phoneApps[number];
export const phoneIcons = {
  agenda:"日历", messages:"信封", contacts:"人物", items:"提包",
  clock:"时钟", pin:"地点", star:"星标", note:"清单",
};
export type PhoneIconId = keyof typeof phoneIcons;
export type PhoneShortcut = {label:string; icon:PhoneIconId; kind:"place"|"page"; target:string};
export const phoneShortcutLimit = 3;
export type ActivityPhoneScreen = {
  contactView?:"shifts"; firstCategory?:string;
  shortcuts?:PhoneShortcut[];
  title:string; contacts?:string; items?:string;
  layout?:"list"|"grid"; theme?:"light"|"night"|"paper"; motion?:"slide"|"fade"|"none";
  order?:PhoneAppId[];
  icons?:Partial<Record<PhoneAppId,PhoneIconId>>;
};

function readPhoneLook(value:JsonObject | undefined) {
  const look:Omit<ActivityPhoneScreen,"title"|"contacts"|"items">={};
  if(!value)return look;
  if(value.contactView==="shifts"){
    look.contactView="shifts";
    if(typeof value.firstCategory==="string" && value.firstCategory.trim())look.firstCategory=value.firstCategory.trim();
  }
  if(value.layout==="list" || value.layout==="grid")look.layout=value.layout;
  if(value.theme==="light" || value.theme==="night" || value.theme==="paper")look.theme=value.theme;
  if(value.motion==="slide" || value.motion==="fade" || value.motion==="none")look.motion=value.motion;
  const order=value.order;
  if(Array.isArray(order) && order.length===phoneApps.length && phoneApps.every(id=>order.includes(id)))
    look.order=order as PhoneAppId[];
  const choices=record(value.icons);
  for(const id of phoneApps){
    const icon=choices?.[id];
    if(typeof icon==="string" && Object.hasOwn(phoneIcons,icon))
      (look.icons ??= {})[id]=icon as PhoneIconId;
  }
  if(Array.isArray(value.shortcuts)) {
    const shortcuts:PhoneShortcut[]=[];
    for(const item of value.shortcuts) {
      const row=record(item);
      if(!row || typeof row.label!=="string" || !row.label.trim() || row.label.trim().length>6 ||
        typeof row.icon!=="string" || !Object.hasOwn(phoneIcons,row.icon) ||
        typeof row.target!=="string" || !row.target || (row.kind!=="page" && row.kind!=="place") ||
        shortcuts.some(link=>link.kind===row.kind && link.target===row.target)) continue;
      shortcuts.push({label:row.label.trim(),icon:row.icon as PhoneIconId,kind:row.kind,target:row.target});
      if(shortcuts.length===phoneShortcutLimit)break;
    }
    if(shortcuts.length)look.shortcuts=shortcuts;
  }
  return look;
}

export interface ActivityBoard extends JsonObject {
  storyChain?:StoryChain;
  sideStories?:StoryChain[];
  scenePanel?: "left" | "right";
  scenery?: ActivityScenery[];
  shelfTags?: true;
  shelfArt?: true;
  shelfGrid?: true;
  checkoutDialog?: true;
  /** When present, a single click inspects the item and this action opens the bill. */
  checkoutLabel?: string;
  routeHints?: ActivityRouteHint[];
  /** Story string shared by maps and optional shelf guidance. Empty means automatic. */
  routePreference?: string;
  routeFocus?: true;
  summary?: ActivitySummary;
  planner?: ActivityPlanner;
  missionHint?: string;
  missionBrief?: true;
  readyMissionsFirst?: true;
  missionEntry?: { flag: string; category: string };
  missionPocket?: MissionPocket;
  pocketLink?: PocketLink;
  layout: "journal" | "counter" | "map";
  startDate: string;
  day: string;
  funds: string;
  currency: string;
  back: string;
  pageSize?: number;
  receiptVariable?: string;
  shelfGoods?: Record<string, ShelfGood>;
  restock?: ShelfRestock;
  activation?: "confirm";
  colors?: ActivityBoardColors;
  notes: Record<string, string>;
  sharedCalendar?: true;
  mapImage?: string;
  uniqueShifts?: true;
  mapMarkers?: "building";
  mapSigns?: "names" | "schedule";
  mapPeople?: true;
  visitGuide?: "blocked" | "contacts";
  places?: Record<string, ActivityMapPoint>;
  /** Click targets on a journal backdrop, keyed by the original choice IDs. */
  sceneActions?: Record<string, ActivityMapPoint>;
  contacts?: Record<string, ActivityContact>;
  relationships?: ActivityRelationship[];
  relationSource?: RelationshipSource;
  categoryImages?: Record<string,string>;
  contactBookTitle?: string;
  contactBookLayout?: "missions";
  itineraryTitle?: string;
  itineraryLayout?: "missions";
  itineraryAccent?: string;
  missionDisplay?: "overlay";
  showFinishTime?: true;
  hideCompletedContacts?: true;
  clockOption?: string;
  pageShortcut?: { pageId:string; agendaLabel?:string; home?:ActivityPhoneScreen; pendingVariable?:string; key?: "c"|"z"|"cz" };
}
export interface ActivityReview extends JsonObject {
  optionId: string;
  title: string;
  accept: string;
  cancel: string;
  hint?: string;
  includeBack?: true;
  onlyMissing?: true;
}
export interface ActivitySummary extends JsonObject {
  review?: ActivityReview;
  title: string;
  tomorrow?: true;
  ticket?: string;
  rows: ActivitySummaryRow[];
}
export interface ActivitySummaryRow extends JsonObject {
  label: string;
  variable: string;
  next?: string | number;
  restockScene?: string;
  delivery?:DeliverySchedule;
  /** A positive goal or a numeric variable id. Mutually exclusive with next. */
  target?: number | string;
  unit?: string;
  when?: WebLayoutConditionGroup;
}

export function supportsActivitySummary(board: Pick<ActivityBoard,"layout"|"scenePanel"|"pageSize">) {
  return board.layout !== "map" && !(board.layout === "counter" && board.pageSize)
    && (board.scenePanel === "left" || board.scenePanel === "right");
}

export function activitySummaryProblem(project: CanonicalProject, input: unknown, actions?: readonly string[]): string {
  const summary = input as Partial<ActivitySummary> | null;
  if (typeof summary?.title !== "string" || !summary.title.trim() || summary.title.length > 16)
    return "请填写 1 至 16 字的摘要标题。";
  if (summary.ticket !== undefined && (typeof summary.ticket !== "string" || !summary.ticket.trim() || summary.ticket.length>64))
    return "票面主文需要 1 至 64 字，可引用剧情变量。";
  if (summary.tomorrow !== undefined && summary.tomorrow !== true) return "摘要日期设置无效。";
  if (!Array.isArray(summary.rows) || !summary.rows.length || summary.rows.length > 6) return "场景摘要需要 1 至 6 行。";
  if (summary.review !== undefined) {
    const review = summary.review;
    if (!review || typeof review.optionId !== "string" || !review.optionId.trim() || (actions && !actions.includes(review.optionId)))
      return "请选择需要核对的行动，不能选择返回。";
    if ([review.title,review.accept,review.cancel].some((value,index)=>
      typeof value !== "string" || !value.trim() || value.trim().length > (index ? 12 : 24) || /[\r\n]/.test(value)))
      return "请填写核对标题（最多 24 字）与两个按钮名称（各最多 12 字）。";
    if (review.accept.trim() === review.cancel.trim()) return "核对时的两个按钮名称不能相同。";
    if (review.hint !== undefined && (typeof review.hint !== "string" || !review.hint.trim() || review.hint.length>100))
      return "核对提示请填写 1 到 100 个字，留空可沿用场景说明。";
    if (review.includeBack !== undefined && review.includeBack !== true) return "底栏行动设置无效。";
    if (review.onlyMissing !== undefined && review.onlyMissing !== true) return "核对条件无效。";
    if (review.onlyMissing && !summary.rows.some(row=>row?.target!==undefined)) return "请先为至少一行设置进度目标，或改为每次核对。";
  }
  const variables = project.variables.variables;
  for (const [i,row] of summary.rows.entries()) {
    const prefix = "摘要第 " + (i+1) + " 行";
    if (typeof row?.label !== "string" || !row.label.trim() || row.label.length > 12) return prefix+"需要 1 至 12 字的名称。";
    const source = variables.find(v=>v.id===row.variable);
    if (!source || typeof row.variable !== "string" || typeof source.type !== "string" || !["number","string","boolean"].includes(source.type)) return prefix+"需要选择当前值。";
    if (row.next !== undefined && !(source.type==="number" && isStockCount(row.next)) && !variables.some(v=>v.id===row.next && v.type===source.type)) return prefix+"的对照值类型不匹配。";
    if (row.target !== undefined) {
      if (source.type !== "number" || row.next !== undefined) return prefix+"的进度需要数值型当前值，不能同时显示对照值。";
      if (typeof row.target === "number" ? !Number.isFinite(row.target) || row.target <= 0
        : typeof row.target !== "string" || !variables.some(v=>v.id===row.target && v.type==="number"))
        return prefix+"的目标需要正数或数值变量。";
    }
    if (row.unit !== undefined && (typeof row.unit !== "string" || row.unit.length>4)) return prefix+"的单位最长 4 字。";
    const when: unknown = row.when;
    if (when !== undefined && (!isWebLayoutConditionGroup(when) || when.rules.some(rule =>
      !variables.some(v=>v.id===rule.variableId && v.type===typeof rule.value)
    ))) return prefix+"的显示条件无效。";
  }
  return "";
}

/** A read-only projection of the current snapshot. Never execute an action to preview a change. */
export function activitySummaryRows(summary: ActivitySummary, values: WebLayoutVariableValues) {
  return summary.rows.flatMap(row=>{
    if (!Object.hasOwn(values,row.variable)) return [];
    const current = values[row.variable];
    if (current === undefined || current === "" || evaluateWebLayoutCondition(row.when,values)!==true) return [];
    const amount = typeof row.next==="number" ? row.next : row.next && Object.hasOwn(values,row.next) ? values[row.next] : undefined;
    const next=row.delivery ? deliveryCount(row.delivery,current,amount,values[row.delivery.day],1,values) : amount;
    const target = typeof row.target === "string" && Object.hasOwn(values,row.target) ? values[row.target] : row.target;
    const progress = typeof current === "number" && typeof target === "number" && Number.isFinite(target) && target > 0
      ? {target,met:current >= target} : {};
    return [{...progress, label:row.label, current, unit:row.unit, next:next!==current && typeof current===typeof next ? next : undefined}];
  });
}

/** Review the same visible rows as the summary. Missing or hidden goals never block an action. */
export function activityReviewRows(summary: ActivitySummary | undefined, values: WebLayoutVariableValues, optionId: string) {
  if (!summary?.review || summary.review.optionId !== optionId) return [];
  const rows=activitySummaryRows(summary,values);
  if (summary.review.onlyMissing && !rows.some(row=>row.met===false)) return [];
  return rows.map(row=>({...row,missing:row.met===false && typeof row.current==="number" && row.target !== undefined
    ? Number((row.target-row.current).toPrecision(12)) : undefined}));
}

export interface ActivityRouteHint extends JsonObject {
  goal?: string;
  travelLabel?: string;
  optionId: string;
  text: string;
  when?: WebLayoutConditionGroup;
}

export function activityRouteProblem(project: CanonicalProject, places: readonly string[], hints: unknown): string {
  if (!Array.isArray(hints)) return "行动引导需要一组目标。";
  for (const [index, hint] of hints.entries()) {
    const prefix = `第 ${index + 1} 条引导`;
    if (!hint || !places.includes(hint.optionId)) return prefix + "需要重新选择目标。";
    if (typeof hint.text !== "string" || !hint.text.trim() || hint.text.length > 64) return prefix + "需要 1 至 64 字的提示。";
    if (hint.goal!==undefined && (typeof hint.goal!=="string" || !hint.goal.trim() || hint.goal.length>12))
      return prefix + "的目标名称需要 1 至 12 字。";
    if (hint.travelLabel!==undefined && (typeof hint.travelLabel!=="string" || !hint.travelLabel.trim() || hint.travelLabel.length>(hint.travelLabel.includes("{") ? 48 : 12)))
      return prefix + "的行动按钮需要 1 至 12 字，含变量时最多 48 字。";
    const when: unknown = hint.when;
    if (when !== undefined && (!isWebLayoutConditionGroup(when) || when.rules.some(rule =>
      !project.variables.variables.some(v => v.id === rule.variableId && v.type === typeof rule.value)
    ))) return prefix + "的条件或剧情变量无效。";
  }
  return "";
}

export function nextActivityGoalVariable(project:CanonicalProject) {
  const ids = new Set(project.variables.variables.map(v=>v.id));
  let id = "route_preference";
  for (let n=2; ids.has(id); n++) id="route_preference_"+n;
  return id;
}

/** Resolve each goal once, in author order. No travel or other effects on preview. */
export function activityRouteChoices(hints: readonly ActivityRouteHint[] | undefined,
  places: readonly {optionId:string; disabled?:boolean | undefined}[], values: WebLayoutVariableValues) {
  const choices: {optionId:string; text:string; goal?:string; travelLabel?:string}[]=[];
  const open = new Set(places.filter(p=>!p.disabled).map(p=>p.optionId));
  const seen = new Set<string>();
  for (const hint of hints ?? []) {
    const goal=hint.goal?.trim() || "";
    if (seen.has(goal || "默认路线") || !open.has(hint.optionId) || evaluateWebLayoutCondition(hint.when,values)!==true) continue;
    const text=activityText(hint.text,values).trim();
    if (!text) continue;
    choices.push({optionId:hint.optionId,text,...(goal ? {goal} : {}),...(hint.travelLabel ? {travelLabel:hint.travelLabel} : {})});
    seen.add(goal || "默认路线");
  }
  return choices;
}

/** Keep the phone's wait preview identical to the active map control. */
export function activityClockLabel(clock:{optionId:string;label:string},
  route:{optionId:string;travelLabel?:string} | undefined, values:WebLayoutVariableValues) {
  const next=route?.optionId===clock.optionId && route.travelLabel;
  return (next && activityText(next,values).trim()) || activityText(clock.label,values);
}

export function currentActivityRoute(hints: readonly ActivityRouteHint[] | undefined,
  places: readonly {optionId:string; disabled?:boolean | undefined}[], values: WebLayoutVariableValues, preferred?:unknown) {
  const choices=activityRouteChoices(hints,places,values);
  return (preferred ? choices.find(row=>(row.goal || "默认路线")===preferred) : undefined) ?? choices[0];
}
/** A visible, locked product still has useful price and availability information. */
export function currentShelfRoute(hints: readonly ActivityRouteHint[] | undefined,
  stock: readonly {optionId:string; disabled?:boolean | undefined}[], values: WebLayoutVariableValues, preferred?:unknown) {
  if (!hints?.length) return;
  return currentActivityRoute(hints,stock.map(({optionId})=>({optionId})),values,preferred);
}
/** Bind the shelf display to the same numeric variables as the authored purchase. */
export interface ShelfGood extends JsonObject {
  /** Derived from the script when reading. Never serialize this projection. */
  refill?: string | number;
  delivery?:DeliverySchedule;
  price?: string;
  stock?: string;
  owned?: string;
}
function readShelfGoods(raw:JsonValue | undefined,project:CanonicalProject,strict:boolean): Record<string,ShelfGood> {
  const goods:Record<string,ShelfGood> = Object.create(null);
  if (raw===undefined) return goods;
  const rows=record(raw);
  if (!rows && strict) throw Error("商品信息格式无效。");
  const numeric=new Set(project.variables.variables.filter(v=>v.type==="number").map(v=>v.id));
  for (const [id,value] of Object.entries(rows ?? {})) {
    const row=record(value), good:ShelfGood={};
    if (!row && strict) throw Error("商品信息格式无效。");
    for (const key of ["price","stock","owned"] as const) {
      const binding=row?.[key];
      if (typeof binding==="string" && numeric.has(binding)) good[key]=binding;
      else if (binding!==undefined && strict) throw Error("请为商品的单价、货架库存和背包数量选择有效的数值变量。");
    }
    if (Object.keys(good).length) goods[id]=good;
  }
  return goods;
}
export interface MissionPocket extends JsonObject {
  title: string;
  includeMissing: boolean;
  items: { id: string; source: string; use?: PocketUse }[];
}

function isMissionPocket(value: JsonValue | undefined): value is MissionPocket {
  const pocket = record(value);
  if (!pocket || typeof pocket.title !== "string" || !pocket.title.trim() ||
      typeof pocket.includeMissing !== "boolean" || !Array.isArray(pocket.items) || !pocket.items.length) return false;
  const ids = new Set<string>();
  return pocket.items.every(value => {
    const item = record(value);
    if (!item || typeof item.id !== "string" || !item.id || typeof item.source !== "string" || ids.has(item.id)) return false;
    ids.add(item.id);
    return true;
  });
}

export function missionPocketProblem(project: CanonicalProject, pocket: MissionPocket, placeIds: readonly string[]): string {
  if (!isMissionPocket(pocket)) return "请填写背包名称并选择至少一件道具，每件只需选一次。";
  const items = readSharedInventory(project).items;
  if (pocket.items.some(row => !items.some(item => item.id === row.id))) return "请重新选择背包中已移除的共享道具。";
  for(const row of pocket.items){
    if(row.use===undefined)continue;
    const item=items.find(i=>i.id===row.id)!;
    const problem=pocketUseProblem(project,items,item,row.use);
    if(problem)return item.name+"　"+problem;
  }
  if (pocket.items.some(row => row.source && !placeIds.includes(row.source))) return "请重新选择道具的获取地点。";
  return "";
}
export interface ActivityPortraitCrop extends JsonObject { x:number; y:number }
function validPortraitCrop(value:JsonValue|undefined):value is ActivityPortraitCrop {
  const crop=record(value);
  return !!crop && [crop.x,crop.y].every(n=>typeof n==="number" && n>=0 && n<=100);
}
export function activityPortraitStyle(scale=1,crop?:ActivityPortraitCrop) {
  const position=(crop?.x ?? 50)+"% "+(crop?.y ?? 0)+"%";
  return {scale,objectPosition:position,transformOrigin:position};
}
export interface ActivityContact extends JsonObject {
  name:string;
  task:string;
  schedule:string;
  exceptions?:ShiftDate[];
  remaining:string;
  portrait?:string;
  portraitZoom?:number;
  portraitCrop?:ActivityPortraitCrop;
  category?:string;
  weekdays?: readonly number[];
  costs?:ActivityCost[];
  bring?:MissionItemRequirement[];
  shift?:ActivityShift;
  /** Calculated for visible map options only, never read from an authored contact. */
  onDutyElsewhere?:string;
  /** A fully displaced shift has no upcoming window, even before the handoff. */
  dutyWindow?:{start:number;end:number} | null;
}
export interface MissionItemRequirement extends JsonObject { item:string; quantity:number }
export function missionBringProblem(project:CanonicalProject, value:unknown):string {
  if (value===undefined) return "";
  if (!Array.isArray(value)) return "请选择需要携带的道具。";
  const inventory=readSharedInventory(project).items;
  const seen=new Set<string>();
  for (const row of value) {
    if (!row || !inventory.some(item=>item.id===row.item) || seen.has(row.item) ||
        !Number.isSafeInteger(row.quantity) || row.quantity<1) return "携带清单需要不同的共享道具和正整数数量。";
    seen.add(row.item);
  }
  return "";
}
export interface ActivityShift extends JsonObject { priority?:number; person:string; start:string; end:string; firstDay?:string; durationHours?:string; offerClockAfterClose?:boolean }
export function shiftHour(source:string,values:Readonly<Record<string,unknown>>):number {
  const value=/^\d{1,2}$/.test(source) ? Number(source) : values[source];
  return typeof value==="number" && Number.isFinite(value) && value>=0 && value<=24 ? value : NaN;
}
export function activityTime(hour:number):string {
  if (!Number.isFinite(hour) || hour<0 || hour>24) return "—";
  const minutes=Math.floor(hour*60);
  return [Math.floor(minutes/60),minutes%60].map(n=>String(n).padStart(2,"0")).join(":");
}
export const sceneEntrances=["fade","left","right","rise"] as const;
export const sceneLights=["warm","dusk","cool"] as const;
export interface ActivityScenery extends JsonObject {
  entrance?:typeof sceneEntrances[number];
  light?:typeof sceneLights[number];
  duration?:number;
  delay?:number;
  name:string;
  start:number;
  end:number;
  weekdays?:number[];
  background?:string;
  portrait?:string;
  height?:number;
  x?:number;
  mirror?:true;
  when?:WebLayoutConditionGroup;
}

export function sceneryProblem(project:CanonicalProject,input:unknown,calendar:ActivityCalendar|undefined,map=false):string {
  if (!Array.isArray(input) || input.length>16) return "时段画面最多 16 条。";
  if (!input.length) return "";
  if (!calendar?.hour || !project.variables.variables.some(v=>v.id===calendar.hour && v.type==="number"))
    return "时段画面需要在作品日历里指定当前小时。";
  const images=new Set(webPlayerCoverAssets(project).map(row=>row.assetId ?? row.id));
  for (const [index,row] of input.entries()) {
    const at="时段画面第 "+(index+1)+" 条";
    if (!row || typeof row.name!=="string" || !row.name.trim() || row.name.length>24) return at+"需要 1 至 24 字的名称。";
    if (!Number.isInteger(row.start) || !Number.isInteger(row.end) || row.start<0 || row.start>23 || row.end<0 || row.end>24 || row.start===row.end)
      return at+"的起止时间无效。全天请选择 0 至 24 时。";
    if (row.weekdays!==undefined && (!validActivityWeekdays(row.weekdays) || !calendar.day || !validActivityDate(calendar.startDate) ||
      !project.variables.variables.some(v=>v.id===calendar.day && v.type==="number"))) return at+"请检查星期、起始日和已过天数。";
    if (!row.background && !row.portrait) return at+"需要背景或立绘。";
    if(row.entrance!==undefined && (!sceneEntrances.includes(row.entrance) || !row.portrait) ||
       row.light!==undefined && !sceneLights.includes(row.light) ||
       row.duration!==undefined && (!Number.isInteger(row.duration) || row.duration<100 || row.duration>3000) ||
       row.delay!==undefined && (!Number.isInteger(row.delay) || row.delay<0 || row.delay>2000))
      return at+"请检查入场立绘、时长和延迟。";
    if (map && row.portrait!==undefined) return at+"地图上只替换底图，请移除立绘。";
    for (const key of [row.background,row.portrait]) {
      if (key!==undefined && (typeof key!=="string" || !images.has(key))) return at+"请重新选择图片素材。";
    }
    if (row.height!==undefined && (!Number.isInteger(row.height) || row.height<25 || row.height>160) ||
      row.x!==undefined && (!Number.isInteger(row.x) || row.x<0 || row.x>100) ||
      row.mirror!==undefined && row.mirror!==true) return at+"立绘位置或大小超出范围。";
    const when:unknown=row.when;
    if (when!==undefined && (!isWebLayoutConditionGroup(when) || when.rules.some(r=>
      !project.variables.variables.some(v=>v.id===r.variableId && v.type===typeof r.value)))) return at+"请检查剧情条件。";
  }
  return "";
}

/** Like opening hours, overnight scenes use the weekday on which the shift began. */
export function currentActivityScenery(rules:readonly ActivityScenery[]|undefined,calendar:ActivityCalendar|undefined,values:WebLayoutVariableValues){
  if (!calendar?.hour || !rules?.length) return;
  const hour=values[calendar.hour];
  if (typeof hour!=="number") return;
  return rules.find(rule=>{
    if (!onShift(hour,rule.start,rule.end) || evaluateWebLayoutCondition(rule.when,values)!==true) return false;
    if (!rule.weekdays) return true;
    const day=values[calendar.day];
    if (typeof day!=="number" || !Number.isSafeInteger(day)) return false;
    const previous=rule.start>rule.end && hour<rule.end;
    const date=new Date(Date.parse(calendar.startDate+"T00:00:00Z")+(day-(previous?1:0))*86400000);
    return Number.isFinite(date.getTime()) && rule.weekdays.includes(date.getUTCDay() || 7);
  });
}

export function onShift(hour:number,start:number,end:number):boolean {
  if (!(hour>=0 && hour<24 && start>=0 && start<24 && end>=0 && end<=24)) return false;
  return start>end ? hour>=start || hour<end : hour>=start && hour<end;
}
/** ISO weekdays, Monday = 1. Overnight availability belongs to the day the shift began. */
export const activityWeekLabels = ["一","二","三","四","五","六","日"] as const;

export function validActivityWeekdays(value:unknown): value is readonly number[] {
  return Array.isArray(value) && value.length > 0 && value.length <= 7 &&
    value.every(day => Number.isInteger(day) && day >= 1 && day <= 7) && new Set(value).size === value.length;
}
export function activityWeekLabel(days:readonly number[]):string {
  const sorted = [...days].sort((a,b)=>a-b);
  const names = sorted.map(day=>"周"+activityWeekLabels[day-1]);
  if (days.length === 7) return "每天";
  return sorted.length > 2 && sorted.at(-1)! - sorted[0]! === sorted.length-1
    ? names[0]+"至"+names.at(-1) : names.join("、");
}
export interface ShiftDate extends JsonObject {date:string;open:boolean}
export function validShiftDates(rows:unknown):rows is ShiftDate[] {
  return Array.isArray(rows) && rows.length<=64 && rows.every(r=>r && typeof r.date==="string" &&
    validActivityDate(r.date) && typeof r.open==="boolean") && new Set(rows.map(r=>r.date)).size===rows.length;
}
export function contactWeek(contact:ActivityContact) {
  return {weekdays:contact.weekdays ?? [1,2,3,4,5,6,7],...(contact.exceptions?.length ? {exceptions:contact.exceptions} : {})};
}
export interface ActivityWeekRule extends JsonObject {
  duty?: { person:string; place:string; label:string; priority:number; firstDay?:string };
  exceptions?:ShiftDate[];
  weekdays:readonly number[]; startDate:string; day:string; hour:string; start:string; end:string;
}
export function isActivityWeekRule(value:unknown): value is ActivityWeekRule {
  if (!value || typeof value!=="object") return false;
  const row=value as Record<string,unknown>;
  const duty=record(row.duty as JsonValue | undefined);
  if (row.duty!==undefined && (!duty || typeof duty.person!=="string" || typeof duty.place!=="string" ||
    typeof duty.label!=="string" || typeof duty.priority!=="number" || !Number.isSafeInteger(duty.priority) ||
    duty.priority<0 || duty.priority>99 || (duty.firstDay!==undefined && typeof duty.firstDay!=="string"))) return false;
  return (row.exceptions===undefined || validShiftDates(row.exceptions)) && validActivityWeekdays(row.weekdays) && typeof row.startDate==="string" && validActivityDate(row.startDate) &&
    typeof row.day==="string" && !!row.day && typeof row.hour==="string" && typeof row.start==="string" && typeof row.end==="string";
}
export function dutyDate(rule:ActivityWeekRule,values:Readonly<Record<string,unknown>>) {
  const hour=shiftHour(rule.hour,values), start=shiftHour(rule.start,values), end=shiftHour(rule.end,values);
  const elapsed=values[rule.day];
  if (typeof elapsed!=="number" || !Number.isSafeInteger(elapsed)) return;
  const offset=start>end && hour<end ? elapsed-1 : elapsed;
  const date=new Date(Date.parse(rule.startDate)+offset*86400000);
  if (!Number.isFinite(date.getTime())) return;
  const iso=date.toISOString().slice(0,10);
  const exception=rule.exceptions?.find(row=>row.date===iso)?.open;
  return {offset,iso,exception,open:exception ?? rule.weekdays.includes(date.getUTCDay() || 7)};
}

export function activityWeekClosure(rule:ActivityWeekRule,values:Readonly<Record<string,unknown>>,locale="zh-CN"):string | undefined {
  const elapsed=values[rule.day];
  if (typeof elapsed!=="number" || !Number.isSafeInteger(elapsed)) return "日期待定";
  const base=new Date(rule.startDate+"T00:00:00Z").getUTCDay()+6;
  const overrides=new Map(rule.exceptions?.map(item=>[(Date.parse(item.date)-Date.parse(rule.startDate))/86400000,item.open]));
  const opens=(offset:number)=>overrides.get(elapsed+offset) ?? rule.weekdays.includes(((base+elapsed+offset)%7+7)%7+1);
  const hour=shiftHour(rule.hour,values), start=shiftHour(rule.start,values), end=shiftHour(rule.end,values);
  const carryOver=start>end && hour<end;
  if (opens(carryOver ? -1 : 0)) return;
  for (let offset=carryOver ? 0 : 1;offset<=7*(overrides.size+1);offset++) {
    if (opens(offset)) {
      const date=offset===0 ? "今天" : activityDate(rule.startDate,elapsed+offset,locale);
      return "休息中 · 下次开放 "+date+(Number.isFinite(start) ? " "+activityTime(start) : "");
    }
  }
}
export function activityScheduleChoices(
  board:ActivityBoard, options:readonly {optionId:string; label:string; disabled?:boolean | undefined}[],
  values:WebLayoutVariableValues, hour:number, selectedId:string
) {
  const available=options.flatMap(option=>{
    const contact=board.contacts?.[option.optionId], shift=contact?.shift;
    if (option.disabled || !contact || !shift?.durationHours || (contact.remaining && values[contact.remaining]===0)) return [];
    const start=shiftHour(shift.start,values), end=shiftHour(shift.end,values);
    const duration=shiftHour(shift.durationHours,values);
    if (!onShift(hour,start,end) || !(duration>0)) return [];
    return [{...option,contact,start,end,duration,finishHour:hour+duration,untilClose:end>hour ? end-hour : 24-hour+end}];
  });
  const selected=available.find(place=>place.optionId===selectedId);
  if (!selected) return [];
  const distinct=(a:typeof selected,b:typeof selected)=>a.contact.shift!.person!==b.contact.shift!.person ||
    a.contact.task!==b.contact.task || a.contact.remaining!==b.contact.remaining;
  const others=available.filter(place=>distinct(selected,place) && (selected.duration>=place.untilClose || place.duration>=selected.untilClose));
  if (!others.length) return [];
  return [selected,...others].map(place=>({...place,misses:available.filter(other=>distinct(place,other) && place.duration>=other.untilClose).map(other=>other.contact.task)}));
}
function validPriority(value:unknown): value is number {
  return typeof value==="number" && Number.isSafeInteger(value) && value>=0 && value<=99;
}
export function activityShiftProblem(project:CanonicalProject,shift:ActivityShift):string | undefined {
  if (shift.priority!==undefined && !validPriority(shift.priority)) return "班次优先级应为 0 至 99 的整数。";
  if (!project.characters.characters.some(c=>c.id===shift.person)) return "请为排班选择工程中的角色。";
  if (shift.firstDay && !project.variables.variables.some(v=>v.id===shift.firstDay && v.type==="number")) return "请选择记录首次赴约日期的数值变量。";
  if (shift.durationHours && !(/^[0-9]{1,2}$/.test(shift.durationHours) && Number(shift.durationHours)>=1 && Number(shift.durationHours)<=24)
      && !project.variables.variables.some(v=>v.id===shift.durationHours && v.type==="number")) return "办理时长请选择 1 至 24 小时或数值变量。";
  for (const [source,max] of [[shift.start,23],[shift.end,24]] as const) {
    if (/^\d{1,2}$/.test(source) && Number(source)<=max) continue;
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(source) || !project.variables.variables.some(v=>v.id===source && v.type==="number")) return "时段可填写整点小时或选择数值变量。";
  }
  if (shift.start===shift.end || Number(shift.start)===Number(shift.end)) return "开始和结束时间需不同。";
}
export interface ActivityMapPoint extends JsonObject { x:number; y:number; width?:number; height?:number }
export interface ActivityCalendar extends JsonObject { startDate:string; day:string; hour:string }
/** Hand the map and the mission book the same appointment, weekday and overnight rules. */
export function activityContactHours(contact: ActivityContact, calendar: ActivityCalendar | undefined,
  hour: number, values: WebLayoutVariableValues, locale: string) {
  const complete=!!contact.remaining && values[contact.remaining]===0;
  const shift=contact.shift;
  const start=shift ? shiftHour(shift.start,values) : NaN;
  const end=shift ? shiftHour(shift.end,values) : NaN;
  const duration=shift?.durationHours ? shiftHour(shift.durationHours,values) : NaN;
  const firstDay=shift?.firstDay && values[shift.firstDay], today=calendar && values[calendar.day];
  let appointment="";
  if (shift?.firstDay) {
    if (typeof firstDay!=="number" || firstDay<0 || typeof today!=="number") appointment="日期待定";
    else if (today<firstDay) {
      const date=activityDate(calendar!.startDate,Math.ceil(firstDay),locale==="und"?"zh-CN":locale);
      appointment=(firstDay-today===1?"明日起":"预约日期")+" · "+date;
    }
  }
  const beforeFirstNight=!!shift?.firstDay && today===firstDay && start>end && hour<start;
  const weekly=(contact.weekdays || contact.exceptions?.length) && calendar ? activityWeekClosure({...contactWeek(contact),startDate:calendar.startDate,
    day:calendar.day,hour:calendar.hour,start:shift?.start ?? "",end:shift?.end ?? ""},values,locale==="und"?"zh-CN":locale) : undefined;
  if (!appointment && weekly) appointment=weekly;
  if (!appointment && contact.dutyWindow===null) appointment="本班已调往其他地点";
  if (contact.onDutyElsewhere) appointment="已转岗 · "+contact.onDutyElsewhere;
  const active=!appointment && !beforeFirstNight && onShift(hour,start,end);
  return {complete, start, end, ...contact.dutyWindow, duration, appointment, weekly, active};
}

/** Portraits open the mission brief for a scheduled building, without travelling. */
export function supportsMapPeople(board:JsonObject) {
  return board.layout==="map" && board.mapMarkers==="building" && board.mapSigns==="schedule" &&
    board.contactBookLayout==="missions" && board.missionBrief===true;
}

export function activityMapStatus(contact: ActivityContact | undefined, disabled: boolean,
  calendar: ActivityCalendar | undefined, values: WebLayoutVariableValues, locale: string) {
  const fallback = disabled ? "未开放" : "";
  if (!contact) return fallback;
  const now = calendar && values[calendar.hour];
  const hour = typeof now === "number" ? now : NaN;
  const hours = activityContactHours(contact, calendar, hour, values, locale);
  if (disabled && hours.complete) return "已办完";
  if (contact.onDutyElsewhere || contact.dutyWindow===null) return "已转岗";
  if (disabled && hours.appointment) return hours.weekly === hours.appointment ? "休息中" : hours.appointment.split(" · ")[0];
  if (disabled && !hours.active && hour < hours.start) return activityTime(hours.start) + " 开始";
  if (disabled && hours.start < hours.end && hour >= hours.end) return "已打烊";
  const shortage = quoteActivityCosts(contact.costs ?? [], values).find(cost => !cost.affordable);
  const overtime=calendar && contact.exceptions?.length && dutyDate({...contactWeek(contact),...calendar,
    start:contact.shift?.start ?? "",end:contact.shift?.end ?? ""},values)?.exception;
  if (disabled && shortage) return (overtime?"加班 · ":"")+"缺" + shortage.name;
  return !disabled && hours.active ? activityTime(hours.end) + " 结束" : !disabled && overtime ? "加班" : fallback;
}

export interface ActivityBoardColors extends JsonObject { surface:string; text:string; accent:string }
export const activityBoardColors:ActivityBoardColors = {surface:"#08080b",text:"#efedf0",accent:"#ff97bd"};
const validColor = (v:unknown): v is string => typeof v === "string" && /^#[\da-f]{6}$/i.test(v);
type Scope = {sceneId: string; choiceId: string};
const record = (v: JsonValue | undefined): JsonObject | undefined => v && typeof v === "object" && !Array.isArray(v) ? v as JsonObject : undefined;

export function validActivityDate(date: string): boolean {
  if (!/^\d{4}-\d\d-\d\d$/.test(date)) return false;
  const time = Date.parse(date + "T00:00:00Z");
  return Number.isFinite(time) && new Date(time).toISOString().startsWith(date + "T");
}
export function activityDate(date: string, elapsed: number, locale: string): string {
  if (!validActivityDate(date) || !Number.isSafeInteger(elapsed)) return "";
  const time = Date.parse(date + "T00:00:00Z") + elapsed * 86400000;
  if (!Number.isFinite(new Date(time).getTime())) return "";
  const parts = new Intl.DateTimeFormat(locale, {month:"2-digit", day:"2-digit", weekday:"short", timeZone:"UTC"}).formatToParts(time);
  return parts.map((part,index) => part.type === "weekday" && index > 0 && parts[index - 1]?.type !== "literal" ? " " + part.value : part.value).join("");
}
export function activityText(text: string, values: WebLayoutVariableValues): string {
  return text.replace(/\{([\w-]+)\}/g, (token, id: string) => Object.hasOwn(values, id) ? String(values[id]) : token);
}
export function readActivityCalendar(project: CanonicalProject): ActivityCalendar | undefined {
  const calendar = record(project.variables.preservedFields?.activityCalendar);
  if (!calendar || typeof calendar.startDate !== "string" || !validActivityDate(calendar.startDate)
      || typeof calendar.day !== "string" || typeof calendar.hour !== "string") return;
  return {startDate:calendar.startDate, day:calendar.day, hour:calendar.hour};
}
export function applyActivityCalendar(project: CanonicalProject, calendar: ActivityCalendar): CanonicalProject {
  if (!validActivityDate(calendar.startDate)) throw Error("请选择有效的起始日期。");
  for (const id of [calendar.day,calendar.hour]) {
    if (id && !project.variables.variables.some(v => v.type === "number" && v.id === id)) throw Error("日历需要数值变量。");
  }
  return {...project, variables:{...project.variables, preservedFields:{...project.variables.preservedFields,activityCalendar:{...calendar}}}};
}
export function defaultActivityPoint(index:number, count:number): ActivityMapPoint {
  const columns = Math.ceil(Math.sqrt(Math.max(count,1) * 1.5));
  const rows = Math.ceil(Math.max(count,1) / columns);
  return {x:Math.round(100*((index % columns)+1)/(Math.min(count,columns)+1)), y:Math.round(100*(Math.floor(index/columns)+1)/(rows+1))};
}
/** Project coordinates are the center of a building's hit area. Keep edge locations reachable in full. */
export function activityMapPlacement(point:ActivityMapPoint, building:boolean) {
  if (!building) return {left:point.x+"%",top:point.y+"%",translate:`-${point.x}% -${point.y}%`};
  const width=point.width ?? 16, height=point.height ?? 18;
  const center=(position:number,size:number)=>Math.min(100-size/2,Math.max(size/2,position))+"%";
  return {left:center(point.x,width),top:center(point.y,height),width:width+"%",height:height+"%",translate:"-50% -50%"};
}
// Keep the header and the two-line objective bar outside all actionable regions.
// Runtime and placement editor use the same normalized rectangle.
export function sceneActionBox(point:ActivityMapPoint) {
  const width=Math.max(4,Math.min(32,point.width ?? 16));
  const height=Math.max(5,Math.min(32,point.height ?? 16));
  const x=Math.max(width/2,Math.min(100-width/2,point.x));
  const y=Math.max(13+height/2,Math.min(79-height/2,point.y));
  return {x,y,width,height};
}

export function sceneActionsOverlap(a:ActivityMapPoint,b:ActivityMapPoint) {
  const first=sceneActionBox(a),second=sceneActionBox(b);
  return Math.abs(first.x-second.x)*2 < first.width+second.width
    && Math.abs(first.y-second.y)*2 < first.height+second.height;
}

// Mutually exclusive branches may deliberately share the same prop. Keep the
// first visible action there and put any other active choices in the dock.
export function sceneActionPlacements(board:ActivityBoard,ids:readonly string[]) {
  const occupied:ReturnType<typeof sceneActionBox>[]=[];
  return ids.map(id=>{
    if(!board.sceneActions || !Object.hasOwn(board.sceneActions,id) || id===board.back)return;
    const box=sceneActionBox(board.sceneActions[id]!);
    if(occupied.some(other=>sceneActionsOverlap(other,box)))return;
    occupied.push(box);
    return box;
  });
}

function mapPoints(value:JsonValue | undefined): Record<string,ActivityMapPoint> {
  const points:Record<string,ActivityMapPoint> = Object.create(null);
  for (const [id,entry] of Object.entries(record(value) ?? {})) {
    const point = record(entry);
    if (point && typeof point.x === "number" && typeof point.y === "number"
        && [point.x,point.y].every(n => Number.isFinite(n) && n >= 0 && n <= 100)) {
      const dimension = (v:unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 1 && v <= 100;
      points[id] = {x:point.x,y:point.y,...(dimension(point.width)?{width:point.width}:{}),...(dimension(point.height)?{height:point.height}:{})};
    }
  }
  return points;
}
export function readActivityBoard(project: CanonicalProject, scope: Scope, strictCosts = false): ActivityBoard | undefined {
  const raw = record(record(project.scripts[scope.sceneId]?.preservedFields?.activityBoards)?.[scope.choiceId]);
  if (!raw || (raw.layout !== "journal" && raw.layout !== "counter" && raw.layout !== "map")) return;
  const field = (key: string) => typeof raw[key] === "string" ? raw[key] as string : "";
  const notes: Record<string,string> = Object.fromEntries(Object.entries(record(raw.notes) ?? {}).filter((entry): entry is [string,string] => typeof entry[1] === "string"));
  const paged = raw.layout==="counter" && !!raw.pageSize;
  let scenery:ActivityScenery[] | undefined;
  if (raw.scenery!==undefined) {
    const issue=sceneryProblem(project,raw.scenery,raw.sharedCalendar ? readActivityCalendar(project) : undefined,raw.layout==="map");
    if (issue && strictCosts) throw Error(issue);
    if (!issue && Array.isArray(raw.scenery) && raw.scenery.length) scenery=raw.scenery as ActivityScenery[];
  }
  if (strictCosts && paged && (raw.shelfGrid!==undefined && raw.shelfGrid!==true || raw.shelfArt!==undefined && raw.shelfArt!==true ||
      raw.checkoutDialog!==undefined && (raw.checkoutDialog!==true || raw.activation!=="confirm") ||
      raw.checkoutLabel!==undefined && (!raw.checkoutDialog || !field("checkoutLabel").trim() || field("checkoutLabel").length>12))) {
    throw Error("请检查货架插画和购买确认方式。");
  }
  const shelfGoods=raw.layout==="counter" && raw.pageSize ? readShelfGoods(raw.shelfGoods,project,strictCosts) : {};
  const link = paged ? record(raw.restock) : undefined;
  const restock:ShelfRestock|undefined = link && typeof link.sceneId==="string" && Object.hasOwn(project.scripts,link.sceneId)
    && typeof link.label==="string" && link.label.trim() && link.label.length<=8
    ? {sceneId:link.sceneId,label:link.label.trim()} : undefined;
  if (strictCosts && paged && raw.restock!==undefined && !restock) throw Error("请检查补货场景和时间标签。");
  if (restock) {
    const sources=shelfRestockSources(project,restock.sceneId,shelfGoods);
    const rules=record(link?.rules);
    const calendar=readActivityCalendar(project);
    for (const [id,rule] of Object.entries(rules ?? {})) {
      const problem=deliveryProblem(project,calendar,restock.sceneId,id,validDelivery(rule) ? rule : undefined);
      if(!validDelivery(rule) || !sources.has(id) || sources.get(id)===id || problem) {
        if(strictCosts)throw Error(problem || "动态库存需要可识别的补货来源、进货日和库存上限。");
        continue;
      }
      (restock.rules ??= {})[id]=rule;
    }
    for (const good of Object.values(shelfGoods)) {
      const rule=good.stock && restock.rules?.[good.stock];
      if(rule && calendar)good.delivery={...rule,day:calendar.day,startDate:calendar.startDate};
      const source=good.stock ? sources.get(good.stock) : undefined;
      if (source!==undefined) good.refill=source;
    }
  }
  const colors = record(raw.colors);
  const shortcut = record(raw.pageShortcut);
  const home = record(shortcut?.home);
  const phoneTitle = (v:unknown) => typeof v==="string" && v.trim().length<=12 ? v.trim() : "";
  const homeTitle = phoneTitle(home?.title);
  const peopleTitle = phoneTitle(home?.contacts);
  const pocketTitle = phoneTitle(home?.items);
  const contacts:Record<string,ActivityContact> = Object.create(null);
  for(const [id,value] of Object.entries(record(raw.contacts) ?? {})) {
    const entry=record(value);
    if (entry && typeof entry.name==="string" && entry.name.trim() && typeof entry.task==="string" && entry.task.trim()) {
      const shift=record(entry.shift);
      if(strictCosts && shift?.priority!==undefined && !validPriority(shift.priority))throw Error("班次优先级应为 0 至 99 的整数。");
      if(strictCosts && entry.exceptions!==undefined && !validShiftDates(entry.exceptions))throw Error("日期例外不能重复或留空。");
      if (strictCosts && entry.weekdays!==undefined && !validActivityWeekdays(entry.weekdays)) throw Error("每周开放日至少选择一天，且不能重复。");
      if (strictCosts && entry.costs !== undefined && !isActivityCostList(entry.costs)) throw Error("委托资源配置无效。");
      if (strictCosts && entry.portraitCrop!==undefined && !validPortraitCrop(entry.portraitCrop)) throw Error("头像取景位置应在 0% 至 100% 之间。");
      const bringProblem=missionBringProblem(project,entry.bring);
      if (strictCosts && bringProblem) throw Error(bringProblem);
      contacts[id]={name:entry.name,task:entry.task,schedule:typeof entry.schedule==="string"?entry.schedule:"",remaining:typeof entry.remaining==="string"?entry.remaining:"",
        ...(shift && typeof shift.person==="string" && typeof shift.start==="string" && typeof shift.end==="string" ? {shift:{person:shift.person,start:shift.start,end:shift.end,...(validPriority(shift.priority)?{priority:shift.priority}:{}),...(shift.offerClockAfterClose===true ? {offerClockAfterClose:true} : {}),...(typeof shift.firstDay==="string" && shift.firstDay ? {firstDay:shift.firstDay} : {}),...(typeof shift.durationHours==="string" && shift.durationHours ? {durationHours:shift.durationHours} : {})}} : {}),
        ...(validShiftDates(entry.exceptions) && entry.exceptions.length ? {exceptions:entry.exceptions} : {}),
        ...(validActivityWeekdays(entry.weekdays) ? {weekdays:entry.weekdays} : {}),
        ...(typeof entry.portrait==="string" && entry.portrait ? {portrait:entry.portrait}:{}),
        ...(!bringProblem && Array.isArray(entry.bring) && entry.bring.length ? {bring:entry.bring as MissionItemRequirement[]} : {}),
        ...(isActivityCostList(entry.costs) && entry.costs.length ? {costs:entry.costs} : {}),
        ...(typeof entry.category==="string" && entry.category.trim() ? {category:entry.category.trim()}:{}),
        ...(validPortraitCrop(entry.portraitCrop) ? {portraitCrop:entry.portraitCrop} : {}),
        ...(typeof entry.portraitZoom==="number" && entry.portraitZoom>=1 && entry.portraitZoom<=3 ? {portraitZoom:entry.portraitZoom}:{})};
    }
  }
  const entry = record(raw.missionEntry);
  const missionEntry = raw.layout === "map" && raw.contactBookLayout === "missions" &&
    typeof entry?.flag === "string" && typeof entry.category === "string" &&
    project.variables.variables.some(variable => variable.id === entry.flag && variable.type === "boolean")
    ? {flag: entry.flag, category: entry.category.trim()} : undefined;
  if (strictCosts && raw.missionEntry !== undefined && !missionEntry) throw Error("请为打开委托的入口选择有效的开关。");
  if (strictCosts && raw.missionPocket !== undefined && !isMissionPocket(raw.missionPocket)) throw Error("委托背包配置无效。");
  let summary: ActivitySummary | undefined;
  if (raw.summary !== undefined && raw.layout!=="map" && !(raw.layout==="counter" && raw.pageSize) && (raw.scenePanel==="left" || raw.scenePanel==="right")) {
    const choice=project.scripts[scope.sceneId]?.statements.find(row=>row.id===scope.choiceId && row.kind==="choice");
    const actions=(Array.isArray(choice?.options) ? choice.options : []).flatMap(option=>{
      const id=record(option)?.id;
      return typeof id==="string" && id!==raw.back ? [id] : [];
    });
    const issue = activitySummaryProblem(project,raw.summary,actions);
    if (issue && strictCosts) throw Error(issue);
    if (!issue) {
      summary=raw.summary as ActivitySummary;
      // Re-read linked values after script undo/redo, including changes made in the writer.
      if (summary.tomorrow && summary.rows.some(row=>row.restockScene)) {
        summary={...summary,rows:summary.rows.map(row=>{
          const {restockScene,next,...plain}=row;
          if (!restockScene || typeof restockScene!=="string") return row;
          const source=shelfRestockSources(project,restockScene,{stock:{stock:row.variable}}).get(row.variable);
          return source===undefined ? plain : {...row,next:source};
        })};
      }
    }
  }
  if(summary?.tomorrow){
    const options=project.scripts[scope.sceneId]?.statements.find(s=>s.id===scope.choiceId)?.options;
    const targets=new Set(Array.isArray(options) ? options.flatMap(o=>{
      const opt=record(o);
      return opt && (!summary?.review || opt.id===summary.review.optionId) ? [opt.targetSceneId] : [];
    }) : []);
    const calendar=readActivityCalendar(project);
    const schedules=new Map<string,{schedule:DeliverySchedule;scene:string}>();
    if(calendar)for(const script of Object.values(project.scripts)){
      for(const row of Object.values(record(script.preservedFields?.activityBoards) ?? {})){
        const refill=record(record(row)?.restock);
        if(typeof refill?.sceneId!=="string" || !targets.has(refill.sceneId))continue;
        for(const [id,rule] of Object.entries(record(refill.rules) ?? {})){
          if(validDelivery(rule))schedules.set(id,{scene:refill.sceneId,schedule:{...rule,day:calendar.day,startDate:calendar.startDate}});
        }
      }
    }
    summary={...summary,rows:summary.rows.map(({delivery,...row})=>{
      const planned=schedules.get(row.variable);
      if(!planned || row.next===undefined)return row;
      const value=shelfRestockSources(project,planned.scene,{stock:{stock:row.variable}}).get(row.variable);
      return value===row.next ? {...row,delivery:planned.schedule} : row;
    })};
  }
  const preference=raw.layout==="map" || paged ? raw.routePreference : undefined;
  const routePreference=typeof preference==="string" && project.variables.variables.some(v=>v.id===preference && v.type==="string") ? preference : undefined;
  if (strictCosts && preference!==undefined && !routePreference) throw Error("跟踪目标需要文本变量。");
  let routeHints: ActivityRouteHint[] | undefined;
  if ((raw.layout === "map" || raw.layout === "journal" || paged) && (raw.routeHints !== undefined || strictCosts && isMissionPocket(raw.missionPocket))) {
    const statement = project.scripts[scope.sceneId]?.statements.find(row => row.id === scope.choiceId);
    const targets = (Array.isArray(statement?.options) ? statement.options : []).flatMap(option => {
      const id = record(option)?.id;
      return typeof id === "string" && (raw.layout==="journal" || id !== raw.back) ? [id] : [];
    });
    if (raw.layout === "map" && strictCosts && isMissionPocket(raw.missionPocket)) {
      const issue = missionPocketProblem(project, raw.missionPocket, targets.filter(id=>id!==raw.clockOption));
      if (issue) throw Error(issue);
    }
    if (raw.routeHints !== undefined) {
      const issue = activityRouteProblem(project, targets, raw.routeHints);
      if (strictCosts && issue) throw Error(issue);
      if (!issue) routeHints = raw.routeHints as ActivityRouteHint[];
    }
  }
  if (strictCosts && raw.planner!==undefined) {
    if (!validActivityPlanner(raw.planner)) throw Error("周计划配置无效。");
    ensurePlannerVariables(project, raw.planner);
  }
  const relationIssue=raw.layout==="map" && relationshipProblem(project,contacts,raw.relationships);
  if(strictCosts && relationIssue)throw Error(relationIssue);
  const quick=raw.layout==="journal" && resolvePocketLink(project,raw.pocketLink);
  if(strictCosts && raw.layout==="journal" && raw.pocketLink!==undefined && !quick)throw Error("背包快捷操作已失效。");
  const linkedPerson=raw.layout==="journal" && resolveRelationship(project,raw.relationSource);
  if(strictCosts && raw.layout==="journal" && raw.relationSource!==undefined && !linkedPerson)
    throw Error("签收页引用的人物关系不存在，请重新选择。");
  const chain=raw.layout==="journal" ? raw.storyChain as StoryChain|undefined : undefined;
  const sides=(raw.sideStories ?? []) as StoryChain[];
  const journal=chain && project.scripts[scope.sceneId]?.statements.find(row=>row.id===scope.choiceId && row.kind==="choice");
  const entryIds=new Set((Array.isArray(journal?.options)?journal.options:[]).flatMap(option=>{
    const id=record(option)?.id;
    return typeof id==="string" && id!==raw.back && id!==raw.clockOption?[id]:[];
  }));
  const chainIssue=!Array.isArray(sides) || sides.length && !chain ? "请先设置主线任务。" :
    chain && storyGroupProblem(project,[chain,...sides],field("funds"),raw.sharedCalendar ? readActivityCalendar(project)?.day ?? "" : field("day"),entryIds,true);
  if(strictCosts && chainIssue)throw Error(chainIssue);
  return { ...(chain && !chainIssue ? {storyChain:chain,...(sides.length?{sideStories:sides}:{})} : {}),...(restock ? {restock} : {}),
    ...(raw.layout==="map" && !relationIssue && Array.isArray(raw.relationships) && raw.relationships.length
      ? {relationships:raw.relationships as ActivityRelationship[]} : {}),
    ...(quick ? {pocketLink:quick.link} : {}),
    ...(linkedPerson ? {relationSource:linkedPerson.source} : {}), ...(Object.keys(shelfGoods).length ? {shelfGoods} : {}), ...(missionEntry ? {missionEntry} : {}), ...(raw.layout === "map" && isMissionPocket(raw.missionPocket) ? {missionPocket: raw.missionPocket} : {}),
    ...(summary ? {summary} : {}),
    ...(raw.layout==="map" && raw.routeFocus===true ? {routeFocus:true} : {}),
    ...(routeHints?.length ? {routeHints,...(routePreference ? {routePreference} : {})} : {}),
    ...(paged && raw.shelfGrid===true ? {shelfGrid:true} : {}),
    ...(paged && raw.shelfTags===true ? {shelfTags:true} : {}),
    ...(paged && raw.shelfArt===true ? {shelfArt:true} : {}),
    ...(paged && raw.activation==="confirm" && raw.checkoutDialog===true ? {checkoutDialog:true,
      ...(field("checkoutLabel").trim() ? {checkoutLabel:field("checkoutLabel").trim().slice(0,12)} : {})} : {}),
    ...(raw.layout!=="map" && !(raw.layout==="counter" && raw.pageSize) && (raw.scenePanel==="left" || raw.scenePanel==="right") ? {scenePanel:raw.scenePanel} : {}),
    ...(raw.layout==="map" && raw.contactBookLayout==="missions" && raw.readyMissionsFirst===true ? {readyMissionsFirst:true} : {}),
    ...(raw.layout==="map" && raw.contactBookLayout==="missions" && raw.missionBrief===true ? {missionBrief:true} : {}),
    ...(raw.layout === "map" && typeof raw.missionHint === "string" && raw.missionHint.trim() ? {missionHint: raw.missionHint} : {}),
    ...(raw.layout==="map" && validActivityPlanner(raw.planner) ? {planner:raw.planner} : {}), layout:raw.layout, startDate:field("startDate"), day:field("day"), funds:field("funds"), currency:field("currency"), back:field("back"), notes,
    ...(typeof raw.pageSize === "number" && Number.isInteger(raw.pageSize) && raw.pageSize >= 1 && raw.pageSize <= 10 ? {pageSize:raw.pageSize} : {}),
    ...(typeof raw.receiptVariable === "string" && raw.receiptVariable ? {receiptVariable:raw.receiptVariable} : {}),
    ...(raw.sharedCalendar === true ? {sharedCalendar:true} : {}),
    ...(raw.layout === "map" && shortcut && isWebCustomPageId(shortcut.pageId) ? {pageShortcut:{
      ...(typeof shortcut.agendaLabel==="string" && shortcut.agendaLabel.trim() && shortcut.agendaLabel.trim().length<=12
        ? {agendaLabel:shortcut.agendaLabel.trim(), ...(homeTitle ? {home:{title:homeTitle,...readPhoneLook(home),
          ...(peopleTitle ? {contacts:peopleTitle} : {}), ...(pocketTitle ? {items:pocketTitle} : {})}} : {})} : {}),
      pageId:shortcut.pageId, ...(shortcut.key==="c" || shortcut.key==="z" || shortcut.key==="cz" ? {key:shortcut.key} : {}), ...(typeof shortcut.pendingVariable==="string" && shortcut.pendingVariable ? {pendingVariable:shortcut.pendingVariable} : {})
    }} : {}),
    ...(typeof raw.clockOption==="string" && raw.clockOption ? {clockOption:raw.clockOption} : {}),
    ...(scenery ? {scenery} : {}),
    ...(typeof raw.mapImage === "string" ? {mapImage:raw.mapImage} : {}),
    ...(raw.layout==="map" && raw.uniqueShifts===true ? {uniqueShifts:true} : {}),
    ...(raw.mapMarkers === "building" ? {mapMarkers:"building"} : {}),
    ...(raw.layout==="map" && (raw.visitGuide==="blocked" || raw.visitGuide==="contacts") ? {visitGuide:raw.visitGuide} : {}),
    ...(supportsMapPeople(raw) && raw.mapPeople===true ? {mapPeople:true} : {}),
    ...(raw.layout==="map" && raw.mapMarkers==="building" && (raw.mapSigns==="names" || raw.mapSigns==="schedule") ? {mapSigns:raw.mapSigns} : {}),
    ...(raw.layout==="journal" && (raw.scenePanel==="left" || raw.scenePanel==="right") && raw.sceneActions
      ? {sceneActions:mapPoints(raw.sceneActions)} : {}),
    ...(raw.places ? {places:mapPoints(raw.places)} : {}),
    ...(record(raw.categoryImages) ? {categoryImages:Object.fromEntries(Object.entries(record(raw.categoryImages)!).filter((pair):pair is [string,string]=>typeof pair[1]==="string" && !!pair[1]))} : {}),
    ...(Object.keys(contacts).length ? {contacts} : {}),
    ...(raw.hideCompletedContacts===true ? {hideCompletedContacts:true} : {}),
    ...(typeof raw.contactBookTitle === "string" && raw.contactBookTitle.trim() ? {contactBookTitle:raw.contactBookTitle} : {}),
    ...(typeof raw.itineraryTitle === "string" && raw.itineraryTitle.trim() ? {itineraryTitle:raw.itineraryTitle} : {}),
    ...(raw.contactBookLayout==="missions" ? {contactBookLayout:"missions"} : {}),
    ...(raw.showFinishTime===true ? {showFinishTime:true} : {}),
    ...(raw.itineraryLayout==="missions" ? {itineraryLayout:"missions"} : {}),
    ...(raw.layout==="map" && raw.missionDisplay==="overlay" && (raw.contactBookLayout==="missions" || raw.itineraryLayout==="missions")
      ? {missionDisplay:"overlay"} : {}),
    ...(validColor(raw.itineraryAccent) ? {itineraryAccent:raw.itineraryAccent as string} : {}),
    ...(colors && validColor(colors.surface) && validColor(colors.text) && validColor(colors.accent) ?
      {colors:{surface:colors.surface,text:colors.text,accent:colors.accent}} : {}),
    ...(raw.activation === "confirm" ? {activation:"confirm"} : {}) };
}
export function applyActivityBoard(project: CanonicalProject, scope: Scope, board: ActivityBoard | undefined): CanonicalProject {
  const script = project.scripts[scope.sceneId];
  const step = script?.statements.find(s => s.kind === "choice" && s.id === scope.choiceId);
  if (!script || !step) throw Error("请选择一个剧情分支。");
  const options = new Set(Array.isArray(step.options) ? step.options.map(opt => record(opt)?.id) : []);
  const {activityBoards, ...rest} = script.preservedFields ?? {};
  const next = {...record(activityBoards)};
  if(record(next[scope.choiceId])?.relationships){
    const blocked=removedRelationshipReference(project,scope,board?.layout==="map" ? board.relationships : undefined);
    if(blocked)throw Error("「"+blocked+"」正在展示这份人物关系，请先在该页解除引用。");
  }
  if (board) {
    if (board.scenery!==undefined) {
      const issue=sceneryProblem(project,board.scenery,board.sharedCalendar ? readActivityCalendar(project) : undefined,board.layout==="map");
      if (issue) throw Error(issue);
    }
    if (board.pageSize !== undefined && (!Number.isInteger(board.pageSize) || board.pageSize < 1 || board.pageSize > 10)) throw Error("每页需显示 1 至 10 件商品。");
    if (board.receiptVariable && !project.variables.variables.some(v=>v.id===board.receiptVariable && v.type==="string")) throw Error("货架回执需要文本变量。");
    if (board.colors && ![board.colors.surface,board.colors.text,board.colors.accent].every(validColor)) throw Error("请选择有效的画面颜色。");
    if (board.itineraryAccent && !validColor(board.itineraryAccent)) throw Error("请选择有效的任务分类颜色。");
    if (board.day && !validActivityDate(board.startDate)) throw Error("请选择有效的起始日期。");
    for (const id of [board.day,board.funds]) {
      if (id && !project.variables.variables.some(v => v.type === "number" && v.id === id)) throw Error("请选择数值变量。");
    }
    const clockOption=options.has(board.clockOption ?? "") && board.clockOption!==board.back ? board.clockOption : undefined;
    const placeIds = [...options].filter((id):id is string=>typeof id === "string" && id !== board.back && id !== clockOption);
    const points = mapPoints(board.places);
    const targets = mapPoints(board.sceneActions);
    const attached = placeIds.flatMap(id => targets[id] ? [[id,sceneActionBox(targets[id])]] : []);
    const contacts=Object.entries(board.contacts ?? {}).filter(([id,entry])=>placeIds.includes(id) && (board.layout==="map" || (entry.name.trim() && entry.task.trim())));
    if (board.layout==="map" && board.uniqueShifts && (!board.sharedCalendar || !readActivityCalendar(project)?.day || !readActivityCalendar(project)?.hour))
      throw Error("同一角色只在一处当班需要作品日历的日期和时钟。");
    for(const [,entry] of contacts) {
      if(entry.exceptions && (!validShiftDates(entry.exceptions) || board.layout!=="map" || !board.sharedCalendar || !readActivityCalendar(project)?.day))
        throw Error("请先启用作品日历并移除重复或无效的日期。");
      if (entry.weekdays && (!validActivityWeekdays(entry.weekdays) || board.layout!=="map" || !board.sharedCalendar || !readActivityCalendar(project)?.day))
        throw Error("每周开放日需要地图使用作品日历、记录已过天数并选中至少一天。");
      const bringProblem=missionBringProblem(project,entry.bring);if(bringProblem)throw Error(bringProblem);
      if (entry.costs) {const issue=activityCostProblem(project,entry.costs);if(issue) throw Error(issue);}
      if (entry.shift && board.layout==="map") {
        if (!board.sharedCalendar || !readActivityCalendar(project)?.hour) throw Error("排班需要启用作品日历并选择当前小时。");
        if (entry.shift.firstDay && !readActivityCalendar(project)?.day) throw Error("预约需要在作品日历中选择已过天数。");
        const problem=activityShiftProblem(project,entry.shift);
        if (problem) throw Error(problem);
      }
      if (!entry.name.trim() || !entry.task.trim()) throw Error("请填写联系人和委托名称。");
      if(entry.portraitCrop!==undefined && !validPortraitCrop(entry.portraitCrop)) throw Error("头像取景位置应在 0% 至 100% 之间。");
      if(entry.portraitZoom!=null && !(entry.portraitZoom>=1 && entry.portraitZoom<=3)) throw Error("头像放大倍率应在 1 至 3 之间。");
      if(entry.remaining && !project.variables.variables.some(v=>v.id===entry.remaining && v.type==="number")) throw Error("请选择有效的任务剩余次数变量。");
    }
    const relationIssue=board.layout==="map" && relationshipProblem(project,Object.fromEntries(contacts),board.relationships);
    if(relationIssue)throw Error(relationIssue);
    const linkedPerson=board.layout==="journal" && resolveRelationship(project,board.relationSource);
    if(board.layout==="journal" && board.relationSource && !linkedPerson)throw Error("请重新选择要展示的人物关系。");
    const {storyChain,sideStories=[],pocketLink,relationships,relationSource:_source,clockOption:_previousClock,pageShortcut,planner,missionPocket,missionHint,missionEntry,missionBrief,missionDisplay,readyMissionsFirst,shelfGoods,restock,routeHints,routePreference,routeFocus,scenePanel,sceneActions,summary,shelfTags,shelfArt,shelfGrid,checkoutDialog,checkoutLabel,mapSigns,mapPeople,visitGuide,...settings}=board;
    if (supportsActivitySummary(board) && summary !== undefined) {
      const issue = activitySummaryProblem(project,summary,[...options].filter((id):id is string=>typeof id==="string" && id!==board.back));
      if (issue) throw Error(issue);
    }
    const supportsRoute = board.layout==="journal" || board.layout==="map" || (board.layout==="counter" && !!board.pageSize);
    if (supportsRoute && board.layout!=="journal" && routeHints?.length && routePreference) {
      if (routePreference===nextActivityGoalVariable(project)) {
        project={...project,variables:{...project.variables,variables:[...project.variables.variables,
          {id:routePreference,name:"跟踪目标",type:"string",scope:"story",defaultValue:""}]}};
      } else if (!project.variables.variables.some(v=>v.id===routePreference && v.type==="string")) {
        throw Error("跟踪目标需要文本变量。");
      }
    }
    if (supportsRoute && routeHints !== undefined) {
      const targets=board.layout==="journal" ? [...options].filter((id):id is string=>typeof id==="string")
        : clockOption ? [...placeIds,clockOption] : placeIds;
      const issue = activityRouteProblem(project,targets,routeHints);
      if (issue) throw Error(issue);
    }
    const openMissions = board.layout === "map" && board.contactBookLayout === "missions" && missionEntry;
    if (openMissions && (!project.variables.variables.some(v => v.id === openMissions.flag && v.type === "boolean") ||
      typeof openMissions.category !== "string" || !contacts.length)) throw Error("请先配置委托，并选择打开委托用的开关。");
    if (board.layout === "map" && missionPocket) {
      const issue = missionPocketProblem(project, missionPocket, placeIds);
      if (issue) throw Error(issue);
    }
    if(board.layout==="map" && planner){
      const calendar=readActivityCalendar(project);
      if(!board.sharedCalendar || !calendar?.day || !calendar.hour) throw Error("周计划需要作品日历、已过天数和当前小时。");
      if(!validActivityPlanner(planner) || planner.activities.some(a=>!placeIds.includes(a.optionId))) throw Error("请检查周计划的时段、地点和活动名称。");
      project=ensurePlannerVariables(project,planner);
    }
    if (board.layout==="map" && pageShortcut) {
      if (!readWebPlayerAppearance(project)?.skin?.layout?.pages?.some(page=>page.id===pageShortcut.pageId && page.layout.enabled)) throw Error("请选择已启用的自定义页面。");
      if (pageShortcut.agendaLabel!==undefined && (!pageShortcut.agendaLabel.trim() || pageShortcut.agendaLabel.trim().length>12))
        throw Error("请填写 1 到 12 个字符的手机行动页签名称。");
      const home = pageShortcut.home;
      if (home && (!pageShortcut.agendaLabel || !home.title?.trim() ||
        [home.title,home.contacts,home.items].some(name=>name!==undefined && (!name.trim() || name.trim().length>12))))
        throw Error("请填写手机首页标题和已启用的应用名称，每项最多 12 字。");
      if (home) {
        const look=readPhoneLook(home);
        if(home.shortcuts!==undefined){
          if(!Array.isArray(home.shortcuts) || (look.shortcuts?.length ?? 0)!==home.shortcuts.length)
            throw Error("手机快捷入口最多三个，名称限 1 到 6 个字，目标不能重复。");
          const pages=readWebPlayerAppearance(project)?.skin?.layout?.pages;
          for(const link of home.shortcuts) {
            const valid=link.kind==="place"
              ? options.has(link.target) && link.target!==board.back && link.target!==clockOption
              : link.target!==pageShortcut.pageId && pages?.some(p=>p.id===link.target && p.layout.enabled && !p.detailBindings);
            if(!valid)throw Error("请为「"+link.label+"」选择可用的地点或独立页面。");
          }
        }
        if (home.contactView!==look.contactView || home.firstCategory!==look.firstCategory ||
            home.layout!==look.layout || home.theme!==look.theme || home.motion!==look.motion ||
          (home.order!==undefined && !look.order) ||
          (home.icons!==undefined && Object.keys(home.icons).length!==Object.keys(look.icons ?? {}).length))
          throw Error("请检查手机首页的应用顺序、图标与过渡方式。");
      }
      if (pageShortcut.pendingVariable && !project.variables.variables.some(v=>v.id===pageShortcut.pendingVariable && v.type==="boolean")) throw Error("页面提醒需要开关变量。");
    }
    const displayedGoods=board.layout==="counter" && board.pageSize
      ? Object.fromEntries(Object.entries(readShelfGoods(shelfGoods,project,true)).filter(([id])=>options.has(id) && id!==board.back)) : {};
    const refill=board.layout==="counter" && board.pageSize ? restock : undefined;
    if (refill && (!Object.hasOwn(project.scripts,refill.sceneId) || !refill.label?.trim() || refill.label.length>8))
      throw Error("请检查补货场景和时间标签。");
    if(board.layout==="journal" && storyChain){
      const issue=storyGroupProblem(project,[storyChain,...sideStories],board.funds,board.sharedCalendar ? readActivityCalendar(project)?.day ?? "" : board.day,new Set(placeIds));
      if(issue)throw Error(issue);
      for(const chain of [storyChain,...sideStories])project=ensureStoryProgress(project,chain);
    }
    next[scope.choiceId] = {...settings,
      ...(board.layout==="journal" && storyChain ? {storyChain,...(sideStories.length?{sideStories}:{})} : {}),
      ...(refill ? {restock:{sceneId:refill.sceneId,label:refill.label.trim(),...(refill.rules ? {rules:refill.rules} : {})}} : {}),
      ...(board.layout==="counter" && board.pageSize && shelfGrid ? {shelfGrid:true} : {}),
      ...(board.layout==="counter" && board.pageSize && shelfTags ? {shelfTags:true} : {}),
      ...(board.layout==="counter" && board.pageSize && shelfArt ? {shelfArt:true} : {}),
      ...(board.layout==="counter" && board.pageSize && board.activation==="confirm" && checkoutDialog ? {checkoutDialog:true,
        ...(checkoutLabel?.trim() ? {checkoutLabel:checkoutLabel.trim().slice(0,12)} : {})} : {}),
      ...(supportsActivitySummary(board) && summary ? {summary:{...summary,rows:summary.rows.map(({delivery,...row})=>row)}} : {}),
      ...(board.layout==="map" && relationships?.length ? {relationships} : {}),
      ...(board.layout==="journal" && pocketLink ? {pocketLink} : {}),
      ...(linkedPerson ? {relationSource:linkedPerson.source} : {}),
      ...(board.layout==="map" && routeFocus===true ? {routeFocus:true} : {}),
      ...(supportsRoute && routeHints?.length ? {routeHints,...(board.layout!=="journal" && routePreference ? {routePreference} : {})} : {}),
      ...(board.layout==="map" && (visitGuide==="blocked" || visitGuide==="contacts") ? {visitGuide} : {}),
      ...(board.layout==="map" && board.uniqueShifts ? {uniqueShifts:true} : {}),
      ...(supportsMapPeople(board) && mapPeople===true ? {mapPeople:true} : {}),
      ...(board.layout==="map" && board.mapMarkers==="building" && (mapSigns==="names" || mapSigns==="schedule") ? {mapSigns} : {}),
      ...(board.layout!=="map" && !(board.layout==="counter" && board.pageSize) && (scenePanel==="left" || scenePanel==="right") ? {scenePanel} : {}),
      ...(Object.keys(displayedGoods).length ? {shelfGoods:displayedGoods} : {}),
      ...(board.layout==="map" && missionDisplay==="overlay" && (board.contactBookLayout==="missions" || board.itineraryLayout==="missions")
        ? {missionDisplay} : {}),
      ...(board.layout==="map" && board.contactBookLayout==="missions" && readyMissionsFirst ? {readyMissionsFirst:true} : {}),
      ...(board.layout==="map" && board.contactBookLayout==="missions" && missionBrief ? {missionBrief:true} : {}),
      ...(board.layout === "map" && missionPocket ? {missionPocket} : {}),
      ...(openMissions ? {missionEntry:{flag:openMissions.flag,category:openMissions.category.trim()}} : {}),
      ...(board.layout === "map" && missionHint?.trim() ? {missionHint:missionHint.trim()} : {}),...(board.layout==="map" && planner ? {planner}:{}),...(board.layout==="map" && pageShortcut ? {pageShortcut}:{}),...(clockOption?{clockOption}:{}), back: options.has(board.back) ? board.back : "",
      ...(board.layout==="journal" && (scenePanel==="left" || scenePanel==="right") && attached.length
        ? {sceneActions:Object.fromEntries(attached)} : {}),
      ...(board.layout === "map" ? {places:Object.fromEntries(placeIds.map((id,index)=>[id,points[id] ?? defaultActivityPoint(index,placeIds.length)]))} : {}),
      ...(board.contacts ? {contacts:Object.fromEntries(contacts)} : {}),
      notes:Object.fromEntries(Object.entries(board.notes).filter(([id, note]) => options.has(id) && note.trim()))};
  } else delete next[scope.choiceId];
  const updated={...project, scripts:{...project.scripts,[scope.sceneId]:{...script,preservedFields:{...rest,...(Object.keys(next).length ? {activityBoards:next} : {})}}}};
  if(board?.restock?.rules)readActivityBoard(updated,scope,true);
  relationshipUnlocks(updated);
  validatePocketLinks(updated);
  return updated;
}
