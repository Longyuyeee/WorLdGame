import { useRef, useState } from "react";
import {
  activityContactHours, activityShiftProblem, activityTime, activityWeekForPlace, activityWeekLabels, dutyDate,
  resolveActivityRoster, shiftHour, validActivityDate, validShiftDates, webLayoutVariableValues,
  type ActivityBoard, type ActivityCalendar, type ActivityContact, type CanonicalProject,
} from "@world-studio/project-domain";
import { WorkspaceDialog } from "./WorkspaceDialog";
import { ExceptionSettings } from "./ActivityCycleSettings";
import "./styles/activity-roster.css";

type Place = {id:string; label:string};
const days = [1,2,3,4,5,6,7];
const dayMs = 86400000;
function nextDate(date:string, change:number) {
  return new Date(Date.parse(date)+change*dayMs).toISOString().slice(0,10);
}

export function ActivityRosterDialog({project,initial,places,calendar,selected,onClose,onApply}:{
  project:CanonicalProject;initial:ActivityBoard;places:readonly Place[];calendar:ActivityCalendar;
  selected:string | undefined;onClose:()=>void;onApply:(board:ActivityBoard)=>void;
}) {
  const [contacts,setContacts]=useState(()=>({...initial.contacts}));
  const [exclusive,setExclusive]=useState(!!initial.uniqueShifts);
  const [active,setActive]=useState(selected);
  const [filter,setFilter]=useState("");
  const [check,setCheck]=useState(false);
  const [date,setDate]=useState(calendar.startDate);
  const initialValues=webLayoutVariableValues(project.variables.variables);
  const [hour,setHour]=useState(()=>Math.min(23,Math.max(0,Math.floor(Number(initialValues[calendar.hour]) || 0))));
  const [edits,setEdits]=useState<Record<string,number>>({});
  const body=useRef<HTMLElement>(null);
  const numeric=project.variables.variables.filter(v=>v.type==="number" && typeof v.id==="string");
  const entries=places.flatMap(place=>{
    const contact=contacts[place.id];
    return contact ? [{...place,contact,optionId:place.id}] : [];
  });
  const entry=entries.find(row=>row.id===active) ?? entries[0]!;
  const {contact}=entry;
  const {shift,...withoutShift}=contact;
  const {uniqueShifts,...rest}=initial;
  const board:ActivityBoard={...rest,contacts,...(exclusive ? {uniqueShifts:true} : {})};
  const valid=validActivityDate(date) && date>=calendar.startDate;
  const values={...initialValues,...edits,[calendar.day]:valid ? (Date.parse(date)-Date.parse(calendar.startDate))/dayMs : 0,[calendar.hour]:hour};
  const preview=resolveActivityRoster(board,calendar,entries,values);
  const results=entries.filter(row=>[row.label,row.contact.name,row.contact.task].some(s=>s.includes(filter.trim())));
  const references=new Set(entries.flatMap(({contact:{shift:s}})=>s?[s.start,s.end,s.firstDay]:[]));
  const inputs=numeric.filter(v=>references.has(String(v.id)) && v.id!==calendar.day && v.id!==calendar.hour);
  const issue=entries.flatMap(row=>{
    const problem=row.contact.exceptions && !validShiftDates(row.contact.exceptions) ? "例外日期不能重复或留空" :
      row.contact.shift && activityShiftProblem(project,row.contact.shift);
    return problem ? [{row,problem}] : [];
  })[0];
  const update=(next:ActivityContact)=>setContacts({...contacts,[entry.id]:next});
  const edit=(id:string)=>{
    setActive(id);setCheck(false);
    if (!results.some(row=>row.id===id)) setFilter("");
    requestAnimationFrame(()=>{
      if (body.current) body.current.scrollTop=0;
      body.current?.querySelector<HTMLElement>("[aria-label=排班角色]")?.focus({preventScroll:true});
      body.current?.closest(".roster-work")?.querySelector("nav [aria-pressed=true]")?.scrollIntoView({block:"nearest"});
    });
  };
  const others=entries.filter(row=>row.id!==entry.id && shift && row.contact.shift?.person===shift.person);
  function syncDates() {
    if (!contact.exceptions || !validShiftDates(contact.exceptions)) return;
    const next={...contacts};
    for(const other of others) {
      const keep=other.contact.exceptions?.filter(d=>!contact.exceptions?.some(e=>e.date===d.date)) ?? [];
      next[other.id]={...other.contact,exceptions:[...keep,...contact.exceptions].sort((a,b)=>a.date.localeCompare(b.date))};
    }
    setContacts(next);
  }
  function timeRange(c:ActivityContact) {
    if (!c.shift) return "按日期开放";
    const a=shiftHour(c.shift.start,values), b=shiftHour(c.shift.end,values);
    return activityTime(a)+"–"+(a>b?"次日 ":"")+activityTime(b);
  }
  return <WorkspaceDialog title="人物排班" className="roster-editor" onClose={onClose} initialFocusLabel="查找排班">
    <div className="roster-work">
      <aside>
        <strong>地图联系人 · {filter.trim() ? results.length+" / " : ""}{entries.length}</strong>
        <input type="search" aria-label="查找排班" placeholder="查找联系人、地点或委托" value={filter} onChange={e=>setFilter(e.target.value)}/>
        <nav aria-label="地点班次">
          {!results.length && <small>没有匹配的班次，请修改搜索词。</small>}
          {results.map(row=><button type="button" key={row.id} aria-pressed={row.id===entry.id && !check}
            onClick={()=>edit(row.id)}>
            <b>{row.contact.name} · {row.label}</b>
            <small>{timeRange(row.contact)} · {row.contact.task}</small>
          </button>)}
        </nav>
      </aside>
      <div className="roster-main">
        <div className="roster-tabs">
          <button type="button" aria-pressed={!check} onClick={()=>setCheck(false)}>编辑班次</button>
          <button type="button" aria-pressed={check} onClick={()=>setCheck(true)}>按日期检查</button>
          <label><input type="checkbox" checked={exclusive} onChange={e=>setExclusive(e.target.checked)}/>同一角色只在一处当班</label>
        </div>
        <section key={check?"check":entry.id} ref={body}>
          {!check ? <>
            <div><strong>{entry.label}　·　{contact.name}</strong><small>{contact.task}</small></div>
            <div className="roster-grid">
              <label>排班角色<select aria-label="排班角色" value={shift?.person ?? ""} onChange={e=>{
                const person=e.target.value;
                update(person ? {...contact,shift:{start:"9",end:"18",...shift,person}} : withoutShift);
              }}>
                <option value="">仅按日期开放</option>
                {project.characters.characters.map(v=><option key={String(v.id)} value={String(v.id)}>{String(v.displayName ?? v.id)}</option>)}
              </select></label>
              {shift && <>
                <label>优先级 · 数字大优先<input type="number" aria-label="班次优先级" min={0} max={99}
                  value={shift.priority ?? 0} onChange={e=>update({...contact,shift:{...shift,priority:Number(e.target.value)}})}/></label>
                {(["start","end"] as const).map(key=><label key={key}>{key==="start"?"上岗小时":"离岗小时"}
                  <select aria-label={key==="start"?"上岗小时":"离岗小时"} value={/^\d+$/.test(shift[key]) ? String(Number(shift[key])) : shift[key]}
                    onChange={e=>update({...contact,shift:{...shift,[key]:e.target.value}})}>
                    <optgroup label="固定钟点">{Array.from({length:key==="start"?24:25},(_,i)=><option key={i} value={i}>{activityTime(i)}</option>)}</optgroup>
                    <optgroup label="跟随作品变量">{numeric.map(v=><option key={String(v.id)} value={String(v.id)}>{String(v.name ?? v.id)} · {activityTime(Number(initialValues[String(v.id)]))}</option>)}</optgroup>
                  </select>
                </label>)}
              </>}
            </div>
            <div><strong>每周开放日</strong>
              <div className="roster-week">{days.map(day=>{
                const current=contact.weekdays ?? days, included=current.includes(day);
                return <button key={day} type="button" aria-pressed={included} disabled={included && current.length===1}
                  onClick={()=>{
                    const {weekdays,...rest}=contact;
                    const next=included?current.filter(n=>n!==day):[...current,day].sort((a,b)=>a-b);
                    update(next.length===7 ? rest : {...rest,weekdays:next});
                  }}>周{activityWeekLabels[day-1]}</button>;
              })}</div>
              <small>跨夜班按上岗日计算。离岗时刻起不再当班。</small>
            </div>
            <ExceptionSettings contact={contact} change={update} copyCount={others.length} copy={syncDates}/>
            <small>启用单地点当班后，指定日加班优先，其次比较优先级，同级按分支选项顺序。同一地图坐标可以办理多项委托。</small>
          </> : <>
            <div className="roster-clock">
              <label>预览日期<input type="date" min={calendar.startDate} value={date} onChange={e=>setDate(e.target.value)}/></label>
              <label>检查时刻<select aria-label="检查时刻" value={hour} onChange={e=>setHour(Number(e.target.value))}>
                {Array.from({length:24},(_,h)=><option key={h} value={h}>{activityTime(h)}</option>)}
              </select></label>
              <button type="button" disabled={!valid || date===calendar.startDate} onClick={()=>setDate(nextDate(date,-1))}>前一天</button>
              <button type="button" disabled={!valid || date==="9999-12-31"} onClick={()=>setDate(nextDate(date,1))}>后一天</button>
            </div>
            {!!inputs.length && <details><summary>调整试算变量 · {inputs.length}</summary><div className="roster-grid">
              {inputs.map(v=><label key={String(v.id)}>{String(v.name ?? v.id)}<input type="number" value={Number(values[String(v.id)])}
                onChange={e=>setEdits({...edits,[String(v.id)]:Number(e.target.value)})}/></label>)}
              <button type="button" onClick={()=>setEdits({})}>恢复初始值</button>
            </div></details>}
            <small>仅检查排班与预约，假设所有入口可见。实际游玩先按剧情筛选，再比较班次。试算不会改动作品变量。</small>
            {!results.length && <p>没有匹配的班次。</p>}
            {!valid ? <p role="alert">请选择不早于作品起始日的有效日期。</p> :
              <div aria-live="polite" className="roster-checks">{results.map(row=>{
                const current=preview.contacts![row.id]!;
                const day=dutyDate(activityWeekForPlace(board,calendar,row,current),values);
                const {active,appointment,weekly,start,end}=activityContactHours(current,calendar,hour,values,"zh-CN");
                const invalid=current.shift && (!(start<24) || !(end<=24) || start===end);
                const state=current.onDutyElsewhere ? "冲突 · 由"+current.onDutyElsewhere+"优先" :
                  invalid ? "起止时间无效，请检查变量" : appointment || (active ? "当班" : current.shift ? "未当班" : "开放");
                return <button key={row.id} type="button" onClick={()=>edit(row.id)}>
                  <div><b>{current.name} · {row.label}</b><small>{timeRange(current)} · {current.task}</small></div>
                  <span data-state={current.onDutyElsewhere || invalid?"conflict":active || (!current.shift && !weekly)?"ok":"rest"}>
                    {day?.exception===false && weekly===state ? state.replace("休息中","指定日休息") :
                      (day?.exception===true ? "指定日加班 · " : "")+state}
                    {current.dutyWindow && !current.onDutyElsewhere && <small>实际 {activityTime(start)}–{activityTime(end)}</small>}
                  </span>
                </button>;
              })}</div>}
          </>}
        </section>
      </div>
    </div>
    <footer>{issue ? <button type="button" className="roster-issue" onClick={()=>edit(issue.row.id)}>{issue.row.label} · {issue.problem}</button> :
      <small>{check?"选择检查结果可返回对应班次。":"先采用排班，再应用地图布局。取消会丢弃本窗口的修改。"}</small>}
      <button type="button" onClick={onClose}>取消</button>
      <button type="button" className="studio-primary" disabled={!!issue} onClick={()=>onApply(board)}>采用排班</button>
    </footer>
  </WorkspaceDialog>;
}
