import {type ActivityContact} from "@world-studio/project-domain";
import "./styles/activity-cycle.css";

export function ExceptionSettings({contact,change,copyCount,copy}:{contact:ActivityContact;change:(v:ActivityContact)=>void;copyCount:number;copy:()=>void}) {
  const {exceptions=[],...base}=contact;
  function update(rows:typeof exceptions) {
    change(rows.length ? {...base,exceptions:rows} : base);
  }
  return <div className="cycle-config cycle-dates">
    <div className="cycle-line"><strong>日期例外</strong>
      <button type="button" disabled={exceptions.length>=64} onClick={()=>update([...exceptions,{date:"",open:false}])}>＋ 添加日期</button>
    </div>
    {exceptions.map((day,i)=><div className="cycle-line" key={i}>
      <input aria-label={"例外日期 "+(i+1)} type="date" value={day.date} onChange={e=>update(exceptions.map((v,k)=>k===i?{...v,date:e.target.value}:v))}/>
      <select aria-label={"当日安排 "+(i+1)} value={day.open?"yes":"no"} onChange={e=>update(exceptions.map((v,k)=>k===i?{...v,open:e.target.value==="yes"}:v))}>
        <option value="no">休息</option><option value="yes">加班</option>
      </select>
      <button type="button" onClick={()=>update(exceptions.filter((_,k)=>k!==i))}>移除</button>
    </div>)}
    <small>只覆盖每周开放日，班次、预约和剧情条件仍然生效。</small>
    {contact.shift && !!exceptions.length && <button type="button" onClick={copy} disabled={!copyCount}>
      {copyCount ? "同步到该角色另 "+copyCount+" 个班次 · 仅替换同日安排" : "没有需要同步的其他班次"}
    </button>}
  </div>;
}
