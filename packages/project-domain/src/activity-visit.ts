import {activityContactHours, activityMapStatus, activityText, activityTime,
  type ActivityBoard, type ActivityCalendar} from "./activity-board";
import {quoteActivityCosts} from "./activity-cost";
import {sharedItemHolding, type SharedItem} from "./shared-items";
import type {WebLayoutVariableValues} from "./web-layout-component-conditions";

type Place = {optionId:string; label:string; disabled?:boolean|undefined; disabledReason?:string|undefined};
type Entry = {kind:"go"|"locate"|"wait"; id:string; label:string};
export type VisitGuide = {
  title:string; person:string; headline:string; detail:string;
  lines:{name:string; value:string; missing?:boolean}[];
  action:Entry|undefined;
  alternative:Entry|undefined;
};

// Resolve only choices that the current script actually exposes. A map visit
// never advances the clock, spends an item or jumps to a scene by itself.
export function activityVisit(board:ActivityBoard, places:readonly Place[], place:Place,
  values:WebLayoutVariableValues, calendar:ActivityCalendar|undefined, locale:string,
  items:readonly SharedItem[], clock:{id:string;label:string}|undefined):VisitGuide|undefined {
  if(board.layout!=="map" || !board.visitGuide)return;
  const id=place.optionId, contact=board.contacts?.[id];
  if(!place.disabled && !contact)return;
  const text=(value:string)=>activityText(value,values);
  const now=calendar && values[calendar.hour];
  const hour=typeof now==="number" ? now : NaN;
  const hoursFor=(p:Place)=>{
    const c=board.contacts?.[p.optionId];
    return c && activityContactHours(c,calendar,hour,values,locale);
  };
  const hours=hoursFor(place);
  const lines:VisitGuide["lines"]=[];
  const needs:{name:string; count:number|null; source:string|undefined}[]=[];
  for(const requirement of contact?.bring ?? []){
    const item=items.find(i=>i.id===requirement.item);
    if(!item)continue;
    const count=sharedItemHolding(item,values).quantity;
    const missing=count<requirement.quantity;
    const name=text(item.name);
    lines.push({name:"携带 · "+name,value:count+" / "+requirement.quantity,missing});
    if(missing)needs.push({name,count:requirement.quantity-count,
      source:board.missionPocket?.items.find(r=>r.id===item.id)?.source});
  }
  const costs=quoteActivityCosts(contact?.costs ?? [],values);
  for(const cost of costs){
    const name=text(cost.name);
    lines.push({name:"扣除 · "+name,value:(cost.balance ?? "—")+" / "+(cost.required ?? "—"),missing:!cost.affordable});
    if(!cost.affordable)needs.push({name,count:cost.balance===null || cost.required===null ? null : cost.required-cost.balance,source:cost.sourcePlace});
  }
  if(!place.disabled && !needs.length && board.visitGuide!=="contacts")return;
  const closed=(p:Place)=>{
    const at=hoursFor(p);
    return !!(p.disabled || at?.complete || at?.appointment || board.contacts?.[p.optionId]?.shift && !at?.active);
  };
  const visit=(p:Place):Entry=>{
    const c=board.contacts?.[p.optionId];
    // Visiting a paid destination must keep its ordinary review step.
    const missing=p!==place && c?.bring?.some(need=>{
      const item=items.find(row=>row.id===need.item);
      return !item || sharedItemHolding(item,values).quantity<need.quantity;
    });
    const locate=board.activation==="confirm" || !!c?.costs?.length || missing;
    return {kind:locate ? "locate" : "go",id:p.optionId,label:(locate ? "在地图查看 · " : "去")+text(p.label)};
  };
  const wait:Entry|undefined=clock && {kind:"wait",...clock};
  const upcoming=(p:Place)=>{
    const at=hoursFor(p);
    return !!at && !at.complete && !at.appointment && !at.active && hour<at.start;
  };
  const status=(p:Place)=>activityMapStatus(board.contacts?.[p.optionId],!!p.disabled,calendar,values,locale) || "";
  const shift=contact?.shift;
  const alternate=shift && place.disabled && !hours?.active && !hours?.complete && places.find(p=>{
    const c=board.contacts?.[p.optionId];
    return p!==place && c?.shift?.person===shift.person && c.task===contact.task &&
      c.remaining===contact.remaining && c.shift.firstDay===shift.firstDay && !closed(p);
  });
  const title=text(place.label);
  let headline=hours?.appointment || status(place) || (place.disabled ? "暂时无法前往" : "现在可以前往");
  let detail=text(board.notes[id] || contact?.task || place.disabledReason || "");
  let action=place.disabled ? undefined : visit(place);
  let alternative:Entry|undefined;
  if(shift && hours && Number.isFinite(hours.start) && Number.isFinite(hours.end)){
    lines.unshift({name:title,value:activityTime(hours.start)+"–"+(hours.start>hours.end?"次日 ":"")+activityTime(hours.end)});
  }
  if(hours?.complete && place.disabled){
    headline="已办完";
    detail=text(place.disabledReason || contact?.task || "");
  }else if(needs.length){
    const candidates=needs.flatMap(need=>{
      const source=places.find(p=>p.optionId!==id && p.optionId===need.source);
      return source ? [{need,source}] : [];
    });
    const supply=candidates.find(s=>!closed(s.source)) ?? candidates.find(s=>upcoming(s.source)) ?? candidates[0];
    const need=supply?.need ?? needs[0]!;
    headline=need.count===null ? need.name+"数量待确认" : need.name+"还差 "+need.count;
    if(supply){
      const {source}=supply;
      detail=[text(contact?.task || ""), "补给地点 · "+text(source.label), status(source)].filter(Boolean).join("　");
      const redirect=!closed(source) ? visit(source) : upcoming(source) ? wait : undefined;
      if(redirect){alternative=action;action=redirect;}
    }
  }else if(alternate){
    const at=hoursFor(alternate)!;
    headline="当班地点 · "+text(alternate.label);
    lines.splice(1,0,{name:text(alternate.label),value:activityTime(at.start)+"–"+(at.start>at.end?"次日 ":"")+activityTime(at.end)});
    detail=text(contact.task);
    action=visit(alternate);
  }else if(place.disabled && upcoming(place)){
    action=wait;
  }else if(place.disabled && !hours?.appointment){
    detail=text(place.disabledReason || board.notes[id] || contact?.task || "");
  }
  return {title,person:text(contact?.name || ""),headline,detail,lines,action,alternative};
}
