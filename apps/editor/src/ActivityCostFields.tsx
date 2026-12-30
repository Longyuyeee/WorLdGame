import { useState } from "react";
import type { ActivityCost } from "@world-studio/project-domain";

export function ActivityCostFields({costs, variables, places, onChange}: {
  places: readonly {id:string; label:string}[];
  costs: readonly ActivityCost[]; variables: readonly {id:string; name:string}[]; onChange:(next:ActivityCost[])=>void;
}) {
  const [expanded,setExpanded]=useState(costs.length>0);
  const free=variables.find(v=>!costs.some(row=>row.variable===v.id));
  const update=(index:number,patch:Partial<Pick<ActivityCost,"name"|"amount"|"icon"|"variable">>)=>onChange(costs.map((row,i)=>i===index ? {...row,...patch} : row));
  return <details open={expanded} onToggle={event=>setExpanded(event.currentTarget.open)} className="activity-cost-settings">
    <summary>办理时扣除的资源{costs.length ? "（"+costs.length+"）" : ""}</summary>
    <p>选择这个地点的行动时一次扣除。只查看手记或定位地点时保留资源。</p>
    {costs.map((row,i)=><div className="activity-cost-row" key={i}>
      <label>图标<input value={row.icon} placeholder="✉" onChange={e=>update(i,{icon:e.target.value})}/></label>
      <label>显示名称<input value={row.name} onChange={e=>update(i,{name:e.target.value})}/></label>
      <label>扣除变量<select aria-label="扣除变量" value={row.variable} onChange={e=>update(i,{variable:e.target.value})}>
        {variables.filter(v=>v.id===row.variable || !costs.some(other=>other.variable===v.id)).map(v=><option key={v.id} value={v.id}>{v.name}</option>)}
      </select></label>
      <label>数量来源<select aria-label="数量来源" value={typeof row.amount==="number" ? "" : row.amount} onChange={e=>update(i,{amount:e.target.value || 1})}>
        <option value="">固定数量</option>{variables.map(v=><option key={v.id} value={v.id}>{v.name}</option>)}</select></label>
      {typeof row.amount==="number" && <label>扣除数量<input type="number" min="1" step="1" value={row.amount || ""} onChange={e=>update(i,{amount:e.currentTarget.valueAsNumber || 0})}/></label>}
      <label className="activity-cost-source">缺少时定位到<select aria-label="缺少时定位到" value={row.sourcePlace ?? ""} onChange={event=>{
        const {sourcePlace, ...rest}=row;
        const id=event.currentTarget.value;
        onChange(costs.map((entry,index)=>index===i ? (id ? {...rest,sourcePlace:id} : rest) : entry));
      }}><option value="">不设置地点</option>{places.map(place=><option key={place.id} value={place.id}>{place.label}</option>)}</select></label>
      <button type="button" aria-label={"移除资源 "+row.name} onClick={()=>onChange(costs.filter((_,index)=>index!==i))}>移除</button>
    </div>)}
    <button type="button" disabled={!free} onClick={()=>{if(free)onChange([...costs,{variable:free.id,name:free.name,icon:"",amount:1}]);}}>添加资源</button>
  </details>;
}
