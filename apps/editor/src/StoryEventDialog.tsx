import { useMemo, useRef, useState } from "react";
import {
  STORY_EVENT_TRIGGERS, WEB_LAYOUT_CONDITION_OPERATORS, WEB_LAYOUT_VARIABLE_ACTION_LABELS,
  isWebLayoutInteraction, readStoryEvents, storyBindingKey, storyEventIssues, type StoryEventDraft as Draft, storyEventSources,
  type CanonicalProject, type StoryBinding, type StoryEvent, type StoryTrigger, type WebLayoutInteraction,
} from "@world-studio/project-domain";
import { WorkspaceDialog } from "./WorkspaceDialog";
import { ButtonGameplayEventDialog } from "./ButtonGameplayEventDialog";
import {
  LAYOUT_VARIABLE_TYPE_LABELS, layoutVariableMappingError, layoutVariableReferences,
  mapVariableActions, suggestLayoutVariableMapping, type LayoutVariableMapping, type LayoutVariableReference,
} from "./layout-interaction-reuse";
import { variableOptionLabels } from "./variable-option-labels";
import { StoryEventReview } from "./StoryEventReview";
import { StoryEventTransfer, RULE_GROUP_FORMAT, groupData, parseRuleGroup, type StoryRuleGroup } from "./StoryEventTransfer";
import "./styles/story-events.css";

const help = {
  speaker: "该角色每句对白出现时执行。同一句上的其他事件按列表顺序一起判断。",
  line: "本句出现时执行。查看历史不会重复触发。",
  button: "选中并提交后执行。自由布局按钮请在外观编辑器里设置按钮事件。",
  hotspot: "确认调查并结算原有奖励后执行。只查看详情不会触发。",
  arrival: "每次进入场景时执行，包括重新进入。可在重复策略中限制次数。",
  item: "先绑定道具命令。确认使用、交付或出示后执行，查看和取消不触发。",
  day: "作品日历天数增加时执行一次。先在日程中设置作品日历。",
};
type Transfer = {name:string; interaction:WebLayoutInteraction; refs: LayoutVariableReference[]; mapping:LayoutVariableMapping};
const empty = (trigger: StoryTrigger): StoryBinding => ({ trigger,sceneId:"",targetId:"",optionId:"" });
const value = (v: unknown) => v === true ? "是" : v === false ? "否" : String(v);
const target = (row: Draft) => !!(row.sceneId || row.targetId);
function eventFile(row: Draft, project: CanonicalProject) {
  if (!row.interaction) return;
  const refs = layoutVariableReferences({interaction:row.interaction}, project.variables.variables);
  const data = {format:"world-story-rule-v1",name:row.name,interaction:row.interaction,refs};
  downloadRule(data,row.name);
}
function downloadRule(data:unknown,name:string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data,null,2)], {type:"application/json"}));
  a.download = name + ".event.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function StoryEventDialog({project, sceneId, stepId, idFactory, error, onApply, onClose}: {
  project: CanonicalProject; sceneId: string | undefined; stepId:string | undefined;
  idFactory:()=>string; error: string | null; onApply:(events:readonly StoryEvent[])=>void; onClose:()=>void;
}) {
  const sources = useMemo(() => storyEventSources(project), [project]);
  const variables = project.variables.variables;
  const labels = variableOptionLabels(variables);
  const names = Object.fromEntries(variables.map(v => [String(v.id),String(v.name ?? v.id)]));
  const [rows,setRows] = useState<readonly Draft[]>(() => readStoryEvents(project));
  const [index,setIndex] = useState(0);
  const [review,setReview] = useState(false);
  const [pack,setPack] = useState<StoryRuleGroup>();
  const [editing,setEditing] = useState(false);
  const [filter,setFilter] = useState("");
  const [transfer,setTransfer] = useState<Transfer>();
  const [notice,setNotice] = useState("");
  const upload = useRef<HTMLInputElement>(null);
  const title = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLElement>(null);
  const current = rows[index];
  const lookup = useMemo(()=>new Map(sources.map(s=>[storyBindingKey(s.binding),s])),[sources]);
  const source = current && lookup.get(storyBindingKey(current));
  const choices = sources.filter(s => s.binding.trigger === current?.trigger);
  const rule = current?.interaction;
  const conditions = rule?.event;
  const issues=useMemo(()=>storyEventIssues(project,rows),[project,rows]);
  const first=issues[0];
  const issue=first && "「"+(rows.find(r=>r.id===first.id)?.name || "未命名")+"」"+first.message;
  const exportGroup=(all:boolean)=>{
    const included=new Set<string>();
    const byId=new Map(rows.map(row=>[row.id,row]));
    let chain=current;
    while (chain && !included.has(chain.id)) {
      included.add(chain.id);
      chain=chain.followUp ? byId.get(chain.followUp) : undefined;
    }
    const chosen=all?rows:rows.filter(row=>included.has(row.id));
    try {
      downloadRule(groupData(chosen as readonly StoryEvent[],project,sources),all?"玩法事件组":current!.name);
    } catch { setNotice("请先检查事件的变量类型。"); }
  };
  const select = (i:number) => {
    requestAnimationFrame(()=>panel.current?.parentElement?.querySelector<HTMLElement>("nav [aria-pressed=true]")?.scrollIntoView({block:"nearest",inline:"nearest"}));
    setIndex(i); setFilter(""); setNotice("");
    if (panel.current) panel.current.scrollTop=0;
  };
  const patch = (changes: Partial<Pick<Draft,"name"|"interaction"|"trigger"|"sceneId"|"targetId"|"optionId"|"enabled"|"once"|"exclusive"|"followUp">>) => {
    setNotice("");
    setRows(rows.map((r,i)=>{
      if (i!==index) return r;
      const next={...r,...changes};
      if (!next.once) delete next.once;
      if (!next.exclusive) delete next.exclusive;
      if (!next.followUp) delete next.followUp;
      return next;
    }));
  };
  const insert = (row: Draft) => {
    setRows([...rows,row]); select(rows.length);
    requestAnimationFrame(()=>{title.current?.select(); title.current?.focus({preventScroll:true});});
  };
  const create = () => {
    const binding = sources.find(s=>s.binding.sceneId===sceneId && s.binding.targetId===stepId)?.binding
      ?? sources.find(s=>s.binding.sceneId===sceneId && s.binding.trigger==="line")?.binding ?? empty("line");
    insert({...binding,id:"event_"+idFactory(),name:"新事件 "+(rows.length+1),enabled:true});
  };
  const move = (to:number) => {
    if (!current || to<0 || to>=rows.length) return;
    const next = [...rows]; next.splice(index,1); next.splice(to,0,current);
    setRows(next); setIndex(to);
  };
  const actions = (ops: WebLayoutInteraction["operations"]) => ops.map(op=>
    (names[op.variableId] ?? op.variableId) + " " + WEB_LAYOUT_VARIABLE_ACTION_LABELS[op.operation] +
    (op.operation==="toggle" ? "" : " "+value(op.value))).join("、") || "保持原值";
  const importFile = async (file:File) => {
    try {
      if (file.size > 4*1024*1024) throw Error();
      const data = JSON.parse(await file.text());
      if (data?.format===RULE_GROUP_FORMAT) {
        setPack(parseRuleGroup(project,data));
        setNotice("");
        return;
      }
      if (data?.format !== "world-story-rule-v1" || typeof data.name !== "string" || !isWebLayoutInteraction(data.interaction)
        || !Array.isArray(data.refs) || data.refs.some((ref:LayoutVariableReference)=>typeof ref?.name!=="string")
        || data.interaction.then!=="none" || data.interaction.event?.otherwise.then==="action") throw Error();
      const refs = layoutVariableReferences({interaction:data.interaction},data.refs);
      setTransfer({name:data.name.slice(0,60),interaction:data.interaction,refs,mapping:suggestLayoutVariableMapping(refs,variables)});
      setNotice("");
    } catch { setNotice("无法读取，请使用「导出规则」生成的事件文件。"); }
  };
  const invalidMapping = transfer && layoutVariableMappingError(transfer.refs,variables,transfer.mapping);
  return <WorkspaceDialog title="玩法事件" className="story-event-dialog" onClose={onClose}>
    <div className="story-event-body">
      <aside>
        <div className="story-event-tools">
          <button type="button" onClick={create}>＋ 新建事件</button>
          <input hidden type="file" accept=".json" ref={upload} onChange={e=>{
            const file=e.target.files?.[0]; e.target.value=""; if(file) void importFile(file);
          }}/>
          <button type="button" onClick={()=>upload.current?.click()}>导入规则</button>
        </div>
        <nav aria-label="玩法事件列表">{rows.map((r,i)=><button key={r.id} type="button" aria-pressed={index===i} onClick={()=>select(i)}>
          <strong>{r.enabled?"":"[已停用] "}{r.name || "未命名"}</strong>
          <small>{STORY_EVENT_TRIGGERS[r.trigger]} · {lookup.get(storyBindingKey(r))?.label ?? "待关联"}</small>
        </button>)}</nav>
        <button type="button" disabled={!rows.length || !!issue} onClick={()=>exportGroup(true)}>导出规则组</button>
      </aside>
      <section ref={panel} aria-label="当前事件">
        {!current ? <div className="story-event-empty"><h3>在故事里加入一次判断</h3>
          <p>例如，调查登记簿后，根据玩家是否追问过签字来增加核对机会。</p>
          <button type="button" className="story-primary" onClick={create}>创建第一个事件</button></div> : <>
          <div className="story-event-fields">
            <label>事件名称<input data-rule-focus="name" ref={title} value={current.name} maxLength={60} onChange={e=>patch({name:e.target.value})}/></label>
            <label>触发时机<select value={current.trigger} onChange={e=>{
              const trigger = e.target.value as StoryTrigger;
              const candidates=sources.filter(s=>s.binding.trigger===trigger);
              patch(candidates.length===1 ? candidates[0]!.binding : empty(trigger)); setFilter("");
            }}>{Object.entries(STORY_EVENT_TRIGGERS).map(([id,text])=><option key={id} value={id}>{text}</option>)}</select></label>
          </div>
          <div className="story-event-source">
            {choices.length>10 && <input type="search" aria-label="筛选关联对象" placeholder="按场景或内容筛选" value={filter} onChange={e=>setFilter(e.target.value)}/>}
            <label>关联对象<select data-rule-focus="source" disabled={!choices.length} value={source ? storyBindingKey(source.binding) : ""} onChange={e=>{
              const next=lookup.get(e.target.value); if(next) {patch(next.binding);setFilter("");}
            }}><option value="" disabled>{!choices.length ? "暂无可用对象" : !source && target(current) ? "原对象已失效，请重新选择" : "请选择…"}</option>
              {choices.filter(s=>s===source || s.label.includes(filter.trim())).map(s=><option key={storyBindingKey(s.binding)} value={storyBindingKey(s.binding)}>{s.label}</option>)}
            </select></label>
            <small>{help[current.trigger]}</small>
          </div>
          <div className="story-event-policy">
            <label>重复策略<select value={current.once?"once":"each"} onChange={e=>patch({once:e.target.value==="once"})}>
              <option value="each">每次触发</option><option value="once">每局仅命中一次</option>
            </select></label>
            <label>互斥组<input placeholder="留空不互斥" maxLength={40} value={current.exclusive ?? ""}
              onChange={e=>patch({exclusive:e.target.value})}/></label>
            <label>命中后执行<select data-rule-focus="followUp" value={current.followUp ?? ""} onChange={e=>patch({followUp:e.target.value})}>
              <option value="">不追加</option>
              {current.followUp && !rows.some(r=>r.id===current.followUp && r!==current) && <option disabled value={current.followUp}>目标已失效</option>}
              {rows.filter(r=>r!==current).map(r=><option key={r.id} value={r.id}>{r.enabled?"":"[已停用] "}{r.name}</option>)}
            </select></label>
            <small>同组每次操作只命中一条。追加事件会立即判断自身条件，无需再次触发。</small>
          </div>
          <div className="story-event-summary">
            <strong>{conditions ? conditions.match==="all" ? "满足全部条件组" : "满足任一组" : rule ? "无条件执行" : "尚未配置动作"}</strong>
            {conditions?.groups.map((g,i)=><p key={i}>{i+1}. {g.rules.map(r=>(names[r.variableId]??r.variableId)+" "+WEB_LAYOUT_CONDITION_OPERATORS[r.operator]+" "+value(r.value)).join(g.match==="all"?" 且 ":" 或 ")}</p>)}
            {rule && <p className="story-event-outcome">{conditions?"满足":"执行"} · {actions(rule.operations)}</p>}
            {conditions && <p>未满足 · {actions(conditions.otherwise.operations)}</p>}
            <button type="button" data-rule-focus="rule" disabled={!source} aria-haspopup="dialog" onClick={()=>setEditing(true)}>编辑条件与试算</button>
          </div>
          <div className="story-event-tools">
            <label><input type="checkbox" checked={current.enabled} onChange={e=>patch({enabled:e.target.checked})}/> 启用事件</label>
            <button type="button" onClick={()=>move(index-1)} disabled={index===0}>上移</button>
            <button type="button" onClick={()=>move(index+1)} disabled={index===rows.length-1}>下移</button>
            <button type="button" disabled={!rule || (!!issue && !!(current.once || current.exclusive || current.followUp))} onClick={()=>current.once || current.exclusive || current.followUp ? exportGroup(false) : eventFile(current,project)}>导出规则</button>
            <button type="button" onClick={()=>insert({...current,id:"event_"+idFactory(),enabled:false,name:current.name.slice(0,56)+" 副本"})}>复制</button>
            <button type="button" onClick={()=>{setRows(rows.filter(r=>r!==current)); select(Math.max(0,index-1));}}>删除</button>
          </div>
        </>}
      </section>
    </div>
    <footer className="story-event-tools"><small role="status">{notice || error || issue || "同一操作按列表顺序执行 · 试算不会修改工程"}</small>
      <button type="button" aria-haspopup="dialog" disabled={!rows.length} onClick={()=>setReview(true)}>排查与联演</button>
      <button type="button" onClick={onClose}>取消</button>
      <button type="button" className="story-primary" disabled={!!issue} onClick={()=>onApply(rows as readonly StoryEvent[])}>应用事件</button>
    </footer>
    {review && <StoryEventReview project={project} rows={rows} sources={sources} issues={issues} index={index}
      onClose={()=>setReview(false)} onLocate={(id,field)=>{
        setReview(false);
        select(rows.findIndex(row=>row.id===id));
        requestAnimationFrame(()=>{
          const control=panel.current?.querySelector<HTMLElement>('[data-rule-focus="'+field+'"]:enabled')
            ?? panel.current?.querySelector<HTMLElement>(".story-event-fields select");
          control?.focus({preventScroll:true});
          control?.scrollIntoView({block:"nearest"});
        });
      }}/>}
    {pack && <StoryEventTransfer pack={pack} project={project} sources={sources} idFactory={idFactory}
      groups={new Set(rows.map(r=>r.exclusive?.trim() ?? ""))}
      onClose={()=>setPack(undefined)} onImport={added=>{
        setPack(undefined); setRows([...rows,...added]); select(rows.length);
        setNotice("已加入 "+added.length+" 条事件，可先联演再应用。");
        requestAnimationFrame(()=>title.current?.focus({preventScroll:true}));
      }}/>}
    {editing && current && source && <ButtonGameplayEventDialog project={project} origin={current.name}
      component={{text:source.label,...(rule ? {interaction:rule} : {})}}
      story={{trigger:STORY_EVENT_TRIGGERS[current.trigger],destination:source.destination}}
      onClose={()=>setEditing(false)} onApply={interaction=>{if(interaction)patch({interaction});setEditing(false);}}/>}
    {transfer && <WorkspaceDialog title="导入事件规则" className="story-event-dialog story-rule-transfer" onClose={()=>setTransfer(undefined)}>
      <section><strong>{transfer.name}</strong><p>选择本作品中对应的变量。导入后请重新关联触发对象并启用。</p>
        {transfer.refs.map(ref=><label key={ref.id} className="story-event-fields">{ref.name} · {LAYOUT_VARIABLE_TYPE_LABELS[ref.type]}
          <select value={transfer.mapping[ref.id]??""} onChange={e=>setTransfer({...transfer,mapping:{...transfer.mapping,[ref.id]:e.target.value}})}>
            <option value="">请选择同类型变量</option>
            {variables.filter(v=>v.type===ref.type).map(v=><option key={String(v.id)} value={String(v.id)}>{labels[String(v.id)]}</option>)}
          </select></label>)}
      </section>
      <footer className="story-event-tools"><small>{invalidMapping}</small>
        <button type="button" onClick={()=>setTransfer(undefined)}>取消</button>
        <button type="button" disabled={!!invalidMapping} className="story-primary" onClick={()=>{
          insert({...empty("line"),id:"event_"+idFactory(),enabled:false,name:transfer.name,interaction:mapVariableActions(transfer.interaction,transfer.mapping)});
          setTransfer(undefined);
        }}>加入草稿</button></footer>
    </WorkspaceDialog>}
  </WorkspaceDialog>;
}
