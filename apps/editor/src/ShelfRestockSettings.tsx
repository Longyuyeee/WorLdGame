import { useState } from "react";
import {
  activityWeekLabels, deliveryCount, deliveryDue, deliveryProblem, deliveryUnlocked, isStockCount,
  restockVariable, shelfRestockSources, validActivityDate, validDelivery,
  type ActivityBoard, type ActivityCalendar, type CanonicalProject, type DeliveryRule,
  type ShelfRestock, type ShelfRestockEdits
} from "@world-studio/project-domain";
import { WorkspaceDialog } from "./WorkspaceDialog";
import "./styles/activity-roster.css";
import "./shelf-restock.css";

type Place = {id:string;label:string};
export function restockRows(project:CanonicalProject, board:ActivityBoard, places:readonly Place[], changes:ShelfRestockEdits) {
  const goods=board.shelfGoods ?? {};
  const sceneId=board.restock?.sceneId;
  const available=sceneId ? shelfRestockSources(project,sceneId,goods) : new Map<string,string|number>();
  const names=new Map<string,string[]>();
  for (const {id,label} of places) {
    const stock=goods[id]?.stock;
    if (stock) names.set(stock,[...names.get(stock) ?? [],label]);
  }
  const rows=Array.from(names,([stock,labels])=>{
    const source=available.get(stock);
    const value=Object.hasOwn(changes,stock) && source!==undefined ? changes[stock] : source;
    return {stock,label:labels.join("、"),value,source};
  });
  const edits=Object.fromEntries(rows.flatMap(r=>r.value!==undefined && r.value!==r.source ? [[r.stock,r.value] as const] : []));
  const problem=!board.restock ? "" : !board.restock.label.trim() ? "请填写补货时间标签。"
      : Object.entries(board.restock.rules ?? {}).some(([stock,rule])=>!validDelivery(rule) ||
        !rows.some(r=>r.stock===stock && r.value!==undefined && r.value!==stock)) ? "请检查动态库存的补货来源、进货日和上限，或切回沿用剧情。"
    : !rows.some(r=>r.source!==undefined) ? "该场景没有可识别的补货赋值。请选择其他场景或关闭补货提示。"
    : rows.some(r=>typeof r.value==="number" && !isStockCount(r.value)) ? "请填写大于或等于 0 的整数。" : "";
  return {rows,edits,problem};
}

type StockRow = ReturnType<typeof restockRows>["rows"][number];

export function ShelfRestockSettings({project,link,model,change,calendar,selected}:{
  project:CanonicalProject;link:ShelfRestock|undefined;model:ReturnType<typeof restockRows>;
  change:(link:ShelfRestock|undefined,edits?:ShelfRestockEdits)=>void;
  calendar:ActivityCalendar; selected:string|undefined;
}) {
  const [open,setOpen]=useState(false);
  const {rows,problem}=model;
  return <>
    <div className="roster-entry">
      <button type="button" aria-haspopup="dialog" onClick={()=>setOpen(true)} disabled={!link || !rows.length}>动态货架</button>
      <small>{link && rows.length ? rows.length+" 组库存 · "+Object.keys(link.rules ?? {}).length+" 组按日历补货" :
        "先绑定商品库存，再在商店补货中选择场景。"}</small>
    </div>
    <details>
      <summary>商店补货{link && " · "+link.label} {problem && "（需调整）"}</summary>
      <div className="stage-question-settings-grid">
        <label>补货场景<select value={link?.sceneId ?? ""} onChange={e=>change(e.target.value
          ? {sceneId:e.target.value,label:link?.label ?? "明早"} : undefined)}>
          <option value="">关闭提示，保留剧情</option>
          {project.scenes.map(s=><option key={s.id} value={s.id}>{s.title} · {s.id}</option>)}
        </select></label>
        {link && <label>时间标签<input maxLength={8} value={link.label} onChange={e=>change({...link,label:e.target.value})}/></label>}
      </div>
      <small>选择过夜后设置库存的剧情。切换场景将清空这组进货设置。商品的购买条件仍在分支里编辑。</small>
    </details>
    {problem && <p role="alert">{problem}</p>}
    {open && link && !!rows.length && <StockDialog {...{project,calendar,link,rows,selected}}
      close={()=>setOpen(false)} apply={(next,edits)=>{change(next,edits);setOpen(false);}}/>}
  </>;
}

const weekdays=[1,2,3,4,5,6,7];

function StockDialog({project,calendar,link,rows,selected,close,apply}:{
  project:CanonicalProject;calendar:ActivityCalendar;link:ShelfRestock;rows:StockRow[];selected:string|undefined;
  close:()=>void;apply:(next:ShelfRestock,edits:ShelfRestockEdits)=>void;
}) {
  const [current,select]=useState(selected);
  const [query,search]=useState("");
  const [rules,setRules]=useState<Record<string,DeliveryRule>>(()=>({...link.rules}));
  const [changes,setChanges]=useState<ShelfRestockEdits>({});
  const variables=project.variables.variables;
  const sources=variables.filter(v=>typeof v.id==="string" && restockVariable(project,link.sceneId,v.id));
  const scores=variables.filter(v=>v.type==="number" && typeof v.id==="string" &&
    (v.id===calendar.day || !project.scripts[link.sceneId]?.statements.some(s=>s.kind==="set" && s.variable===v.id)));
  const results=rows.filter(row=>(row.label+" "+row.stock).toLowerCase().includes(query.trim().toLowerCase()));
  const row=results.find(r=>r.stock===current) ?? results[0];
  const valueFor=(r:StockRow)=>changes[r.stock] ?? r.value;
  const invalid=rows.map(r=>{
    const rule=rules[r.stock], value=valueFor(r);
    const problem=typeof value==="number" && !isStockCount(value) ? "请填写非负整数进货量。" :
      !rule ? "" : value===undefined || value===r.stock ? "请选择进货量来源。" :
      !validDelivery(rule) ? "请检查上限、解锁分数和提示。" :
      !validActivityDate(calendar.startDate) ? "请检查作品起始日期。" :
      deliveryProblem(project,calendar,link.sceneId,r.stock,rule);
    return {r,problem};
  }).find(x=>x.problem);
  function setRule(stock:string,rule?:DeliveryRule) {
    const next={...rules};
    if(rule)next[stock]=rule;
    else delete next[stock];
    setRules(next);
  }
  function save() {
    const {rules:previous,...base}=link;
    const edits=Object.fromEntries(rows.flatMap(r=>{
      const v=valueFor(r);
      return v!==undefined && v!==r.source ? [[r.stock,v] as const] : [];
    }));
    apply(Object.keys(rules).length ? {...base,rules} : base,edits);
  }
  return <WorkspaceDialog title="动态货架" className="roster-editor supply-editor" initialFocusLabel="搜索商品或库存" onClose={close}>
    <div className="roster-work">
      <aside>
        <input type="search" aria-label="搜索商品或库存" placeholder="搜索商品或库存" value={query} onChange={e=>search(e.target.value)}/>
        <nav aria-label="库存商品">{results.map(r=>{
          const plan=rules[r.stock];
          return <button type="button" key={r.stock} aria-pressed={row===r} onClick={()=>select(r.stock)}>
            {r.label}<small>{plan ? (plan.mode==="add"?"追加":"重置")+" · 上限 "+(plan.limit || "—") :
            r.value===undefined ? "未绑定赋值" : valueFor(r)===r.stock ? "保留库存" : "沿用剧情"}</small>
          </button>;
        })}</nav>
      </aside>
      <div className="roster-main">
        {!row ? <p>没有匹配的库存，请修改搜索词。</p> :
          <StockEditor key={row.stock} {...{row,calendar,variables,sources,scores}} rule={rules[row.stock]}
            value={valueFor(row)} setRule={r=>setRule(row.stock,r)}
            edit={value=>setChanges({...changes,[row.stock]:value})}
            reset={()=>{setRule(row.stock,link.rules?.[row.stock]);if(row.value!==undefined)setChanges({...changes,[row.stock]:row.value});}}/>}
      </div>
    </div>
    <footer>
      {invalid ? <button type="button" className="roster-issue" onClick={()=>{search("");select(invalid.r.stock);}}>
        {invalid.r.label} · {invalid.problem}</button> : <small>共用库存的商品一起调整。采用后请再应用布局。</small>}
      <button type="button" onClick={close}>取消</button>
      <button type="button" className="studio-primary" disabled={!!invalid} onClick={save}>采用规则</button>
    </footer>
  </WorkspaceDialog>;
}

type Variables=CanonicalProject["variables"]["variables"];
function StockEditor({row,calendar,variables,sources,scores,rule,value,setRule,edit,reset}:{
  row:StockRow;calendar:ActivityCalendar;variables:Variables;sources:Variables;scores:Variables;
  rule:DeliveryRule|undefined;value:string|number|undefined;
  setRule:(v?:DeliveryRule)=>void;edit:(v:string|number)=>void;reset:()=>void;
}) {
  const {stock,label}=row;
  const initial=(id:string)=>variables.find(v=>v.id===id)?.defaultValue;
  const amount=typeof value==="number" ? value : value && initial(value);
  const lock=rule?.unlock;
  const [left,setLeft]=useState(Number(initial(stock) ?? 0));
  const [test,setTest]=useState<Record<string,number>>({});
  const [day,setDay]=useState(Number(initial(calendar.day) ?? 0));
  const score=lock ? test[lock.variable] ?? Number(initial(lock.variable) ?? 0) : 0;
  const dates=()=>{
    if(!rule || !validDelivery(rule) || !calendar.day || !validActivityDate(calendar.startDate) ||
      !isStockCount(day) || !isStockCount(left) || !isStockCount(amount) || !Number.isFinite(score))return;
    const plan={...rule,day:calendar.day,startDate:calendar.startDate};
    const values=lock ? {[lock.variable]:score} : {};
    let count=left;
    return weekdays.map(offset=>{
      const date=new Date(Date.parse(calendar.startDate+"T00:00:00Z")+(day+offset)*86400000);
      if(!Number.isFinite(date.getTime()))return null;
      const active=deliveryDue(plan,day,offset,values);
      const status=!deliveryUnlocked(plan,day,offset,values) ? "未解锁" : !active ? "不进货" :
        rule.mode==="replace" ? "重置" : count>=rule.limit ? "保留" : "追加";
      count=deliveryCount(plan,count,amount,day,offset,values)!;
      return <div key={offset} data-active={active || undefined}>
        {date.toISOString().slice(5,10).replace("-","/")}<strong>{count}</strong><small>{status}</small>
      </div>;
    });
  };
  const trial=dates();
  return <section className="supply-form">
    <div className="supply-row"><strong>{label}</strong><small>{String(variables.find(v=>v.id===stock)?.name ?? "")} · {stock}</small>
      <button type="button" onClick={reset}>还原本项</button></div>
    {value===undefined ? <p>此库存没有可识别的单次赋值。请在过夜场景里设置库存，或保留剧情处理。</p> : <>
      <div className="supply-row">
        <label>进货量来源<select value={typeof value==="number"?"fixed":value===stock?"keep":"var:"+value}
          onChange={e=>{
            const id=e.target.value;
            if(id==="keep")setRule();
            edit(id==="fixed" ? isStockCount(amount)?amount:1 : id==="keep" ? stock : id.slice(4));
          }}>
          <option value="fixed">固定数量</option><option value="keep">保留库存</option>
          <optgroup label="跟随变量">{sources.map(v=><option key={String(v.id)} value={"var:"+v.id}>{String(v.name || v.id)}</option>)}</optgroup>
        </select></label>
        {value!==stock && <label>每次进货<input type="number" min="0" readOnly={typeof value!=="number"}
          value={typeof amount==="number" && Number.isFinite(amount) ? amount : ""} onChange={e=>edit(e.target.valueAsNumber)}/></label>}
        <label>进货方式<select value={rule?.mode ?? ""} disabled={value===stock} onChange={e=>setRule(e.target.value ? {
          ...(rule ?? {weekdays,limit:10}),mode:e.target.value==="add"?"add":"replace"} : undefined)}>
          <option value="">沿用剧情</option><option value="add">追加到余量</option><option value="replace">按进货量重置</option>
        </select></label>
        {rule && <label>库存上限<input type="number" min="1" value={rule.limit||""} onChange={e=>setRule({...rule,limit:Number(e.target.value)})}/></label>}
      </div>
      {!rule && <small>{value===stock ? "每次保留原库存。切换来源可启用按日历进货。" : "过夜场景按原赋值执行。选择追加或重置可按日历进货。"}</small>}
    </>}
    {rule && <>
      <div className="supply-row">进货日
        {weekdays.map(d=>{
          const on=rule.weekdays.includes(d);
          return <button key={d} type="button" aria-pressed={on} aria-label={"周"+activityWeekLabels[d-1]+"进货"}
            disabled={on && rule.weekdays.length===1} onClick={()=>setRule({...rule,weekdays:on ?
              rule.weekdays.filter(n=>n!==d) : [...rule.weekdays,d].sort()})}>{activityWeekLabels[d-1]}</button>;
        })}
      </div>
      <div className="supply-row">
        <label>解锁补货<select value={lock?.variable ?? ""} onChange={e=>{
          const {unlock,...base}=rule, variable=e.target.value;
          setRule(variable ? {...base,unlock:{variable,minimum:1,hint:"达标后补货"}} : base);
        }}>
          <option value="">不限条件</option>
          {scores.map(v=><option key={String(v.id)} value={String(v.id)}>{String(v.name || v.id)}</option>)}
        </select></label>
        {lock && <>
          <label>至少达到<input type="number" min={0} value={Number.isFinite(lock.minimum)?lock.minimum:""}
            onChange={e=>setRule({...rule,unlock:{...lock,minimum:e.target.valueAsNumber}})}/></label>
          <label>未解锁提示<input maxLength={16} value={lock.hint} onChange={e=>setRule({...rule,unlock:{...lock,hint:e.target.value}})}/></label>
        </>}
      </div>
      <div className="supply-preview">
        <div className="supply-row"><strong>未来七天</strong>
          <label>已过天数<input type="number" min="0" max="365000" value={Number.isFinite(day)?day:""} onChange={e=>setDay(e.target.valueAsNumber)}/></label>
          <label>余量<input type="number" min="0" value={Number.isFinite(left)?left:""} onChange={e=>setLeft(e.target.valueAsNumber)}/></label>
          {lock && lock.variable!==calendar.day && <label>{String(scores.find(v=>v.id===lock.variable)?.name ?? "试算分数")}
            <input type="number" value={Number.isFinite(score)?score:""} onChange={e=>setTest({...test,[lock.variable]:e.target.valueAsNumber})}/></label>}
        </div>
        <div aria-live="polite" className="supply-days">{trial ?? <span>请填写有效的日历、进货规则和试算值。</span>}</div>
        <small>从收店后起算，不计销售，变量按初值或试算值。{rule.mode==="add"?"超出上限的余货保留。":"到货时替换余量。"}未解锁时保留库存。</small>
      </div>
    </>}
  </section>;
}
