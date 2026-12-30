import {
  contactWeek, dutyDate, onShift, shiftHour,
  type ActivityBoard, type ActivityCalendar, type ActivityContact, type ActivityWeekRule,
} from "./activity-board";

export type RosterOption = {optionId:string; label:string};
type Values = Readonly<Record<string,unknown>>;
type Assignment = {optionId:string; rule:ActivityWeekRule};

export function activityWeekForPlace(board:ActivityBoard, calendar:ActivityCalendar,
  option: RosterOption, contact:ActivityContact):ActivityWeekRule {
  const shift=contact.shift, point=board.places?.[option.optionId];
  // Two deliveries sharing one building must not displace each other.
  const place=point ? JSON.stringify([point.x,point.y]) : option.optionId;
  return {...contactWeek(contact), startDate:calendar.startDate,day:calendar.day,hour:calendar.hour,
    start:shift?.start ?? "",end:shift?.end ?? "",
    ...(board.uniqueShifts && shift ? {duty:{
      person:shift.person,place,label:option.label,priority:shift.priority ?? 0,
      ...(shift.firstDay ? {firstDay:shift.firstDay} : {}),
    }} : {})};
}

// Evaluate physical presence independently of item/cash requirements. Only
// visible options compete. A closed task does not move its worker elsewhere.
export function rosterConflicts(rows:readonly Assignment[],values:Values) {
  const active=rows.flatMap(({optionId,rule})=>{
    const duty=rule.duty;
    if (!duty || !onShift(shiftHour(rule.hour,values),shiftHour(rule.start,values),shiftHour(rule.end,values))) return [];
    const date=dutyDate(rule,values);
    if (!date?.open) return [];
    if (duty.firstDay) {
      const first=values[duty.firstDay];
      if (typeof first!=="number" || !(first>=0 && date.offset>=first)) return [];
    }
    return [{...duty,optionId,extra:date.exception===true}];
  });
  const winners=new Map<string,typeof active[number]>();
  for (const row of active) {
    const winner=winners.get(row.person);
    if (!winner || (row.extra && !winner.extra) ||
        (row.extra===winner.extra && row.priority>winner.priority)) winners.set(row.person,row);
  }
  const conflicts=new Map<string,typeof active[number]>();
  for (const row of active) {
    const winner=winners.get(row.person)!;
    if (winner.place!==row.place) conflicts.set(row.optionId,winner);
  }
  return conflicts;
}

// For each actor, evaluate only the boundaries where a competing shift can
// start or end. Keep project hours intact (including variable-driven times).
function effectiveWindows(rows:Assignment[], calendar:ActivityCalendar, values:Values) {
  const result=new Map<string,{start:number;end:number} | null>();
  const today=values[calendar.day], now=shiftHour(calendar.hour,values);
  if(typeof today!=="number" || !Number.isSafeInteger(today) || !(now<24)) return result;
  const people=new Map<string,Assignment[]>();
  for(const row of rows) {
    const person=row.rule.duty?.person;
    if(!person) continue;
    const list=people.get(person) ?? [];
    list.push(row);
    people.set(person,list);
  }
  for(const group of people.values()){
    if(new Set(group.map(r=>r.rule.duty?.place)).size<2) continue;
    const cuts=new Set<number>([-24,0,24,48]);
    for(const {rule} of group) {
      for(const t of [shiftHour(rule.start,values),shiftHour(rule.end,values)]) {
        if(Number.isFinite(t)) for(const offset of [-24,0,24]) cuts.add(offset+t);
      }
    }
    const boundaries=[...cuts].sort((a,b)=>a-b);
    const parts=boundaries.slice(0,-1).map((a,i)=>{
      const delta=Math.floor(a/24);
      return {a,b:boundaries[i+1]!,blocked:rosterConflicts(group,{...values,
        [calendar.day]:today+delta,[calendar.hour]:a-delta*24})};
    });
    for(const {optionId,rule} of group) {
      const start=shiftHour(rule.start,values), end=shiftHour(rule.end,values);
      if (!(start<24 && end<=24) || start===end) continue;
      const from=start-(start>end && now<end ? 24 : 0);
      const to=end+(start>end && now>=end ? 24 : 0);
      const spans:{a:number;b:number}[]=[];
      for(const {a,b,blocked} of parts) {
        if(a<from || b>to || blocked.has(optionId)) continue;
        const prev=spans.at(-1);
        if(prev && prev.b===a) prev.b=b;
        else spans.push({a,b});
      }
      const span=spans.find(part=>part.b>now) ?? spans.at(-1);
      if(!span) result.set(optionId,null);
      else if(span.a!==from || span.b!==to) result.set(optionId,{
        start:(span.a+24)%24,end:span.b===24 ? 24 : (span.b+24)%24,
      });
    }
  }
  return result;
}

export function resolveActivityRoster(board:ActivityBoard,calendar:ActivityCalendar | undefined,
  options:readonly RosterOption[],values:Values) {
  if (!board.uniqueShifts || !calendar || !board.contacts) return board;
  const rows=options.flatMap(option=>{
    const contact=board.contacts?.[option.optionId];
    return contact?.shift ? [{optionId:option.optionId,rule:activityWeekForPlace(board,calendar,option,contact)}] : [];
  });
  const conflicts=rosterConflicts(rows,values);
  const windows=effectiveWindows(rows,calendar,values);
  if (!conflicts.size && !windows.size) return board;
  const contacts={...board.contacts};
  for (const [id,winner] of conflicts) contacts[id]={...contacts[id]!,onDutyElsewhere:winner.label};
  for (const [id,dutyWindow] of windows) contacts[id]={...contacts[id]!,dutyWindow};
  return {...board,contacts};
}
