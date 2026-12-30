import { useState } from "react";
import { activityText, webLayoutVariableValues, type ActivitySummary, type ActivitySummaryRow, type CanonicalProject } from "@world-studio/project-domain";
import { LayoutComponentConditionSettings } from "./LayoutComponentConditionSettings";
import "./styles/activity-route.css";

export function ActivitySummarySettings({project, actions, backLabel, summary, problem, change}: {
  backLabel:string | undefined;
  actions:readonly {id:string;label:string}[];
  project: CanonicalProject;
  summary: ActivitySummary | undefined;
  problem: string;
  change: (next: ActivitySummary | undefined) => void;
}) {
  const [selected,select] = useState(0);
  const values = webLayoutVariableValues(project.variables.variables);
  const vars = project.variables.variables.filter(v=>typeof v.id==="string" && Object.hasOwn(values,v.id));
  const rows = summary?.rows ?? [];
  const index = Math.min(selected,rows.length-1);
  const row = rows[index];
  const current = row && values[row.variable];
  const forecast = typeof row?.next==="string" ? values[row.next] : row?.next;
  const goal = typeof row?.target === "string" ? values[row.target] : row?.target;
  const options = (type?:string) => vars.filter(v=>!type || v.type===type).map(v=>
    <option key={String(v.id)} value={String(v.id)}>{String(v.name || v.id)}</option>);
  function update(next:ActivitySummaryRow) {
    if (summary) change({...summary,rows:rows.map((v,i)=>i===index ? next : v)});
  }
  function move(to:number) {
    if (!summary) return;
    const ordered = [...rows];
    ordered.splice(to,0,...ordered.splice(index,1));
    select(to);
    change({...summary,rows:ordered});
  }
  return <>
    <details className="activity-route-settings activity-summary-settings">
      <summary>场景摘要 · {summary ? summary.title+" · "+rows.length+" 行" : "未启用"}</summary>
      <p>在行动面板对侧显示库存、委托或状态。数值行可对照变化，也可显示达标进度。目标变量不大于零时只显示当前值。删掉最后一行即可关闭。</p>
      {summary && <div className="stage-question-settings-grid">
        <label>摘要标题<input value={summary.title} maxLength={16} onChange={e=>change({...summary,title:e.target.value})}/></label>
        <label><input type="checkbox" checked={!!summary.tomorrow} onChange={e=>{
          const {tomorrow,...rest}=summary;
          change(e.target.checked ? {...rest,tomorrow:true} : rest);
        }}/>标题显示次日日期（仅显示，不推进时间）</label>
      </div>}
      {summary && <>
        <label><input type="checkbox" checked={!!summary.review} disabled={!summary.review && !actions.length} onChange={e=>{
          const {review,...rest}=summary;
          change(e.target.checked && actions[0] ? {...rest,review:{optionId:actions[0].id,title:"请核对当前进度",accept:"确认继续",cancel:"返回准备"}} : rest);
        }}/>执行行动前核对摘要</label>
        {summary.review && <div className="stage-question-settings-grid">
          <label>核对行动<select value={summary.review.optionId} onChange={e=>change({...summary,review:{...summary.review!,optionId:e.target.value}})}>
            {!actions.some(a=>a.id===summary.review?.optionId) && <option value={summary.review.optionId}>请重新选择</option>}
            {actions.map(a=><option key={a.id} value={a.id}>{a.label}</option>)}
          </select></label>
          <label>弹出时机<select value={summary.review.onlyMissing ? "missing" : "always"} onChange={e=>{
            const {onlyMissing,...review}=summary.review!;
            change({...summary,review:e.target.value==="missing" ? {...review,onlyMissing:true} : review});
          }}><option value="always">每次核对</option><option value="missing">仅当可见目标未达标</option></select></label>
          {(["title","cancel","accept"] as const).map(key=><label key={key}>
            {{title:"核对标题",cancel:"返回按钮",accept:"继续按钮"}[key]}
            <input maxLength={key==="title"?24:12} value={summary.review![key]} onChange={e=>change({...summary,review:{...summary.review!,[key]:e.target.value}})}/>
          </label>)}
          <label>核对提示<input maxLength={100} placeholder="留空沿用场景说明，可用 {变量ID}" value={summary.review.hint ?? ""} onChange={e=>{
            const {hint,...rest}=summary.review!;
            change({...summary,review:e.target.value ? {...rest,hint:e.target.value} : rest});
          }}/></label>
          <label><input type="checkbox" disabled={!backLabel && !summary.review.includeBack} checked={!!summary.review.includeBack} onChange={e=>{
            const {includeBack,...rest}=summary.review!;
            change({...summary,review:e.target.checked ? {...rest,includeBack:true} : rest});
          }}/>同时提供底栏行动{backLabel ? "「"+backLabel+"」" : "（请先设置底栏独立操作）"}</label>
          <small>返回按钮只关闭弹窗。点底栏行动会执行对应选项。只有可见且未达标的进度行会触发缺额提醒。</small>
        </div>}
        <label><input type="checkbox" checked={summary.ticket!==undefined} onChange={e=>{
          const {ticket,...rest}=summary;
          change(e.target.checked ? {...rest,ticket:""} : rest);
        }}/>显示为票据，突出一行主文</label>
        {summary.ticket!==undefined && <div className="stage-question-settings-grid">
          <label>票面主文<input maxLength={64} value={summary.ticket} placeholder="例：海岬 → {到达站变量ID}"
            onChange={e=>change({...summary,ticket:e.target.value})}/></label>
          <label>插入变量<select value="" onChange={e=>{
            if(e.target.value) change({...summary,ticket:summary.ticket+"{"+e.target.value+"}"});
          }}><option value="">选择剧情变量</option>{options()}</select></label>
          <p>票面预览　{activityText(summary.ticket,values)}</p>
        </div>}
      </>}
      <div className="stage-question-settings-grid">
        <label>编辑哪一行<select value={index} disabled={!row} onChange={e=>select(Number(e.target.value))}>
          {!row && <option value={-1}>{vars.length ? "尚未添加" : "请先创建剧情变量"}</option>}
          {rows.map((r,i)=><option key={i} value={i}>{i+1} · {r.label}</option>)}
        </select></label>
        <div className="activity-route-order">
          <button type="button" disabled={rows.length>=6 || !vars.length} onClick={()=>{
            const v = vars.find(v=>!rows.some(r=>r.variable===v.id)) ?? vars[0];
            if (!v) return;
            select(rows.length);
            change({...(summary ?? {title:"今日一览"}),rows:[...rows,{label:String(v.name || v.id).slice(0,12),variable:String(v.id)}]});
          }}>添加一行</button>
          <button type="button" disabled={index<=0} onClick={()=>move(index-1)}>上移</button>
          <button type="button" disabled={index>=rows.length-1} onClick={()=>move(index+1)}>下移</button>
          <button type="button" disabled={!row} onClick={()=>change(summary && rows.length>1 ? {...summary,rows:rows.filter((_,i)=>i!==index)} : undefined)}>删除此行</button>
        </div>
      </div>
      {row && <>
        <div className="stage-question-settings-grid">
          <label>名称<input value={row.label} maxLength={12} onChange={e=>update({...row,label:e.target.value})}/></label>
          <label>单位<input value={row.unit ?? ""} maxLength={4} onChange={e=>update({...row,unit:e.target.value})}/></label>
          <label>当前值<select value={row.variable} onChange={e=>{
            const {next,target,restockScene,...rest}=row;
            const value = values[e.target.value];
            update({...rest,variable:e.target.value,...(next!==undefined && typeof forecast===typeof value ? {next} : {}),
              ...(target!==undefined && typeof value==="number" ? {target} : {})});
          }}>{options()}</select></label>
          {typeof current === "number" && <label>进度目标<select aria-label="进度目标"
            value={typeof row.target==="number" ? "fixed" : row.target===undefined ? "" : "var:"+row.target}
            onChange={e=>{
              const {next,target,restockScene,...rest}=row;
              const source=e.target.value;
              update(source ? {...rest,target:source==="fixed" ? 1 : source.slice(4)} : rest);
            }}>
            <option value="">不设目标</option><option value="fixed">固定数字</option>
            <optgroup label="跟随变量">{vars.filter(v=>v.type==="number").map(v=>
              <option key={String(v.id)} value={"var:"+v.id}>{String(v.name || v.id)}</option>)}</optgroup>
          </select></label>}
          {typeof row.target==="number" && <label>目标值<input type="number" min="0" step="any" value={row.target || ""}
            onChange={e=>update({...row,target:Number(e.target.value)})}/></label>}
          {row.target===undefined && <label>对照值<select value={typeof row.next==="number" ? "#fixed" : row.next ?? ""} onChange={e=>{
            const {next,restockScene,...rest}=row;
            update(e.target.value ? {...rest,next:e.target.value==="#fixed" ? 0 : e.target.value} : rest);
          }}><option value="">只显示当前值</option>{typeof current==="number" && <option value="#fixed">固定数量</option>}{options(typeof current)}</select></label>}
          {typeof row.next==="number" && <label>对照数量<input type="number" min="0" step="1" value={row.next}
            onChange={e=>{const {restockScene,...rest}=row;update({...rest,next:Number(e.target.value)});}}/></label>}
        </div>
        <p>初始值预览　{row.label}　{typeof goal==="number" && goal>0 && typeof current==="number" && current>=goal && "✓ "}
          {String(current)}{typeof goal==="number" && goal>0 && " / "+goal}{forecast!==undefined && forecast!==current && " → "+String(forecast)} {row.unit}</p>
        <label><input type="checkbox" checked={!!row.when} onChange={e=>{
          const {when,...rest}=row;
          update(e.target.checked ? {...rest,when:{match:"all",rules:[{variableId:row.variable,operator:"eq",value:values[row.variable]!}]}} : rest);
        }}/>按条件显示此行</label>
        {row.when && <LayoutComponentConditionSettings groupOnly groupDescription="例如，未接到委托时隐藏收件内容。" previewHint="只影响这一行。"
          project={project} component={{id:"summary_row_"+index,kind:"text",conditions:{visible:row.when}}}
          onChange={value=>{if(value?.visible) update({...row,when:value.visible});}}/>}
      </>}
    </details>
    {problem && <p role="alert">{problem}</p>}
  </>;
}
