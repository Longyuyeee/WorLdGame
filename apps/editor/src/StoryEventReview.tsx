import { useState } from "react";
import {
  STORY_EVENT_TRIGGERS, runStoryEvents, storyBindingKey, webLayoutVariableValues, webLayoutVariableActionIds,
  type CanonicalProject, type StoryEventDraft, type StoryEventIssue, type StorySource,
  type StoryEvent, type StoryEventStep, type WebLayoutVariableValues,
} from "@world-studio/project-domain";
import { WorkspaceDialog } from "./WorkspaceDialog";
import { variableOptionLabels } from "./variable-option-labels";

function entrances(project: CanonicalProject, rows: readonly StoryEventDraft[], sources: readonly StorySource[]) {
  const bindings = new Set(rows.filter(r=>r.enabled).map(storyBindingKey));
  const speakers = new Map<string,string>();
  for (const {sceneId,statements} of Object.values(project.scripts)) {
    for (const step of statements) {
      if (step.kind !== "dialogue" || typeof step.speakerId !== "string" || typeof step.id !== "string") continue;
      speakers.set(storyBindingKey({trigger:"line",targetId:step.id,sceneId,optionId:""}),
        storyBindingKey({trigger:"speaker",targetId:step.speakerId,sceneId:"",optionId:""}));
    }
  }
  // Include the line-specific rules when rehearsing the actual dialogue.
  return sources.flatMap(source=>{
    const key = storyBindingKey(source.binding), speaker = speakers.get(key);
    if (!bindings.has(key) && !(speaker && bindings.has(speaker))) return [];
    const label = STORY_EVENT_TRIGGERS[source.binding.trigger] + " · " + source.label;
    return [{key, speaker, label, matches:(row:StoryEventDraft)=>{
      const id=storyBindingKey(row);
      return id===key || id===speaker;
    }}];
  });
}

export function StoryEventReview({project,rows,sources,issues,index,onLocate,onClose}: {
  project:CanonicalProject; rows: readonly StoryEventDraft[]; sources: readonly StorySource[];
  issues: readonly StoryEventIssue[]; index:number; onClose:()=>void;
  onLocate:(id:string,field:StoryEventIssue["field"])=>void;
}) {
  const entries=entrances(project,rows,sources);
  const selected=rows[index];
  const [key,setKey]=useState(()=>entries.find(e=>selected && storyBindingKey(selected)===e.key)?.key ?? entries[0]?.key);
  const [inputs,setInputs]=useState<Record<string,string>>({});
  const entry=entries.find(e=>e.key===key);
  const variables=project.variables.variables;
  const labels=variableOptionLabels(variables);
  const defaults=webLayoutVariableValues(variables);
  const ids=new Set<string>(), visited=new Set<string>();
  const byId=new Map(rows.map(row=>[row.id,row]));
  for (const root of rows) {
    if (!root.enabled || !entry?.matches(root)) continue;
    let row: StoryEventDraft | undefined = root;
    while (row?.enabled && !visited.has(row.id)) {
      visited.add(row.id);
      for (const id of webLayoutVariableActionIds(row.interaction)) ids.add(id);
      row=row.followUp ? byId.get(row.followUp) : undefined;
    }
  }
  const input=(id:string)=>Object.hasOwn(inputs,id) ? inputs[id]! : String(defaults[id]);
  const invalid=[...ids].some(id=>typeof defaults[id]==="number" &&
    (!input(id).trim() || !Number.isSafeInteger(Number(input(id)))));
  const seed: WebLayoutVariableValues={...defaults,...Object.fromEntries([...ids].map(id=>[
    id,typeof defaults[id]==="boolean" ? input(id)==="true" : typeof defaults[id]==="number" ? Number(input(id)) : input(id),
  ]))};
  const rounds: StoryEventStep[][]=[];
  let problem=issues.length ? "请先修复左侧问题，再连续试演两次。" : !entry ? "请先启用一条事件。" : invalid ? "请输入有效整数。" : "";
  if (!problem && entry) {
    let values=seed;
    for (let i=0;i<2;i++) {
      const steps:StoryEventStep[]=[];
      rounds.push(steps);
      const result=runStoryEvents<WebLayoutVariableValues>(rows as readonly StoryEvent[],entry.matches,variables,values,
        (previous,updates)=>({...previous,...Object.fromEntries(updates.map(u=>[u.variableId,u.value]))}),
        step=>steps.push(step));
      if (!result) { problem="本次结算失败，已放弃本轮全部改动。"; break; }
      values=result;
    }
  }
  return <WorkspaceDialog className="story-event-dialog" title="排查与联演" onClose={onClose} initialFocusLabel="试演入口">
    <div className="story-event-body story-rule-review">
      <aside>
        <strong>检查全部事件 · {rows.length}</strong>
        {issues.length ? <nav aria-label="事件问题">{issues.map(({id,field,message},i)=>
          <button key={i} type="button" onClick={()=>onLocate(id,field)}>
            <strong>{byId.get(id)?.name || "未命名"}</strong><small>{message}</small>
          </button>)}</nav> : <span className="story-check-ok">✓ 未发现配置问题</span>}
        <small>按列表顺序判断，命中后立即执行追加事件。同组只取首次命中，未满足时仍执行备用动作。</small>
      </aside>
      <section>
        <label>试演入口<select aria-label="试演入口" value={key ?? ""} disabled={!entries.length} onChange={e=>{setKey(e.target.value);setInputs({});}}>
          {entries.map(e=><option key={e.key} value={e.key}>{e.label}</option>)}
        </select></label>
        {!issues.length && !!ids.size && <div className="story-trial-values">{[...ids].map(id=>{
          const set=(v:string)=>setInputs({...inputs,[id]:v});
          return <label key={id}>{labels[id] ?? id}
            {typeof defaults[id]==="boolean" ? <select value={input(id)} onChange={e=>set(e.target.value)}>
              <option value="false">否</option><option value="true">是</option></select> :
              <input type={typeof defaults[id]==="number"?"number":"text"} value={input(id)} onChange={e=>set(e.target.value)}/>}
          </label>;
        })}</div>}
        {problem && <p role="status">{problem}</p>}
        {!!issues.length && <div className="story-event-summary">
          <strong>如何修复</strong>
          <p>点左侧的问题，直接回到对应设置。修正后可重新联演。</p>
          {issues.some(issue=>issue.field==="followUp") && <p>在「命中后执行」改选其他事件或「不追加」，避免回到前面的事件。</p>}
          {issues.some(issue=>issue.field==="source") && <p>为当前触发时机选择有效对象。没有合适对象时，可更换触发时机。</p>}
        </div>}
        <div className="story-trial-pair">{rounds.map((steps,i)=><div key={i} className="story-trial-round">
          <strong>{i ? "再次触发" : "首次触发"}</strong>
          {steps.map(({row,label,detail,linked},j)=><div key={j} className="story-trial-step">
            <span>{j+1}</span><div><strong>{linked && "↳ 追加 · "}{row.name}</strong>
              <small>{detail}</small></div><b data-hit={label==="命中"}>{label}</b>
            <button type="button" onClick={()=>onLocate(row.id,"rule")}>定位</button>
          </div>)}
        </div>)}</div>
      </section>
    </div>
    <footer className="story-event-tools"><small>沿用上一轮的结果，仅试算事件，不写入存档。</small>
      <button type="button" onClick={()=>setInputs({})}>重置试算</button>
      <button type="button" className="story-primary" onClick={onClose}>返回编辑</button>
    </footer>
  </WorkspaceDialog>;
}
